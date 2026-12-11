import type { PaymentAttempt } from "@/lib/payment-security";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { ACCESS_COOKIE, decodeAccessToken } from "@/lib/auth-session";
import { parentDatabase } from "@/lib/parent-registrations";
import { resolveEventCategory } from "@/lib/event-categories";
import { boundedJson, ensurePaymentIndexes, limited, MAX_CHILDREN_PER_ORDER, MAX_RAZORPAY_AMOUNT_MINOR, providerCredentials, sameOriginMutation, validFeeMinor } from "@/lib/payment-security";

export async function POST(request: Request) {
  if (!sameOriginMutation(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = decodeAccessToken((await cookies()).get(ACCESS_COOKIE)?.value);
  if (!user || !ObjectId.isValid(user.userId)) return NextResponse.json({ error: "Please sign in to register." }, { status: 401 });
  const body = await boundedJson(request);
  if (!body) return NextResponse.json({ error: "Invalid or oversized registration payload." }, { status: 400 });
  const eventIdStr = typeof body.eventId === "string" ? body.eventId.trim() : "";
  const rawChildIds = Array.isArray(body.childIds) ? body.childIds : typeof body.childId === "string" ? [body.childId] : [];
  if (rawChildIds.length > MAX_CHILDREN_PER_ORDER) return NextResponse.json({ error: "Too many children in one registration." }, { status: 400 });
  const childIdStrs = Array.from(new Set(rawChildIds.filter((id): id is string => typeof id === "string").map(id => id.trim()).filter(Boolean)));
  const guardianPhone = typeof body.guardianPhone === "string" ? body.guardianPhone.trim() : "";
  const rawRelationship = typeof body.relationship === "string" ? body.relationship.trim() : "Parent";
  const relationship = /^guardian$/i.test(rawRelationship) ? "Guardian" : "Parent";
  const medicalNotes = typeof body.medicalNotes === "string" ? body.medicalNotes.trim() : "";
  const consentParticipation = body.consentParticipation === true;
  const consentMedical = body.consentMedical === true;
  const consentPhotos = body.consentPhotos === true;
  if (!ObjectId.isValid(eventIdStr) || !childIdStrs.length || childIdStrs.some(id => !ObjectId.isValid(id))) return NextResponse.json({ error: "Select a valid event and child." }, { status: 400 });
  const cleanedPhone = guardianPhone.replace(/[\s\-().]/g, "");
  if ((!/^(?:\+?91)?[6-9]\d{9}$/.test(cleanedPhone) && !/^\+[1-9]\d{7,14}$/.test(cleanedPhone)) || medicalNotes.length > 2000) return NextResponse.json({ error: "Invalid guardian details." }, { status: 400 });
  if (!consentParticipation || !consentMedical) return NextResponse.json({ error: "Required consents are missing." }, { status: 400 });

  const db = await parentDatabase();
  await ensurePaymentIndexes(db);
  if (!await limited(db, "order", user.userId, 10, 3600)) return NextResponse.json({ error: "Too many payment attempts. Try again later." }, { status: 429 });
  const eventId = new ObjectId(eventIdStr);
  const childIds = childIdStrs.map(id => new ObjectId(id));
  const parentUserId = new ObjectId(user.userId);
  const now = new Date();
  const [event, children, existingRegs] = await Promise.all([
    db.collection("events").findOne({ _id: eventId }),
    db.collection("children").find({ _id: { $in: childIds }, parentUserId }).toArray(),
    db.collection("registrations").find({ eventId, childId: { $in: childIds }, parentUserId }).toArray(),
  ]);
  if (!event || event.status !== "open" || (event.registrationOpensAt && new Date(event.registrationOpensAt) > now) || (event.registrationClosesAt && new Date(event.registrationClosesAt) < now) || (event.endsAt && new Date(event.endsAt) <= now)) return NextResponse.json({ error: "This event is not open for registration." }, { status: 400 });
  if (children.length !== childIds.length) return NextResponse.json({ error: "One or more child profiles were not found." }, { status: 404 });
  if (!validFeeMinor(event.feeMinor)) return NextResponse.json({ error: "Event pricing is unavailable. Contact support." }, { status: 503 });
  const feeMinor = event.feeMinor;
  const totalFeeMinor = feeMinor * children.length;
  if (!Number.isSafeInteger(totalFeeMinor) || totalFeeMinor > MAX_RAZORPAY_AMOUNT_MINOR) return NextResponse.json({ error: "Registration total is outside supported limits." }, { status: 400 });
  if (existingRegs.some(reg => reg.status === "confirmed" || reg.status === "cancelled")) return NextResponse.json({ error: "A selected child is already registered or was cancelled. Contact support." }, { status: 409 });

  const activeIds = [...new Set(existingRegs.map(reg => String(reg.activeAttemptId ?? "")).filter(Boolean))];
  if (activeIds.length) {
    if (activeIds.length !== 1 || !ObjectId.isValid(activeIds[0])) return NextResponse.json({ error: "An earlier registration needs review." }, { status: 409 });
    const active = await db.collection<PaymentAttempt>("paymentAttempts").findOne({ _id: new ObjectId(activeIds[0]), parentUserId, eventId });
    const sameChildren = active?.childIds?.length === childIds.length && childIds.every(id => active.childIds.some((other: ObjectId) => String(other) === String(id)));
    const sameDetails = existingRegs.every(reg => reg.guardianSnapshot?.phone === guardianPhone && reg.guardianSnapshot?.relationship === relationship && reg.medicalNotes === medicalNotes && reg.consents?.participation === consentParticipation && reg.consents?.medical === consentMedical && reg.consents?.photos === consentPhotos);
    if (active?.state === "pending" && active.providerOrderId && sameChildren && sameDetails && active.amountMinor === totalFeeMinor && existingRegs.length === childIds.length) {
      return NextResponse.json({ keyId: process.env.RAZORPAY_KEY_ID, orderId: active.providerOrderId, amountMinor: totalFeeMinor, currency: "INR", registrationId: String(active.registrationIds[0]), registrationIds: active.registrationIds.map(String), eventName: String(event.name ?? "LittleNinjaRox Event"), prefill: { name: user.name, email: user.email, contact: guardianPhone }, attemptId: String(active._id) });
    }
    return NextResponse.json({ error: "An earlier payment is pending. Check its status before retrying." }, { status: 409 });
  }
  if (totalFeeMinor > 0 && !providerCredentials()) return NextResponse.json({ error: "Online payments are unavailable." }, { status: 503 });

  const attemptId = new ObjectId();
  const registrationIds: ObjectId[] = [];
  const session = db.client.startSession();
  try {
    await session.withTransaction(async () => {
      registrationIds.length = 0;
      for (const child of children) {
        const existing = existingRegs.find(reg => String(reg.childId) === String(child._id));
        const regId = existing?._id ?? new ObjectId();
        const regFields = {
          eventId, childId: child._id, parentUserId,
          category: resolveEventCategory(event.categories, { dateOfBirth: child.dateOfBirth, gender: child.gender }, event.startsAt, event.name),
          status: totalFeeMinor === 0 ? "confirmed" : "pending", activeAttemptId: attemptId,
          medicalNotes, guardianSnapshot: { name: user.name, email: user.email, phone: guardianPhone, relationship },
          childSnapshot: { name: child.name, dateOfBirth: child.dateOfBirth, gender: child.gender, school: child.school ?? "", shirtSize: child.shirtSize ?? "" },
          consents: { participation: consentParticipation, medical: consentMedical, photos: consentPhotos }, updatedAt: now,
        };
        if (existing) {
          const updated = await db.collection("registrations").updateOne({ _id: regId, status: "pending", $or: [{ activeAttemptId: { $exists: false } }, { activeAttemptId: null }] }, { $set: regFields }, { session });
          if (updated.modifiedCount !== 1) throw new Error("Registration changed concurrently");
        } else await db.collection("registrations").insertOne({ _id: regId, ...regFields, checkedIn: false, createdAt: now }, { session });
        registrationIds.push(regId);
      }
      await db.collection<PaymentAttempt>("paymentAttempts").insertOne({ _id: attemptId, parentUserId, eventId, childIds, registrationIds, feeMinor, amountMinor: totalFeeMinor, currency: "INR", state: totalFeeMinor === 0 ? "paid" : "creating", history: [{ state: totalFeeMinor === 0 ? "paid" : "creating", at: now, source: "order" }], createdAt: now, updatedAt: now, ...(totalFeeMinor === 0 ? { settledAt: now } : {}) }, { session });
      await db.collection("payments").insertMany(registrationIds.map(registrationId => ({ registrationId, attemptId, provider: totalFeeMinor === 0 ? "free" : "razorpay", amountMinor: feeMinor, currency: "INR", status: totalFeeMinor === 0 ? "paid" : "pending", ...(totalFeeMinor === 0 ? { paidAt: now } : {}), createdAt: now, updatedAt: now })), { session });
    });
  } catch {
    return NextResponse.json({ error: "Registration changed. Refresh and try again." }, { status: 409 });
  } finally { await session.endSession(); }
  if (totalFeeMinor === 0) return NextResponse.json({ free: true, registrationId: String(registrationIds[0]), registrationIds: registrationIds.map(String) });

  let order: { id?: string; amount?: number; currency?: string };
  try {
    const response = await fetch("https://api.razorpay.com/v1/orders", { method: "POST", headers: { authorization: providerCredentials()!, "content-type": "application/json" }, body: JSON.stringify({ amount: totalFeeMinor, currency: "INR", receipt: `reg_${String(attemptId)}`, notes: { attemptId: String(attemptId) } }), signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error("Provider order request failed");
    order = await response.json();
    if (!order.id || !/^order_[A-Za-z0-9]{6,64}$/.test(order.id) || order.amount !== totalFeeMinor || order.currency !== "INR") throw new Error("Provider order mismatch");
  } catch {
    await db.collection<PaymentAttempt>("paymentAttempts").updateOne({ _id: attemptId, state: "creating" }, { $set: { state: "failed", updatedAt: new Date() }, $push: { history: { state: "failed", at: new Date(), source: "provider" } } });
    await db.collection("registrations").updateMany({ _id: { $in: registrationIds }, activeAttemptId: attemptId, status: "pending" }, { $unset: { activeAttemptId: "" } });
    return NextResponse.json({ error: "Could not start payment. Please try again." }, { status: 502 });
  }
  await db.collection<PaymentAttempt>("paymentAttempts").updateOne({ _id: attemptId, state: "creating" }, { $set: { providerOrderId: order.id, state: "pending", updatedAt: new Date() }, $push: { history: { state: "pending", at: new Date(), source: "provider" } } });
  return NextResponse.json({ keyId: process.env.RAZORPAY_KEY_ID, orderId: order.id, attemptId: String(attemptId), amountMinor: totalFeeMinor, currency: "INR", registrationId: String(registrationIds[0]), registrationIds: registrationIds.map(String), eventName: String(event.name ?? "LittleNinjaRox Event"), prefill: { name: user.name, email: user.email, contact: guardianPhone } });
}

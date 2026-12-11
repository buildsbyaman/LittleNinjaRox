import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { ACCESS_COOKIE, decodeAccessToken } from "@/lib/auth-session";
import { parentDatabase } from "@/lib/parent-registrations";
import { boundedJson, fetchOrderPayments, fetchProviderOrder, limited, sameOriginMutation } from "@/lib/payment-security";
import { reconcilePayment } from "@/lib/payment-settlement";

export async function POST(request: Request) {
  if (!sameOriginMutation(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = decodeAccessToken((await cookies()).get(ACCESS_COOKIE)?.value);
  if (!user || !ObjectId.isValid(user.userId)) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const body = await boundedJson(request, 512);
  const registrationId = typeof body?.registrationId === "string" ? body.registrationId : "";
  if (!ObjectId.isValid(registrationId)) return NextResponse.json({ error: "Invalid registration ID." }, { status: 400 });
  const db = await parentDatabase();
  if (!await limited(db, "payment-retry", user.userId, 10, 3600)) return NextResponse.json({ error: "Too many retry requests. Try again later." }, { status: 429 });
  const parentUserId = new ObjectId(user.userId);
  const registration = await db.collection("registrations").findOne({ _id: new ObjectId(registrationId), parentUserId, status: "pending" });
  if (!registration?.activeAttemptId) return NextResponse.json({ error: "Registration is no longer awaiting payment. Refresh its status." }, { status: 409 });
  const attempt = await db.collection("paymentAttempts").findOne({ _id: registration.activeAttemptId, parentUserId, state: "pending" });
  if (!attempt?.providerOrderId || !["no_payment", "checkout_closed", "failed"].includes(attempt.lastPaymentStatus)) return NextResponse.json({ error: "Check the latest payment status before retrying." }, { status: 409 });
  const event = await db.collection("events").findOne({ _id: registration.eventId });
  const now = new Date();
  if (!event || event.status !== "open" || (event.registrationClosesAt && new Date(event.registrationClosesAt) < now) || (event.endsAt && new Date(event.endsAt) <= now)) return NextResponse.json({ error: "This event is no longer open for payment. Contact support." }, { status: 409 });
  try {
    const [order, payments] = await Promise.all([fetchProviderOrder(attempt.providerOrderId), fetchOrderPayments(attempt.providerOrderId)]);
    if (order.id !== attempt.providerOrderId || order.amount !== attempt.amountMinor || order.currency !== attempt.currency) return NextResponse.json({ error: "Payment order needs review. Contact support." }, { status: 409 });
    for (const payment of payments) if (["captured", "refunded"].includes(payment.status) || Number(payment.amount_refunded) > 0) await reconcilePayment(db, attempt.providerOrderId, payment.id, "parent-retry");
    if (order.status === "paid" || payments.some(payment => ["captured", "refunded", "authorized", "created"].includes(payment.status) || Number(payment.amount_refunded) > 0)) return NextResponse.json({ error: "A payment may already be processing. Refresh its status before retrying." }, { status: 409 });
    if (!["created", "attempted"].includes(order.status) || payments.some(payment => payment.status !== "failed")) return NextResponse.json({ error: "Payment order needs review. Contact support." }, { status: 409 });
    const current = await db.collection("paymentAttempts").findOne({ _id: attempt._id, parentUserId });
    if (current?.state !== "pending" || !["no_payment", "checkout_closed", "failed"].includes(current.lastPaymentStatus)) return NextResponse.json({ error: "Payment status changed. Refresh before retrying." }, { status: 409 });
    return NextResponse.json({ keyId: process.env.RAZORPAY_KEY_ID, orderId: attempt.providerOrderId, amountMinor: attempt.amountMinor, currency: attempt.currency, registrationId, eventName: String(event.name ?? "LittleNinjaRox Event"), prefill: { name: user.name, email: user.email, contact: String(registration.guardianSnapshot?.phone ?? "") } });
  } catch {
    return NextResponse.json({ error: "Could not confirm the payment status. Try again later." }, { status: 503 });
  }
}

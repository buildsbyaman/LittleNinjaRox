import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { ACCESS_COOKIE, decodeAccessToken } from "@/lib/auth-session";
import { parentDatabase } from "@/lib/parent-registrations";
import { boundedJson, fetchOrderPayments, limited, sameOriginMutation } from "@/lib/payment-security";
import { reconcilePayment } from "@/lib/payment-settlement";

export async function POST(request: Request) {
  if (!sameOriginMutation(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = decodeAccessToken((await cookies()).get(ACCESS_COOKIE)?.value);
  if (!user || !ObjectId.isValid(user.userId)) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const body = await boundedJson(request, 512);
  const id = typeof body?.registrationId === "string" ? body.registrationId : "";
  const checkoutDismissed = body?.checkoutDismissed === true;
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid registration ID." }, { status: 400 });
  const db = await parentDatabase();
  if (!await limited(db, "payment-status", user.userId, 30, 3600)) return NextResponse.json({ error: "Too many status checks." }, { status: 429 });
  const registration = await db.collection("registrations").findOne({ _id: new ObjectId(id), parentUserId: new ObjectId(user.userId) });
  if (!registration) return NextResponse.json({ error: "Registration not found." }, { status: 404 });
  const payment = await db.collection("payments").findOne({ registrationId: registration._id }, { sort: { createdAt: -1 } });
  if (!payment?.attemptId) return NextResponse.json({ state: payment?.status ?? "unknown" });
  const attempt = await db.collection("paymentAttempts").findOne({ _id: payment.attemptId, parentUserId: new ObjectId(user.userId) });
  if (!attempt) return NextResponse.json({ state: "review" });
  if (attempt.state === "pending" && attempt.providerOrderId) {
    try {
      const providerPayments = await fetchOrderPayments(attempt.providerOrderId);
      for (const item of providerPayments) if (["captured", "refunded"].includes(item.status) || Number(item.amount_refunded) > 0) await reconcilePayment(db, attempt.providerOrderId, item.id, "parent-status");
      if (providerPayments.length && providerPayments.every(item => item.status === "failed")) {
        await db.collection("paymentAttempts").updateOne({ _id: attempt._id, state: "pending" }, { $set: { lastPaymentStatus: "failed", updatedAt: new Date() } });
      } else if (providerPayments.some(item => item.status === "authorized")) {
        await db.collection("paymentAttempts").updateOne({ _id: attempt._id, state: "pending" }, { $set: { lastPaymentStatus: "pending", updatedAt: new Date() } });
      } else if (providerPayments.length === 0) {
        await db.collection("paymentAttempts").updateOne(
          { _id: attempt._id, state: "pending", lastPaymentStatus: { $nin: checkoutDismissed ? ["failed", "pending"] : ["failed", "pending", "checkout_closed"] } },
          { $set: { lastPaymentStatus: checkoutDismissed ? "checkout_closed" : "no_payment", updatedAt: new Date() } },
        );
      }
    } catch { return NextResponse.json({ state: "pending", error: "Could not check provider status. Try again later." }, { status: 503 }); }
  }
  const current = await db.collection("paymentAttempts").findOne({ _id: attempt._id });
  return NextResponse.json({ state: current?.state === "pending" && ["failed", "checkout_closed", "no_payment"].includes(current.lastPaymentStatus) ? current.lastPaymentStatus : current?.state ?? "review" });
}

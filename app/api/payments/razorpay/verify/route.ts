import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { ACCESS_COOKIE, decodeAccessToken } from "@/lib/auth-session";
import { parentDatabase } from "@/lib/parent-registrations";
import { validHmac } from "@/lib/payment-security";
import { boundedJson, limited, sameOriginMutation } from "@/lib/request-security";
import { reconcilePayment } from "@/lib/payment-settlement";

export async function POST(request: Request) {
  if (!sameOriginMutation(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = decodeAccessToken((await cookies()).get(ACCESS_COOKIE)?.value);
  if (!user || !ObjectId.isValid(user.userId)) return NextResponse.json({ error: "Please sign in to verify payment." }, { status: 401 });
  const body = await boundedJson(request, 2048);
  if (!body) return NextResponse.json({ error: "Invalid payment confirmation." }, { status: 400 });
  const orderId = typeof body.razorpay_order_id === "string" ? body.razorpay_order_id.trim() : "";
  const paymentId = typeof body.razorpay_payment_id === "string" ? body.razorpay_payment_id.trim() : "";
  const signature = typeof body.razorpay_signature === "string" ? body.razorpay_signature.trim() : "";
  if (!/^order_[A-Za-z0-9]{6,64}$/.test(orderId) || !/^pay_[A-Za-z0-9]{6,64}$/.test(paymentId) || !signature) return NextResponse.json({ error: "Missing payment confirmation fields." }, { status: 400 });
  const db = await parentDatabase();
  if (!await limited(db, "verify", user.userId, 30, 3600)) return NextResponse.json({ error: "Too many verification requests." }, { status: 429 });
  const attempt = await db.collection("paymentAttempts").findOne({ providerOrderId: orderId, parentUserId: new ObjectId(user.userId) });
  if (!attempt) return NextResponse.json({ error: "Payment attempt not found for this account." }, { status: 404 });
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return NextResponse.json({ error: "Payment verification unavailable." }, { status: 503 });
  if (!validHmac(`${attempt.providerOrderId}|${paymentId}`, signature, secret)) return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });
  try {
    const state = await reconcilePayment(db, attempt.providerOrderId, paymentId, "checkout");
    if (state === "paid") return NextResponse.json({ ok: true, registrationId: String(attempt.registrationIds[0]), registrationIds: attempt.registrationIds.map(String) });
    return NextResponse.json({ ok: false, state, error: state === "pending" ? "Payment is pending capture. Check status shortly." : "Payment needs review. Please contact support before retrying." }, { status: state === "pending" ? 202 : 409 });
  } catch (error) {
    console.error("Payment verification could not complete", { error: error instanceof Error ? error.name : "UnknownError" });
    return NextResponse.json({ error: "Payment status could not be confirmed. Check status later." }, { status: 503 });
  }
}

import type { PaymentAttempt } from "@/lib/payment-security";
import { NextResponse } from "next/server";
import { parentDatabase } from "@/lib/parent-registrations";
import { boundedBody, ensurePaymentIndexes, validHmac } from "@/lib/payment-security";
import { reconcilePayment } from "@/lib/payment-settlement";

const SUPPORTED = new Set(["payment.captured", "payment.authorized", "payment.failed", "payment.refunded", "refund.processed", "refund.created", "dispute.created", "dispute.won", "dispute.lost"]);

export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  const eventId = request.headers.get("x-razorpay-event-id") ?? "";
  if (!secret || !/^[A-Za-z0-9_-]{8,128}$/.test(eventId)) return NextResponse.json({ error: "Webhook unavailable." }, { status: 503 });
  const raw = await boundedBody(request, 256_000);
  if (!raw?.length || !validHmac(raw, signature, secret)) return NextResponse.json({ error: "Invalid webhook." }, { status: 400 });
  let event: Record<string, any>;
  try { event = JSON.parse(raw.toString("utf8")); } catch { return NextResponse.json({ error: "Invalid webhook." }, { status: 400 }); }
  if (typeof event.event !== "string" || !SUPPORTED.has(event.event)) return NextResponse.json({ ignored: true });
  const entity = event.payload?.payment?.entity;
  const paymentId = event.event.startsWith("refund.") ? event.payload?.refund?.entity?.payment_id : event.event.startsWith("dispute.") ? event.payload?.dispute?.entity?.payment_id : entity?.id;
  const orderId = entity?.order_id;
  if (typeof paymentId !== "string") return NextResponse.json({ error: "Missing payment reference." }, { status: 400 });
  const db = await parentDatabase();
  await ensurePaymentIndexes(db);
  const events = db.collection("razorpayWebhookEvents");
  const now = new Date();
  try {
    await events.insertOne({ eventId, type: event.event, state: "processing", attempts: 1, createdAt: now, updatedAt: now });
  } catch (error) {
    if (!(error && typeof error === "object" && "code" in error && error.code === 11000)) throw error;
    const previous = await events.findOne({ eventId });
    if (previous?.state === "processed") return NextResponse.json({ ok: true, duplicate: true });
    if (previous?.state === "processing" && Date.now() - new Date(previous.updatedAt).getTime() < 60_000) return NextResponse.json({ error: "Webhook already processing." }, { status: 503 });
    const claimed = await events.updateOne({ eventId, state: previous?.state, updatedAt: previous?.updatedAt }, { $set: { state: "processing", updatedAt: now }, $inc: { attempts: 1 } });
    if (!claimed.modifiedCount) return NextResponse.json({ error: "Webhook retry in progress." }, { status: 503 });
  }
  try {
    if (event.event === "payment.captured" || event.event === "payment.refunded" || event.event === "refund.processed") {
      const attempt = typeof orderId === "string" ? await db.collection<PaymentAttempt>("paymentAttempts").findOne({ providerOrderId: orderId }) : await db.collection<PaymentAttempt>("paymentAttempts").findOne({ providerPaymentId: paymentId });
      if (!attempt?.providerOrderId) throw new Error("Payment attempt missing; retry webhook");
      await reconcilePayment(db, attempt.providerOrderId, paymentId, `webhook:${event.event}`);
    } else if (event.event === "payment.failed" || event.event === "payment.authorized") {
      if (typeof orderId === "string") await db.collection<PaymentAttempt>("paymentAttempts").updateOne(
        { providerOrderId: orderId, state: "pending" },
        { $set: { lastPaymentStatus: event.event === "payment.failed" ? "failed" : "pending", updatedAt: new Date() } },
      );
    } else if (event.event === "refund.created" || event.event.startsWith("dispute.")) {
      const attempt = await db.collection<PaymentAttempt>("paymentAttempts").findOne({ providerPaymentId: paymentId });
      if (attempt && (event.event === "dispute.created" || event.event === "refund.created")) await db.collection<PaymentAttempt>("paymentAttempts").updateOne({ _id: attempt._id, state: "paid" }, { $set: { state: "review", reviewReason: event.event === "refund.created" ? "refund_initiated" : "dispute", updatedAt: new Date() }, $push: { history: { state: "review", source: `webhook:${event.event}`, at: new Date() } } });
    }
    await events.updateOne({ eventId }, { $set: { state: "processed", updatedAt: new Date() } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    await events.updateOne({ eventId }, { $set: { state: "failed", updatedAt: new Date(), errorType: error instanceof Error ? error.name : "UnknownError" } });
    return NextResponse.json({ error: "Webhook processing failed; retry." }, { status: 503 });
  }
}

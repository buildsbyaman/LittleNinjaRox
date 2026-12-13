import { after, NextResponse } from "next/server";
import { parentDatabase } from "@/lib/parent-registrations";
import { ensurePaymentIndexes, validHmac } from "@/lib/payment-security";
import { processPaymentWebhook } from "@/lib/payment-webhook-processing";
import { boundedBody } from "@/lib/request-security";

const SUPPORTED = new Set(["payment.captured", "payment.authorized", "payment.failed", "payment.refunded", "refund.processed", "refund.created", "dispute.created", "dispute.won", "dispute.lost"]);
function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  const eventId = request.headers.get("x-razorpay-event-id") ?? "";
  if (!secret) return NextResponse.json({ error: "Webhook unavailable." }, { status: 503 });
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(eventId)) return NextResponse.json({ error: "Invalid event ID." }, { status: 400 });
  const raw = await boundedBody(request, 256_000);
  if (!raw?.length || !validHmac(raw, signature, secret)) return NextResponse.json({ error: "Invalid webhook." }, { status: 400 });

  let parsed: unknown;
  try { parsed = JSON.parse(raw.toString("utf8")); } catch { return NextResponse.json({ error: "Invalid webhook." }, { status: 400 }); }
  const event = record(parsed);
  if (!event || typeof event.event !== "string") return NextResponse.json({ error: "Invalid webhook." }, { status: 400 });
  if (!SUPPORTED.has(event.event)) return NextResponse.json({ ignored: true });

  const payload = record(event.payload);
  const payment = record(record(payload?.payment)?.entity);
  const refund = record(record(payload?.refund)?.entity);
  const dispute = record(record(payload?.dispute)?.entity);
  const paymentId = event.event.startsWith("refund.") ? refund?.payment_id : event.event.startsWith("dispute.") ? dispute?.payment_id : payment?.id;
  if (typeof paymentId !== "string" || !/^pay_[A-Za-z0-9]{6,64}$/.test(paymentId)) return NextResponse.json({ error: "Missing payment reference." }, { status: 400 });
  const orderId = typeof payment?.order_id === "string" ? payment.order_id : undefined;

  const db = await parentDatabase();
  await ensurePaymentIndexes(db);
  const events = db.collection("razorpayWebhookEvents");
  const now = new Date();
  try {
    await events.insertOne({ eventId, type: event.event, paymentId, ...(orderId ? { orderId } : {}), state: "queued", attempts: 0, createdAt: now, updatedAt: now });
  } catch (error) {
    if (!(error && typeof error === "object" && "code" in error && error.code === 11000)) throw error;
    const previous = await events.findOne({ eventId });
    if (previous?.state === "processed") return NextResponse.json({ ok: true, duplicate: true });
  }

  // The unique event record is durable before acknowledgement. Vercel keeps
  // this invocation alive for the post-response work; reconciliation retries it.
  after(async () => { await processPaymentWebhook(db, eventId); });
  return NextResponse.json({ accepted: true }, { status: 202 });
}

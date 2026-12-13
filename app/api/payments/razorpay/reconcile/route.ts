import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { parentDatabase } from "@/lib/parent-registrations";
import type { PaymentAttempt } from "@/lib/payment-security";
import { fetchOrderPayments } from "@/lib/razorpay-provider";
import { reconcilePayment } from "@/lib/payment-settlement";
import { drainPaymentWebhooks } from "@/lib/payment-webhook-processing";

async function reconcile(request: Request) {
  const configured = process.env.CRON_SECRET ?? process.env.PAYMENT_RECONCILE_SECRET;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const configuredBytes = Buffer.from(configured ?? "");
  const suppliedBytes = Buffer.from(supplied);
  if (configuredBytes.length < 32 || suppliedBytes.length !== configuredBytes.length || !timingSafeEqual(suppliedBytes, configuredBytes)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const db = await parentDatabase();
  const webhooks = await drainPaymentWebhooks(db);
  const staleCreating = await db.collection<PaymentAttempt>("paymentAttempts").find({ state: "creating", providerOrderId: { $exists: false }, updatedAt: { $lt: new Date(Date.now() - 10 * 60_000) } }).limit(50).toArray();
  for (const attempt of staleCreating) {
    const session = db.client.startSession();
    try {
      await session.withTransaction(async () => {
        const changed = await db.collection<PaymentAttempt>("paymentAttempts").updateOne({ _id: attempt._id, state: "creating", providerOrderId: { $exists: false } }, { $set: { state: "failed", reviewReason: "order_creation_interrupted", updatedAt: new Date() }, $push: { history: { state: "failed", source: "reconciliation", at: new Date(), reason: "order_creation_interrupted" } } }, { session });
        if (changed.modifiedCount) await db.collection("registrations").updateMany({ _id: { $in: attempt.registrationIds }, activeAttemptId: attempt._id, status: "pending" }, { $unset: { activeAttemptId: "" } }, { session });
      });
    } finally { await session.endSession(); }
  }
  const pending = await db.collection("paymentAttempts").find({ state: { $in: ["pending", "failed", "review"] }, providerOrderId: { $type: "string" }, updatedAt: { $lt: new Date(Date.now() - 2 * 60_000) } }).sort({ lastReconciledAt: 1, updatedAt: 1 }).limit(35).toArray();
  const paid = await db.collection("paymentAttempts").find({ state: "paid", providerOrderId: { $type: "string" }, $or: [{ lastReconciledAt: { $exists: false } }, { lastReconciledAt: { $lt: new Date(Date.now() - 24 * 60 * 60_000) } }] }).sort({ lastReconciledAt: 1, updatedAt: 1 }).limit(15).toArray();
  let checked = 0;
  let errors = 0;
  for (const attempt of [...pending, ...paid]) {
    try {
      const payments = await fetchOrderPayments(attempt.providerOrderId);
      for (const payment of payments) if (["captured", "refunded"].includes(payment.status) || Number(payment.amount_refunded) > 0) await reconcilePayment(db, attempt.providerOrderId, payment.id, "reconciliation");
      await db.collection("paymentAttempts").updateOne({ _id: attempt._id }, { $set: { lastReconciledAt: new Date() } });
      checked++;
    } catch { errors++; }
  }
  return NextResponse.json({ checked, errors, webhooks, staleOrderCreationsReleased: staleCreating.length, remainingBatch: pending.length === 35 || paid.length === 15 || webhooks.checked === 20 }, { status: errors || webhooks.failed ? 503 : 200 });
}

export const GET = reconcile;
export const POST = reconcile;

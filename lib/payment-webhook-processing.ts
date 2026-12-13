import "server-only";
import type { Db } from "mongodb";
import type { PaymentAttempt } from "./payment-security";
import { reconcilePayment } from "./payment-settlement";
import { fetchProviderPayment } from "./razorpay-provider";

type StoredWebhook = {
  eventId: string;
  type: string;
  paymentId: string;
  orderId?: string;
  state: "queued" | "processing" | "processed" | "failed";
  updatedAt: Date;
};

export async function processPaymentWebhook(db: Db, eventId: string): Promise<boolean> {
  const events = db.collection<StoredWebhook>("razorpayWebhookEvents");
  const event = await events.findOneAndUpdate(
    {
      eventId,
      $or: [
        { state: { $in: ["queued", "failed"] } },
        { state: "processing", updatedAt: { $lt: new Date(Date.now() - 60_000) } },
      ],
    },
    { $set: { state: "processing", updatedAt: new Date() }, $inc: { attempts: 1 } },
    { returnDocument: "after" },
  );
  if (!event) return false;

  try {
    const orderId = event.orderId ?? (await fetchProviderPayment(event.paymentId)).order_id;
    const attempt = typeof orderId === "string"
      ? await db.collection<PaymentAttempt>("paymentAttempts").findOne({ providerOrderId: orderId })
      : null;

    if (attempt && typeof orderId === "string") {
      if (["payment.captured", "payment.refunded", "refund.processed"].includes(event.type)) {
        await reconcilePayment(db, orderId, event.paymentId, `webhook:${event.type}`);
      } else if (event.type === "payment.failed" || event.type === "payment.authorized") {
        await db.collection<PaymentAttempt>("paymentAttempts").updateOne(
          { _id: attempt._id, state: "pending" },
          { $set: { lastPaymentStatus: event.type === "payment.failed" ? "failed" : "pending", updatedAt: new Date() } },
        );
      } else if (event.type === "dispute.created") {
        await db.collection<PaymentAttempt>("paymentAttempts").updateOne(
          { _id: attempt._id, state: "paid", providerPaymentId: event.paymentId },
          { $set: { state: "review", reviewReason: "dispute", updatedAt: new Date() }, $push: { history: { state: "review", source: `webhook:${event.type}`, at: new Date() } } },
        );
      } else if (event.type === "dispute.lost") {
        await db.collection<PaymentAttempt>("paymentAttempts").updateOne(
          { _id: attempt._id, state: { $in: ["paid", "review"] }, providerPaymentId: event.paymentId },
          { $set: { state: "review", reviewReason: "dispute_lost", updatedAt: new Date() }, $push: { history: { state: "review", source: `webhook:${event.type}`, at: new Date() } } },
        );
      } else if (event.type === "dispute.won") {
        await db.collection<PaymentAttempt>("paymentAttempts").updateOne(
          { _id: attempt._id, state: "review", providerPaymentId: event.paymentId, reviewReason: { $in: ["dispute", "dispute_lost"] } },
          { $set: { reviewReason: "dispute_won_pending_review", updatedAt: new Date() } },
        );
      }
      // A refund request alone does not establish that a refund succeeded.
      // Processed refunds are reconciled above against Razorpay's payment API.
    }

    await events.updateOne({ eventId, state: "processing" }, { $set: { state: "processed", updatedAt: new Date(), outcome: attempt ? "handled" : "unmatched" } });
    return true;
  } catch (error) {
    await events.updateOne(
      { eventId, state: "processing" },
      { $set: { state: "failed", updatedAt: new Date(), errorType: error instanceof Error ? error.name : "UnknownError" } },
    );
    console.error("Razorpay webhook processing failed", { eventId, type: error instanceof Error ? error.name : "UnknownError" });
    return false;
  }
}

export async function drainPaymentWebhooks(db: Db, limit = 20): Promise<{ checked: number; failed: number }> {
  const due = await db.collection<StoredWebhook>("razorpayWebhookEvents").find({
    $or: [
      { state: { $in: ["queued", "failed"] } },
      { state: "processing", updatedAt: { $lt: new Date(Date.now() - 60_000) } },
    ],
  }).sort({ updatedAt: 1 }).limit(limit).toArray();
  let failed = 0;
  for (const event of due) if (!await processPaymentWebhook(db, event.eventId)) failed++;
  return { checked: due.length, failed };
}

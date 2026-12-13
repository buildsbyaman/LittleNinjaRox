import type { PaymentAttempt } from "./payment-security";
import { ObjectId, type Db } from "mongodb";
import { classifyProviderPayment, ensurePaymentIndexes, type ProviderPayment } from "./payment-security";
import { fetchProviderPayment } from "./razorpay-provider";

type Outcome = "paid" | "pending" | "review" | "refunded" | "failed";

export async function reconcilePayment(db: Db, orderId: string, paymentId: string, source: string): Promise<Outcome> {
  await ensurePaymentIndexes(db);
  const attempt = await db.collection<PaymentAttempt>("paymentAttempts").findOne({ providerOrderId: orderId });
  if (!attempt) return "review";
  const payment = await fetchProviderPayment(paymentId);
  if (attempt.providerPaymentId && attempt.providerPaymentId !== paymentId && payment.id === paymentId && payment.order_id === orderId) {
    await db.collection("paymentAnomalies").updateOne(
      { attemptId: attempt._id, paymentId },
      { $setOnInsert: { orderId, reason: "other_payment_on_order", createdAt: new Date() } },
      { upsert: true },
    );
    return "review";
  }
  const providerState = classifyProviderPayment(attempt as { providerOrderId: string; amountMinor: number; currency: string; providerPaymentId?: string }, payment);
  if (payment.id !== paymentId || providerState === "mismatch") {
    await db.collection<PaymentAttempt>("paymentAttempts").updateOne({ _id: attempt._id, state: { $nin: ["paid", "refunded"] } }, { $set: { state: "review", reviewReason: "provider_mismatch", updatedAt: new Date() }, $push: { history: { state: "review", source, at: new Date(), reason: "provider_mismatch" } } });
    return "review";
  }
  if (providerState === "refunded") {
    if (!attempt.providerPaymentId) {
      await db.collection("paymentAnomalies").updateOne(
        { attemptId: attempt._id, paymentId },
        { $setOnInsert: { orderId, reason: "unlinked_refund", createdAt: new Date() } },
        { upsert: true },
      );
      return "pending";
    }
    return applyRefund(db, attempt._id, payment, source);
  }
  if (providerState !== "paid") return "pending";
  if (attempt.state === "paid" && attempt.providerPaymentId === paymentId) return "paid";
  const session = db.client.startSession();
  let outcome: Outcome = "review";
  try {
    await session.withTransaction(async () => {
      const current = await db.collection<PaymentAttempt>("paymentAttempts").findOne({ _id: attempt._id }, { session });
      if (!current) throw new Error("Payment attempt missing");
      if (current.state === "paid" && current.providerPaymentId === paymentId) { outcome = "paid"; return; }
      if (current.state === "paid" && current.providerPaymentId !== paymentId) {
        await db.collection("paymentAnomalies").updateOne({ attemptId: current._id, paymentId }, { $setOnInsert: { orderId, reason: "second_captured_payment", createdAt: new Date() } }, { upsert: true, session });
        outcome = "review";
        return;
      }
      if (current.state === "refunded") { outcome = "refunded"; return; }
      if (!(["pending", "failed"].includes(current.state)) || (current.providerPaymentId && current.providerPaymentId !== paymentId)) { outcome = "review"; return; }
      const ids: ObjectId[] = current.registrationIds;
      const owned = await db.collection("registrations").find({ _id: { $in: ids }, parentUserId: current.parentUserId, eventId: current.eventId, activeAttemptId: current._id, status: "pending" }, { session }).toArray();
      if (owned.length !== ids.length || current.childIds.length !== ids.length || owned.some(reg => !current.childIds.some((id: ObjectId) => String(id) === String(reg.childId)))) {
        await db.collection<PaymentAttempt>("paymentAttempts").updateOne({ _id: current._id }, { $set: { state: "review", reviewReason: "stale_or_changed_registration", providerPaymentId: paymentId, updatedAt: new Date() }, $push: { history: { state: "review", source, at: new Date(), reason: "stale_or_changed_registration" } } }, { session });
        outcome = "review";
        return;
      }
      const now = new Date();
      const changed = await db.collection<PaymentAttempt>("paymentAttempts").updateOne({ _id: current._id, state: current.state }, { $set: { state: "paid", providerPaymentId: paymentId, settledAt: now, updatedAt: now }, $push: { history: { state: "paid", source, at: now } } }, { session });
      if (changed.modifiedCount !== 1) throw new Error("Concurrent settlement");
      const regs = await db.collection("registrations").updateMany({ _id: { $in: ids }, activeAttemptId: current._id, status: "pending" }, { $set: { status: "confirmed", updatedAt: now } }, { session });
      const payments = await db.collection("payments").updateMany({ attemptId: current._id, status: "pending" }, { $set: { status: "paid", paidAt: now, updatedAt: now } }, { session });
      if (regs.modifiedCount !== ids.length || payments.modifiedCount !== ids.length) throw new Error("Incomplete settlement");
      outcome = "paid";
    });
    return outcome;
  } finally { await session.endSession(); }
}

async function applyRefund(db: Db, attemptId: ObjectId, payment: ProviderPayment, source: string): Promise<Outcome> {
  const session = db.client.startSession();
  let outcome: Outcome = "review";
  try {
    await session.withTransaction(async () => {
      const attempt = await db.collection<PaymentAttempt>("paymentAttempts").findOne({ _id: attemptId }, { session });
      if (!attempt) throw new Error("Payment attempt missing");
      if (attempt.providerPaymentId && attempt.providerPaymentId !== payment.id) {
        await db.collection("paymentAnomalies").updateOne(
          { attemptId, paymentId: payment.id },
          { $setOnInsert: { orderId: attempt.providerOrderId, reason: "unrelated_refund", createdAt: new Date() } },
          { upsert: true, session },
        );
        outcome = "review";
        return;
      }
      const full = Number(payment.amount_refunded) >= attempt.amountMinor;
      if (attempt.state === "refunded" && full) { outcome = "refunded"; return; }
      const now = new Date();
      const state = full ? "refunded" : "review";
      await db.collection<PaymentAttempt>("paymentAttempts").updateOne({ _id: attemptId }, { $set: { state, providerPaymentId: payment.id, refundedAmountMinor: payment.amount_refunded, updatedAt: now, ...(full ? { refundedAt: now } : { reviewReason: "partial_refund" }) }, $push: { history: { state, source, at: now, reason: full ? "full_refund" : "partial_refund" } } }, { session });
      if (full) {
        await db.collection("registrations").updateMany({ _id: { $in: attempt.registrationIds }, activeAttemptId: attemptId, status: "confirmed" }, { $set: { status: "cancelled", updatedAt: now } }, { session });
        await db.collection("registrations").updateMany({ _id: { $in: attempt.registrationIds }, activeAttemptId: attemptId, status: "pending" }, { $unset: { activeAttemptId: "" }, $set: { updatedAt: now } }, { session });
        await db.collection("payments").updateMany({ attemptId }, { $set: { status: "refunded", updatedAt: now } }, { session });
      }
      outcome = state;
    });
    return outcome;
  } finally { await session.endSession(); }
}

export async function failPayment(db: Db, orderId: string, source: string): Promise<void> {
  const attempt = await db.collection<PaymentAttempt>("paymentAttempts").findOne({ providerOrderId: orderId, state: "pending" });
  if (!attempt) return;
  const session = db.client.startSession();
  try {
    await session.withTransaction(async () => {
      const now = new Date();
      const changed = await db.collection<PaymentAttempt>("paymentAttempts").updateOne({ _id: attempt._id, state: "pending" }, { $set: { state: "failed", updatedAt: now }, $push: { history: { state: "failed", source, at: now } } }, { session });
      if (changed.modifiedCount) await db.collection("registrations").updateMany({ _id: { $in: attempt.registrationIds }, activeAttemptId: attempt._id, status: "pending" }, { $unset: { activeAttemptId: "" } }, { session });
    });
  } finally { await session.endSession(); }
}

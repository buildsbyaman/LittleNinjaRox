import { createHmac, timingSafeEqual } from "node:crypto";
import type { Db, ObjectId } from "mongodb";
import { MAX_RAZORPAY_AMOUNT_MINOR, MIN_RAZORPAY_ORDER_AMOUNT_MINOR, parseEventFeeMinor } from "./event-fee.ts";

export const MAX_CHILDREN_PER_ORDER = 10;
export { MAX_RAZORPAY_AMOUNT_MINOR, MIN_RAZORPAY_ORDER_AMOUNT_MINOR };

export function validFeeMinor(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= MAX_RAZORPAY_AMOUNT_MINOR;
}

export function parseAdminFee(value: unknown): number | null {
  return parseEventFeeMinor(value);
}

export function validHmac(message: string | Buffer, signature: string, secret: string): boolean {
  if (!/^[a-fA-F0-9]{64}$/.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(message).digest();
  const received = Buffer.from(signature, "hex");
  return timingSafeEqual(expected, received);
}

let indexPromise: Promise<void> | undefined;
export async function ensurePaymentIndexes(db: Db): Promise<void> {
  indexPromise ??= Promise.all([
    db.collection("paymentAttempts").createIndex({ providerOrderId: 1 }, { unique: true, partialFilterExpression: { providerOrderId: { $type: "string" } } }),
    db.collection("paymentAttempts").createIndex({ providerPaymentId: 1 }, { unique: true, partialFilterExpression: { providerPaymentId: { $type: "string" } } }),
    db.collection("paymentAttempts").createIndex({ parentUserId: 1, state: 1, createdAt: -1 }),
    db.collection("paymentAttempts").createIndex({ state: 1, updatedAt: 1 }),
    db.collection("razorpayWebhookEvents").createIndex({ eventId: 1 }, { unique: true }),
    db.collection("razorpayWebhookEvents").createIndex({ state: 1, updatedAt: 1 }),
    db.collection("paymentAnomalies").createIndex({ attemptId: 1, paymentId: 1 }, { unique: true }),
  ]).then(() => undefined).catch(error => { indexPromise = undefined; throw error; });
  await indexPromise;
}

export type ProviderPayment = {
  id: string; order_id: string; amount: number; currency: string; status: string;
  captured?: boolean; amount_refunded?: number;
};

export type ProviderOrder = { id: string; amount: number; currency: string; status: string };

const DISPLAY_PAYMENT_STATES = new Set(["failed", "checkout_closed", "no_payment"]);

export function paymentDisplayState(attempt: Record<string, unknown> | null | undefined, fallback: string): string {
  const state = attempt?.state;
  const lastPaymentStatus = attempt?.lastPaymentStatus;
  if (state === "pending" && typeof lastPaymentStatus === "string" && DISPLAY_PAYMENT_STATES.has(lastPaymentStatus)) return lastPaymentStatus;
  return typeof state === "string" ? state : fallback;
}

export function observedOrderStatus(payments: ProviderPayment[], checkoutDismissed: boolean): "failed" | "pending" | "checkout_closed" | "no_payment" | null {
  if (payments.length > 0 && payments.every(payment => payment.status === "failed" || (payment.status === "refunded" && Number(payment.amount_refunded) >= payment.amount))) return "failed";
  if (payments.some(payment => payment.status === "authorized")) return "pending";
  if (payments.length === 0) return checkoutDismissed ? "checkout_closed" : "no_payment";
  return null;
}

export function classifyRetryOrder(
  expected: { providerOrderId: string; amountMinor: number; currency: string },
  order: ProviderOrder,
  payments: ProviderPayment[],
): "retry" | "mismatch" | "processing" | "review" {
  if (order.id !== expected.providerOrderId || order.amount !== expected.amountMinor || order.currency !== expected.currency) return "mismatch";
  if (payments.some(payment => payment.order_id !== expected.providerOrderId || payment.amount !== expected.amountMinor || payment.currency !== expected.currency)) return "mismatch";
  if (order.status === "paid" || payments.some(payment => ["captured", "authorized", "created"].includes(payment.status) || (Number(payment.amount_refunded) > 0 && Number(payment.amount_refunded) < payment.amount))) return "processing";
  if (!["created", "attempted"].includes(order.status) || payments.some(payment => payment.status !== "failed" && !(payment.status === "refunded" && Number(payment.amount_refunded) >= payment.amount))) return "review";
  return "retry";
}

export function classifyProviderPayment(attempt: { providerOrderId: string; amountMinor: number; currency: string; providerPaymentId?: string }, payment: ProviderPayment): "mismatch" | "pending" | "paid" | "refunded" {
  if (payment.order_id !== attempt.providerOrderId || payment.amount !== attempt.amountMinor || payment.currency !== attempt.currency) return "mismatch";
  if (attempt.providerPaymentId && payment.id !== attempt.providerPaymentId) return "mismatch";
  if (Number(payment.amount_refunded) > 0 || payment.status === "refunded") return "refunded";
  if (payment.status !== "captured" || payment.captured === false) return "pending";
  return "paid";
}

export type PaymentAttempt = {
  parentUserId: ObjectId;
  eventId: ObjectId;
  childIds: ObjectId[];
  registrationIds: ObjectId[];
  feeMinor: number;
  amountMinor: number;
  currency: string;
  state: string;
  providerOrderId?: string;
  providerPaymentId?: string;
  lastPaymentStatus?: "pending" | "failed" | "checkout_closed" | "no_payment";
  settledAt?: Date;
  refundedAt?: Date;
  refundedAmountMinor?: number;
  lastReconciledAt?: Date;
  reviewReason?: string;
  history: { state: string; source: string; at: Date; reason?: string }[];
  createdAt: Date;
  updatedAt: Date;
};

import { createHmac, timingSafeEqual } from "node:crypto";
import type { Db, ObjectId } from "mongodb";

export const MAX_CHILDREN_PER_ORDER = 10;
export const MAX_RAZORPAY_AMOUNT_MINOR = 500_000_000; // Operational cap: ₹50 lakh; lower per-account limits may apply.

export function validFeeMinor(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= MAX_RAZORPAY_AMOUNT_MINOR;
}

export function parseAdminFee(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const string = String(value).trim();
  const parts = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(string);
  if (!parts) return null;
  const minor = Number(parts[1]) * 100 + Number((parts[2] ?? "").padEnd(2, "0"));
  return validFeeMinor(minor) ? minor : null;
}

export async function boundedJson(request: Request, maxBytes = 8192): Promise<Record<string, unknown> | null> {
  const bytes = await boundedBody(request, maxBytes);
  if (!bytes) return null;
  try {
    const parsed: unknown = JSON.parse(bytes.toString("utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null;
  } catch { return null; }
}

export async function boundedBody(request: Request, maxBytes: number): Promise<Buffer | null> {
  if (Number(request.headers.get("content-length")) > maxBytes || !request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    return Buffer.concat(chunks, total);
  } finally { reader.releaseLock(); }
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
    db.collection("paymentAnomalies").createIndex({ attemptId: 1, paymentId: 1 }, { unique: true }),
    db.collection("apiRateLimits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("apiRateLimits").createIndex({ key: 1 }, { unique: true }),
  ]).then(() => undefined).catch(error => { indexPromise = undefined; throw error; });
  await indexPromise;
}

export async function limited(db: Db, scope: string, identity: string, max: number, windowSeconds: number): Promise<boolean> {
  await ensureRateLimitIndexes(db);
  const bucket = Math.floor(Date.now() / (windowSeconds * 1000));
  const key = `${scope}:${identity}:${bucket}`;
  try {
    const result = await db.collection("apiRateLimits").findOneAndUpdate(
      { key },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((bucket + 2) * windowSeconds * 1000) } },
      { upsert: true, returnDocument: "after" },
    );
    return Number(result?.count ?? 0) <= max;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) return false;
    throw error;
  }
}

let rateIndexes: Promise<void> | undefined;
async function ensureRateLimitIndexes(db: Db) {
  rateIndexes ??= Promise.all([
    db.collection("apiRateLimits").createIndex({ key: 1 }, { unique: true }),
    db.collection("apiRateLimits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]).then(() => undefined).catch(error => { rateIndexes = undefined; throw error; });
  await rateIndexes;
}

export function sameOriginMutation(request: Request): boolean {
  try {
    const target = new URL(request.url);
    const origin = request.headers.get("origin");
    if (origin) return new URL(origin).origin === target.origin;
    return ["same-origin", "none"].includes(request.headers.get("sec-fetch-site") ?? "");
  } catch { return false; }
}

export function providerCredentials(): string | null {
  const id = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  return id && secret ? `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}` : null;
}

export type ProviderPayment = {
  id: string; order_id: string; amount: number; currency: string; status: string;
  captured?: boolean; amount_refunded?: number;
};

export function classifyProviderPayment(attempt: { providerOrderId: string; amountMinor: number; currency: string }, payment: ProviderPayment): "mismatch" | "pending" | "paid" | "refunded" {
  if (payment.order_id !== attempt.providerOrderId || payment.amount !== attempt.amountMinor || payment.currency !== attempt.currency) return "mismatch";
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

export async function fetchProviderPayment(paymentId: string): Promise<ProviderPayment> {
  if (!/^pay_[A-Za-z0-9]{6,64}$/.test(paymentId)) throw new Error("Invalid payment identifier");
  const authorization = providerCredentials();
  if (!authorization) throw new Error("Payment provider is not configured");
  const response = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}`, {
    headers: { authorization }, cache: "no-store", signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Payment provider unavailable");
  return await response.json() as ProviderPayment;
}

export async function fetchOrderPayments(orderId: string): Promise<ProviderPayment[]> {
  if (!/^order_[A-Za-z0-9]{6,64}$/.test(orderId)) throw new Error("Invalid order identifier");
  const authorization = providerCredentials();
  if (!authorization) throw new Error("Payment provider is not configured");
  const response = await fetch(`https://api.razorpay.com/v1/orders/${orderId}/payments`, { headers: { authorization }, cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error("Payment provider unavailable");
  const data = await response.json() as { items?: ProviderPayment[] };
  return Array.isArray(data.items) ? data.items : [];
}

export async function fetchProviderOrder(orderId: string): Promise<{ id: string; amount: number; currency: string; status: string }> {
  if (!/^order_[A-Za-z0-9]{6,64}$/.test(orderId)) throw new Error("Invalid order identifier");
  const authorization = providerCredentials();
  if (!authorization) throw new Error("Payment provider is not configured");
  const response = await fetch(`https://api.razorpay.com/v1/orders/${orderId}`, { headers: { authorization }, cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error("Payment provider unavailable");
  return await response.json() as { id: string; amount: number; currency: string; status: string };
}

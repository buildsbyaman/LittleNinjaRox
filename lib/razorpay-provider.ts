import "server-only";
import type { ProviderOrder, ProviderPayment } from "./payment-security";

function credentials(): string | null {
  const id = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  return id && secret ? `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}` : null;
}

export function providerConfigured(): boolean {
  return credentials() !== null;
}

function authorization(): string {
  const value = credentials();
  if (!value) throw new Error("Payment provider is not configured");
  return value;
}

export async function fetchProviderPayment(paymentId: string): Promise<ProviderPayment> {
  if (!/^pay_[A-Za-z0-9]{6,64}$/.test(paymentId)) throw new Error("Invalid payment identifier");
  const response = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}`, {
    headers: { authorization: authorization() }, cache: "no-store", signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Payment provider unavailable");
  return await response.json() as ProviderPayment;
}

export async function fetchOrderPayments(orderId: string): Promise<ProviderPayment[]> {
  if (!/^order_[A-Za-z0-9]{6,64}$/.test(orderId)) throw new Error("Invalid order identifier");
  const response = await fetch(`https://api.razorpay.com/v1/orders/${orderId}/payments`, {
    headers: { authorization: authorization() }, cache: "no-store", signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Payment provider unavailable");
  const data = await response.json() as { items?: ProviderPayment[] };
  if (!Array.isArray(data.items)) throw new Error("Payment provider returned an invalid payment list");
  return data.items;
}

export async function fetchProviderOrder(orderId: string): Promise<ProviderOrder> {
  if (!/^order_[A-Za-z0-9]{6,64}$/.test(orderId)) throw new Error("Invalid order identifier");
  const response = await fetch(`https://api.razorpay.com/v1/orders/${orderId}`, {
    headers: { authorization: authorization() }, cache: "no-store", signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Payment provider unavailable");
  return await response.json() as ProviderOrder;
}

export async function createProviderOrder(attemptId: string, amountMinor: number): Promise<ProviderOrder> {
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { authorization: authorization(), "content-type": "application/json" },
    body: JSON.stringify({ amount: amountMinor, currency: "INR", receipt: `reg_${attemptId}`, notes: { attemptId } }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: { code?: string; description?: string; field?: string; source?: string; reason?: string } } | null;
    const detail = payload?.error;
    console.error("Razorpay order request rejected", {
      status: response.status,
      code: detail?.code ?? "unknown",
      field: detail?.field ?? null,
      source: detail?.source ?? null,
      reason: detail?.reason ?? null,
      description: detail?.description?.slice(0, 240) ?? null,
    });
    throw new Error(`Provider order request failed (${response.status}: ${detail?.code ?? "unknown"})`);
  }
  const order = await response.json() as ProviderOrder;
  if (!order.id || !/^order_[A-Za-z0-9]{6,64}$/.test(order.id) || order.amount !== amountMinor || order.currency !== "INR") throw new Error("Provider order mismatch");
  return order;
}

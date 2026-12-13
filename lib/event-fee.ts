export const MIN_RAZORPAY_ORDER_AMOUNT_MINOR = 100;
export const MAX_RAZORPAY_AMOUNT_MINOR = 500_000_000;

export function parseEventFeeMinor(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const string = String(value).trim();
  const parts = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(string);
  if (!parts) return null;
  const minor = Number(parts[1]) * 100 + Number((parts[2] ?? "").padEnd(2, "0"));
  const isWithinLimit = Number.isSafeInteger(minor) && minor >= 0 && minor <= MAX_RAZORPAY_AMOUNT_MINOR;
  return isWithinLimit && (minor === 0 || minor >= MIN_RAZORPAY_ORDER_AMOUNT_MINOR) ? minor : null;
}

export const SHIRT_SIZES = ["XS", "S", "M", "L", "XL"] as const;

export function plainShirtSize(value: string) {
  return value.replace(/\s*\([^)]*\)/g, "").trim();
}

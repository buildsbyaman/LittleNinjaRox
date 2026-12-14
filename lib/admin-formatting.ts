export function isCashProvider(provider: string): boolean {
  const value = provider.trim().toLowerCase();
  return value === "cash" || value === "offline" || value === "in-person";
}

export function paymentMethodLabel(provider: string): string {
  const clean = provider.trim();
  if (!clean || clean.toLowerCase() === "online") return "Online";
  return isCashProvider(clean) ? "Cash" : `Online (${clean})`;
}

export function displayAdminDate(value: unknown): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime())
    ? String(value)
    : new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

export function adminDateInput(value: string | null | undefined): string {
  return value ? value.slice(0, 10) : "";
}

export function formatPersonName(value: string | null | undefined, fallback = "—"): string {
  const trimmed = String(value ?? "").trim().replace(/\s+/g, " ");
  if (!trimmed) return fallback;
  return trimmed
    .split(" ")
    .map(word => word === word.toUpperCase() || word === word.toLowerCase()
      ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
      : word)
    .join(" ");
}

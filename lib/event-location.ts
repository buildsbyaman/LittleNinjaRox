const GOOGLE_MAPS_HOSTS = new Set(["google.com", "maps.app.goo.gl", "share.google", "goo.gl"]);

export function parseGoogleMapsUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase();
    const isGoogleMapsHost = GOOGLE_MAPS_HOSTS.has(host) || host.endsWith(".google.com");
    if (url.protocol !== "https:" || !isGoogleMapsHost || !url.pathname || url.pathname === "/") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function safeRefreshReturnTo(raw: string | null, requestUrl: string): string {
  const value = raw || "/";
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /[\u0000-\u001f\u007f]/.test(value)) return "/";
  try {
    const origin = new URL(requestUrl).origin;
    const target = new URL(value, origin);
    const allowed = target.pathname === "/" || target.pathname === "/dashboard" || target.pathname.startsWith("/dashboard/") || target.pathname === "/admin" || target.pathname.startsWith("/admin/");
    return target.origin === origin && allowed ? target.pathname + target.search + target.hash : "/";
  } catch { return "/"; }
}

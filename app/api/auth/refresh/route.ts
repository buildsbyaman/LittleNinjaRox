import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { REFRESH_COOKIE, refreshAuthCookies } from "@/lib/auth-session";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const returnTo = url.searchParams.get("returnTo") || "/";
  const safeReturn = returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/";
  const token = (await cookies()).get(REFRESH_COOKIE)?.value;
  const refreshed = await refreshAuthCookies(token).catch(() => null);
  if (!refreshed) return NextResponse.redirect(new URL("/", url));
  const response = NextResponse.redirect(new URL(safeReturn, url));
  for (const value of refreshed.cookies) response.headers.append("Set-Cookie", value);
  return response;
}

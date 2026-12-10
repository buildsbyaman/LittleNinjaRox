import { NextResponse } from "next/server";
import { clearAuthCookies, REFRESH_COOKIE, revokeRefreshToken } from "@/lib/auth-session";
import { cookies } from "next/headers";

export async function POST() {
  await revokeRefreshToken((await cookies()).get(REFRESH_COOKIE)?.value).catch(() => {});
  const response = NextResponse.json({ ok: true });
  for (const value of clearAuthCookies()) response.headers.append("Set-Cookie", value);
  return response;
}

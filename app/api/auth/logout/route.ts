import { NextResponse } from "next/server";
import { clearAuthCookies, REFRESH_COOKIE, revokeRefreshToken } from "@/lib/auth-session";
import { cookies } from "next/headers";
import { sameOriginMutation } from "@/lib/request-security";

export async function POST(request: Request) {
  if (!sameOriginMutation(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  try {
    await revokeRefreshToken((await cookies()).get(REFRESH_COOKIE)?.value);
  } catch {
    console.error("Logout could not revoke the refresh session");
    return NextResponse.json({ error: "Could not sign out. Please try again." }, { status: 503 });
  }
  const response = NextResponse.json({ ok: true });
  for (const value of clearAuthCookies()) response.headers.append("Set-Cookie", value);
  return response;
}

import { NextResponse } from "next/server";
import { clearAuthCookies, REFRESH_COOKIE, revokeRefreshToken } from "@/lib/auth-session";
import { cookies } from "next/headers";
import { sameOriginMutation } from "@/lib/payment-security";

export async function POST(request: Request) {
  if (!sameOriginMutation(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  await revokeRefreshToken((await cookies()).get(REFRESH_COOKIE)?.value).catch(() => {});
  const response = NextResponse.json({ ok: true });
  for (const value of clearAuthCookies()) response.headers.append("Set-Cookie", value);
  return response;
}

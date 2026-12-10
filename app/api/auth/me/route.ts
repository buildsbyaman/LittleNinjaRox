import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ACCESS_COOKIE, decodeAccessToken, REFRESH_COOKIE, refreshAuthCookies } from "@/lib/auth-session";

export async function GET() {
  const jar = await cookies();
  let user = decodeAccessToken(jar.get(ACCESS_COOKIE)?.value);
  if (!user) {
    const refreshed = await refreshAuthCookies(jar.get(REFRESH_COOKIE)?.value).catch(() => null);
    if (refreshed) {
      user = refreshed.user;
      const response = NextResponse.json({ user: { email: user.email, name: user.name, picture: user.picture } });
      for (const value of refreshed.cookies) response.headers.append("Set-Cookie", value);
      return response;
    }
  }
  return NextResponse.json({ user: user ? { email: user.email, name: user.name, picture: user.picture } : null });
}

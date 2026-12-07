import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { decodeSession, SESSION_COOKIE } from "@/lib/auth-session";

export async function GET() {
  const session = decodeSession((await cookies()).get(SESSION_COOKIE)?.value);
  return NextResponse.json({ user: session ? { email: session.email, name: session.name, picture: session.picture } : null });
}

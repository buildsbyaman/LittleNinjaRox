import { NextResponse } from "next/server";
import { clearSession } from "@/lib/auth-session";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.headers.append("Set-Cookie", clearSession());
  return response;
}

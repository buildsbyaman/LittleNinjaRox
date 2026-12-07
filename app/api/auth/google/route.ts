import { NextResponse } from "next/server";
import { createSession, verifyGoogleCredential } from "@/lib/auth-session";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { credential?: unknown };
    if (typeof body.credential !== "string" || !body.credential.trim()) {
      return NextResponse.json({ error: "A Google sign-in credential is required." }, { status: 400 });
    }

    const user = await verifyGoogleCredential(body.credential.trim());
    const response = NextResponse.json({
      user: { email: user.email, name: user.name, picture: user.picture },
    });
    response.headers.append("Set-Cookie", createSession(user));
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Google sign-in failed. Please try again.";
    const status = message.includes("not configured") ? 503 : 401;
    return NextResponse.json({ error: message }, { status });
  }
}

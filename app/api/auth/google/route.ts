import { NextResponse } from "next/server";
import { createAuthCookies, findOrCreateUser, verifyGoogleCredential } from "@/lib/auth-session";
import { isAdminEmail } from "@/lib/admin-auth";
import { createHash } from "node:crypto";
import { parentDatabase } from "@/lib/parent-registrations";
import { ensurePaymentIndexes } from "@/lib/payment-security";
import { boundedJson, limited, sameOriginMutation } from "@/lib/request-security";

export async function POST(request: Request) {
  if (!sameOriginMutation(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  try {
    const body = await boundedJson(request, 4096);
    if (typeof body?.credential !== "string" || !body.credential.trim()) {
      return NextResponse.json({ error: "A Google sign-in credential is required." }, { status: 400 });
    }

    const db = await parentDatabase();
    await ensurePaymentIndexes(db);
    const credentialHash = createHash("sha256").update(body.credential).digest("hex");
    if (!await limited(db, "google-credential", credentialHash, 5, 300) || !await limited(db, "google-global", "all", 500, 300)) return NextResponse.json({ error: "Too many sign-in attempts. Try again later." }, { status: 429 });

    const googleUser = await verifyGoogleCredential(body.credential.trim());
    const user = await findOrCreateUser(googleUser);
    const isAdmin = await isAdminEmail(user.email);
    const response = NextResponse.json({
      user: { email: user.email, name: user.name, picture: user.picture },
      isAdmin,
      redirectTo: isAdmin ? "/admin" : "/dashboard",
    });
    for (const value of await createAuthCookies(user)) response.headers.append("Set-Cookie", value);
    return response;
  } catch (error) {
    console.error("Google sign-in failed", { type: error instanceof Error ? error.name : "UnknownError" });
    const raw = error instanceof Error ? error.message : "";
    const isSafeAuthMessage =
      raw.includes("Google could not verify") ||
      raw.includes("not valid for LittleNinjaRox") ||
      raw.includes("verified email") ||
      raw.includes("valid account profile");
    const isConfigOrDb =
      !isSafeAuthMessage ||
      raw.includes("not configured") ||
      raw.includes("MONGODB_URI");
    const message = isSafeAuthMessage
      ? raw
      : isConfigOrDb
        ? "Sign-in is temporarily unavailable. Please try again shortly."
        : "Google sign-in failed. Please try again.";
    const status = isSafeAuthMessage ? 401 : 503;
    return NextResponse.json({ error: message }, { status });
  }
}

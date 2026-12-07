import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "little_ninja_rox_session";
const SESSION_LIFETIME_SECONDS = 60 * 60 * 24 * 14;

export type GoogleUser = {
  sub: string;
  email: string;
  name: string;
  picture?: string;
};

function sessionSecret() {
  const secret = process.env.AUTH_SESSION_SECRET;
  if (!secret) {
    throw new Error("AUTH_SESSION_SECRET must be set in production.");
  }
  return secret;
}

function sign(value: string) {
  return createHmac("sha256", sessionSecret()).update(value).digest("base64url");
}

function encode(value: GoogleUser & { exp: number }) {
  const payload = Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function decodeSession(value?: string): GoogleUser | null {
  if (!value) return null;
  const [payload, signature, extra] = value.split(".");
  if (!payload || !signature || extra) return null;

  const expected = Buffer.from(sign(payload));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as GoogleUser & { exp?: number };
    if (typeof decoded.exp !== "number" || decoded.exp < Date.now() / 1000) return null;
    if (!decoded.sub || !decoded.email || !decoded.name) return null;
    const { exp: _expiration, ...user } = decoded;
    return user;
  } catch {
    return null;
  }
}

export function createSession(user: GoogleUser) {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_LIFETIME_SECONDS;
  const value = encode({ ...user, exp: expiresAt });
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${value}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_LIFETIME_SECONDS}${secure}`;
}

export function clearSession() {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`;
}

export async function verifyGoogleCredential(credential: string): Promise<GoogleUser> {
  const audience = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (!audience) throw new Error("Google Sign-In is not configured. Add NEXT_PUBLIC_GOOGLE_CLIENT_ID.");

  const response = await fetch("https://oauth2.googleapis.com/tokeninfo", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ id_token: credential }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Google could not verify this sign-in. Please try again.");

  const claims = (await response.json()) as Record<string, unknown>;
  if (claims.aud !== audience) throw new Error("This Google sign-in is not valid for LittleNinjaRox.");
  if (claims.email_verified !== "true") throw new Error("Sign in with a Google account that has a verified email.");
  if (typeof claims.sub !== "string" || typeof claims.email !== "string") {
    throw new Error("Google did not return a valid account profile.");
  }

  return {
    sub: claims.sub,
    email: claims.email.trim().toLowerCase(),
    name: typeof claims.name === "string" ? claims.name : claims.email.split("@")[0],
    picture: typeof claims.picture === "string" ? claims.picture : undefined,
  };
}


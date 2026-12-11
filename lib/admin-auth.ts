import { cookies } from "next/headers";
import { ACCESS_COOKIE, decodeAccessToken, type AuthUser } from "@/lib/auth-session";
import { parentDatabase } from "@/lib/parent-registrations";
import { limited, sameOriginMutation } from "@/lib/payment-security";

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export async function isAdminEmail(email: string): Promise<boolean> {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  const db = await parentDatabase();
  const admin = await db.collection("admins").findOne(
    { email: normalized, active: { $ne: false } },
    { projection: { _id: 1 } },
  );
  return Boolean(admin);
}

export async function getAuthenticatedAdmin(request?: Request): Promise<
  | { ok: true; user: AuthUser }
  | { ok: false; status: 401 | 403 | 429; error: string }
> {
  if (request && !sameOriginMutation(request)) return { ok: false, status: 403, error: "Invalid request origin." };
  const jar = await cookies();
  const user = decodeAccessToken(jar.get(ACCESS_COOKIE)?.value);
  if (!user) {
    return { ok: false, status: 401, error: "Your sign-in expired. Please sign in again." };
  }
  const allowed = await isAdminEmail(user.email);
  if (!allowed) {
    return { ok: false, status: 403, error: "Admin access is required." };
  }
  if (request && !await limited(await parentDatabase(), "admin-mutation", user.userId, 300, 3600)) return { ok: false, status: 429, error: "Too many admin changes. Try later." };
  return { ok: true, user };
}

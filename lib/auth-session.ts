import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { MongoClient, ObjectId } from "mongodb";
import { limited } from "./payment-security";
import { shouldRevokeRefreshFamily } from "./refresh-reuse";

export const ACCESS_COOKIE = "little_ninja_rox_access";
export const REFRESH_COOKIE = "little_ninja_rox_refresh";
const ACCESS_SECONDS = 15 * 60;
const REFRESH_SECONDS = 60 * 60 * 24 * 14;
const ISSUER = "littleninjarox.in";
const AUDIENCE = "littleninjarox-parent-portal";

export type GoogleUser = { sub: string; email: string; name: string; picture?: string };
export type AuthUser = GoogleUser & { userId: string };
type Claims = { sub: string; email: string; name: string; picture?: string; iss: string; aud: string; iat: number; exp: number; jti: string; typ: "access" | "refresh" };
let clientPromise: Promise<MongoClient> | undefined;
let refreshIndexesPromise: Promise<void> | undefined;

function secret(name: "JWT_ACCESS_SECRET" | "JWT_REFRESH_SECRET") {
  const value = process.env[name];
  if (!value || value.length < 32) throw new Error(`${name} must be set to a random value of at least 32 characters.`);
  return value;
}
function b64(value: string | Buffer) { return Buffer.from(value).toString("base64url"); }
function sign(input: string, key: string) { return createHmac("sha256", key).update(input).digest("base64url"); }
function makeJwt(claims: Claims, key: string) {
  const head = b64(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64(JSON.stringify(claims));
  const content = `${head}.${body}`;
  return `${content}.${sign(content, key)}`;
}
function verifyJwt(token: string | undefined, keyName: "JWT_ACCESS_SECRET" | "JWT_REFRESH_SECRET", type: Claims["typ"]): Claims | null {
  if (!token) return null;
  const [head, body, sig, extra] = token.split(".");
  if (!head || !body || !sig || extra) return null;
  try {
    const expected = Buffer.from(sign(`${head}.${body}`, secret(keyName)));
    const received = Buffer.from(sig);
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
    const header = JSON.parse(Buffer.from(head, "base64url").toString()) as { alg?: string; typ?: string };
    const claims = JSON.parse(Buffer.from(body, "base64url").toString()) as Claims;
    if (header.alg !== "HS256" || header.typ !== "JWT" || claims.typ !== type || claims.iss !== ISSUER || claims.aud !== AUDIENCE || claims.exp <= Math.floor(Date.now()/1000) || !claims.sub || !claims.jti) return null;
    return claims;
  } catch { return null; }
}
function createClaims(user: AuthUser, type: Claims["typ"], seconds: number): Claims {
  const iat = Math.floor(Date.now()/1000);
  return { sub: user.userId, email: user.email, name: user.name, picture: user.picture, iss: ISSUER, aud: AUDIENCE, iat, exp: iat + seconds, jti: randomUUID(), typ: type };
}
function cookie(name: string, value: string, maxAge: number) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${value}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}
export function clearAuthCookies() {
  return [cookie(ACCESS_COOKIE, "", 0), cookie(REFRESH_COOKIE, "", 0)];
}
export function decodeAccessToken(token?: string): AuthUser | null {
  const claims = verifyJwt(token, "JWT_ACCESS_SECRET", "access");
  return claims ? { userId: claims.sub, sub: claims.sub, email: claims.email, name: claims.name, picture: claims.picture } : null;
}
export function accessCookie(user: AuthUser) {
  return cookie(ACCESS_COOKIE, makeJwt(createClaims(user, "access", ACCESS_SECONDS), secret("JWT_ACCESS_SECRET")), ACCESS_SECONDS);
}
function tokenHash(jti: string) { return createHash("sha256").update(jti).digest("hex"); }
async function db() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is required.");
  clientPromise ??= new MongoClient(uri, { maxPoolSize: 5 }).connect().catch(error => { clientPromise = undefined; throw error; });
  return (await clientPromise).db();
}
async function ensureRefreshIndexes(database: Awaited<ReturnType<typeof db>>) {
  refreshIndexesPromise ??= Promise.all([
    database.collection("refreshTokens").createIndex({ tokenHash: 1 }, { unique: true, name: "refresh_token_hash_unique" }),
    database.collection("refreshTokens").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: "refresh_token_expiry" }),
    database.collection("refreshTokens").createIndex({ familyId: 1, revokedAt: 1 }, { name: "refresh_token_family_revocation" }),
  ]).then(() => undefined).catch(error => { refreshIndexesPromise = undefined; throw error; });
  await refreshIndexesPromise;
}
async function issueRefresh(user: AuthUser, familyId = randomUUID()) {
  const claims = createClaims(user, "refresh", REFRESH_SECONDS);
  const token = makeJwt(claims, secret("JWT_REFRESH_SECRET"));
  const expiresAt = new Date(claims.exp * 1000);
  const database = await db();
  await ensureRefreshIndexes(database);
  await database.collection("refreshTokens").insertOne({ userId: new ObjectId(user.userId), tokenHash: tokenHash(claims.jti), familyId, expiresAt, revokedAt: null, replacedByTokenId: null, createdAt: new Date() });
  return cookie(REFRESH_COOKIE, token, REFRESH_SECONDS);
}
export async function createAuthCookies(user: AuthUser) {
  return [accessCookie(user), await issueRefresh(user)];
}
export async function refreshAuthCookies(token?: string) {
  const claims = verifyJwt(token, "JWT_REFRESH_SECRET", "refresh");
  if (!claims) return null;
  const database = await db();
  await ensureRefreshIndexes(database);
  const hash = tokenHash(claims.jti);
  if (!await limited(database, "refresh", hash, 30, 3600)) return null;
  const stored = await database.collection("refreshTokens").findOne({ tokenHash: hash, expiresAt: { $gt: new Date() } });
  if (!stored) return null;
  if (stored.revokedAt) {
    if (shouldRevokeRefreshFamily(new Date(stored.revokedAt))) {
      await database.collection("refreshTokens").updateMany({ familyId: stored.familyId, revokedAt: null }, { $set: { revokedAt: new Date() } });
      console.warn("Refresh token family revoked after consumed-token reuse");
    }
    return null;
  }
  const userId = ObjectId.isValid(String(stored.userId)) ? new ObjectId(String(stored.userId)) : null;
  if (!userId) return null;
  const session = database.client.startSession();
  const output: { value: { user: AuthUser; cookies: string[] } | null } = { value: null };
  try {
    await session.withTransaction(async () => {
      const userDoc = await database.collection("users").findOne({ _id: userId }, { session });
      if (!userDoc) return;
      const user: AuthUser = { userId: String(userDoc._id), sub: String(userDoc.googleId ?? userDoc._id), email: String(userDoc.email), name: String(userDoc.name ?? "Parent"), picture: typeof userDoc.picture === "string" ? userDoc.picture : undefined };
      const newClaims = createClaims(user, "refresh", REFRESH_SECONDS);
      const nextToken = makeJwt(newClaims, secret("JWT_REFRESH_SECRET"));
      const nextHash = tokenHash(newClaims.jti);
      const revoked = await database.collection("refreshTokens").updateOne({ _id: stored._id, revokedAt: null }, { $set: { revokedAt: new Date(), replacedByTokenId: nextHash } }, { session });
      if (!revoked.modifiedCount) return;
      await database.collection("refreshTokens").insertOne({ userId, tokenHash: nextHash, familyId: stored.familyId, expiresAt: new Date(newClaims.exp*1000), revokedAt: null, replacedByTokenId: null, createdAt: new Date() }, { session });
      output.value = { user, cookies: [accessCookie(user), cookie(REFRESH_COOKIE, nextToken, REFRESH_SECONDS)] };
    });
  } catch { return null; } finally { await session.endSession(); }
  return output.value;
}
export async function revokeRefreshToken(token?: string) {
  const claims = verifyJwt(token, "JWT_REFRESH_SECRET", "refresh");
  if (!claims) return;
  await (await db()).collection("refreshTokens").updateOne({ tokenHash: tokenHash(claims.jti), revokedAt: null }, { $set: { revokedAt: new Date() } });
}
export async function verifyGoogleCredential(credential: string): Promise<GoogleUser> {
  const audience = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (!audience) throw new Error("Google Sign-In is not configured. Add NEXT_PUBLIC_GOOGLE_CLIENT_ID.");
  const response = await fetch("https://oauth2.googleapis.com/tokeninfo", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ id_token: credential }), cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error("Google could not verify this sign-in. Please try again.");
  const claims = await response.json() as Record<string, unknown>;
  if (claims.aud !== audience) throw new Error("This Google sign-in is not valid for LittleNinjaRox.");
  if (claims.email_verified !== "true") throw new Error("Sign in with a Google account that has a verified email.");
  if (typeof claims.sub !== "string" || typeof claims.email !== "string") throw new Error("Google did not return a valid account profile.");
  return { sub: claims.sub, email: claims.email.trim().toLowerCase(), name: typeof claims.name === "string" ? claims.name : claims.email.split("@")[0], picture: typeof claims.picture === "string" ? claims.picture : undefined };
}
export async function findOrCreateUser(google: GoogleUser): Promise<AuthUser> {
  const database = await db();
  const users = database.collection("users");
  let value = await users.findOne({ googleId: google.sub });
  if (!value) {
    value = await users.findOne({ email: google.email, googleId: { $exists: false } });
    if (value) {
      await users.updateOne({ _id: value._id, googleId: { $exists: false } }, { $set: { googleId: google.sub, email: google.email, name: google.name, picture: google.picture ?? "", updatedAt: new Date() } });
      value = await users.findOne({ _id: value._id });
    }
  }
  if (!value) {
    try {
      await users.insertOne({ googleId: google.sub, email: google.email, name: google.name, picture: google.picture ?? "", createdAt: new Date(), updatedAt: new Date() });
      value = await users.findOne({ googleId: google.sub });
    } catch (error) {
      if (!(error && typeof error === "object" && "code" in error && error.code === 11000)) throw error;
      value = await users.findOne({ googleId: google.sub });
    }
  } else {
    await users.updateOne({ _id: value._id }, { $set: { email: google.email, name: google.name, picture: google.picture ?? "", updatedAt: new Date() } });
    value = await users.findOne({ _id: value._id });
  }
  if (!value?._id) throw new Error("Could not create the parent account.");
  return { userId: String(value._id), sub: google.sub, email: google.email, name: google.name, picture: google.picture };
}

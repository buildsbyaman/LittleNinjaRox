import "server-only";
import type { Db } from "mongodb";

export async function boundedJson(request: Request, maxBytes = 8192): Promise<Record<string, unknown> | null> {
  const bytes = await boundedBody(request, maxBytes);
  if (!bytes) return null;
  try {
    const parsed: unknown = JSON.parse(bytes.toString("utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null;
  } catch { return null; }
}

export async function boundedBody(request: Request, maxBytes: number): Promise<Buffer | null> {
  if (Number(request.headers.get("content-length")) > maxBytes || !request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    return Buffer.concat(chunks, total);
  } finally { reader.releaseLock(); }
}

let rateIndexes: Promise<void> | undefined;
async function ensureRateLimitIndexes(db: Db) {
  rateIndexes ??= Promise.all([
    db.collection("apiRateLimits").createIndex({ key: 1 }, { unique: true }),
    db.collection("apiRateLimits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]).then(() => undefined).catch(error => { rateIndexes = undefined; throw error; });
  await rateIndexes;
}

export async function limited(db: Db, scope: string, identity: string, max: number, windowSeconds: number): Promise<boolean> {
  await ensureRateLimitIndexes(db);
  const bucket = Math.floor(Date.now() / (windowSeconds * 1000));
  const key = `${scope}:${identity}:${bucket}`;
  try {
    const result = await db.collection("apiRateLimits").findOneAndUpdate(
      { key },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((bucket + 2) * windowSeconds * 1000) } },
      { upsert: true, returnDocument: "after" },
    );
    return Number(result?.count ?? 0) <= max;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) return false;
    throw error;
  }
}

export function sameOriginMutation(request: Request): boolean {
  try {
    const target = new URL(request.url);
    const origin = request.headers.get("origin");
    if (origin) {
      const requestOrigin = new URL(origin).origin;
      if (requestOrigin === target.origin) return true;

      const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
      const host = forwardedHost || request.headers.get("host")?.split(",")[0]?.trim();
      if (!host) return false;

      const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
      const proto = forwardedProto || target.protocol.replace(/:$/, "");
      return requestOrigin === new URL(`${proto}://${host}`).origin;
    }
    return ["same-origin", "none"].includes(request.headers.get("sec-fetch-site") ?? "");
  } catch { return false; }
}

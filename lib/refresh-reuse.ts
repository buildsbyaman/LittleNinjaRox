export function shouldRevokeRefreshFamily(revokedAt: Date | null | undefined, now = Date.now(), graceMs = 5000): boolean {
  return revokedAt instanceof Date && Number.isFinite(revokedAt.getTime()) && now - revokedAt.getTime() > graceMs;
}

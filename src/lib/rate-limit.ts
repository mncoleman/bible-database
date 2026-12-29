import "server-only";

// In-memory sliding window. Only one copy of the app gets visitors
// at a time, so this is enough; a deploy only resets the counters.
const hits = new Map<string, number[]>();

export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v[v.length - 1] < now - 86400_000) hits.delete(k);
  }
  const recent = (hits.get(key) ?? []).filter((t) => t > now - windowMs);
  if (recent.length >= max) return false;
  hits.set(key, [...recent, now]);
  return true;
}

/** Caddy appends the address it saw, so only the last entry can be trusted. */
export const clientIp = (request: Request) =>
  request.headers.get("x-forwarded-for")?.split(",").pop()?.trim() || "unknown";

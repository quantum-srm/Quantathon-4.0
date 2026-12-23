/**
 * A small in-memory sliding-window limiter. It is per server instance, so it is a brake on
 * runaway loops and casual abuse, not a guarantee: the club's main site holds the real limits.
 * Refused attempts are not counted, so a blocked visitor is let back in when the window passes.
 */
export function createLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>();

  return {
    /** True when this attempt is allowed. */
    hit(key: string, now: number = Date.now()): boolean {
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return false;
      }
      recent.push(now);
      hits.set(key, recent);
      // Keep the map from growing without bound on a long-lived instance.
      if (hits.size > 5000) {
        for (const [k, v] of hits) if (v.every((t) => now - t >= windowMs)) hits.delete(k);
      }
      return true;
    },
  };
}

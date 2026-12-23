import type { RegisterConfig } from "./register";

/** Server-only settings. Null when the site is not set up, so callers fail closed. */
export function loadConfig(env: Record<string, string | undefined> = process.env): RegisterConfig | null {
  const apiBase = env.QUANTUM_API_BASE?.trim();
  const key = env.EVENT_API_KEY?.trim();
  if (!apiBase || !key || !key.startsWith("sqev_")) return null;
  return {
    apiBase,
    key,
    slug: env.EVENT_SLUG?.trim() || "quantathon-4-0",
    turnstileSecret: env.TURNSTILE_SECRET_KEY?.trim() || undefined,
  };
}

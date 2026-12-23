import { loadConfig } from "./config";
import { parseState, type EventState } from "./state";

/**
 * The event as the club's main site sees it right now, cached for half a minute so a busy page
 * does not hit the main site on every visit. Null when the site is not set up or unreachable.
 */
export async function getEventState(): Promise<EventState | null> {
  const config = loadConfig();
  if (!config) return null;
  try {
    const res = await fetch(`${config.apiBase.replace(/\/+$/, "")}/api/events/${encodeURIComponent(config.slug)}/external`, {
      headers: { authorization: `Bearer ${config.key}` },
      cache: "force-cache",
      next: { revalidate: 30 },
    });
    if (!res.ok) return null;
    return parseState(await res.json());
  } catch {
    return null;
  }
}

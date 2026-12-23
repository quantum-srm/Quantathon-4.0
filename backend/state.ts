export type EventState = {
  title: string;
  startsAt: string;
  endsAt: string | null;
  venue: string | null;
  /** Where the main site serves the event's uploaded brochure and poster, when it has them. */
  brochureUrl: string | null;
  posterUrl: string | null;
  /** Whether the poster can be shown as a picture ("image") or only linked ("pdf"). */
  posterType: "image" | "pdf" | null;
  registrationOpensAt: string | null;
  registrationClosesAt: string | null;
  open: boolean;
  reason: string | null;
  teamSize: { min: number; max: number };
  spotsLeft: number | null;
  waitlist: boolean;
};

/** Reads the main site's answer, trusting nothing: any missing piece means "unknown", not a guess. */
export function parseState(body: unknown): EventState | null {
  const b = body as Record<string, unknown> | null;
  if (!b || b.ok !== true) return null;
  const size = b.teamSize as { min?: unknown; max?: unknown } | undefined;
  const min = typeof size?.min === "number" ? size.min : 1;
  const max = typeof size?.max === "number" ? size.max : null;
  if (typeof b.title !== "string" || typeof b.startsAt !== "string" || typeof b.open !== "boolean" || max === null) return null;
  const str = (v: unknown) => (typeof v === "string" ? v : null);
  const link = (v: unknown) => (typeof v === "string" && /^https?:\/\/[^\s]+$/i.test(v) ? v : null);
  return {
    title: b.title,
    startsAt: b.startsAt,
    endsAt: str(b.endsAt),
    venue: str(b.venue),
    brochureUrl: link(b.brochureUrl),
    posterUrl: link(b.posterUrl),
    posterType: b.posterType === "image" || b.posterType === "pdf" ? b.posterType : null,
    registrationOpensAt: str(b.registrationOpensAt),
    registrationClosesAt: str(b.registrationClosesAt),
    open: b.open,
    reason: str(b.reason),
    teamSize: { min: Math.max(1, min), max: Math.max(min, max) },
    spotsLeft: typeof b.spotsLeft === "number" ? b.spotsLeft : null,
    waitlist: b.waitlist === true,
  };
}

/**
 * Names of the few actions worth counting. Only the name is ever sent: never a team name,
 * a person, an email or anything typed into the form.
 */
export type Action = "register_click" | "brochure_click" | "club_click" | "team_registered" | "team_waitlisted";

/** Counts an action in Google Analytics. Does nothing off the live site, where Analytics is not loaded. */
export function countAction(name: Action): void {
  const { dataLayer } = window as unknown as { dataLayer?: unknown[] };
  if (!dataLayer) return;
  // Google only recognises the `arguments` object here, not an array.
  const gtag: (...args: unknown[]) => void = function () {
    dataLayer.push(arguments);
  };
  gtag("event", name);
}

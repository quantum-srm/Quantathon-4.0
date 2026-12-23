const ZONE = "Asia/Kolkata";

const day = new Intl.DateTimeFormat("en-IN", { timeZone: ZONE, day: "numeric", month: "long", year: "numeric" });
const dayShort = new Intl.DateTimeFormat("en-IN", { timeZone: ZONE, day: "numeric", month: "short" });
const time = new Intl.DateTimeFormat("en-IN", { timeZone: ZONE, hour: "numeric", minute: "2-digit", hour12: true });

/** "17 March 2027" in India time. */
export const formatDay = (iso: string) => day.format(new Date(iso));

/** "7 Mar" in India time. */
export const formatDayShort = (iso: string) => dayShort.format(new Date(iso));

/** "3:30 am" in India time. */
export const formatTime = (iso: string) => time.format(new Date(iso)).replace(/\s?(AM|PM)/i, (_, ap: string) => ` ${ap.toLowerCase()}`);

/**
 * When the event runs, in India time: one day reads "17 March 2027, 3:30 am to 11:57 pm IST";
 * several days read "17 March 2027, 3:30 am to 19 March 2027, 6:00 pm IST".
 */
export function formatRange(startsAt: string, endsAt: string | null): string {
  if (!endsAt) return `${formatDay(startsAt)}, ${formatTime(startsAt)} IST`;
  if (formatDay(startsAt) === formatDay(endsAt)) {
    return `${formatDay(startsAt)}, ${formatTime(startsAt)} to ${formatTime(endsAt)} IST`;
  }
  return `${formatDay(startsAt)}, ${formatTime(startsAt)} to ${formatDay(endsAt)}, ${formatTime(endsAt)} IST`;
}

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

const monthYear = new Intl.DateTimeFormat("en-IN", { timeZone: ZONE, month: "long", year: "numeric" });
const dayNum = new Intl.DateTimeFormat("en-IN", { timeZone: ZONE, day: "numeric" });
const monthOnly = new Intl.DateTimeFormat("en-IN", { timeZone: ZONE, month: "long" });

/** The dates an event covers, with no clock times: "17–18 March 2027". */
export function formatSpan(startsAt: string, endsAt: string | null): string {
  if (!endsAt || formatDay(startsAt) === formatDay(endsAt)) return formatDay(startsAt);
  const a = new Date(startsAt);
  const b = new Date(endsAt);
  if (monthYear.format(a) === monthYear.format(b)) return `${dayNum.format(a)}–${dayNum.format(b)} ${monthYear.format(a)}`;
  const sameYear = monthYear.format(a).slice(-4) === monthYear.format(b).slice(-4);
  const left = sameYear ? `${dayNum.format(a)} ${monthOnly.format(a)}` : formatDay(startsAt);
  return `${left} – ${formatDay(endsAt)}`;
}

/** "Day 1 · 17 Mar" becomes its parts, so the date can be set large. Null for any other label. */
export function splitDayLabel(text: string): { label: string; num: string; month: string } | null {
  const m = /^(.+?)\s·\s(\d{1,2})\s([A-Za-z]{3,9})$/.exec(text.trim());
  return m ? { label: m[1], num: m[2], month: m[3] } : null;
}

const weekday = new Intl.DateTimeFormat("en-IN", { timeZone: ZONE, weekday: "long" });
const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" });

/** The weekdays an event covers, in India time: "Wednesday and Thursday", "Wednesday to Friday". */
export function formatWeekdays(startsAt: string, endsAt: string | null): string {
  const a = new Date(startsAt);
  if (!endsAt || dayKey.format(a) === dayKey.format(new Date(endsAt))) return weekday.format(a);
  const b = new Date(endsAt);
  const days = Math.round((Date.parse(dayKey.format(b)) - Date.parse(dayKey.format(a))) / 86_400_000);
  return days === 1 ? `${weekday.format(a)} and ${weekday.format(b)}` : `${weekday.format(a)} to ${weekday.format(b)}`;
}

/** A link that opens Google Calendar with a half-hour reminder filled in. The visitor chooses whether to save it. */
export function calendarLink(text: string, iso: string, details: string): string {
  const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const from = Date.parse(iso);
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text, dates: `${stamp(from)}/${stamp(from + 1_800_000)}`, details })}`;
}

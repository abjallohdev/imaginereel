/** Calendar maths. Everything is GMT, which is Sierra Leone's local time. */
export const DAY = 24 * 60 * 60 * 1000;

export const isoDay = (date: Date) => date.toISOString().slice(0, 10);
export const parseDay = (value: string | undefined) =>
  value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
    ? new Date(`${value}T00:00:00Z`)
    : null;

export const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY);
export const startOfWeek = (date: Date) => addDays(date, -((date.getUTCDay() + 6) % 7));

/** The weeks (Monday first) that cover a month. */
export function monthGrid(year: number, month: number) {
  const first = new Date(Date.UTC(year, month, 1));
  const last = new Date(Date.UTC(year, month + 1, 0));
  const start = startOfWeek(first);
  const end = addDays(startOfWeek(last), 7);
  const days: Date[] = [];
  for (let d = start; d < end; d = addDays(d, 1)) days.push(d);
  return { days, start, end };
}

/** Does [starts, ends) touch the given day? Ending exactly at midnight doesn't count. */
export const onDay = (starts: string, ends: string, day: Date) =>
  Date.parse(starts) < day.getTime() + DAY && Date.parse(ends) > day.getTime();

const fmt = (options: Intl.DateTimeFormatOptions) => (value: Date | string) =>
  new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(new Date(value));

export const monthName = fmt({ month: "long", year: "numeric" });
export const dayName = fmt({ weekday: "long", day: "numeric", month: "long" });
export const shortDay = fmt({ weekday: "short", day: "numeric" });
export const dayMonth = fmt({ day: "numeric", month: "short", year: "numeric" });
export const clock = fmt({ hour: "2-digit", minute: "2-digit" });

/** "09:00 – 12:00", with dates when it runs over more than one day. */
export function span(starts: string, ends: string) {
  const sameDay = starts.slice(0, 10) === new Date(Date.parse(ends) - 1).toISOString().slice(0, 10);
  return sameDay
    ? `${clock(starts)} – ${clock(ends)}`
    : `${dayMonth(starts)} ${clock(starts)} – ${dayMonth(ends)} ${clock(ends)}`;
}

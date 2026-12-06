/**
 * Auction date-time picker rules (docs/WEB-W5.md D30; boards W5 picker-states / picker-desktop, ported from the app's
 * J10 / J11 / J13 dialogs in AuctionSettingsScreen.kt). Browser time zone throughout, like the app's phone zone.
 */

export type Day = { y: number; m: number; d: number }; // m: 0-11

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_SHORT = MONTHS.map((m) => m.slice(0, 3));

/** The app's default time when none is set yet (J11: 7:00 pm). */
export const DEFAULT_HOUR = 19;

export const dayOf = (date: Date): Day => ({ y: date.getFullYear(), m: date.getMonth(), d: date.getDate() });
export const sameDay = (a: Day | null, b: Day | null) => !!a && !!b && a.y === b.y && a.m === b.m && a.d === b.d;
const key = (x: Day) => x.y * 10000 + x.m * 100 + x.d;
export const beforeDay = (a: Day, b: Day) => key(a) < key(b);

/** Sunday-first month grid as M3 draws it: leading blanks, then 1..n. */
export function monthGrid(y: number, m: number): (number | null)[] {
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  return [...Array<null>(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
}

export function addMonths(y: number, m: number, delta: number): { y: number; m: number } {
  const t = y * 12 + m + delta;
  return { y: Math.floor(t / 12), m: ((t % 12) + 12) % 12 };
}

/** Move by days (arrow keys); stays a real calendar day. */
export function addDays(x: Day, delta: number): Day {
  return dayOf(new Date(x.y, x.m, x.d + delta));
}

/** J10 headline: "Sat, 9 Jan"; J13: "Pick a date" until a day is picked. */
export function headline(x: Day | null): string {
  if (!x) return "Pick a date";
  return `${WEEKDAY_NAMES[new Date(x.y, x.m, x.d).getDay()]}, ${x.d} ${MONTH_SHORT[x.m]}`;
}

/** J11 title: "Auction time · 9 Jan 2027". */
export const timeTitle = (x: Day) => `Auction time · ${x.d} ${MONTH_SHORT[x.m]} ${x.y}`;

export const dayLabel = (x: Day) => `${x.d} ${MONTHS[x.m]} ${x.y}`;

/** 12- or 24-hour as the browser's locale says (the app follows the phone setting). */
export function uses24Hour(locale?: string): boolean {
  try {
    const cycle = new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions().hourCycle;
    return cycle === "h23" || cycle === "h24";
  } catch {
    return false;
  }
}

/** Dial numbers for a mode, clockwise from the top: hours 12,1..11 / 00,1..11 (+ inner 12..23) / minutes 00,05..55. */
export function dialNumbers(mode: "hour" | "minute", h24: boolean): { value: number; label: string; inner: boolean }[] {
  if (mode === "minute") return Array.from({ length: 12 }, (_, i) => ({ value: i * 5, label: String(i * 5).padStart(2, "0"), inner: false }));
  if (!h24) return Array.from({ length: 12 }, (_, i) => ({ value: i === 0 ? 12 : i, label: String(i === 0 ? 12 : i), inner: false }));
  const outer = Array.from({ length: 12 }, (_, i) => ({ value: i, label: String(i).padStart(2, "0"), inner: false }));
  const inner = Array.from({ length: 12 }, (_, i) => ({ value: i + 12, label: String(i + 12), inner: true }));
  return [...outer, ...inner];
}

/**
 * The value under a point on the dial (x, y from the dial's centre, radius R): angle → one of 12 slots;
 * in 24-hour mode the inner ring (closer than 0.7 R) is 12..23. Minutes snap to the nearest minute.
 */
export function dialValueAt(x: number, y: number, R: number, mode: "hour" | "minute", h24: boolean): number {
  const angle = (Math.atan2(x, -y) * 180) / Math.PI; // 0 at the top, clockwise
  const turn = (angle + 360) % 360;
  if (mode === "minute") return Math.round(turn / 6) % 60;
  const slot = Math.round(turn / 30) % 12;
  if (!h24) return slot === 0 ? 12 : slot;
  const inner = Math.hypot(x, y) < R * 0.7;
  return inner ? slot + 12 : slot;
}

/** Hour shown in the box: 12-hour clock 1..12 or 24-hour 00..23. */
export const shownHour = (hour24: number, h24: boolean) => (h24 ? hour24 : hour24 % 12 === 0 ? 12 : hour24 % 12);

/** A 12-hour dial pick plus AM/PM back to 0..23. */
export const to24 = (hour12: number, pm: boolean) => (hour12 % 12) + (pm ? 12 : 0);

/** The picked day and time as an ISO instant in the browser's zone. */
export function compose(x: Day, hour24: number, minute: number): string {
  return new Date(x.y, x.m, x.d, hour24, minute, 0, 0).toISOString();
}

/** Opening state from the saved value (or none): the day, the time, and the month to show. */
export function initial(iso: string | null, now: Date): { day: Day | null; hour24: number; minute: number; view: { y: number; m: number } } {
  const today = dayOf(now);
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return { day: null, hour24: DEFAULT_HOUR, minute: 0, view: { y: today.y, m: today.m } };
  const day = dayOf(d);
  // J10: a saved day in the past isn't pre-selected.
  const keep = !beforeDay(day, today);
  return { day: keep ? day : null, hour24: d.getHours(), minute: d.getMinutes(), view: keep ? { y: day.y, m: day.m } : { y: today.y, m: today.m } };
}

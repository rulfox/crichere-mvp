import { describe, expect, it } from "vitest";
import { addDays, addMonths, compose, dialNumbers, dialValueAt, headline, initial, monthGrid, shownHour, timeTitle, to24 } from "./date-picker";

describe("calendar", () => {
  it("Sunday-first grid with leading blanks (January 2027 starts on a Friday)", () => {
    const g = monthGrid(2027, 0);
    expect(g.slice(0, 6)).toEqual([null, null, null, null, null, 1]);
    expect(g.at(-1)).toBe(31);
  });
  it("month and day steps cross years", () => {
    expect(addMonths(2026, 11, 1)).toEqual({ y: 2027, m: 0 });
    expect(addMonths(2027, 0, -1)).toEqual({ y: 2026, m: 11 });
    expect(addDays({ y: 2026, m: 11, d: 31 }, 1)).toEqual({ y: 2027, m: 0, d: 1 });
  });
  it("headline and time title follow the app", () => {
    expect(headline(null)).toBe("Pick a date");
    expect(headline({ y: 2027, m: 0, d: 9 })).toBe("Sat, 9 Jan");
    expect(timeTitle({ y: 2027, m: 0, d: 9 })).toBe("Auction time · 9 Jan 2027");
  });
});

describe("time", () => {
  it("12-hour dial: 12 at the top, 3 to the right", () => {
    expect(dialValueAt(0, -100, 128, "hour", false)).toBe(12);
    expect(dialValueAt(100, 0, 128, "hour", false)).toBe(3);
    expect(dialValueAt(0, 100, 128, "hour", false)).toBe(6);
  });
  it("24-hour dial: inner ring is 12..23", () => {
    expect(dialValueAt(0, -100, 128, "hour", true)).toBe(0);
    expect(dialValueAt(0, -60, 128, "hour", true)).toBe(12);
    expect(dialValueAt(60, 0, 128, "hour", true)).toBe(15);
  });
  it("minutes snap to the nearest minute", () => {
    expect(dialValueAt(100, 0, 128, "minute", false)).toBe(15);
    expect(dialValueAt(0, -100, 128, "minute", false)).toBe(0);
  });
  it("dial numbers", () => {
    expect(dialNumbers("hour", false).map((n) => n.label).slice(0, 3)).toEqual(["12", "1", "2"]);
    expect(dialNumbers("hour", true)).toHaveLength(24);
    expect(dialNumbers("minute", false)[3].label).toBe("15");
  });
  it("12/24-hour conversions", () => {
    expect(shownHour(0, false)).toBe(12);
    expect(shownHour(18, false)).toBe(6);
    expect(shownHour(18, true)).toBe(18);
    expect(to24(12, false)).toBe(0);
    expect(to24(12, true)).toBe(12);
    expect(to24(6, true)).toBe(18);
  });
  it("compose is the browser-zone instant", () => {
    expect(new Date(compose({ y: 2027, m: 0, d: 9 }, 18, 30)).getHours()).toBe(18);
  });
});

describe("initial", () => {
  const now = new Date(2026, 11, 6, 10, 0);
  it("nothing set: no day, 7 pm, this month", () => {
    expect(initial(null, now)).toEqual({ day: null, hour24: 19, minute: 0, view: { y: 2026, m: 11 } });
  });
  it("a future value opens on its day and time", () => {
    const r = initial(new Date(2027, 0, 9, 18, 0).toISOString(), now);
    expect(r.day).toEqual({ y: 2027, m: 0, d: 9 });
    expect(r.hour24).toBe(18);
    expect(r.view).toEqual({ y: 2027, m: 0 });
  });
  it("a past value isn't pre-selected (J10)", () => {
    expect(initial(new Date(2026, 11, 1, 18, 0).toISOString(), now).day).toBeNull();
  });
});

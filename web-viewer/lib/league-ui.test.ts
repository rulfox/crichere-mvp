import { describe, expect, it } from "vitest";
import { entryLabel, javaHashCode, longDate, rupees, shortCode, shortDate, tileColor, TILE_PALETTE } from "./league-ui";

describe("league display helpers (LeagueUi.kt)", () => {
  it("hashes like Java's String.hashCode", () => {
    expect(javaHashCode("")).toBe(0);
    expect(javaHashCode("abc")).toBe(96354);
    expect(javaHashCode("league-live")).toBe(121341386);
    expect(javaHashCode("Kochi Premier League 2027")).toBeLessThan(0);
  });

  it("tile colour is stable and from the palette", () => {
    expect(TILE_PALETTE).toContain(tileColor("league-live"));
    expect(tileColor("league-live")).toBe(tileColor("league-live"));
  });

  it("short code: first letters of the first three words starting with a letter", () => {
    expect(shortCode("Kolhapur Premier League 2026")).toBe("KPL");
    expect(shortCode("2026 Cup")).toBe("C");
    expect(shortCode("123")).toBe("12");
  });

  it("fees and dates", () => {
    expect(rupees(150000)).toBe("₹1,50,000");
    expect(entryLabel(0)).toBe("Free");
    expect(entryLabel(null)).toBe("Free");
    expect(entryLabel(500)).toBe("₹500 entry");
    expect(shortDate("2027-01-12")).toBe("12 Jan");
    expect(longDate("2027-02-03")).toBe("3 Feb 2027");
    expect(shortDate("soon")).toBe("soon");
  });
});

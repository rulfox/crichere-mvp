import { describe, expect, it } from "vitest";
import { blockedOn, blockerLine, canConfirmDelete, deletionNotice, eraseDate, showDeleteMismatch } from "./account";

describe("account", () => {
  it("delete needs exactly DELETE", () => {
    expect(canConfirmDelete(" DELETE ", false)).toBe(true);
    expect(canConfirmDelete("delete", false)).toBe(false);
    expect(canConfirmDelete("DELETE", true)).toBe(false);
    expect(showDeleteMismatch("del")).toBe(true);
    expect(showDeleteMismatch("")).toBe(false);
    expect(showDeleteMismatch("DELETE")).toBe(false);
  });
  it("dates and lines", () => {
    expect(eraseDate("2026-12-19T10:00:00Z")).toBe("19 Dec 2026");
    expect(eraseDate("nope")).toBe("nope");
    expect(blockedOn("2026-12-02T10:00:00Z")).toBe("Blocked 2 Dec");
    expect(blockerLine("AUCTION_LIVE")).toBe("Auction is live. Wait for it to end.");
    expect(blockerLine("NO_CO_ORGANIZER")).toBe("Add a co-organizer or mark the league completed.");
    expect(deletionNotice("2026-12-19T10:00:00Z")).toBe("Your account will be deleted on 19 Dec 2026. Sign in before then to keep it.");
  });
});

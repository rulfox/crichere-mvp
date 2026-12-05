import { describe, expect, it } from "vitest";
import {
  fromLeague,
  fromLocalInput,
  gmtOffset,
  ladderPreview,
  previewPlaceholder,
  rangeStart,
  saveErrorBody,
  scheduleLabel,
  squadWarning,
  toLocalInput,
  toRequest,
  validate,
  validateRanges,
  withBidMode,
  withoutRange,
  type SettingsForm,
} from "./auction-settings";

/** Cases from the app's AuctionSettingsViewModelTest (docs/PHASE22.md). */
const valid: SettingsForm = {
  basePrice: "250",
  purse: "100000",
  squadMin: "8",
  squadMax: "12",
  bidIncrement: "2500",
  bidMode: "ranges",
  ranges: [{ upTo: "1000", step: "250" }, { upTo: "3000", step: "500" }, { upTo: "15000", step: "1000" }],
  stashed: [],
  scheduledAt: null,
};
const err = (m: Map<unknown, unknown>, k: unknown) => m.get(k);

describe("fromLeague", () => {
  it("pre-fills whole amounts without a decimal, ranges set the mode", () => {
    const f = fromLeague({ auctionBasePrice: 500, auctionPurse: 10000, auctionSquadMin: 5, auctionSquadMax: 15, auctionBidIncrement: 12.5, auctionBidRanges: [] });
    expect([f.basePrice, f.purse, f.squadMin, f.squadMax, f.bidIncrement, f.bidMode]).toEqual(["500", "10000", "5", "15", "12.5", "same"]);
    expect(fromLeague({ auctionBidRanges: [{ upTo: 1000, step: 250 }] }).bidMode).toBe("ranges");
    expect(validate(fromLeague({})).size).toBe(5);
  });
});

describe("validate", () => {
  it("mirrors the server's rules", () => {
    expect(validate(valid).size).toBe(0);
    expect(err(validate({ ...valid, basePrice: "0" }), "basePrice")).toBe("Must be more than 0");
    expect(err(validate({ ...valid, bidIncrement: "-5" }), "bidIncrement")).toBe("Must be more than 0");
    expect(err(validate({ ...valid, squadMin: "11.5" }), "squadMin")).toBe("Enter a whole number");
    expect(err(validate({ ...valid, squadMax: "twelve" }), "squadMax")).toBe("Enter a number");
    expect(err(validate({ ...valid, squadMin: "15", squadMax: "12" }), "squadMax")).toBe("Can't be less than the min");
    expect(err(validate({ ...valid, purse: "" }), "purse")).toBe("Required");
    expect(err(validate({ ...valid, bidIncrement: "500" }), "bidIncrement")).toBe("Higher prices should add more. Make this more than ₹1,000.");
    expect(err(validate({ ...valid, basePrice: "250.5" }), "basePrice")).toBe("Use whole rupees");
  });
});

describe("bid steps", () => {
  it("each row starts where the last ended; the preview lists the bids", () => {
    expect(validateRanges(valid).size).toBe(0);
    expect([0, 1, 2, 3].map((i) => rangeStart(valid, i))).toEqual([250, 1000, 3000, 15000]);
    expect(ladderPreview(valid)?.map((l) => [l.step, l.values])).toEqual([
      ["+250", "250 → 500 → 750 → 1,000"],
      ["+500", "1,500 → 2,000 → 2,500 → 3,000"],
      ["+1,000", "4,000 → 5,000 → 6,000 … 15,000"],
      ["+2,500", "17,500 → 20,000 → 22,500 …"],
    ]);
    const flat = { ...valid, ranges: [], bidIncrement: "250" };
    expect(ladderPreview(flat)?.map((l) => [l.step, l.values])).toEqual([["+250", "250 → 500 → 750 …"]]);
  });
  it("row errors: end not above start, uneven split with suggestions, steps that don't grow, whole rupees", () => {
    expect(validateRanges({ ...valid, ranges: [{ upTo: "1000", step: "250" }, { upTo: "3000", step: "300" }] }).get(1)).toEqual({
      field: "step",
      message: "Adding ₹300 each time won’t land exactly on ₹3,000.",
      suggestions: [400, 500],
    });
    expect(validateRanges({ ...valid, ranges: [...valid.ranges.slice(0, 2), { upTo: "2500", step: "1000" }] }).get(2)?.message).toBe("End price must be more than ₹3,000.");
    expect(validateRanges({ ...valid, ranges: [{ upTo: "1000", step: "250" }, { upTo: "3000", step: "200" }] }).get(1)?.message).toBe(
      "Higher prices should add more. Make this more than ₹250.",
    );
    expect(validateRanges({ ...valid, ranges: [{ upTo: "1000.5", step: "250" }] }).get(0)).toEqual({ field: "upTo", message: "Use whole rupees", suggestions: [] });
    expect(ladderPreview({ ...valid, ranges: [{ upTo: "", step: "" }] })).toBeNull();
  });
  it("mode switch sets ranges aside and brings them back; removing the last range is one amount", () => {
    const same = withBidMode(valid, "same");
    expect(same.ranges).toEqual([]);
    expect(withBidMode(same, "ranges").ranges).toEqual(valid.ranges);
    expect(withBidMode({ ...valid, bidMode: "same", ranges: [] }, "ranges").ranges).toEqual([{ upTo: "", step: "" }]);
    expect(withoutRange({ ...valid, ranges: [valid.ranges[0]] }, 0).bidMode).toBe("same");
  });
  it("placeholder text", () => {
    expect(previewPlaceholder({ ...valid, basePrice: "" })).toBe("Enter a starting price and an amount to see how bids will go.");
    expect(previewPlaceholder(valid)).toBe("Fix the highlighted rows to see how bids will go.");
  });
});

describe("other", () => {
  it("squad warning", () => {
    expect(squadWarning({ squadMax: "12" }, 8, 80)).toBe("8 franchises with up to 12 players each need 96 players, but the league is set for 80. Some squads may not fill.");
    expect(squadWarning({ squadMax: "10" }, 8, 80)).toBeNull();
    expect(squadWarning({ squadMax: "12" }, null, 80)).toBeNull();
  });
  it("request and errors", () => {
    expect(toRequest(valid)).toMatchObject({ basePrice: 250, purse: 100000, squadMin: 8, squadMax: 12, bidIncrement: 2500, scheduledAt: null });
    expect(toRequest(valid).bidRanges[0]).toEqual({ upTo: 1000, step: 250 });
    expect(saveErrorBody("AUCTION_ALREADY_STARTED", false)).toBe("The auction has started, so these settings can't change now.");
    expect(saveErrorBody("BID_RANGES_INVALID", false)).toBe("Some price ranges aren't valid. Check them and try again.");
    expect(saveErrorBody("NETWORK", true)).toBe("Check your connection and try again.");
  });
  it("schedule formats round-trip in the browser zone", () => {
    const iso = fromLocalInput("2027-01-09T18:00")!;
    expect(toLocalInput(iso)).toBe("2027-01-09T18:00");
    expect(scheduleLabel(iso)).toBe("Sat, 9 Jan · 6:00 pm");
    expect(fromLocalInput("")).toBeNull();
    expect(gmtOffset()).toMatch(/^GMT[+-]\d\d:\d\d$/);
  });
});

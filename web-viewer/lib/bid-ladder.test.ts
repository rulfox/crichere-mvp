import { describe, expect, it } from "vitest";
import { BidLadder, groupedRupees, shortRupees } from "./bid-ladder";

/** Same table as the backend's and the app's BidLadderTest (docs/PHASE22.md): the copies must agree. */
const tiered = new BidLadder(250, [{ upTo: 1000, step: 250 }, { upTo: 3000, step: 500 }, { upTo: 15000, step: 1000 }], 2500);
const flat = new BidLadder(100, [], 50);
const options = (l: { values: string; longer: string[] }) => [...l.longer, l.values];

describe("BidLadder", () => {
  it("minimum is the base price before any bid, then the next step across every boundary", () => {
    expect(tiered.minimumNext(null)).toBe(250);
    const cases: [number, number][] = [[250, 500], [750, 1000], [1000, 1500], [2500, 3000], [3000, 4000], [14000, 15000], [15000, 17500], [17500, 20000]];
    for (const [current, expected] of cases) expect(tiered.minimumNext(current)).toBe(expected);
  });
  it("an off-ladder current bid snaps back onto the ladder", () => {
    expect(tiered.minimumNext(1100)).toBe(1500);
    expect(tiered.minimumNext(14999)).toBe(15000);
    expect(tiered.minimumNext(16000)).toBe(17500);
  });
  it("no ranges is the old flat increment", () => {
    expect(flat.minimumNext(100)).toBe(150);
    expect(flat.isOnLadder(10000)).toBe(true);
    expect(flat.isOnLadder(120)).toBe(false);
    expect(flat.hasRanges).toBe(false);
  });
  it("ladder membership and the step at every boundary", () => {
    for (const v of [250, 500, 1000, 1500, 3000, 4000, 15000, 17500]) expect(tiered.isOnLadder(v)).toBe(true);
    for (const v of [200, 300, 1250, 3500, 15500, 500.5]) expect(tiered.isOnLadder(v)).toBe(false);
    expect(tiered.stepAt(750)).toBe(250);
    expect(tiered.stepAt(1000)).toBe(500);
    expect(tiered.stepAt(15000)).toBe(2500);
  });
  it("neighbours give the valid bids either side, never below the minimum", () => {
    expect(tiered.neighbours(2200, 2000)).toEqual([2000, 2500]);
    expect(tiered.neighbours(2200, 2500)).toEqual([2500]);
  });
  it("compact and grouped amounts", () => {
    expect([250, 1000, 2500, 15000, 100000, 150000].map(shortRupees)).toEqual(["250", "1K", "2.5K", "15K", "1L", "1.5L"]);
    expect([0, 999, 1000, 100000, 12500000].map(groupedRupees)).toEqual(["0", "999", "1,000", "1,00,000", "1,25,00,000"]);
  });
  it("preview offers longer lines, longest first", () => {
    const open = flat.previewLines()[0];
    expect(open.values).toBe("100 → 150 → 200 …");
    expect(options(open)[0]).toBe("100 → 150 → 200 → 250 → 300 → 350 → 400 → 450 → 500 → 550 → 600 → 650 …");
    expect(options(open)).toHaveLength(10);
    const run = tiered.previewLines()[2];
    expect(options(run)[0]).toBe("4,000 → 5,000 → 6,000 → 7,000 → 8,000 → 9,000 → 10,000 → 11,000 → 12,000 → 13,000 → 14,000 → 15,000");
    expect(options(run)[1]).toBe("4,000 → 5,000 → 6,000 → 7,000 → 8,000 → 9,000 → 10,000 → 11,000 → 12,000 → 13,000 … 15,000");
    expect(run.values).toBe("4,000 → 5,000 → 6,000 … 15,000");
    expect(options(tiered.previewLines()[0])).toEqual(["250 → 500 → 750 → 1,000"]);
    expect(tiered.previewLines().map((l) => l.step)).toEqual(["+250", "+500", "+1,000", "+2,500"]);
  });
  it("step labels mark the current segment", () => {
    expect(tiered.stepLabels(1200)).toEqual([
      { text: "+250 till 1K", isCurrent: false },
      { text: "+500 till 3K", isCurrent: true },
      { text: "+1K till 15K", isCurrent: false },
      { text: "+2.5K above", isCurrent: false },
    ]);
    expect(BidLadder.of({ auctionBasePrice: 100, auctionBidIncrement: null })).toBeNull();
  });
});

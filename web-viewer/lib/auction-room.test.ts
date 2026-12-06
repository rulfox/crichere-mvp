import { describe, expect, it } from "vitest";
import {
  actionErrorFor,
  agoText,
  bidDigits,
  bidErrorFor,
  biddingContext,
  checkBid,
  deadEndKind,
  dockMode,
  endAuctionBody,
  isDeadEnd,
  lastLine,
  minimumNextBid,
  overPurse,
  progressLine,
  rupeeText,
  stepBid,
  stepButtonAmount,
  stepLabels,
  type RoomLeague,
  type RoomState,
} from "./auction-room";

const league: RoomLeague = {
  id: "l1",
  name: "KPL",
  auctionBasePrice: 1000,
  auctionBidIncrement: 2500,
  auctionBidRanges: [{ upTo: 10000, step: 500 }, { upTo: 25000, step: 1000 }],
  auctionPurse: 100000,
  auctionSquadMin: 6,
  auctionSquadMax: 8,
  franchises: [{ id: "tt", name: "Thrissur Titans", ownerUserId: "u1" }],
};
const live = (over: Partial<RoomState> = {}): RoomState => ({
  auctionStatus: "IN_PROGRESS",
  currentPlayerId: "p1",
  currentPlayerName: "Arjun Menon",
  currentBidAmount: "15000",
  currentLeadingFranchiseId: "kt",
  currentLeadingFranchiseName: "Kochi Tuskers",
  allowExceedPurse: false,
  recentBids: [],
  playersTotal: 40,
  playersSold: 13,
  ...over,
});
const results = { auctionStatus: "IN_PROGRESS" as const, franchises: [{ franchiseId: "tt", franchiseName: "Thrissur Titans", playersWon: [1, 2, 3, 4].map((i) => ({ playerId: `p${i}`, playerName: null, soldPrice: "1000" })), purseSpent: "44500", purseRemaining: "55500", belowSquadMin: false }] };

describe("bids", () => {
  it("minimum, step and step labels follow the ladder", () => {
    expect(minimumNextBid(league, live())).toBe(16000);
    expect(minimumNextBid(league, live({ currentBidAmount: null }))).toBe(1000);
    expect(minimumNextBid(league, live({ currentPlayerId: null }))).toBeNull();
    expect(stepButtonAmount(league, live(), "")).toBe(1000);
    expect(stepButtonAmount(league, live(), "5000")).toBe(500);
    expect(stepBid(league, live(), "16000")).toBe(17000);
    expect(stepBid(league, live(), "")).toBe(17000);
    expect(stepBid(league, live(), "2000")).toBe(16000);
    expect(stepLabels(league, live()).map((l) => [l.text, l.isCurrent])).toEqual([
      ["+500 till 10K", false],
      ["+1K till 25K", true],
      ["+2.5K above", false],
    ]);
  });
  it("checks a bid before sending (app placeBid)", () => {
    expect(checkBid(league, live(), "tt", "")?.error).toBe("Enter a bid amount.");
    expect(checkBid(league, live(), "tt", "15500")?.error).toBe("Bid must be at least ₹16,000.");
    expect(checkBid(league, live(), "tt", "16200")).toEqual({ error: "₹16,200 isn't a bid step.", suggestions: [16000, 17000] });
    expect(checkBid(league, live({ currentLeadingFranchiseId: "tt" }), "tt", "17000")?.error).toBe("You already have the leading bid.");
    expect(checkBid(league, live(), "tt", "16000")).toBeNull();
    expect(bidDigits("₹1,6000x0000000")).toBe("160000000");
  });
  it("server errors become the app's messages", () => {
    const ctx = biddingContext(league, "tt", results);
    expect(bidErrorFor("BID_TOO_LOW", league, live(), ctx)).toBe("Bid must be at least ₹16,000.");
    expect(bidErrorFor("SQUAD_FULL", league, live(), ctx)).toBe("Your squad is full (8/8).");
    expect(bidErrorFor("PURSE_EXCEEDED", league, live(), ctx)).toBe("This bid is more than your remaining purse (₹55,500).");
    expect(bidErrorFor("AUCTION_NO_PLAYER_OPEN", league, live(), ctx)).toBe("Bidding on this player has closed.");
    expect(bidErrorFor("NETWORK", league, live(), ctx)).toBe("Couldn't place that bid. Check your connection and try again.");
    expect(actionErrorFor("NO_BIDS_TO_SELL")).toBe("No bids yet. Mark the player Unsold instead.");
    expect(actionErrorFor("X")).toBe("That didn't go through. Check your connection and try again.");
  });
});

describe("dock", () => {
  it("bidding context and modes: squad full > leading > purse short > bid", () => {
    const ctx = biddingContext(league, "tt", results)!;
    expect(ctx).toEqual({ franchiseId: "tt", franchiseName: "Thrissur Titans", purseLeft: 55500, playersWon: 4, squadMax: 8 });
    expect(dockMode(league, live(), ctx)).toEqual({ kind: "bid" });
    expect(dockMode(league, live({ currentLeadingFranchiseId: "tt", currentBidAmount: "16000" }), ctx)).toEqual({ kind: "leading", amount: 16000 });
    expect(dockMode(league, live(), { ...ctx, playersWon: 8 })).toEqual({ kind: "squadFull", playersWon: 8, squadMax: 8 });
    expect(dockMode(league, live(), { ...ctx, purseLeft: 9500 })).toEqual({ kind: "purseShort", minimum: 16000 });
    expect(dockMode(league, live({ allowExceedPurse: true }), { ...ctx, purseLeft: 9500 })).toEqual({ kind: "bid" });
    expect(biddingContext(league, "tt", null)?.purseLeft).toBe(100000);
    expect(overPurse(-4500)).toBe(4500);
    expect(overPurse(100)).toBeNull();
  });
});

describe("copy", () => {
  it("end dialog, dead end, last result, progress", () => {
    expect(endAuctionBody(26, false)).toEqual({ prefix: "", emphasis: "26 players", suffix: " are still in the pool. They'll all be marked unsold and squads become final. This can't be undone." });
    expect(endAuctionBody(1, false).suffix).toBe(" is still in the pool. They'll be marked unsold and squads become final. This can't be undone.");
    expect(endAuctionBody(6, true).prefix).toBe("No franchise can buy the remaining ");
    expect(endAuctionBody(0, false).prefix).toBe("Every player has been auctioned. Squads become final.");
    expect([deadEndKind(4, 0), deadEndKind(0, 3), deadEndKind(2, 2)]).toEqual(["allFull", "allPurse", "mixed"]);
    expect(isDeadEnd(live({ currentPlayerId: null, canAnyoneBid: false }))).toBe(true);
    expect(isDeadEnd(live({ canAnyoneBid: false }))).toBe(false);
    expect(lastLine({ playerName: "Rahul Nair", sold: true, franchiseName: "Ernakulam Warriors", amount: "22000" })).toBe("Last: Rahul Nair sold to Ernakulam Warriors for ₹22,000.");
    expect(lastLine({ playerName: "Vishnu Prasad", sold: false, franchiseName: null, amount: null })).toBe("Last: Vishnu Prasad went unsold.");
    expect(progressLine(live())).toBe("Player 14 of 40");
    expect(progressLine(live({ currentPlayerId: null }))).toBe("13 of 40 done");
    expect([agoText(4), agoText(75), agoText(7300)]).toEqual(["4s ago", "1m ago", "2h ago"]);
    expect(rupeeText(104500)).toBe("₹1,04,500");
  });
});

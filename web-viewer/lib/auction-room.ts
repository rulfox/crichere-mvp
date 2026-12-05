import type { AuctionResults, AuctionState } from "./api";
import { BidLadder, groupedRupees, type StepLabel } from "./bid-ladder";

/**
 * The live auction for bidders and the organizer (docs/WEB-W5.md D27–D29), ported from the app's
 * AuctionViewModel.kt / AuctionPresentation.kt: the minimum next bid, the dock's mode, the dead end,
 * the End dialog body and every message, so the page shows them without a round trip. The server
 * re-checks every bid and action.
 */

/** The stream's state plus the counters the viewer type leaves optional. */
export type RoomState = AuctionState & {
  franchisesTotal?: number;
  squadsFull?: number;
  purseBelowBase?: number;
  currentPlayerPhotoRemoved?: boolean;
};

export type RoomLeague = {
  id: string;
  name: string;
  auctionBasePrice: number | null;
  auctionBidIncrement: number | null;
  auctionBidRanges: { upTo: number; step: number }[];
  auctionPurse: number | null;
  auctionSquadMin: number | null;
  auctionSquadMax: number | null;
  franchises: { id: string; name: string; ownerUserId: string | null }[];
};

export type BiddingContext = { franchiseId: string; franchiseName: string; purseLeft: number | null; playersWon: number; squadMax: number | null };

export type DockMode =
  | { kind: "bid" }
  | { kind: "leading"; amount: number }
  | { kind: "squadFull"; playersWon: number; squadMax: number }
  | { kind: "purseShort"; minimum: number };

export const num = (v: string | number | null | undefined): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** "₹15,500" (Indian grouping; a fraction kept as is). */
export function rupeeText(amount: number): string {
  const whole = Math.trunc(amount);
  const frac = amount - whole;
  return "₹" + groupedRupees(whole) + (frac ? String(Math.abs(frac)).slice(1) : "");
}

export function ladderOf(league: RoomLeague): BidLadder | null {
  return BidLadder.of(league);
}

/** The next bid step above the current bid, or the base price before the first bid; null while nobody is up. */
export function minimumNextBid(league: RoomLeague, state: RoomState | null): number | null {
  if (!state || !state.currentPlayerId) return null;
  return ladderOf(league)?.minimumNext(num(state.currentBidAmount)) ?? null;
}

/** The "+1,000" add step: the step for the range the typed amount (or the minimum) is in. */
export function stepButtonAmount(league: RoomLeague, state: RoomState | null, typed: string): number | null {
  const ladder = ladderOf(league);
  if (!ladder) return null;
  const base = num(typed.trim()) ?? minimumNextBid(league, state);
  return base === null ? null : ladder.stepAt(Math.floor(base));
}

/** Tapping the add step: the next step above the typed amount (or the minimum), never below the minimum. */
export function stepBid(league: RoomLeague, state: RoomState | null, typed: string): number | null {
  const ladder = ladderOf(league);
  if (!ladder) return null;
  const minimum = minimumNextBid(league, state);
  const base = num(typed.trim()) ?? minimum;
  if (base === null) return null;
  const next = ladder.nextAbove(base);
  return minimum !== null && next < minimum ? minimum : next;
}

/** The step labels under "Next bid at least" (only when the league has ranges and someone is up). */
export function stepLabels(league: RoomLeague, state: RoomState | null): StepLabel[] {
  const ladder = ladderOf(league);
  if (!ladder?.hasRanges || !state?.currentPlayerId) return [];
  return ladder.stepLabels(num(state.currentBidAmount));
}

/** Live, nobody on the block, and no franchise can open a bid. */
export function isDeadEnd(state: RoomState | null): boolean {
  return !!state && state.auctionStatus === "IN_PROGRESS" && !state.currentPlayerId && state.canAnyoneBid === false;
}

export function biddingContext(league: RoomLeague, myFranchiseId: string | null, results: AuctionResults | null): BiddingContext | null {
  if (!myFranchiseId) return null;
  const f = league.franchises.find((x) => x.id === myFranchiseId);
  if (!f) return null;
  const r = results?.franchises.find((x) => x.franchiseId === myFranchiseId);
  return {
    franchiseId: f.id,
    franchiseName: f.name,
    purseLeft: num(r?.purseRemaining) ?? league.auctionPurse,
    playersWon: r?.playersWon.length ?? 0,
    squadMax: league.auctionSquadMax,
  };
}

/** What the bidder's dock shows where the Amount field sits: squad full > leading > purse can't cover > bid. */
export function dockMode(league: RoomLeague, state: RoomState | null, context: BiddingContext | null): DockMode {
  if (!context || !state) return { kind: "bid" };
  const threshold = minimumNextBid(league, state) ?? league.auctionBasePrice;
  const leading = num(state.currentBidAmount);
  if (context.squadMax !== null && context.playersWon >= context.squadMax) return { kind: "squadFull", playersWon: context.playersWon, squadMax: context.squadMax };
  if (leading !== null && state.currentLeadingFranchiseId === context.franchiseId) return { kind: "leading", amount: leading };
  if (!state.allowExceedPurse && threshold !== null && context.purseLeft !== null && context.purseLeft < threshold) return { kind: "purseShort", minimum: threshold };
  return { kind: "bid" };
}

/** How far over the purse a franchise went (allowed exceeding); null when not over. */
export function overPurse(purseRemaining: number | null): number | null {
  return purseRemaining !== null && purseRemaining < 0 ? -purseRemaining : null;
}

export type BidCheck = { error: string; suggestions: number[] } | null;

/** The checks before sending a bid (app placeBid). */
export function checkBid(league: RoomLeague, state: RoomState | null, myFranchiseId: string, typed: string): BidCheck {
  if (state?.currentLeadingFranchiseId === myFranchiseId) return { error: "You already have the leading bid.", suggestions: [] };
  const amount = num(typed.trim());
  if (amount === null) return { error: "Enter a bid amount.", suggestions: [] };
  const minimum = minimumNextBid(league, state);
  if (minimum !== null && amount < minimum) return { error: `Bid must be at least ${rupeeText(minimum)}.`, suggestions: [] };
  const ladder = ladderOf(league);
  if (ladder && !ladder.isOnLadder(amount)) return notAStep(league, state, amount);
  return null;
}

/** "₹2,200 isn't a bid step." with the valid amounts either side. */
export function notAStep(league: RoomLeague, state: RoomState | null, amount: number): BidCheck {
  const ladder = ladderOf(league);
  const minimum = minimumNextBid(league, state) ?? ladder?.basePrice ?? 0;
  return { error: `${rupeeText(amount)} isn't a bid step.`, suggestions: ladder ? ladder.neighbours(amount, minimum) : [] };
}

export function bidErrorFor(code: string, league: RoomLeague, state: RoomState | null, context: BiddingContext | null): string {
  switch (code) {
    case "BID_TOO_LOW": {
      const m = minimumNextBid(league, state);
      return m !== null ? `Bid must be at least ${rupeeText(m)}.` : "Someone bid higher. Try again.";
    }
    case "ALREADY_LEADING":
      return "You already have the leading bid.";
    case "SQUAD_FULL":
      return context?.squadMax != null ? `Your squad is full (${context.squadMax}/${context.squadMax}).` : "Your squad is full.";
    case "PURSE_EXCEEDED":
      return context?.purseLeft != null ? `This bid is more than your remaining purse (${rupeeText(context.purseLeft)}).` : "This bid is more than your remaining purse.";
    case "RATE_LIMIT_EXCEEDED":
      return "Too many bids too fast. Wait a moment and try again.";
    case "AUCTION_NO_PLAYER_OPEN":
    case "AUCTION_NOT_IN_PROGRESS":
      return "Bidding on this player has closed.";
    default:
      return "Couldn't place that bid. Check your connection and try again.";
  }
}

export function actionErrorFor(code: string): string {
  switch (code) {
    case "AUCTION_NOT_READY":
      return "The auction isn't ready to start. Check Auction settings and the player pool.";
    case "NO_BIDS_TO_SELL":
      return "No bids yet. Mark the player Unsold instead.";
    case "NOTHING_TO_UNDO":
      return "Nothing to undo.";
    case "AUCTION_PLAYER_ALREADY_OPEN":
      return "Sell or mark the current player unsold first.";
    case "AUCTION_NOT_IN_PROGRESS":
    case "AUCTION_ALREADY_STARTED":
      return "The auction has moved on. The screen shows its latest state.";
    default:
      return "That didn't go through. Check your connection and try again.";
  }
}

/** End dialog body, split so the count can be bold: prefix + emphasis + suffix. */
export function endAuctionBody(pending: number, deadEnd: boolean): { prefix: string; emphasis: string; suffix: string } {
  const players = pending === 1 ? "1 player" : `${pending} players`;
  if (pending <= 0) return { prefix: "Every player has been auctioned. Squads become final.", emphasis: "", suffix: "" };
  if (deadEnd) return { prefix: "No franchise can buy the remaining ", emphasis: players, suffix: ", so they'll be marked unsold. Squads become final." };
  if (pending === 1) return { prefix: "", emphasis: players, suffix: " is still in the pool. They'll be marked unsold and squads become final. This can't be undone." };
  return { prefix: "", emphasis: players, suffix: " are still in the pool. They'll all be marked unsold and squads become final. This can't be undone." };
}

export type DeadEndKind = "allFull" | "allPurse" | "mixed";
export function deadEndKind(squadsFull: number, purseBelowBase: number): DeadEndKind {
  if (purseBelowBase === 0) return "allFull";
  if (squadsFull === 0) return "allPurse";
  return "mixed";
}

/** "Last: Rahul Nair sold to Ernakulam Warriors for ₹22,000." / "Last: Vishnu Prasad went unsold." */
export function lastLine(last: RoomState["lastResult"]): string | null {
  if (!last) return null;
  const name = last.playerName ?? "The last player";
  if (!last.sold) return `Last: ${name} went unsold.`;
  const amount = num(last.amount);
  return `Last: ${name} sold to ${last.franchiseName ?? "a franchise"}${amount !== null ? ` for ${rupeeText(amount)}.` : "."}`;
}

/** "Player 14 of 40" while someone is up, else "13 of 40 done". */
export function progressLine(state: RoomState): string {
  const total = state.playersTotal ?? 0;
  const sold = state.playersSold ?? 0;
  return state.currentPlayerId ? `Player ${sold + 1} of ${total}` : `${sold} of ${total} done`;
}

/** "4s ago" / "3m ago" / "2h ago". */
export function agoText(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
}

/** Digits only, at most 9 (₹99,99,99,999), as the app's Amount field. */
export const bidDigits = (raw: string) => raw.replace(/\D/g, "").slice(0, 9);

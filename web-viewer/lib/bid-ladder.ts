/**
 * The bid ladder (docs/PHASE22.md), the web's copy of the app's `BidLadder.kt` (itself a copy of the
 * backend's `auction/BidLadder.kt`): the minimum next bid, the "+" step, the settings preview and the
 * live screen's step labels without a round trip. The server re-checks every bid either way.
 *
 * Bids start at `basePrice`; each range covers `[previous upTo (or basePrice), upTo)` with its own
 * step, and `aboveStep` (the league's bid increment) covers everything from the last `upTo` upwards.
 * Amounts are whole rupees.
 */

export type BidRange = { upTo: number; step: number };
export type Segment = { from: number; to: number | null; step: number };
/** One "Bids will be" row: `values` is the shortest text; `longer` fuller versions, longest first. */
export type PreviewLine = { step: string; values: string; longer: string[] };
export type StepLabel = { text: string; isCurrent: boolean };

const PREVIEW_MAX_VALUES = 12;

/** `15000` → "15,000" (Indian grouping, no ₹). */
export function groupedRupees(amount: number): string {
  const neg = amount < 0;
  const digits = String(Math.trunc(Math.abs(amount)));
  let out = digits.slice(-3);
  let rest = digits.slice(0, -3);
  while (rest.length > 2) {
    out = `${rest.slice(-2)},${out}`;
    rest = rest.slice(0, -2);
  }
  if (rest) out = `${rest},${out}`;
  return (neg ? "-" : "") + out;
}

function trimDecimal(value: number): string {
  return value % 1 === 0 ? String(value) : String(Math.round(value * 10) / 10);
}

/** `15000` → "15K", `2500` → "2.5K", `250` → "250", `150000` → "1.5L" (compact step labels). */
export function shortRupees(amount: number): string {
  if (amount >= 100_000 && amount % 1_000 === 0) return trimDecimal(amount / 100_000) + "L";
  if (amount >= 1_000 && amount % 100 === 0) return trimDecimal(amount / 1_000) + "K";
  return groupedRupees(amount);
}

export class BidLadder {
  readonly segments: Segment[];

  constructor(
    readonly basePrice: number,
    ranges: BidRange[],
    readonly aboveStep: number,
  ) {
    const segments: Segment[] = [];
    let from = basePrice;
    for (const r of ranges) {
      const upTo = Math.round(r.upTo);
      segments.push({ from, to: upTo, step: Math.round(r.step) });
      from = upTo;
    }
    segments.push({ from, to: null, step: aboveStep });
    this.segments = segments;
  }

  /** The league's ladder, or null until its base price and bid increment are set. */
  static of(league: { auctionBasePrice?: number | null; auctionBidIncrement?: number | null; auctionBidRanges?: BidRange[] | null } | null): BidLadder | null {
    const base = league?.auctionBasePrice;
    const step = league?.auctionBidIncrement;
    if (base == null || step == null || step <= 0) return null;
    return new BidLadder(Math.round(base), league?.auctionBidRanges ?? [], Math.round(step));
  }

  /** True when the organizer set ranges (the live screen shows its step labels only then). */
  get hasRanges(): boolean {
    return this.segments.length > 1;
  }

  segmentAt(amount: number): Segment {
    return this.segments.find((s) => amount >= s.from && (s.to === null || amount < s.to)) ?? this.segments[0];
  }

  stepAt(amount: number): number {
    return this.segmentAt(amount).step;
  }

  isOnLadder(amount: number): boolean {
    if (amount % 1 !== 0 || amount < this.basePrice) return false;
    const s = this.segmentAt(amount);
    return (amount - s.from) % s.step === 0;
  }

  /** The smallest ladder value strictly above `amount`; the base price when below it. */
  nextAbove(amount: number): number {
    if (amount < this.basePrice) return this.basePrice;
    const whole = Math.floor(amount);
    const s = this.segmentAt(whole);
    const next = s.from + (Math.floor((whole - s.from) / s.step) + 1) * s.step;
    return s.to !== null && next > s.to ? s.to : next;
  }

  /** The lowest bid allowed now: the base price before any bid, else the next value above the current bid. */
  minimumNext(currentBid: number | null): number {
    return currentBid == null ? this.basePrice : this.nextAbove(currentBid);
  }

  /** The valid bids either side of an off-ladder amount; the one below only if at least `minimum`. */
  neighbours(amount: number, minimum: number): number[] {
    const upper = this.nextAbove(amount);
    if (amount < this.basePrice) return [upper];
    const whole = Math.floor(amount);
    const s = this.segmentAt(whole);
    const below = s.from + Math.floor((whole - s.from) / s.step) * s.step;
    return [below < amount && below >= minimum ? below : null, upper].filter((v): v is number => v !== null);
  }

  /** The "Bids will be" preview: one line per segment, long runs shortened with "…". */
  previewLines(): PreviewLine[] {
    return this.segments.map((s, index) => {
      const first = index === 0 ? s.from : s.from + s.step;
      const join = (amounts: number[]) => amounts.map(groupedRupees).join(" → ");
      let options: string[];
      if (s.to === null) {
        options = [];
        for (let n = PREVIEW_MAX_VALUES; n >= 3; n--) options.push(join(Array.from({ length: n }, (_, i) => first + i * s.step)) + " …");
      } else {
        const all: number[] = [];
        for (let v = first; v <= s.to; v += s.step) all.push(v);
        if (all.length <= 4) options = [join(all)];
        else {
          options = all.length <= PREVIEW_MAX_VALUES ? [join(all)] : [];
          for (let k = Math.min(all.length - 2, PREVIEW_MAX_VALUES - 1); k >= 3; k--) options.push(join(all.slice(0, k)) + " … " + groupedRupees(all[all.length - 1]));
        }
      }
      return { step: "+" + groupedRupees(s.step), values: options[options.length - 1], longer: options.slice(0, -1) };
    });
  }

  /** The live screen's step labels ("+250 till 1K", "+2.5K above"), the one holding the current bid marked. */
  stepLabels(currentBid: number | null): StepLabel[] {
    const current = this.segmentAt(Math.floor(currentBid ?? this.basePrice));
    return this.segments.map((s) => ({
      text: "+" + shortRupees(s.step) + (s.to !== null ? " till " + shortRupees(s.to) : " above"),
      isCurrent: s === current,
    }));
  }
}

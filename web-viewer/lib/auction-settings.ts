import { BidLadder, groupedRupees, type PreviewLine } from "./bid-ladder";

/**
 * Auction settings rules (docs/WEB-W5.md), ported from the app's AuctionSettingsViewModel.kt: the
 * client copy of the server's AuctionSettingsSaveRequest and BidRangesValidator checks, so mistakes
 * show before a round trip. A field's error shows once it was edited, or every one after a Save tap.
 */

export type AuctionField = "basePrice" | "purse" | "squadMin" | "squadMax" | "bidIncrement";
export type BidMode = "same" | "ranges";
export type RangeRow = { upTo: string; step: string };
export type RangeError = { field: "upTo" | "step"; message: string; suggestions: number[] };
export const MAX_BID_RANGES = 10;
export const SCHEDULED_TIME_PAST = "Pick a time later than now.";
export const SCHEDULED_TIME_PASSED = "This time has passed. Pick a new one or clear it.";
export const LOCKED_NOTE = "The auction has started. These settings can’t be changed now.";
export const MONEY_NOTE = "Bids are recorded here only. No money moves through Crichere.";

export type SettingsForm = {
  basePrice: string;
  purse: string;
  squadMin: string;
  squadMax: string;
  bidIncrement: string;
  bidMode: BidMode;
  ranges: RangeRow[];
  /** Ranges set aside on switching to "Same amount always", back on switching back (not saved). */
  stashed: RangeRow[];
  scheduledAt: string | null;
};

type LoadedLeague = {
  auctionBasePrice?: number | null;
  auctionPurse?: number | null;
  auctionSquadMin?: number | null;
  auctionSquadMax?: number | null;
  auctionBidIncrement?: number | null;
  auctionBidRanges?: { upTo: number; step: number }[] | null;
  auctionScheduledAt?: string | null;
};

/** `500` → "500", `12.5` → "12.5", null → "" (app amountText). */
export function amountText(value: number | null | undefined): string {
  if (value == null) return "";
  return value % 1 === 0 ? String(Math.trunc(value)) : String(value);
}

export function fromLeague(l: LoadedLeague): SettingsForm {
  const ranges = (l.auctionBidRanges ?? []).map((r) => ({ upTo: amountText(r.upTo), step: amountText(r.step) }));
  return {
    basePrice: amountText(l.auctionBasePrice),
    purse: amountText(l.auctionPurse),
    squadMin: l.auctionSquadMin != null ? String(l.auctionSquadMin) : "",
    squadMax: l.auctionSquadMax != null ? String(l.auctionSquadMax) : "",
    bidIncrement: amountText(l.auctionBidIncrement),
    bidMode: ranges.length ? "ranges" : "same",
    ranges,
    stashed: [],
    scheduledAt: l.auctionScheduledAt ?? null,
  };
}

/** A typed whole-rupee amount above zero, else null. */
function wholeRupees(text: string): number | null {
  const t = text.trim();
  if (!/^-?\d+$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
}

const isNumber = (t: string) => t !== "" && !Number.isNaN(Number(t)) && /^[-+]?(\d+\.?\d*|\.\d+)$/.test(t);

function wholeAmountError(text: string): string | null {
  const v = text.trim();
  if (!v) return "Required";
  if (!/^-?\d+$/.test(v)) return isNumber(v) ? "Use whole rupees" : "Enter a number";
  if (Number(v) <= 0) return "Must be more than 0";
  return null;
}

/** Where range row `index` starts (row `ranges.length` = the "Above" step); null while anything before is invalid. */
export function rangeStart(f: Pick<SettingsForm, "basePrice" | "ranges">, index: number): number | null {
  let from = wholeRupees(f.basePrice);
  if (from === null) return null;
  for (let i = 0; i < index; i++) {
    const row = f.ranges[i];
    if (!row) return null;
    from = wholeRupees(row.upTo);
    if (from === null) return null;
  }
  return from;
}

/** The two amounts nearest `typed` that split `width` evenly and are bigger than `above`: "Try ₹400 ₹500". */
export function stepSuggestions(width: number, typed: number, above: number | null): number[] {
  const divisors = new Set<number>();
  for (let d = 1; d * d <= width; d++) {
    if (width % d === 0) {
      divisors.add(d);
      divisors.add(width / d);
    }
  }
  return [...divisors]
    .filter((d) => d > (above ?? 0) && d < width)
    .sort((a, b) => Math.abs(a - typed) - Math.abs(b - typed) || a - b)
    .slice(0, 2)
    .sort((a, b) => a - b);
}

const mustAddMore = (previous: number) => `Higher prices should add more. Make this more than ₹${groupedRupees(previous)}.`;

export function validateRanges(f: SettingsForm): Map<number, RangeError> {
  const out = new Map<number, RangeError>();
  let previousStep: number | null = null;
  f.ranges.forEach((row, index) => {
    const from = rangeStart(f, index);
    const upTo = wholeRupees(row.upTo);
    const step = wholeRupees(row.step);
    const upToError = wholeAmountError(row.upTo);
    const stepError = wholeAmountError(row.step);
    let error: RangeError | null = null;
    if (upToError) error = { field: "upTo", message: upToError, suggestions: [] };
    else if (from !== null && upTo !== null && upTo <= from) error = { field: "upTo", message: `End price must be more than ₹${groupedRupees(from)}.`, suggestions: [] };
    else if (stepError) error = { field: "step", message: stepError, suggestions: [] };
    else if (previousStep !== null && step !== null && step <= previousStep) error = { field: "step", message: mustAddMore(previousStep), suggestions: [] };
    else if (from !== null && upTo !== null && step !== null && (upTo - from) % step !== 0) {
      error = {
        field: "step",
        message: `Adding ₹${groupedRupees(step)} each time won’t land exactly on ₹${groupedRupees(upTo)}.`,
        suggestions: stepSuggestions(upTo - from, step, previousStep),
      };
    }
    if (error) out.set(index, error);
    previousStep = step ?? previousStep;
  });
  return out;
}

export function validate(f: SettingsForm): Map<AuctionField, string> {
  const out = new Map<AuctionField, string>();
  const amount = (field: AuctionField, text: string) => {
    const v = text.trim();
    if (!v) out.set(field, "Required");
    else if (!isNumber(v)) out.set(field, "Enter a number");
    else if (Number(v) <= 0) out.set(field, "Must be more than 0");
  };
  const count = (field: AuctionField, text: string) => {
    const v = text.trim();
    if (!v) out.set(field, "Required");
    else if (!/^-?\d+$/.test(v)) out.set(field, isNumber(v) ? "Enter a whole number" : "Enter a number");
    else if (Number(v) <= 0) out.set(field, "Must be more than 0");
  };
  const base = wholeAmountError(f.basePrice);
  if (base) out.set("basePrice", base);
  amount("purse", f.purse);
  count("squadMin", f.squadMin);
  count("squadMax", f.squadMax);
  const inc = wholeAmountError(f.bidIncrement);
  if (inc) out.set("bidIncrement", inc);
  const last = f.ranges.length ? wholeRupees(f.ranges[f.ranges.length - 1].step) : null;
  const above = wholeRupees(f.bidIncrement);
  if (!out.has("bidIncrement") && last !== null && above !== null && above <= last) out.set("bidIncrement", mustAddMore(last));
  const min = /^\d+$/.test(f.squadMin.trim()) ? Number(f.squadMin.trim()) : null;
  const max = /^\d+$/.test(f.squadMax.trim()) ? Number(f.squadMax.trim()) : null;
  if (!out.has("squadMax") && !out.has("squadMin") && min !== null && max !== null && max < min) out.set("squadMax", "Can't be less than the min");
  return out;
}

/** "How bids go up": "Same amount always" sets the ranges aside; "Changes with price" brings them back or starts a blank row. */
export function withBidMode(f: SettingsForm, mode: BidMode): SettingsForm {
  if (mode === f.bidMode) return f;
  if (mode === "same") return { ...f, bidMode: mode, stashed: f.ranges, ranges: [] };
  return { ...f, bidMode: mode, ranges: f.stashed.length ? f.stashed : [{ upTo: "", step: "" }], stashed: [] };
}

/** Removing the last range means one amount again. */
export function withoutRange(f: SettingsForm, index: number): SettingsForm {
  const ranges = f.ranges.filter((_, i) => i !== index);
  return { ...f, ranges, bidMode: ranges.length ? f.bidMode : "same" };
}

/** The "Bids will be" preview, or null while any bid value is missing or wrong. */
export function ladderPreview(f: SettingsForm): PreviewLine[] | null {
  if (validate(f).has("basePrice") || validate(f).has("bidIncrement") || validateRanges(f).size) return null;
  const base = wholeRupees(f.basePrice);
  const above = wholeRupees(f.bidIncrement);
  if (base === null || above === null) return null;
  const ranges = [];
  for (const r of f.ranges) {
    const upTo = wholeRupees(r.upTo);
    const step = wholeRupees(r.step);
    if (upTo === null || step === null) return null;
    ranges.push({ upTo, step });
  }
  return new BidLadder(base, ranges, above).previewLines();
}

export function previewPlaceholder(f: SettingsForm): string {
  return !f.basePrice.trim() || !f.bidIncrement.trim()
    ? "Enter a starting price and an amount to see how bids will go."
    : "Fix the highlighted rows to see how bids will go.";
}

/** The live squad note: max × franchises above the league's players. */
export function squadWarning(f: Pick<SettingsForm, "squadMax">, franchises: number | null | undefined, players: number | null | undefined): string | null {
  const max = /^\d+$/.test(f.squadMax.trim()) ? Number(f.squadMax.trim()) : 0;
  if (max <= 0 || franchises == null || players == null) return null;
  const total = max * franchises;
  if (total <= players) return null;
  const plural = (n: number, w: string) => (n === 1 ? w : w + "s");
  return `${franchises} ${plural(franchises, "franchise")} with up to ${max} ${plural(max, "player")} each need ${total} players, but the league is set for ${players}. Some squads may not fill.`;
}

export type SettingsRequest = {
  basePrice: number;
  purse: number;
  squadMin: number;
  squadMax: number;
  bidIncrement: number;
  scheduledAt: string | null;
  bidRanges: { upTo: number; step: number }[];
};

export function toRequest(f: SettingsForm): SettingsRequest {
  return {
    basePrice: Number(f.basePrice.trim()),
    purse: Number(f.purse.trim()),
    squadMin: Number(f.squadMin.trim()),
    squadMax: Number(f.squadMax.trim()),
    bidIncrement: Number(f.bidIncrement.trim()),
    scheduledAt: f.scheduledAt,
    bidRanges: f.ranges.map((r) => ({ upTo: Number(r.upTo.trim()), step: Number(r.step.trim()) })),
  };
}

/** The save failure line (app saveErrorFor) under the board's "Couldn't save auction settings". */
export function saveErrorBody(code: string, network: boolean): string {
  if (code === "AUCTION_ALREADY_STARTED") return "The auction has started, so these settings can't change now.";
  if (code === "BID_RANGES_INVALID") return "Some price ranges aren't valid. Check them and try again.";
  return network ? "Check your connection and try again." : "Please try again.";
}

/** Whole digits only, as typed into the money fields (the field shows them grouped). */
export const digitsOnly = (raw: string) => raw.replace(/\D/g, "");

/** "Sat, 9 Jan · 6:00 pm" in the browser's zone (board format). */
export function scheduleLabel(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const day = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).replace(/^(\w+) /, "$1, ");
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase();
  return `${day} · ${time}`;
}

/** The browser's offset as "GMT+05:30" (board hint). */
export function gmtOffset(date = new Date()): string {
  const minutes = -date.getTimezoneOffset();
  const sign = minutes >= 0 ? "+" : "-";
  const abs = Math.abs(minutes);
  return `GMT${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
}

/** `datetime-local` value ("2027-01-09T18:00") for an instant, in the browser's zone. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** A `datetime-local` value as an ISO instant (browser zone), or null. */
export function fromLocalInput(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

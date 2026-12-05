/**
 * Display helpers for league cards and rows, ported from the app's LeagueUi.kt so the web shows
 * the same codes, colours, dates and fee labels.
 */

/** Logo-tile colours for leagues without a logo (LeagueUi.kt TilePalette), picked stably per id. */
export const TILE_PALETTE = ["#1b5e20", "#2b5fb5", "#7a5b12", "#b5462b", "#5b2a86"] as const;

/** Java's String.hashCode, so a league gets the same tile colour as in the app. */
export function javaHashCode(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) hash = (Math.imul(hash, 31) + value.charCodeAt(i)) | 0;
  return hash;
}

export function tileColor(id: string): string {
  return TILE_PALETTE[Math.abs(javaHashCode(id)) % TILE_PALETTE.length];
}

/** First letters of the first three words that start with a letter: "Kolhapur Premier League 2026" → "KPL". */
export function shortCode(name: string): string {
  const code = name
    .split(" ")
    .filter((w) => /^\p{L}/u.test(w))
    .slice(0, 3)
    .map((w) => w[0].toUpperCase())
    .join("");
  return code || name.slice(0, 2).toUpperCase();
}

/** "₹5,000" with Indian digit grouping, no decimals. */
export function rupees(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

/** "Free" or "₹300 entry". */
export function entryLabel(fee: number | null | undefined): string {
  return fee == null || fee <= 0 ? "Free" : `${rupees(fee)} entry`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parseIso(iso: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  return m >= 1 && m <= 12 && d >= 1 && d <= 31 ? { y, m, d } : null;
}

/** "2026-10-12" → "12 Oct" (or the raw string if it isn't an ISO date). */
export function shortDate(iso: string): string {
  const p = parseIso(iso);
  return p ? `${p.d} ${MONTHS[p.m - 1]}` : iso;
}

/** "2026-10-12" → "12 Oct 2026". */
export function longDate(iso: string): string {
  const p = parseIso(iso);
  return p ? `${p.d} ${MONTHS[p.m - 1]} ${p.y}` : iso;
}

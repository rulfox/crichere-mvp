import type { components } from "@/lib/api-types";

/**
 * Create / edit league rules (docs/WEB-W4.md), ported from the app's LeagueCreationViewModel.kt:
 * one flat form, Save only once something changed, validation shown on a Save tap, awards sent
 * with the create call and reconciled one by one on edit.
 */

type Schemas = components["schemas"];
export type LeagueSaveRequest = Schemas["LeagueSaveRequest"];
export type AwardSaveRequest = Schemas["LeagueAwardSaveRequest"];

/** One award row. `id` is null for a draft (all of them in create mode), set for a saved award. */
export type AwardDraft = { key: string; id: string | null; name: string; cash: string; trophy: boolean };

export type LeagueForm = {
  name: string;
  description: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  /** A cropped logo/banner waiting for Save (it can only upload once the league exists). */
  pendingLogo: boolean;
  pendingBanner: boolean;
  state: string | null;
  district: string | null;
  groundId: string | null;
  groundName: string | null;
  /** Shown under the selected ground ("Selected · {district}"). */
  groundDistrict: string | null;
  startsOn: string | null;
  format: string;
  formatOther: boolean;
  franchises: string;
  players: string;
  franchiseFee: string;
  playerFee: string;
  upiId: string;
  awards: AwardDraft[];
};

export type LeagueField = "name" | "state" | "district" | "ground" | "startsOn" | "upiId";

/** The Format dropdown's fixed choices; anything else is "Other" with free text. */
export const FORMAT_OPTIONS = ["T10", "T20", "50 overs", "Test"] as const;
export const OTHER_FORMAT = "Other";

/** Backend limits (LeagueSaveRequest.kt, LeagueAwardSaveRequest.kt, GroundCreateRequest.kt). */
export const LIMITS = { name: 200, description: 4000, format: 100, upiId: 255, awardName: 100, groundName: 200 } as const;

export const GROUND_REQUIRED_MESSAGE = "Select a ground or register a new one";
export const GROUND_LOCATION_MISSING_MESSAGE = "Set the league's State and District before registering a ground";
/** Every save failure (D24: fee and capacity locks too, as in the app). */
export const SAVE_FAILED_TITLE = "Couldn't save the league";
export const SAVE_FAILED_BODY = "Check your connection and try again. Your changes are still here.";
export const DISCARD_TITLE = "Discard changes?";
export const discardBody = (edit: boolean) =>
  edit ? "Your edits won't be saved. The league stays as it was." : "This league won't be created.";

let keySeq = 0;
const nextKey = () => `a${++keySeq}`;

export function newAward(name = ""): AwardDraft {
  return { key: nextKey(), id: null, name, cash: "", trophy: false };
}

/** Create mode: empty, with the three suggested awards. */
export function emptyForm(): LeagueForm {
  return {
    name: "",
    description: "",
    logoUrl: null,
    bannerUrl: null,
    pendingLogo: false,
    pendingBanner: false,
    state: null,
    district: null,
    groundId: null,
    groundName: null,
    groundDistrict: null,
    startsOn: null,
    format: "",
    formatOther: false,
    franchises: "",
    players: "",
    franchiseFee: "",
    playerFee: "",
    upiId: "",
    awards: [newAward("First Prize"), newAward("Second Prize"), newAward("Third Prize")],
  };
}

/** `5000` → "5000", `12.5` → "12.5" (app plainNumber). */
export function plainNumber(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "";
  return String(value);
}

type LoadedLeague = {
  name?: string;
  description?: string | null;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  logoRemoved?: boolean;
  bannerRemoved?: boolean;
  state?: string;
  district?: string;
  groundId?: string;
  groundName?: string;
  startsOn?: string;
  format?: string | null;
  franchisesRequired?: number | null;
  playersRequired?: number | null;
  franchiseFee?: number | null;
  playerFee?: number | null;
  organizerUpiId?: string | null;
  awards?: Schemas["LeagueAwardResponse"][];
};

/** Edit mode: the league as loaded. A format outside the list is "Other" with its text. */
export function fromLeague(l: LoadedLeague): LeagueForm {
  const format = l.format ?? "";
  const awards = [...(l.awards ?? [])]
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
    .map((a) => ({ key: nextKey(), id: a.id ?? null, name: a.name ?? "", cash: plainNumber(a.cashAmount), trophy: a.hasTrophy ?? false }));
  return {
    name: l.name ?? "",
    description: l.description ?? "",
    // A logo or banner moderation removed isn't sent back (MediaUrlPolicy would refuse it anyway).
    logoUrl: l.logoRemoved ? null : (l.logoUrl ?? null),
    bannerUrl: l.bannerRemoved ? null : (l.bannerUrl ?? null),
    pendingLogo: false,
    pendingBanner: false,
    state: l.state ?? null,
    district: l.district ?? null,
    groundId: l.groundId ?? null,
    groundName: l.groundName ?? null,
    groundDistrict: l.district ?? null,
    startsOn: l.startsOn ?? null,
    format,
    formatOther: format.trim() !== "" && !(FORMAT_OPTIONS as readonly string[]).includes(format),
    franchises: l.franchisesRequired != null ? String(l.franchisesRequired) : "",
    players: l.playersRequired != null ? String(l.playersRequired) : "",
    franchiseFee: plainNumber(l.franchiseFee),
    playerFee: plainNumber(l.playerFee),
    upiId: l.organizerUpiId ?? "",
    awards,
  };
}

/** What "edited" means (the app's FormSnapshot): award keys don't count. */
function snapshot(f: LeagueForm) {
  return JSON.stringify({ ...f, groundName: null, groundDistrict: null, awards: f.awards.map(({ id, name, cash, trophy }) => ({ id, name, cash, trophy })) });
}

export function isDirty(form: LeagueForm, baseline: LeagueForm): boolean {
  return snapshot(form) !== snapshot(baseline);
}

/** Every required field still missing, in form order, with the app's message. */
export function missingFields(f: LeagueForm): [LeagueField, string][] {
  const out: [LeagueField, string][] = [];
  if (!f.name.trim()) out.push(["name", "Enter a league name"]);
  if (f.state == null) out.push(["state", "Select a state"]);
  if (f.district == null) out.push(["district", "Select a district"]);
  if (f.groundId == null) out.push(["ground", GROUND_REQUIRED_MESSAGE]);
  if (f.startsOn == null) out.push(["startsOn", "Pick a start date"]);
  const feeSet = f.franchiseFee.trim() !== "" || f.playerFee.trim() !== "";
  if (feeSet && !f.upiId.trim()) out.push(["upiId", "Required when a fee is set"]);
  return out;
}

/** "1 field needs attention" / "3 fields need attention". */
export function attentionLine(count: number): string {
  return count === 1 ? "1 field needs attention" : `${count} fields need attention`;
}

/** Digits only (capacity). */
export function digitsInput(raw: string): string {
  return raw.replace(/\D/g, "");
}

/** Digits and one decimal point (fees, cash; app amountInput). */
export function amountInput(raw: string): string {
  const kept = raw.replace(/[^\d.]/g, "");
  const dot = kept.indexOf(".");
  return dot < 0 ? kept : kept.slice(0, dot + 1) + kept.slice(dot + 1).replace(/\./g, "");
}

const intOrNull = (s: string) => (/^\d+$/.test(s.trim()) ? Number.parseInt(s.trim(), 10) : null);
const numOrNull = (s: string) => {
  const t = s.trim();
  if (!/^\d*\.?\d*$/.test(t) || t === "" || t === ".") return null;
  return Number(t);
};
const blankToNull = (s: string) => (s.trim() === "" ? null : s);

export function awardRequest(a: AwardDraft): AwardSaveRequest {
  return { name: a.name.trim().slice(0, LIMITS.awardName), cashAmount: numOrNull(a.cash), hasTrophy: a.trophy };
}

/**
 * The PUT/POST body (app buildSaveRequest). Awards go only with the create call, blank names
 * dropped; edit reconciles them with `awardOps`. Call only once `missingFields` is empty.
 */
export function toSaveRequest(f: LeagueForm, includeAwards: boolean): LeagueSaveRequest {
  return {
    name: f.name.trim().slice(0, LIMITS.name),
    description: blankToNull(f.description.slice(0, LIMITS.description)),
    logoUrl: f.logoUrl,
    bannerUrl: f.bannerUrl,
    state: f.state ?? "",
    district: f.district ?? "",
    groundId: f.groundId,
    startsOn: f.startsOn,
    format: blankToNull(f.format.trim().slice(0, LIMITS.format)),
    franchisesRequired: intOrNull(f.franchises),
    playersRequired: intOrNull(f.players),
    franchiseFee: numOrNull(f.franchiseFee),
    playerFee: numOrNull(f.playerFee),
    organizerUpiId: blankToNull(f.upiId.trim().slice(0, LIMITS.upiId)),
    awards: includeAwards ? f.awards.filter((a) => a.name.trim() !== "").map(awardRequest) : null,
  };
}

export type AwardOp =
  | { op: "add"; body: AwardSaveRequest }
  | { op: "update"; id: string; body: AwardSaveRequest }
  | { op: "delete"; id: string };

/**
 * Edit mode (app reconcileAwards): a draft with a name is added, a saved award whose name was
 * blanked or that was removed is deleted, a saved award that changed is updated.
 */
export function awardOps(loaded: AwardDraft[], current: AwardDraft[]): AwardOp[] {
  const ops: AwardOp[] = [];
  const byId = new Map(loaded.filter((a) => a.id).map((a) => [a.id as string, a]));
  const currentIds = new Set(current.map((a) => a.id).filter(Boolean));
  for (const a of current) {
    if (a.id == null) {
      if (a.name.trim()) ops.push({ op: "add", body: awardRequest(a) });
    } else if (!a.name.trim()) {
      ops.push({ op: "delete", id: a.id });
    } else {
      const o = byId.get(a.id);
      if (o && (o.name !== a.name || o.cash !== a.cash || o.trophy !== a.trophy)) ops.push({ op: "update", id: a.id, body: awardRequest(a) });
    }
  }
  for (const o of loaded) if (o.id && !currentIds.has(o.id)) ops.push({ op: "delete", id: o.id });
  return ops;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function parseIso(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCMonth() === +m[2] - 1 ? d : null;
}

/** "Tue, 12 Jan 2027" (the "Starts on" field on the boards). */
export function startsOnLabel(iso: string | null): string | null {
  if (!iso) return null;
  const d = parseIso(iso);
  if (!d) return iso;
  return `${DAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Preview card line: "{ground or district} · {d MMM}", or the placeholder (app PreviewCard). */
export function previewLine(f: Pick<LeagueForm, "groundName" | "district" | "startsOn">): { text: string; placeholder: boolean } {
  const d = f.startsOn ? parseIso(f.startsOn) : null;
  const parts = [f.groundName ?? f.district, d ? `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` : null].filter(Boolean);
  return parts.length ? { text: parts.join(" · "), placeholder: false } : { text: "Ground name · start date", placeholder: true };
}

/** Logo tile letters when a logo is set but not drawn yet ("Kochi Premier League" → "KPL"). */
export function leagueInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words.slice(0, 3).map((w) => w[0]!.toUpperCase()).join("");
}

/** Where Save goes: the league page, built from the API's id only (no open redirect). */
export function savedPath(id: string): string {
  return `/leagues/${encodeURIComponent(id)}`;
}

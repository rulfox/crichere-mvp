import type { BattingStyle, BowlingStyle, PlayingRole } from "@/lib/api";

/**
 * Profile setup rules, ported from the app's ProfileSetupViewModel / ProfileSetupState
 * (docs/WEB-W2.md). The backend is still the only judge of completeness; this drives the form.
 */

export type ProfileField = "name" | "photo" | "state" | "district" | "role" | "batting" | "bowling";

export type ProfileValues = {
  name: string;
  photoUrl: string | null;
  state: string | null;
  district: string | null;
  playingRole: PlayingRole | null;
  battingStyle: BattingStyle | null;
  bowlingStyle: BowlingStyle | null;
};

export const EMPTY_PROFILE: ProfileValues = {
  name: "",
  photoUrl: null,
  state: null,
  district: null,
  playingRole: null,
  battingStyle: null,
  bowlingStyle: null,
};

export const MIN_NAME_LENGTH = 2;
export const NAME_TOO_SHORT_MESSAGE = "Enter your full name.";
export const SAVE_FAILED_MESSAGE = "Couldn't save your profile. Please try again.";

export const ROLE_LABELS: Record<PlayingRole, string> = {
  BATSMAN: "Batsman",
  BOWLER: "Bowler",
  ALL_ROUNDER: "All-rounder",
  WICKETKEEPER: "Wicketkeeper",
};

export const BATTING_LABELS: Record<BattingStyle, string> = {
  RIGHT_HAND: "Right-hand bat",
  LEFT_HAND: "Left-hand bat",
};

export const BOWLING_LABELS: Record<BowlingStyle, string> = {
  RIGHT_ARM_FAST: "Right-arm fast",
  RIGHT_ARM_MEDIUM: "Right-arm medium",
  RIGHT_ARM_OFFBREAK: "Right-arm offbreak",
  RIGHT_ARM_LEGBREAK: "Right-arm legbreak",
  LEFT_ARM_FAST: "Left-arm fast",
  LEFT_ARM_MEDIUM: "Left-arm medium",
  LEFT_ARM_ORTHODOX: "Left-arm orthodox",
  LEFT_ARM_CHINAMAN: "Left-arm chinaman",
};

/** Mirrors the backend: only bowlers and all-rounders have a bowling style. */
export function bowlingApplies(role: PlayingRole | null): boolean {
  return role === "BOWLER" || role === "ALL_ROUNDER";
}

/** Choosing a role clears a bowling style the new role doesn't have. */
export function withRole(values: ProfileValues, role: PlayingRole): ProfileValues {
  return { ...values, playingRole: role, bowlingStyle: bowlingApplies(role) ? values.bowlingStyle : null };
}

/** Choosing a state clears the district (it belongs to the old state). */
export function withState(values: ProfileValues, state: string): ProfileValues {
  return values.state === state ? values : { ...values, state, district: null };
}

/** Save is enabled once every field the profile needs is filled (and nothing is saving). */
export function isSaveEnabled(values: ProfileValues, saving = false): boolean {
  if (saving) return false;
  if (!values.name.trim()) return false;
  if (!values.photoUrl) return false;
  if (!values.state || !values.district) return false;
  if (!values.playingRole || !values.battingStyle) return false;
  if (bowlingApplies(values.playingRole) !== (values.bowlingStyle !== null)) return false;
  return true;
}

/** The first field still missing, in the app's order; null when nothing is. */
export function firstMissingField(values: ProfileValues): ProfileField | null {
  if (!values.name.trim()) return "name";
  if (!values.photoUrl) return "photo";
  if (!values.state) return "state";
  if (!values.district) return "district";
  if (!values.playingRole) return "role";
  if (!values.battingStyle) return "batting";
  if (bowlingApplies(values.playingRole) && !values.bowlingStyle) return "bowling";
  return null;
}

/** Shown under the name after Save with fewer than 2 letters. */
export function nameError(name: string): string | null {
  return name.trim().length < MIN_NAME_LENGTH ? NAME_TOO_SHORT_MESSAGE : null;
}

export function isDirty(values: ProfileValues, loaded: ProfileValues | null): boolean {
  if (!loaded) return false;
  return (Object.keys(values) as (keyof ProfileValues)[]).some((k) => values[k] !== loaded[k]);
}

/** The request body: no bowling style for a role without one. */
export function toUpdate(values: ProfileValues) {
  return { ...values, bowlingStyle: bowlingApplies(values.playingRole) ? values.bowlingStyle : null };
}

/** Form values from `GET /profiles/me` (unknown enum strings are treated as unset). */
export function fromProfile(p: {
  name?: string | null;
  photoUrl?: string | null;
  state?: string | null;
  district?: string | null;
  playingRole?: string | null;
  battingStyle?: string | null;
  bowlingStyle?: string | null;
}): ProfileValues {
  const pick = <T extends string>(value: string | null | undefined, labels: Record<T, string>): T | null =>
    value && value in labels ? (value as T) : null;
  return {
    name: p.name ?? "",
    photoUrl: p.photoUrl ?? null,
    state: p.state ?? null,
    district: p.district ?? null,
    playingRole: pick(p.playingRole, ROLE_LABELS),
    battingStyle: pick(p.battingStyle, BATTING_LABELS),
    bowlingStyle: pick(p.bowlingStyle, BOWLING_LABELS),
  };
}

/** Up to two initials for an avatar, as the app's `initials()`: "Arjun Menon K" → "AM". */
export function initials(name: string): string {
  return name
    .split(" ")
    .filter((w) => w.trim() !== "")
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

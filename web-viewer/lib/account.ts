/**
 * My profile, Blocked people and Delete account rules (W7 boards; app OwnProfileViewModel.kt,
 * BlockedPeopleScreen, DeleteAccountViewModel.kt / AccountDeletionRepository.kt).
 */

export const DELETE_CONFIRMATION = "DELETE";

/** Confirm is enabled only for exactly DELETE (surrounding spaces ignored). */
export const canConfirmDelete = (input: string, submitting: boolean) => !submitting && input.trim() === DELETE_CONFIRMATION;
/** Any other non-empty input gets the red border and "Type it in capital letters: DELETE". */
export const showDeleteMismatch = (input: string) => input.trim() !== "" && input.trim() !== DELETE_CONFIRMATION;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "19 Dec 2026" in the browser's zone (app eraseDate); the raw text if it doesn't parse. */
export function eraseDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "Blocked 2 Dec" (no year, as the board). */
export function blockedOn(iso: string | null | undefined): string {
  if (!iso) return "Blocked";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "Blocked" : `Blocked ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export type BlockReason = "AUCTION_LIVE" | "NO_CO_ORGANIZER";
export function blockerLine(reason: BlockReason | string): string {
  return reason === "AUCTION_LIVE" ? "Auction is live. Wait for it to end." : "Add a co-organizer or mark the league completed.";
}

/** The sign-in notice after a deletion request (app PhoneEntryScreen D7). */
export const deletionNotice = (erasesOn: string) => `Your account will be deleted on ${eraseDate(erasesOn)}. Sign in before then to keep it.`;
export const WELCOME_BACK = "Welcome back. Your account deletion was cancelled.";

export const PHOTO_CHANGE_FAILED = "Couldn't change your photo. Check your connection and try again.";
export const PHOTO_UNAVAILABLE = "Photo upload isn't available right now. Try again later.";

/** sessionStorage flag Sign in sets when the account came back from deletion; AppChrome shows WELCOME_BACK once. */
export const RESTORED_KEY = "crichere.accountRestored";

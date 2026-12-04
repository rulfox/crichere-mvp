# New feature: account deletion

**The reference is `Crichere Account Deletion.dc.html`.** Frame IDs D1–D10 on that board belong to this feature only. They are not the Dashboard D frames on `Crichere All Screens.dc.html`. Build the light-theme frames. The dark-theme frames (D3b, D4, D6 dark) are a proposal for later. The spacing, type and colour specs are in the cards beside D3b, D4 and D6c.

## 1. Entry → `OwnProfileScreen.kt`
- **D1:** add a "Delete account" row below Log out. It's a 48dp text button in the error colour `#8C1D12`, Instrument Sans 600 14, with no border or fill. It must look quieter than Log out (outlined). Tapping it opens `DeleteAccountScreen`.

## 2. New `DeleteAccountScreen.kt` + `DeleteAccountViewModel`
- Top bar: back arrow and the title "Delete account". On open, the screen calls the eligibility check every time. The result is one of four states: Loading, CanDelete, Blocked or Error.
- **D2 Loading:** a spinner with "Checking your leagues…", skeleton rows, and a disabled Delete button.
- **D3a/D3b CanDelete:**
  - Heading "Delete your account", then "You'll be signed out on all your devices straight away."
  - A green box: "14 days to change your mind" / "Nothing is erased until <date>. Sign in again before then and the deletion is cancelled."
  - An "Erased after 14 days" list: phone number, profile and photo, payment screenshots, leagues you follow.
  - A "Kept" card: past results and rosters, with a "Deleted user" preview using the neutral avatar.
  - Only if the server returns leagues to hand over: a "Leagues you organize" list. Each row has the league logo, the name and "→ Passes to <co-organizer>" (see D3b).
  - Bottom bar: a "Delete account" button, filled `#8C1D12` with white text, 52dp tall, radius 26. It opens the confirm dialog (D6).
- **D4 Blocked:**
  - Heading "You can't delete your account yet".
  - One row per blocking league: logo, name, and the reason line in the server's words. The two reasons are "Auction is live. Wait for it to end." (gavel icon, `#6E4700`) and "Add a co-organizer or mark the league completed." (person_add icon, brand green).
  - Each row has a chevron and opens that league's detail screen (E).
  - Footnote: "Nothing has changed on your account."
  - There is **no Delete button** in this state. The bottom bar has an outlined "Check again" button that re-runs the check.
- **D5 Error:** a cloud_off icon, "Couldn't check your account" / "Check your connection and try again. Nothing has been deleted.", and an outlined Retry button.

## 3. Confirm dialog → `DeleteAccountConfirmDialog.kt` (D6a–e)
- Title "Delete your account?". Body: "You'll be signed out on all your devices. Your account is erased on <date> unless you sign in before then."
- The field is labelled "Type DELETE to confirm" and uses a monospace font. Set the keyboard to capitals and turn autocorrect off.
- Confirm is enabled only when the trimmed input is exactly `DELETE` (case-sensitive).
- **D6b:** any other non-empty input, e.g. "delete", gives a red border and the helper "Type it in capital letters: DELETE".
- **D6d Submitting:** the field and Cancel are disabled, the confirm button shows a spinner with "Deleting…", and the dialog can't be dismissed by back or tapping the scrim.
- **D6e Failure:** the dialog stays open with an inline error, "Couldn't delete your account. Check your connection and try again.", and Confirm is enabled again.

## 4. After deleting → `AuthNavHost.kt` / session
- **D7:** on success, clear the local session, clear the back stack and go to Sign in (A). Show a dismissible amber notice above the form, once only: "Your account will be deleted on <date>. Sign in before then to keep it." Date format: `25 Oct 2026`.
- **D8:** if the server says a pending deletion was cancelled at sign-in, show a snackbar once on the first screen: "Welcome back. Your account deletion was cancelled."

## 5. Handover notice → `LeagueDetailScreen.kt` (D9)
- Show this to the new organizer after a handover: a dismissible green notice at the top of the content, above the organizer menu. Text: "The previous organizer deleted their account. You're now the organizer of <league>." Once dismissed, it stays hidden. Store the dismissal on the server per user and league, so it doesn't come back on another device.

## 6. Deleted user display (D10a, D10b)
- Wherever a user's `deleted` flag is true (player rows, the franchise owner line, auction results and rosters), show the name as "Deleted user" in the muted colour `#5A665D`.
- The avatar is neutral: a grey circle (`#E3E8DD`) with a filled person icon (`#8A948C`). Never show a photo or initials.
- Make this a shared `UserAvatar` / `UserName` component so every screen gets it.

## 7. Data/API
- `GET /account/deletion-check` returns:
  - `{ status: "ok", erasesOn, handovers: [{leagueId, leagueName, newOrganizerName}] }`, or
  - `{ status: "blocked", leagues: [{leagueId, leagueName, reason: "AUCTION_LIVE" | "NEEDS_CO_ORGANIZER"}] }`.
- `POST /account/delete` revokes every session for the user and returns `erasesOn`. The server re-checks the blocking conditions and returns `blocked` if they now apply. In that case, close the dialog and show D4.
- The sign-in response gets a `deletionCancelled: true` flag (for D8).
- The server job, 14 days after deletion:
  - erases the phone number, profile, photo, payment screenshots and follows;
  - sets `deleted = true` on the user and keeps results and rosters;
  - makes the earliest co-organizer (by when they were added) the organizer of each league the user organized, and creates the D9 notice for them.

## iOS
Build the same screens in SwiftUI. Use a NavigationStack back chevron for the top bar. D6 is a custom sheet or alert with a TextField and the same enable rule. D8 uses a toast in place of the Android snackbar.

## Open decisions
- Whether the D9 notice should also be shown to the other co-organizers, or only to the new organizer.
- Dark mode is out of scope for now (assumed above).

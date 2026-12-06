# Web W6: My profile, blocked people, delete account (W7 canvas) and the web states (W8 canvas)

Build phase W6 of the web app (`docs/WEB-PARITY.md` §8: co-organizers, report/block, blocked people, suspended,
delete account, Web Push). Co-organizers moved to W5 (WEB-W5 D27); report/block and suspended were built in W3b and
W1. Decisions continue the numbering.

**Status (2026-12-06):** built on `web-w5`. W7 Account & trust canvas (https://claude.ai/artifact/LSMRS3sTwYJcaySvNYUBJV,
source `docs/design/web/W7/`) and W8 States canvas (https://claude.ai/artifact/FtkVcDy6pm6xcbWrZaMav3, source
`docs/design/web/W8/`) approved as drawn by the owner 2026-12-06.

## 1. Scope

| Screen | Boards | Android source |
|---|---|---|
| My profile (photo options, details, Blocked people, Edit profile, Log out, Delete account, legal) | W7 `Main`, `profile-desktop`, `profile-states` | `OwnProfileScreen.kt`, `OwnProfileViewModel.kt` |
| Blocked people | W7 `blocked-notif-states` | `ModerationUi.kt` (BlockedPeopleScreen) |
| Delete account (check, can delete, blocked, confirm typed DELETE, failed) | W7 `delete-phone`, `delete-desktop`, `delete-states` | `DeleteAccountScreen.kt`, `DeleteAccountConfirmDialog.kt`, `DeleteAccountViewModel.kt`, `AccountDeletionRepository.kt` |
| Sign-in notice after a deletion request; "Welcome back" after a sign-in cancels it | (app only) | `PhoneEntryScreen.kt` D7, `AuthNavHost.kt` |
| Offline, 404, server error, unsupported browser, keyboard focus | W8 all | (web only) |

## 2. Decisions

| # | Decision | Why |
|---|---|---|
| D32 | **Web Push and the W7 "Notifications" row wait for their own phase.** Owner, 2026-12-06. | Needs VAPID keys, a service worker and backend web subscriptions; the rest of W7 doesn't depend on it. |
| D33 | Edit profile reuses the setup form at `/profile/edit` with the app's "Edit profile" title and back to My profile. | The app's edit mode is the setup screen (ProfileSetupScreen `isEditMode`); no separate board. |
| D34 | After a deletion request this browser's session ends and Sign in shows the app's notice ("Your account will be deleted on {date}. Sign in before then to keep it."), carried in the URL (`?deleted=`); a sign-in that answers `accountRestored` shows "Welcome back. Your account deletion was cancelled." once. | App parity (AccountNotices); the server already revoked every refresh token. |

## 3. Security

- Every call goes through the `/api/v1` proxy with the session. Delete requires the typed `DELETE` (client) and the
  backend re-checks blockers (409 shows them). After the request the BFF cookie is dropped (`/api/auth/logout`).
- The `?deleted=` value is only shown as a date when it parses; it is never put into HTML unescaped.
- The photo change uploads to the person's own presigned key, then PUTs the profile (as setup does).
- Blocked people's photos are never shown (neutral person icon), as in the app.

## 4. What was built

- `/profile` (`MyProfile.tsx`): photo with options sheet (View photo in the lightbox, Choose new photo → crop → upload
  → profile save), straight to the picker when there is no photo ("Add a photo so organizers recognise you"), details
  card, Blocked people with the count, Edit profile, Log out with the confirmation, Delete account, Terms / Privacy
  Policy; load failure with Retry. The old "Sign out" stub (`SignOutButton.tsx`) is gone.
- `/profile/blocked` (`BlockedPeople.tsx`): rows with "Blocked 2 Dec" and Unblock, "{name} unblocked" with Undo
  (blocks again), the app's failure line, the empty state.
- `/profile/delete` (`DeleteAccount.tsx`): the check on every visit, can-delete page (erase date, what is erased /
  kept, leagues that pass to a co-organizer), blocked page with Check again, failed check with Retry, the typed-DELETE
  dialog ("Type it in capital letters: DELETE", "Deleting…", failure line).
- `/profile/edit` (D33). Sign in: the deletion notice and the "Welcome back" snackbar (D34).
- Rules in `lib/account.ts` (tested). W7 board CSS under `.app .w7`, plus build rules (boards' inline styles, the
  photo sheet as a centred dialog from 600px, the delete action bar pinned on phones).
- W8: already built in W1 (offline bar, 404, server error, unsupported browser, focus ring, Skip to content; WEB-PARITY
  §9); its CSS is the W8 board CSS. Approval recorded here; no change needed.
- Icons: `photo_camera`, `delete`, `person`.
- Computed styles checked against W7 `Main`, `profile-desktop`, `blocked-notif-states`, `delete-phone`, `delete-desktop`:
  match apart from data colours, the deferred Notifications row, and the item below.

### Adaptations

- The Blocked people count sits next to the chevron; the board's two `margin-left: auto` push it to the middle.
- The photo options sheet is a centred dialog from 600px (only the phone sheet is drawn).
- Your own name heading is an `h2` under the page's `h1` "My profile" (the board has two `h1`s).

## 5. Tests

- Unit: `lib/account.test.ts`. e2e `e2e/web-app-w7.spec.ts` (mocks: `mock-app.mjs` profiles, `mock-w3.mjs` blocks with a
  per-user seed / reset, `mock-w7.mjs` deletion): profile on a phone (details, count, photo change, edit, log out),
  blocked people (unblock, Undo, empty), delete (typed DELETE, signed out, sign-in notice), blocked and failed checks.
- The W1 session test now logs out through My profile's confirmation.

## 6. Not verified

- Real S3 profile photo change and the lightbox on phones; Web Push (D32).
- The real backend's deletion grace period and the `accountRestored` sign-in (mock auth never answers it).
- Screen readers on the photo sheet and the delete dialog.

# Web W3: league detail, join, claim

Build phase W3 of the web app (`docs/WEB-PARITY.md` sections 8 and 9). Branch `web-w3`. Decisions continue the
WEB-PARITY / WEB-W1 / WEB-W2 numbering.

**Status (2026-12-05):** W3 canvas (https://claude.ai/artifact/197XTm7JP8sqyXq3m2Lz5M, source `docs/design/web/W3/`)
approved as drawn, W3b (the states the first pass left out, D22) drawn and built 2026-12-05. Everything is built and
tested on branch `web-w3` (§7, §8).

## 1. Scope

| Screen | Boards | Android source |
|---|---|---|
| League detail (visitor, member, organizer, completed, auction live, couldn't load) | W3 `Main`, `detail-tablet` (signed out), `detail-desktop`, `detail-states`, `organizer-*`, `dialog-states` | `LeagueDetailScreen.kt` |
| Report, block, request to leave | W3 `moderation-states` | `ModerationUi.kt`, `LeaveDialog` |
| Join as player (UPI, proof) | W3 `join-phone`, `join-desktop` (QR), `join-states` | `JoinLeagueScreen.kt`, `PaymentProof.kt` |
| Claim a franchise (name, logo, proof) | W3 `claim-phone`, `claim-states` | `ClaimFranchiseScreen.kt` |
| Payment screenshot viewer | W3 `viewer-desktop` (lightbox) | `ScreenshotViewerScreen.kt` |

## 2. Decisions

| # | Decision | Why |
|---|---|---|
| D18 | **`/leagues/<id>` becomes league detail for everyone; the live-auction viewer moves to `/leagues/<id>/auction`.** "Watch the auction" and "Copy watch link" point there; W5 later replaces it with the new auction screen. Share cards (`opengraph-image`, metadata) stay on `/leagues/<id>`. Owner, 2026-12-05. | Matches the app, where a league link opens detail. Old shared links still work (one tap from the auction). Android App Links already cover `/leagues/*`. |
| D19 | **Signed out, the web hides player names and photos; the API is unchanged.** The server-rendered page leaves them out too. Owner, 2026-12-05. | Matches the W3 board ("Player names and photos show after you sign in"). `GET /leagues/{id}` stays public with names, as the live viewer and share cards need them; privacy here is page-level only. |
| D20 | **Organizer items for screens not built yet are hidden until their phase:** Edit league (W4), Auction settings and Manage co-organizers (W6), Open auction / Auction results (W5). W3 shows Share, Copy watch link, Mark completed, payment screenshots, Remove and Approve/Dismiss leave. Owner, 2026-12-05. | Same approach as "Create a league" in W2: no button that leads nowhere. "Edit league" turned on by WEB-W4 D26. |
| D21 | **Desktop join draws the UPI QR in the browser** with one npm QR encoder (latest stable, checked live when added), as SVG. Owner, 2026-12-05. Built with `qrcode-generator` 2.0.4 (checked live 2026-12-05: no dependencies, own types, MIT) rather than `qrcode` 1.5.4, which pulls `yargs` and `pngjs` for its CLI. | A laptop has no UPI app; no server route or abuse limits needed; works offline. |
| D22 | **States the app has but the W3 canvas doesn't draw get Claude Design boards first** (prompt in §6). Everything drawn is built now; those states stay out until their boards are approved. Owner, 2026-12-05. | Keeps "design only via Claude Design"; no invented layouts. |

## 3. Gaps found in the spec

1. `/leagues/<id>` was the public live viewer and the target of every share link and App Link: D18.
2. The signed-out board hides player names the public API returns: D19.
3. The organizer menu links to W4/W5/W6 screens: D20.
4. The web has no QR encoder: D21.
5. Payment screenshots are private (`leagues/{id}/payments/`): the organizer and the payer get short-lived presigned
   GET links in `paymentScreenshotUrl`. The lightbox needs "Couldn't load this screenshot." + Retry that
   re-fetches the league for a fresh link (app: `ScreenshotViewerScreen.kt`).
6. Screenshot upload: same presigned POST flow and bucket as profile photos (the `crichere.com` POST CORS rule
   already covers it); the app re-encodes to JPEG quality 90, longest side 2048 px.
7. Signed-out Join, Claim and Follow go to sign in with `next` back to the same page; `/leagues/<id>` stays
   public while `/leagues/<id>/join` and `/leagues/<id>/claim` need a session (`proxy.ts`).
8. The app builds `upi://pay?pa=<upiId>&…` without encoding the UPI ID; the web encodes every parameter.
   Small app fix to make too.
9. Mobile follow-up: the app writes "refunds/disputes -- that's between…" with two hyphens; the web uses an em
   dash (W3 canvas note).

## 4. Security analysis

- **Payment screenshots:** only ever shown from the backend's presigned links (the backend binds the key to the
  payer, `PaymentScreenshotUrlSigner`); never stored or cached by the web. Detail pages are `private, no-store`
  when signed in, as they carry those links and membership state.
- **Signed-out render:** built from an anonymous backend call; no session data in the HTML; player names left out
  (D19).
- **UPI link and QR:** built with `URLSearchParams` from the organizer's UPI ID, the payee name and the amount, so a
  value can't add or override parameters; the QR shows exactly that link.
- **Writes** (join, claim, follow, leave, remove, mark completed, report, block) go through the `/api/v1` proxy:
  session, Origin check, header allowlist. The backend stays the only judge of who may do what.
- **Uploads:** proof and franchise logo via presigned POST for the caller's own key; browser re-encodes to JPEG
  (drops EXIF).
- **Share / copy:** Web Share API where present, otherwise the clipboard; links are built from the league id only.

## 5. Owner tasks

- W3b boards: say if anything should change (built as drawn, §8).
- Before production: the W2 media bucket CORS rule (`POST` from `https://crichere.com`) also covers screenshot and
  logo uploads.

## 6. Boards still needed (D22)

Drawn 2026-12-05 as W3b on the W3 canvas (`docs/design/web/W3/gen.py`, CSS in `w3.css` "W3b"): `blocked-states`,
`blocked-desktop`, `roster-states`, `report-states`, `report-desktop`, `moderation-states2`, `claim-desktop`,
`viewer-error`. Phone boards copy `ModerationUi.kt` (ReportSheet steps, BlockDialog failure, BlockSnackbar,
BlockedOrganizerNotice / Banner, LeagueEndLinks), `NoticeCard` (E3), `DismissibleNotice` (handover), the
Registration full pill and `EmptyRosterText`, and `PaymentProof.kt` uploading. Item 9's Claim compact row was not
drawn: the approved claim-states board already uses the Join proof card. Web-only, for review: report as a dialog from
600px, claim on desktop in the join-desktop layout, blocked organizer on desktop, gold Retry in the lightbox, dialogs
in the approved W3 style. The list that was drawn (kept as the brief):, to add to the W3 canvas (same design system, same `app.css`/`w3.css` classes, phone 390
boards unless stated, copy exactly as written; text in quotes comes from the Android app):

> Add a "W3b · Undrawn states" row to the W3 League detail & joining canvas. Reuse the existing W3 classes
> (`.bannerh`, `.regcard`, `.notice`, `.pl`, `.roster`, `.sheetb`, `.dlg`, `.fcard`, `.thumbrow`, `.lightbox`); no new
> colours outside the tokens. Boards:
>
> 1. **Blocked organizer, not a member** (phone + desktop 1280): the league page is replaced by a notice. Title
>    "You blocked this league's organizer". Body "Anil organizes this league. While they're blocked, its details stay
>    hidden from you. They haven't been told." Buttons "Unblock Anil" and "Go to Home".
> 2. **Blocked organizer, you are a member** (phone): normal page, league logo/banner/description shown as removed
>    (neutral tile), banner "You blocked Anil Kumar, who organizes this league. Their logo, banner and description
>    are hidden." with an "Unblock" button.
> 3. **Handover notice** (phone, organizer): dismissible notice above the organizer menu: "The previous organizer
>    deleted their account. You're now the organizer of Kochi Premier League."
> 4. **Leave requested, member view** (phone): warning card "Requested to leave" / "You stay listed until the
>    organizer approves or dismisses it." in place of the Request to leave button.
> 5. **Full league** (phone, visitor): disabled "Registration full" in place of Join as Player; Claim a Franchise
>    hidden when franchises are full; follow pill reads "Follow for updates" when both are full.
> 6. **Empty rosters, organizer** (phone): "Players · 0" with "No players yet." and "Franchises · 0" with
>    "No franchises yet."
> 7. **Report, step 2 and results** (phone sheet + desktop dialog): step 2 with back arrow, "Report Joseph Mathew",
>    reason chip, label "Add details" / "Optional", placeholder "What should our team look at?", helper "Helps the
>    team find it faster.", counter "0 / 500", checkbox "Also block this person" / "Hides their photo and uploads
>    from you. They aren't told.", button "Send report"; the Something else variant ("Tell us what's wrong" /
>    "Required", "Describe the problem in a sentence or two.", "Needed so the team knows what to check."); error
>    "Your report didn't send. Your text is still here." with "Retry"; sent "Thanks. Our team will review this." /
>    "Joseph won't be told who reported them. If something breaks our rules, we'll remove it." / "Done"; already
>    reported "You've already reported this. Our team will review it." / "Your earlier report is still open, so this
>    one wasn't sent again." / "WHAT YOU WROTE" + text / "Done". Also the league report step 1 (REPORT A LEAGUE,
>    reasons "Inappropriate image or text", "Hate or harassment", "Betting or gambling", "Fake or scam league",
>    "Something else").
> 8. **Claim a franchise, desktop 1280**: same layout idea as join-desktop (form left, payment right, UPI QR).
> 9. **Proof uploading** (phone, Join and Claim): thumbnail with "42%", "Uploading…", progress bar, caption
>    "payment-proof.jpg · 412 KB", "Cancel"; Claim's compact row ("Screenshot attached" · "388 KB").
> 10. **Lightbox couldn't load** (desktop): "Couldn't load this screenshot." / "Check your connection and try
>     again." with "Retry".
> 11. **Block dialog failure + snackbars** (phone): "Couldn't block Joseph. Check your connection and try again.
>     Nothing has changed yet." with "Try again"; snack "Joseph Mathew blocked" with "Undo".
> 12. **End-of-page links** (phone + desktop): "Report league" for non-organizers and "Block organizer" for
>     signed-in people who aren't the main organizer, with the league report sheet from item 7.
> 13. **Organizer action failed** (phone): a remove / approve / dismiss that the backend refuses, e.g. "The auction
>     has started, so the rosters can't change now." near the roster.

## 7. What was built

- Routes (D18): `/leagues/<id>` (`app/leagues/[id]/page.tsx`) is league detail; the live viewer moved to
  `/leagues/<id>/auction`; join and claim are `/leagues/<id>/join` and `/claim`. They sit beside the share card
  (`opengraph-image.tsx`), outside the `(webapp)` group, and wrap themselves in `components/app/WebAppFrame.tsx`
  (`.app root`, browser check, AppChrome, `app-ui.css`), which the `(webapp)` layout now uses too. Share metadata
  moved to `lib/league-metadata.ts` (both detail and auction). The landing page's "Watch a live auction" opens
  `/auction`. With `WEB_APP_ENABLED` off, `/leagues/<id>` still renders the old viewer.
- Signed out the page is rendered on the server from an anonymous call with `players` emptied before it reaches
  the client (D19, `withoutPlayers`); signed in the server calls the backend with the session (membership, signed
  screenshot links) and the browser reloads the league after every change, as the app does.
- `proxy.ts`: join and claim need a session and a complete profile (sign in comes back to them); detail and auction
  stay public; detail is in the matcher so the cookie is refreshed before the page reads it.
  `next.config.ts`: `private, no-store` on detail, join and claim (not `/auction`, not the share card); CSP `img-src`
  adds the media upload origin (local mock S3; production is already covered by `https:`).
- Logic in `lib/league-detail.ts` (who is organizer/member, which blocks show, labels, roster order, subtitles,
  awards, `upiLink`, error maps, `toDetailLeague` defaults), QR in `lib/qr.ts`, calls in `lib/client/app-api.ts`
  (league, follow, complete, upload URLs, join, claim, row actions, blocks), proof encoding (`encodeWhole`, JPEG 90,
  longest side 2048, `jpegName`) in `lib/client/photo.ts`.
- Components: `LeagueDetail.tsx` (detail, row ⋮ menu, Mark completed / Request to leave / Block dialogs),
  `ScreenshotLightbox.tsx`, `JoinLeague.tsx`, `ClaimFranchise.tsx`, `PaymentParts.tsx` (pay-to box / QR, proof
  card, check sheet, upload hook), `FlowPage.tsx`, `Snack.tsx`; `PhotoCrop` gained `variant="logo"` (square window;
  phone is the full-screen claim-states G2 preview); `ShellNav pushed` drops the bottom bar; 21 Material Symbols
  added to `Icon.tsx`.
- CSS: the W3 board rules were already in `app-ui.css` (normalized diff against `w3.css`: identical); "W3 build
  additions" hold the page layout (one DOM, phone rules under 600px), real images in tiles, lightbox, snack host,
  join/claim columns, proof rows and check sheet. Checked against the boards with computed styles (Playwright,
  `getComputedStyle` + positions relative to the banner / summary row) at 390, 834 and 1280: positions match; the
  remaining differences are data, D20-hidden rows, the boards' fallback-font metrics and the items under
  Adaptations.

### Adaptations (differ from the boards or the app)

- Dates follow the app: "Starts 12 Jan 2027" (the boards write "12 January 2027"), as W2 did.
- The organizer phone board leaves out Awards and the member board leaves out the auction button; the web shows both
  for every viewer, as the app does (the desktop boards have them).
- With no banner the banner area is the board's plain `--pc` block (the app shows a back bar instead).
- Signed out, the auction button reads "Watch the auction" (detail-tablet); "Get the app" shows only when
  `NEXT_PUBLIC_PLAY_STORE_URL` is set; the phone banner has no back button.
- D20: the organizer menu has only Mark completed. "Auction results" (completed league) stays: it opens
  `/leagues/<id>/auction`, whose viewer already shows the results.
- Dialog buttons are plain as drawn (the app's Mark completed and Send request are red); Block is the drawn red pill.
  Mark completed says "Completing…" while it runs.
- Remove has no confirmation, as in the app. Organizer errors say what happened instead of the app's raw exception
  text.
- Proof checklist labels are the board's ("Amount", "UPI ID", "Reference / UTR no."); the app adds the values.
- "Joining as" adds the bowling style (join boards); the app stops after the batting hand.
- `.txtact` links render at the boards' 500 weight (the port's prefixed selector had made them 600; W2's back links
  change too).
- Claim's logo tile is a true 76 px square (the board's flex row squeezes it to 70 px).
- Upload URL: `uploadUrl + key + "?v=" + random`, as the app.
- The share fallback copies "text + link" and says "Link copied" (no board).

## 8. W3b built (D22)

Owner said continue after the W3b boards were published (2026-12-05); taken as approval, no canvas comments. Built
from the boards, replacing the interim versions:
- Blocked organizer (R9a): someone with no row who blocked the organizer sees only the notice (phone: back bar;
  from 600px: under the Leagues link, 560px column); "Unblock {name}" brings the league back with the unblocked
  snack. The server also reads `GET /blocks`, so the league never flashes before the notice.
- Member who blocked the organizer (R9b): logo, banner and description shown as removed, banner row with Unblock.
- Handover notice for the new main organizer, dismissed for good (`POST /leagues/{id}/handover-notice/dismiss`).
- Leave-requested card (hourglass), "Registration full" with its icon, empty roster lines, organizer error line.
- End links: "Report league" (signed-in non-organizers) and "Block organizer" (not the main organizer, not deleted,
  not already blocked; a co-organizer can block the main organizer, as in the app).
- Report (`components/app/ReportSheet.tsx`): row ⋮ menu "Report" and "Report league"; reason, details (Something
  else needs text, 500 characters), "Also block this person" (blocks after the report is sent; the blocked snack shows
  once the sheet closes), sent, already reported (409 `REPORT_ALREADY_OPEN`) with what you wrote, and the
  didn't-send error with Retry. Phone: bottom sheet; from 600px: the report-desktop dialog.
- Block failure line + "Try again", proof "Uploading…" row (percent on the thumbnail, bar, mono caption, Cancel),
  lightbox couldn't load with the gold Retry, Claim on desktop (already matched claim-desktop).
- Fixed while here: the row ⋮ menu opened below the window for rows near the bottom; it now opens above them.

Still not from a board: the join/claim error banner (`.notice err`) and "Choose a JPEG, PNG or WebP image up to
5 MB." for a file that isn't an image (same as W2).

## 9. Tests

- Unit (vitest): `lib/league-detail.test.ts` (21: roles, visibility, labels, registered card, roster order and
  subtitles, awards, UPI link encoding with `&`/`=` in the values, share/watch/sign-in links, D19 strip, error maps,
  defaults), `lib/qr.test.ts` (size, finder patterns, stability), `jpegName` in `photo.test.ts`, proxy cases for
  join/claim (sign in with `next`, profile setup) and public detail/auction.
- W3b unit cases: blocked-organizer visibility and notice text, uploads hidden for members, end links by role,
  report body / Something else gate / sent line (25 in `league-detail.test.ts`).
- e2e `e2e/web-app-w3.spec.ts` (16; W3b adds: report a person + also block + already reported, report a league on
  desktop with a failed send and Retry, block organizer → notice (also after reload) → unblock, member banner,
  handover dismissed for good) with `e2e/mock-w3.mjs`: signed-out page (no player names in the HTML or RSC
  payload, no-store, Join → sign in → back to join); paid join on a phone (exact `upi://` parameters, checklist gates
  "Use this", attach, registered card "Paid ₹500 · proof sent …"); desktop QR + Copy UPI ID + upload failure and
  Retry; no-UPI notice; free join; claim (name required, logo crop + upload, 429 message, success "You own …");
  organizer (approve/dismiss/remove, lightbox open/zoom/Esc, couldn't load); Mark completed (live auction waits,
  409 snack with Open auction, success → completed page); member (follow, copy watch link, request to leave, block +
  Undo); full league; 404; moved viewer; no sideways scroll and skip link at 390/834/1280.
  `league-viewer.spec.ts` and `home.spec.ts` now use `/leagues/<id>/auction`.
- e2e fixes found while here: the mock's `expire-access` / `revoke-all` and the fake-S3 failure switch were global,
  so parallel specs ended each other's sessions or uploads; they now take `?user=` / `?prefix=`.

## 10. Not verified yet

- Real S3 upload of screenshots and logos from the browser (needs the media bucket CORS rule from W2) and real signed
  screenshot links in the lightbox.
- Scanning the 132 px QR off a laptop screen with GPay / PhonePe / Paytm; "Pay via UPI" opening a UPI app on Android
  Chrome and iOS Safari.
- Web Share on phones (Android Chrome, iOS Safari); clipboard on iOS Safari.
- iOS Safari picking HEIC screenshots; very large screenshots on low-memory phones.
- Real backend: redaction of screenshot links for co-organizers, the order of rows, 409/429 paths.

## 11. App follow-ups

- `upi://pay`: encode `pa` (gap 8) and send `am` as a plain amount.
- Disclaimer "--" → em dash (gap 9).

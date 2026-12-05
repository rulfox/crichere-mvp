# Web W3: league detail, join, claim

Build phase W3 of the web app (`docs/WEB-PARITY.md` sections 8 and 9). Branch `web-w3`. Decisions continue the
WEB-PARITY / WEB-W1 / WEB-W2 numbering.

**Status (2026-12-05):** gap analysis and decisions done. The W3 canvas
(https://claude.ai/artifact/197XTm7JP8sqyXq3m2Lz5M, source `docs/design/web/W3/`) is still waiting for the owner's
review; the build starts after approval.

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
| D20 | **Organizer items for screens not built yet are hidden until their phase:** Edit league (W4), Auction settings and Manage co-organizers (W6), Open auction / Auction results (W5). W3 shows Share, Copy watch link, Mark completed, payment screenshots, Remove and Approve/Dismiss leave. Owner, 2026-12-05. | Same approach as "Create a league" in W2: no button that leads nowhere. |
| D21 | **Desktop join draws the UPI QR in the browser** with one npm QR encoder (latest stable, checked live when added), as SVG. Owner, 2026-12-05. | A laptop has no UPI app; no server route or abuse limits needed; works offline. |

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

- Review the W3 canvas (approve or comment) before the build.

# Web W5: auction settings, co-organizers, live auction

Build phase W5 of the web app (`docs/WEB-PARITY.md` sections 8 and 9). Decisions continue the WEB-PARITY /
WEB-W1…W4 numbering.

**Status (2026-12-06):** built on `web-w5` (§7): auction settings, co-organizers, the live room. W5 Management canvas (https://claude.ai/artifact/HXR4oCjFrf3C2AEtsMSfBm, source
`docs/design/web/W5/`) approved as drawn by the owner 2026-12-06; D27–D29 answered (recommendations taken); D31 kept;
D30 changed to a custom picker (boards then build, pending). Building on branch `web-w5` (from `web-w4`). The live auction boards (W6
canvas, `docs/design/web/W6/`) were approved 2026-12-05.

## 1. Scope

| Screen | Boards | Android source |
|---|---|---|
| Auction settings (edit + read-only once started, bid steps "Same amount always" / "Changes with price", scheduled time) | W5 `Main`, `settings-phone-same`, `settings-desktop`, `settings-states` | `AuctionSettingsScreen.kt`, `AuctionSettingsViewModel.kt`, `BidLadder` |
| Manage co-organizers (phone lookup, grant, revoke) | W5 `roles-phone`, `roles-desktop`, `roles-states` | `ManageRolesScreen.kt`, `ManageRolesViewModel.kt` |
| Live auction for bidders (franchise owners) and the organizer; between players; dead end; end dialog; results | W6 `Main`, `bidder-*`, `organizer-*`, `between-phone`, `deadend-*`, `dock-states`, `end-dialog-*`, `results-*`, `states-phone` | `AuctionLiveScreen.kt`, `AuctionViewModel.kt`, `AuctionPresentation.kt` |
| Entry points | organizer menu "Auction settings", "Manage co-organizers" (hidden by WEB-W3 D20); the auction button on league detail | `LeagueDetailScreen.kt` `OrganizerMenu` |

## 2. How the app does it (reference)

- **Auction settings:** `PUT /leagues/{id}/auction-settings` (organizer only, full replace): base price, purse,
  squad min/max, bid increment, optional bid ranges (at most 10, `MAX_BID_RANGES`), scheduled time. Validation on Save:
  "Required", "Enter a number", "Must be more than 0", "Use whole rupees", "Enter a whole number", "Can't be less than
  the min"; range rows: "End price must be more than ₹X.", "Adding ₹S each time won't land exactly on ₹U." with "Try"
  chips, "Higher prices should add more. Make this more than ₹P."; "Pick a time later than now."; the amber squad note
  ("N franchises with up to M players each need T players, but the league is set for P. Some squads may not fill.");
  the "Bids will go" preview. Errors: `AUCTION_ALREADY_STARTED` "The auction has started, so these settings can't
  change now." (no retry), `BID_RANGES_INVALID` "Some price ranges aren't valid. Check them and try again.", else
  "Couldn't save settings. …" with Retry; success "Auction settings saved". Read-only once the auction started.
- **Co-organizers:** `POST /leagues/{id}/roles/lookup` by 10-digit phone ("Enter a valid 10-digit mobile number.",
  "No user found with that phone number.", `RATE_LIMIT_EXCEEDED` "Too many lookups. Try again in a few minutes."),
  `POST /leagues/{id}/roles` grant (`ROLE_ALREADY_GRANTED`, `CANNOT_GRANT_ROLE_TO_ORGANIZER` with their copy),
  `DELETE /leagues/{id}/roles/{roleId}` revoke ("Couldn't revoke access.").
- **Live auction:** public SSE `GET /leagues/{id}/auction/stream` (state snapshots; reconnect pill "Reconnecting" /
  "Connection lost" + Retry after 30 s / "Back online" 1.5 s); bids `POST /auction/bids` with the step chip (WEB-PARITY
  D10) and the app's bid errors (`BID_TOO_LOW`, `ALREADY_LEADING`, `SQUAD_FULL`, `PURSE_EXCEEDED`, `BID_NOT_ON_LADDER`
  with "Try" amounts, `RATE_LIMIT_EXCEEDED`, closed player); organizer `start`, `next-player`, `sold`, `unsold`,
  `undo`, `toggle-exceed-purse`, `end` with the end dialog copy (`AuctionPresentation.kt`); results
  `GET /auction/results`.

## 3. Gaps found

1. **The W5 canvas is not approved yet** (design first): settings and co-organizer screens wait for it.
2. **Phase split.** WEB-PARITY §8 puts co-organizers in W6, but the W5 canvas draws them with auction settings, and
   both are rows of the same organizer menu: D27.
3. **Live stream on the web.** The stream is public; the existing viewer (`/leagues/<id>/auction`, WEB-W3 D18) reads
   it straight from the backend. Bids and organizer actions need the session: D28.
4. **One auction page or two.** Visitors already see the viewer at `/leagues/<id>/auction`; franchise owners and the
   organizer need the W6 bidder / organizer layouts: D29.
5. **Scheduled time picker.** The app uses Android date and time pickers in the device's zone; a browser has
   `datetime-local` (its own picker, the browser's zone): D30.
6. **Co-organizer lookup by phone** reveals whether a number has an account (the backend rate-limits it); the web
   must not make it easier to enumerate: D31.
7. The organizer menu rows hidden by WEB-W3 D20 ("Auction settings", "Manage co-organizers") turn on with this phase.

## 4. Decisions

D27, D28, D29: owner 2026-12-06, the recommendation each time. D31: owner 2026-12-06, kept as recommended.
D30: owner 2026-12-06 chose a **custom date-time picker** over the browser's `datetime-local` (same look in every
browser). Not built yet: boards first (no web picker is drawn), then build; until then the native field stays. The
§7 adaptations were accepted by the owner 2026-12-06.

| # | Question | Recommendation | Why / trade-off |
|---|---|---|---|
| D27 | What does phase W5 build? | **The W5 canvas (auction settings + co-organizers) and the live auction (W6 canvas) for bidders and the organizer.** | Matches the canvases and the organizer menu; the alternative (co-organizers in W6 as WEB-PARITY §8 says) leaves a menu row hidden one phase longer. |
| D28 | How does the browser talk to the live auction? | **Stream straight from the backend (public SSE, as the viewer does); bids and organizer actions through the `/api/v1` session proxy.** | No long-lived connections through Next.js; the stream carries nothing private. Alternative: proxy the stream through the BFF (one origin, but every viewer holds a server connection). |
| D29 | Where do bidders and the organizer bid? | **The same `/leagues/<id>/auction` page; signed-in franchise owners get the bidder layout, the organizer gets the organizer layout, everyone else the existing viewer.** | One link for everyone (the share card already points there). Alternative: a separate signed-in route. |
| D30 | Scheduled auction time on the web | **Superseded 2026-12-06 (owner): our own picker, see §9.** Was: **Native `datetime-local` over the board field, in the browser's time zone, shown in the board's format.** | Browser picker, keyboard and screen-reader support for free; same as the W4 date field. |
| D31 | Co-organizer lookup | **Same endpoint and copy as the app; digits only, +91 shown fixed; no lookup on every key (only on the button), so the backend limit is the only throttle needed.** | Parity, no extra enumeration surface. |

## 5. Security analysis

- **Writes** (settings, roles, bids, organizer actions) only through the `/api/v1` proxy (session cookie, Origin
  check, header allowlist); the backend decides organizer / co-organizer / franchise owner and enforces the rate limits
  (bids, lookups).
- **Stream:** public, read-only, no token in the URL (D28); CSP `connect-src` already allows the API origin.
- **Phone lookup:** returns a name for a number; shown only to the league's organizer; nothing cached in the browser;
  the input is never put in a URL.
- **Bids:** amounts sent as numbers from the parsed input; the server checks the ladder, purse and squad; the UI never
  trusts its own minimum.
- **Double actions:** organizer buttons disable while a call runs (the app's `runOrganizerAction`), so a double click
  doesn't sell twice; the server rejects stale actions (`AUCTION_NOT_IN_PROGRESS`).
- **Routes:** settings and co-organizer pages need a session and a complete profile (`proxy.ts`),
  `private, no-store`, `noindex`.

## 6. Owner tasks

- Review the W5 canvas (approve, or comment on the boards).
- Answer D27–D31.

## 7. What was built

- **Auction settings** `/leagues/<id>/auction-settings` (`AuctionSettings.tsx`): When (date-time over the board field,
  ✕ clears with "Auction time cleared" / Undo, a new past time blocks Save, a saved time that passed warns),
  Franchises, Bidding ("Same amount always" / "Changes with price", range rows "₹X to [ ] add [ ]", Try chips,
  "Bids will be" preview fitted to the line, "+ Add another price range" up to 10), squad note, Save in the phone bar /
  desktop action bar, summary column from 600px, locked once the auction started. Rules in
  `lib/auction-settings.ts`, bid ladder in `lib/bid-ladder.ts` (both with the app's test tables).
- **Co-organizers** `/leagues/<id>/co-organizers` (`CoOrganizers.tsx`): phone lookup (+91 sanitising as sign-in),
  grant and revoke with confirmations, a co-organizer removing themselves leaves the page.
- **Live room** `/leagues/<id>/auction` (`AuctionRoom.tsx`, `useLiveRoom.ts`, `lib/auction-room.ts`): signed in as the
  organizer, a co-organizer or a franchise owner (D29), otherwise the viewer as before. Stream straight from the backend
  (D28) with the app's pill timers; bids and organizer actions through the proxy. Board CSS (`w6.css`) ported to
  `components/app/auction-room.css` under `.app .au` (higher than the web app's own `.app .x` rules; the board classes
  `notice`, `center`, `pl`, `lead` renamed `anotice`, `acenter`, `stpl`, `stlead`/`tlead` because the web app's rules
  of the same name add properties).
- Organizer menu: "Auction settings", "Manage co-organizers" (WEB-W3 D20 rows on). Shared organizer-page loader
  (`lib/server/organizer-league.ts`), also used by Edit league. `proxy.ts` and `private, no-store` for the new pages;
  the auction page is in the proxy matcher (session refresh) and `no-store` (it now renders per person).
- Icons: `skip_next`, `undo`, `stop_circle`, `account_balance_wallet`, `visibility`, `expand_less`
  (= `keyboard_arrow_up`).
- Checked with computed styles against W5 `Main`, `settings-phone-same`, `settings-desktop`, `settings-states`,
  `roles-phone`, `roles-desktop` and W6 `Main`, `organizer-phone`, `bidder-desktop`, `organizer-desktop`: sizes,
  colours and positions match apart from data, the boards' focused field and font metrics.

### Adaptations

- Range rows: the ✕ reaches 10px into the row's right padding so a row fits one line at 390px with the real fonts (the
  board measured with a narrower fallback font).
- Range mistakes show the app's sentence and Try chips ("Adding ₹1,200 each time won’t land exactly on ₹25,000. Try
  ₹1,000 ₹1,250"); the board shortens it to "Check this amount. Try …".
- The app's "Bids are recorded here only…" note under the budget is left out (not on the board, and it pushed the
  layout); the live room keeps it (board). The app's "N players and N franchises have joined" card is not drawn and not
  built.
- A set auction time shows ✕ to clear it (app); the board shows the calendar icon only.
- Co-organizer rows have no masked phone (the API doesn't return it); a "(you)" suffix marks your own row (the app's
  "You" tag is undrawn).
- The live room shows up to 5 recent bids on every width (app); phone boards show fewer for space. Results open one
  card at a time (app); the desktop board shows two open.
- Save failure on settings: the board's card with the app's reason line (started / ranges invalid / try again /
  connection).

### Tests

- Unit: `lib/bid-ladder.test.ts`, `lib/auction-settings.test.ts`, `lib/auction-room.test.ts`, proxy routes. 267 pass.
- e2e: `e2e/web-app-w5.spec.ts` (mock `mock-w5.mjs`: menu, settings desktop and phone, locked, co-organizers) and
  `e2e/web-app-w6.spec.ts` (mock `mock-w6.mjs` with an auction state machine and a live SSE stream: organizer phone
  start → next → sold → end → results; owner desktop Try chips, step, Enter, leading, outbid, standings; visitors get
  the viewer).

### Not verified

- The real backend's stream through Railway's proxy with many viewers; reconnect timings on flaky mobile networks.
- Co-organizer actions in the room (mock has none); two organizers acting at once (server rejects stale actions).
- Real date-time pickers on iOS / Android browsers; time zones other than IST.
- The connection pill states and the dead-end card are covered by unit logic and board CSS only, not by e2e.

## 9. D30 date-time picker (owner 2026-12-06)

The owner chose our own picker over the browser's `datetime-local` (same look in every browser). Boards drawn the
same day on the W5 canvas (row "Auction date & time picker": `picker-states`, `picker-desktop`; sources in
`docs/design/web/W5/`, generator `gen_picker.py`), ported from the app's J10/J11/J13 dialogs
(`AuctionSettingsScreen.kt` `ScheduleDatePicker` / `ScheduleTimePicker`), approved as drawn.

Built on `web-d30-picker` (PR #24):
- `lib/date-picker.ts` (unit tested): Sunday-first month grid, day/month steps, J10 headline / J13 "Pick a date",
  J11 title, 12/24-hour from the browser locale, dial maths (24-hour inner ring 12–23), browser-zone instant,
  opening state (7:00 pm default; a past saved day isn't pre-selected).
- `components/app/DateTimePicker.tsx`: date dialog (past days off, Previous month off at the current month, Next only
  once a day is picked, arrow keys move days), then the time dialog (hour/minute boxes, the dial picks the hour then
  moves to minutes, digits and arrows type, AM/PM, Back keeps the date); Esc or the scrim closes; focus stays inside.
- `ScheduleField` opens it from a field button; the ✕ clear and "Auction time cleared · Undo" are unchanged; a
  past time still shows "Pick a time later than now." (only today can produce one now).

Tests: unit (12 new); the W5 phone settings e2e drives the picker (month arrows, J13 state, day, typed time, past
time); a picker e2e (keyboard day, Back keeps the date, dial hour then minute, Esc). Computed CSS vs the boards:
exact, except the phone board squeezes the dialog to 326 px (its scrim padding plus the dialog's max-width); the
page keeps the drawn 328 px.

Not verified: touch dragging on the dial on real phones; screen readers (the dial is `aria-hidden`, the hour and
minute buttons and AM/PM carry the value); 24-hour locales beyond the unit tests.

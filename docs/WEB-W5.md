# Web W5: auction settings, co-organizers, live auction

Build phase W5 of the web app (`docs/WEB-PARITY.md` sections 8 and 9). Decisions continue the WEB-PARITY /
WEB-W1…W4 numbering.

**Status (2026-12-06):** W5 Management canvas (https://claude.ai/artifact/HXR4oCjFrf3C2AEtsMSfBm, source
`docs/design/web/W5/`) approved as drawn by the owner 2026-12-06; D27–D29 answered (recommendations taken); D30, D31
built as recommended (owner to confirm). Building on branch `web-w5` (from `web-w4`). The live auction boards (W6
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

D27, D28, D29: owner 2026-12-06, the recommendation each time. D30, D31: not answered; built as recommended, owner to
confirm.

| # | Question | Recommendation | Why / trade-off |
|---|---|---|---|
| D27 | What does phase W5 build? | **The W5 canvas (auction settings + co-organizers) and the live auction (W6 canvas) for bidders and the organizer.** | Matches the canvases and the organizer menu; the alternative (co-organizers in W6 as WEB-PARITY §8 says) leaves a menu row hidden one phase longer. |
| D28 | How does the browser talk to the live auction? | **Stream straight from the backend (public SSE, as the viewer does); bids and organizer actions through the `/api/v1` session proxy.** | No long-lived connections through Next.js; the stream carries nothing private. Alternative: proxy the stream through the BFF (one origin, but every viewer holds a server connection). |
| D29 | Where do bidders and the organizer bid? | **The same `/leagues/<id>/auction` page; signed-in franchise owners get the bidder layout, the organizer gets the organizer layout, everyone else the existing viewer.** | One link for everyone (the share card already points there). Alternative: a separate signed-in route. |
| D30 | Scheduled auction time on the web | **Native `datetime-local` over the board field, in the browser's time zone, shown in the board's format.** | Browser picker, keyboard and screen-reader support for free; same as the W4 date field. |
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

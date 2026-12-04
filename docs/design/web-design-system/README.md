# Crichere

Crichere runs cricket league auctions for local leagues in India: organizers create a league, players and franchise
owners join, and the auction happens live on everyone's phone. This system is the look of the **Android app as
built** (Jetpack Compose, `mobile/androidApp`), written down so the **web app** can match it exactly. Someone who
switches between the app and the web should find the same screens, words and buttons in the same places.

Source of every value: `mobile/androidApp/src/main/kotlin/com/crichere/app/ui/theme/` (Color.kt, Type.kt,
Theme.kt), `CrichereComponents.kt`, `CrichereFields.kt`, and the "Crichere KMM Mobile App Design" boards
(saved in the repo at `docs/design/mobile/`). Where a board and the app differ, the app wins.

## Rules for the web

1. **At phone width the web is the app.** Same layout, copy, order and states as the Android screen. Only
   web-only needs (browser sign-in check, notifications permission, keyboard focus, file picking) add anything.
2. **Wider screens reuse, never restyle.** Tablet (600–1023px, `bp-tablet`) and desktop (≥ 1024px,
   `bp-desktop`) rearrange the same components (rail or sidebar instead of the bottom bar, two columns instead of
   one). No new colours, fonts, corner sizes or icons.
3. **Light only, except the live auction.** The app is light-only; the live auction is always dark (`auction-*`
   tokens). The web does the same until the app gets a dark mode.
4. Pieces marked **web addition** or **proposed** have no Android original and wait for the owner's review.

## Voice

Plain, specific, calm. Sentence case, no exclamation marks, no blame. Say what happened and what to do next:
"Couldn't load your leagues. Check your connection and try again." Money is always ₹ in JetBrains Mono with Indian
grouping: `₹500`, `₹15,000`, `₹1,25,000`. Bids and purses are ₹ too, as the app writes them (`rupees()`). "Organizer", "Log out", "Edit league" are the
app's words; keep them.

## Colour

Green is the brand: `primary` `#1B5E20` for the main action, links and selection, `primary-container` for
selected pills and chips. Pages sit on `background` `#F5F6F1`; cards are `surface` white with an
`outline-variant` hairline. Text is `ink`, then `ink-muted` for secondary lines. `ink-subtle` is 3.1:1 on white:
timestamps and chevrons only, never body copy.

Status colour appears only where it means something: `error` for broken input and failures, `warning-container`
for "something is off but you can continue". The live auction has its own dark set: `auction-gold` is reserved
for the live moment (Live chip, Place Bid, Sold, the leading tile) and `auction-alert-ink` for outbid, errors and
lost connection. The current bid itself is white. League logos without an image use `tile-1` … `tile-5`, picked by league id.

## Type

Three families, all files included under `fonts/`:

- **Archivo** (`--font-display`) for the wordmark, page titles (800, 28px, −0.84px) and league names on cards
  (700, 15px).
- **Instrument Sans** (`--font-sans`) for everything else: 15px 600 buttons, 14px body and field text, 12.5px
  meta lines, 11px field labels.
- **JetBrains Mono** (`--font-mono`) for money, points, phone numbers, OTP digits and timers, always
  `font-variant-numeric: tabular-nums` so numbers don't jump while the auction runs. The current bid is 700 36px, white.

## Shape and space

Corners carry the hierarchy: 9px filter chips, 12px fields, 14px notice cards and list rows, 16px league cards,
pill buttons (`radius-pill`), 28px dialogs. Spacing steps are 4, 8, 12, 14, 16, 20, 24 (and 32 for the desktop
gutter). Buttons and fields are 52–54px tall; nothing clickable is smaller than 44px. The system is flat:
hairlines, not shadows. Only the snackbar and the create-league button lift off the page.

## Iconography

Material Symbols Rounded, weight 400, 24px grid, outlined by default and filled for the selected or done state
(selected nav tab, following, SOLD). The `Icons` asset group holds the exact 64 outlined and 10 filled glyphs the
app uses; on the web load the same set from the Material Symbols Rounded font. Icons are 22px in navigation, 20px
in notices and 18px in chips.

## Components

Static renditions of the app's components with their web states: Button, TextField, FilterChip, LeagueCard,
ListRow, NoticeCard, Dialog, Snackbar, TitleBar, AppNavigation (phone bar, tablet rail, desktop sidebar) and
AuctionPanel. Screens are designed on separate Design canvases (W1–W8) built from these parts.

## Not in this system yet

- Screen-specific parts (bid dock, roster rows with menus, ground map sheet, photo crop, OTP boxes) are drawn on
  the screen canvases first and added here once approved.
- Dark mode for the non-auction pages: the app has none.
- The snackbar shadow approximates the app's 18dp elevation; Compose elevation has no exact CSS form.

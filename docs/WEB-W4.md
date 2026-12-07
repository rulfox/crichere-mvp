# Web W4: create and edit a league, grounds and map

Build phase W4 of the web app (`docs/WEB-PARITY.md` sections 8 and 9). Branch `web-w4`. Decisions continue the
WEB-PARITY / WEB-W1…W3 numbering.

**Status (2026-12-05):** built on `web-w4` (§7): create / edit league, ground search and register on the map,
logo and banner crop, "Use my location" (league form and profile setup), entry points. W4 canvas
(https://claude.ai/artifact/24X1uoeQLkCU5NXP8UU6Gp, source `docs/design/web/W4/`) approved as drawn. The Google Maps
browser key (§6) is still needed before the map can be checked against the real service; until it is set the map,
"Register a new ground" and "Use my location" stay hidden.

## 1. Scope

| Screen | Boards | Android source |
|---|---|---|
| Create a league / Edit league (form + "How it will look") | W4 `Main`, `create-phone-lower`, `create-tablet`, `create-desktop`, `create-states` | `LeagueCreationScreen.kt`, `LeagueCreationViewModel.kt` |
| Ground search and register (map) | W4 `ground-states`, `ground-desktop` | `GroundMapPicker.kt` (`GroundRegisterOverlay`) |
| Logo and banner crop | W4 `crop-desktop`; phone: PhotoCropSheet | `PhotoCropSheet.kt` |
| Entry points turned on | "Create a league" (dashboard), "Create" (My leagues empty), "Edit league" (organizer menu) | hidden until W4 (WEB-W2 adaptations, D20) |
| "Use my location" on profile setup | W1 profile boards | hidden until W4 (D16) |

## 2. How the app does it (reference)

- **Create:** `POST /leagues` (name, description, state and district *names*, groundId, startsOn, format, capacities,
  fees, organizerUpiId, awards with blank names dropped). Logo/banner can only be uploaded once the league exists
  (`POST /leagues/{id}/logo-upload-url` / `banner-upload-url`, keys `leagues/{id}/logo-{uuid}.jpg`), so Save then
  uploads and sends `PUT /leagues/{id}` with the URLs. A retry after a partial failure PUTs the league it already
  created.
- **Edit:** `PUT /leagues/{id}` (full replace; awards ignored), then awards reconciled with
  `POST/PUT/DELETE /leagues/{id}/awards[/{awardId}]`, then images, then PUT again. Organizer or co-organizer.
- **Validation (on Save only):** "Enter a league name", "Select a state", "Select a district", "Select a ground or
  register a new one", "Pick a start date", "Required when a fee is set" (UPI ID); banner "N fields need attention"
  and a scroll to the first one.
- **Grounds:** `GET /grounds?search=` on every keystroke (name `LIKE`, public), rows "{name} -- {district}";
  "Can't find it? Register a new ground" opens a full-screen Google map with a fixed centre pin, a place search
  (default: the free Android Geocoder on the search key, India only, 5 results), "New ground name", Register →
  `POST /grounds` (name, the form's state and district, lat/lng). No duplicate check anywhere.
- **Crop:** logo square (≤1024 px, JPEG 88), banner 16:9 exactly 1280×720 (JPEG 85).
- **Use my location:** device position + Android Geocoder → `adminArea`/`subAdminArea` matched to state/district names;
  failure is silent.
- **Errors:** every save failure is one snackbar, "Couldn't save the league. Check your connection and try again."
  with Retry; the server's `FEE_LOCKED`, `CAPACITY_BELOW_ACTIVE_COUNT`, `ORGANIZER_UPI_REQUIRED`,
  `RATE_LIMIT_EXCEEDED` are not told apart.
- **Discard:** "Discard changes?" / create "This league won't be created." / edit "Your edits won't be saved. The
  league stays as it was." / "Keep editing" · "Discard".

## 3. Gaps found

1. **The web has no geocoder.** The app searches places and turns a position into state/district with Android's
   free Geocoder. A browser needs a web service for both: D23.
2. **The map needs a browser key.** Google Maps JavaScript runs in the page, so its key is public; it must be locked
   to crichere.com (HTTP referrers) and to the APIs we use. Owner task.
3. **"Use my location"** (league form and, from D16, profile setup) depends on D23.
4. **Edit locks the app never explains:** changing a fee once people have paid (`FEE_LOCKED`) or lowering capacity
   below the people already in (`CAPACITY_BELOW_ACTIVE_COUNT`) fails with the generic message: D24.
5. **The W4 canvas note:** "Couldn't save the league" card wording is new (the app uses a snackbar): check against
   I12 in the canvas review.
6. **Routes:** create at `/leagues/new` (a static segment, ahead of `/leagues/<id>`), edit at `/leagues/<id>/edit`,
   both need a session and a complete profile (`proxy.ts`), `private, no-store`.
7. **Completed leagues:** the app hides "Edit league" once completed, the backend still accepts the PUT; the web
   follows the app (no edit entry on a completed league).
8. Search rows use "--" in the app ("{name} -- {district}"): D25.

## 4. Decisions

| # | Decision | Why |
|---|---|---|
| D23 | **Google Maps JavaScript + Geocoding API with one browser key restricted to crichere.com.** Place search on Enter like the app's default (India only, 5 results); reverse geocoding for "Use my location" on the league form and profile setup (ends D16). Owner, 2026-12-05. | Same Google map as the board; app parity; cost only past Google's monthly free usage. |
| D24 | **Edit locks use the app's single message for now** ("Couldn't save the league…"); specific copy for `FEE_LOCKED` / `CAPACITY_BELOW_ACTIVE_COUNT` comes later with a board, app too. Owner, 2026-12-05. | No invented copy; parity. |
| D25 | "--" in ground rows | " · " on the web, app follow-up |
| D26 | Entry points | Turn on "Create a league", "Create" and "Edit league" with W4 |

D23, D24 owner 2026-12-05; D25, D26 accepted with the decision set (2026-12-05). D26 supersedes WEB-W3 D20 for
"Edit league"; D23 ends WEB-W2 D16.

## 5. Security analysis

- **Map key:** public by nature. Restrict to HTTP referrers `https://crichere.com/*` (+ the Railway domain if used,
  `http://localhost:3000/*` for development on a separate key) and to Maps JavaScript + Geocoding only; set a daily
  quota. Never use the Android key or a server key in the browser. Read from `NEXT_PUBLIC_GOOGLE_MAPS_KEY`; with no
  key the map and "Use my location" are hidden and ground search still works (our own API).
- **CSP:** widened **only when `NEXT_PUBLIC_GOOGLE_MAPS_KEY` is set**, with the hosts Google's Maps JavaScript CSP
  guide lists: `script-src` + `https://*.googleapis.com https://*.gstatic.com *.google.com https://*.ggpht.com
  *.googleusercontent.com blob:`; `img-src` + the same Google image hosts; `connect-src` + `https://*.googleapis.com
  *.google.com https://*.gstatic.com data: blob:`; `style-src` + `https://fonts.googleapis.com`; `font-src` +
  `https://fonts.gstatic.com`; `frame-src` + `*.google.com`; `worker-src 'self' blob:`. (The plan said
  `maps.googleapis.com` only; the map loads tiles, fonts and workers from the other hosts, so the guide's list is
  used.) Without a key nothing widens.
- **Writes** (league, awards, grounds, upload URLs) go through the `/api/v1` proxy (session, Origin check, header
  allowlist); the backend decides who may edit (organizer or co-organizer) and enforces the rate limits (20 leagues
  / 20 grounds / 30 upload URLs per hour).
- **Images:** presigned POST for the league's own key; the browser re-encodes to JPEG (drops EXIF); the backend only
  accepts URLs under that league's keys (`MediaUrlPolicy`).
- **Location:** asked only when the person taps "Use my location"; `geolocation=(self)` already in
  `Permissions-Policy`; coordinates go to Google's geocoder only for that tap and to our backend only as a ground pin.
- **User text** (names, descriptions, award names): React escapes it; lengths capped to the backend's limits in the
  inputs (200 / 4000 / 100 / 255).
- **Open redirect:** Save goes to `/leagues/<new id>` built from the API response id only.

## 6. Owner tasks

- **Done 2026-12-06 (owner asked me to set it up):** Maps JavaScript API + Geocoding API enabled in project
  `crichere`; browser key "Maps JS web (crichere.com)" restricted to `https://crichere.com/*` and
  `https://www.crichere.com/*` and to those two APIs; daily caps 300 map loads and 300 geocoding requests
  (`billable_default`, per project), inside Google's free monthly usage; `NEXT_PUBLIC_GOOGLE_MAPS_KEY` set on the
  web-viewer service in Railway.

## 7. What was built

- Routes: `/leagues/new` (`app/leagues/new/page.tsx`) and `/leagues/<id>/edit` (`app/leagues/[id]/edit/page.tsx`),
  both in `WebAppFrame`, `noindex`, rendered per request. Edit loads the league on the server with the person's
  session; anyone but the organizer or a co-organizer, and a completed league, is sent to the league page; a 404 is
  the not-found page; any other failure shows "Couldn't load this league" with Retry (app LoadError). Only the
  form's fields are sent to the browser. `proxy.ts`: both need a session and a complete profile; `next.config.ts`:
  `private, no-store` on edit (`/leagues/new` is covered by `/leagues/:id`).
- Logic, unit tested: `lib/league-form.ts` (form model, `fromLeague` with Other formats, dirty check, required fields
  and their messages, "N fields need attention", digit/amount inputs, save request, award reconciliation, preview
  line, "Tue, 12 Jan 2027"), `lib/geo.ts` (India box and zooms, search queries "query, District, State" then bare,
  Google result → title/subtitle, state/district matching from address components, pin line).
- Calls in `lib/client/app-api.ts` (create / update league, logo and banner upload URLs, awards, grounds search and
  create). Banner encoding in `lib/client/photo.ts` (exactly 1280×720, JPEG 85); the logo uses the existing square
  crop (≤1024, JPEG 88).
- Google: `lib/client/maps.ts` loads Maps JavaScript once with the key (`v=weekly`, `loading=async`, region IN) and
  uses `importLibrary("maps" | "geocoding")`; place search, reverse geocoding and the device position. A page that
  already has `window.google.maps` uses it (the e2e stand-in).
- Components: `LeagueForm.tsx` (create + edit; phone: the cbar with ✕, title and Save pill; 600px+: "Leagues" /
  league-name back link, Cancel and Save, the form beside the sticky "How it will look" card), `GroundPicker.tsx`,
  `GroundRegister.tsx` (phone: full screen; 600px+: the ground-desktop dialog), `useMyLocation.ts`, `Select.tsx`
  (the W2 select, now shared, with the W4 form look and error state). `PhotoCrop` gained `leagueLogo` and `banner`
  variants (16:9 window: 300×169 on phones, 560×315 in the crop-desktop dialog). `ProfileForm` shows "Use my
  location" (D16 ends). Entry points (D26): Dashboard "Create a league" (header button from 600px, FAB on phones,
  W2 boards), My leagues empty state "Create", organizer menu "Edit league" (not on a completed league).
- Save, as the app: enabled once something changed; a tap with gaps shows every gap inline, the sticky count banner,
  scrolls to the first gap's section and focuses its field; the gaps then follow the form as it is edited. The league
  is saved first (awards go with the create call), then the logo and banner upload with "Uploading N%" (pill and the
  tile), then a PUT with their URLs, then the league page. A retry after a failed step updates the league already
  created instead of creating another; on edit, award steps that went through are remembered so a retry never adds
  an award twice (the app's reconcile would). Leaving with edits asks "Discard changes?" (✕, Cancel, the back link,
  and the browser's own prompt on reload/close).
- Icons added to `Icon.tsx` (Material Symbols Rounded 400, `@material-symbols/svg-400` 0.50.0): `my_location`,
  `wallpaper`, `edit`, and the filled `stadium_fill`, `location_on_fill` (the boards' `ic f`).
- CSS: the W4 board rules (`W4CSS` in `gen.py`) ported to `app-ui.css` (normalized diff: identical), then "W4 build"
  rules: the boards' inline styles as classes, real inputs (textarea, date input over the board field, search
  inputs), focus and busy states, the live map, the register dialog's phone layout, the dashboard FAB. Checked with
  computed styles (Playwright, positions relative to the cbar / content / map / dialog) against `Main`,
  `create-phone-lower`, `create-desktop`, `create-tablet`, `ground-states` I4/I5/I11/I15, `create-states` I12 and the
  discard dialog, `ground-desktop`, `crop-desktop`: sizes, colours, fonts and positions match; the remaining
  differences are data (edit league vs the board's create data, images not set), state (Save disabled until an
  edit), the boards' fallback-font text widths (1–4%), and the items below.

### Adaptations (differ from the boards or the app)

- **Awards on desktop: two per row.** The board writes the first two cards as `inline-block; width: calc(50% - 6px);
  margin-right: 8px`, which overflows, so it renders three stacked cards, two of them half width. Built as a two-column
  grid (each card 50% − 6px). Owner accepted 2026-12-06.
- **Register dialog pin line on desktop:** the board nests the line in `.dlg`, so it picks up the dialog paragraph
  style (13.5px, body colour); the web keeps the hint style (12px, muted) it has on the phone board. Owner accepted 2026-12-06.
- **Phone register map fills the screen** (flex); the board's frame leaves ~90px blank under a 520px map.
- **Save failed** is the board's card (I12), kept on screen at the bottom of the form (sticky) instead of the app's
  snackbar; it goes away on the next edit. No Retry button (Save is the retry), as on the board.
- **Ground rows** are the board's two lines (name, district) (D25 " · " is in the row's accessible name).
  "Can't find it? Register a new ground" shows in the results card once something is typed (board I4); the app shows
  it under the field all the time, but board I15 (empty field) has none.
- **Error fields** float their label (boards I11, I15): "Ground" over "Search grounds" in red.
- **Starts on** shows the board's "Tue, 12 Jan 2027" (the app: "12 Jan 2027"); the picker is the browser's own date
  picker over the board field.
- **Amounts** show as typed ("5000"); the board writes "5,000".
- **Selected ground** says "Selected · {district}" (board) from the ground's district; the app says "Selected" above
  the name.
- **Edit back link** names the league (as join/claim do); the board only draws create ("Leagues").
- **Phone edit bar** keeps the board's ✕ (the app shows "Cancel" text in edit mode).
- **Place search** results list and "No match…" sit under the search box (app); the board draws the message inside
  the box. The hint stays at the bottom (board).
- **Map failed to load:** a cloud icon and "Check your connection and try again." over the map; undrawn, app copy.
- **Bad image pick:** "Choose a JPEG, PNG or WebP photo up to 5 MB." under the preview (W2 copy); undrawn.
- **Format:** the "Format name" field (app) appears under Schedule & format when Other is picked; undrawn on the
  boards.
- **"Use my location"** shows a spinner in the pill while locating; any failure is silent (app).

### Tests

- Unit (vitest): `lib/league-form.test.ts`, `lib/geo.test.ts`, banner crop/encode in `lib/client/photo.test.ts`,
  create/edit routes in `proxy.test.ts`. 244 tests pass.
- e2e (`e2e/web-app-w4.spec.ts`, mock `e2e/mock-w4.mjs`, Google replaced by an injected stand-in, geolocation
  stubbed): entry points; create on a phone (gaps, focus, ground search, Other format, input filtering, awards,
  logo + banner crop and upload, saved data incl. both image URLs); a failed upload then Save again (one league);
  edit on desktop (Change ground, register a ground: name / pin errors, no-match, place pick, register; awards
  renamed / removed / added with the exact calls); failed edit save then retry (award not added twice); discard
  dialog; "Use my location" on the form and profile setup; access (visitor, completed) and no sideways scroll at
  390/834/1280. Full suite: 73 tests; the W2 and W3 specs were adjusted (W3: "Edit league" now shows, D26; the fake
  S3 failure switches are scoped per spec so parallel runs don't fail each other's uploads).
- `tsc`, `next build` clean; lint: no new findings (the two `react-hooks` errors in `Dashboard.tsx` / `MyLeagues.tsx`
  are on master already).

### Not verified

- The real Google map, geocoder and their CSP (no key yet, §6): tile loading, drag feel, place search quality for
  Indian grounds and colleges, reverse-geocode matching for every state (only Kerala/Karnataka result shapes tested),
  billing.
- Real browser location prompts (Chrome, Safari, Firefox; denied / timeout) and on phones.
- Real S3 upload of league logos and banners (bucket CORS for the `leagues/` keys) and the backend's
  `MediaUrlPolicy` accepting them.
- The browser date picker on iOS Safari / Android Chrome over the board field.
- Server edit locks (`FEE_LOCKED`, `CAPACITY_BELOW_ACTIVE_COUNT`) against the real backend (mock only answers 503).
- Co-organizer editing (mock has none).
- "Uploading N%" progress (too quick against the mock).
- W2 "new account" e2e failed 2 of 8 full runs during W4 (District select reset mid-test, dev server); not
  reproduced in the last 5 full runs; cause not confirmed.

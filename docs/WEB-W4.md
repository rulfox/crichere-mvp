# Web W4: create and edit a league, grounds and map

Build phase W4 of the web app (`docs/WEB-PARITY.md` sections 8 and 9). Branch `web-w4`. Decisions continue the
WEB-PARITY / WEB-W1…W3 numbering.

**Status (2026-12-05):** gap and security analysis done; D23–D26 decided; W4 canvas
(https://claude.ai/artifact/24X1uoeQLkCU5NXP8UU6Gp, source `docs/design/web/W4/`) approved as drawn. Next: plan, then
build. The Google Maps browser key (§6) is needed before the map can be checked against the real service.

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

(Owner answers recorded here when given.)

## 5. Security analysis

- **Map key:** public by nature. Restrict to HTTP referrers `https://crichere.com/*` (+ the Railway domain if used,
  `http://localhost:3000/*` for development on a separate key) and to Maps JavaScript + Geocoding only; set a daily
  quota. Never use the Android key or a server key in the browser. Read from `NEXT_PUBLIC_GOOGLE_MAPS_KEY`; with no
  key the map and "Use my location" are hidden and ground search still works (our own API).
- **CSP:** `script-src` + `https://maps.googleapis.com`; `img-src` already allows `https:`; `connect-src` +
  `https://maps.googleapis.com`; `font-src`/`style-src` for Google's map tiles as their CSP guide lists. Nothing else
  widens.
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

- Create a Google Maps Platform **browser** key (Maps JavaScript API + Geocoding API),
  restricted to `https://crichere.com/*`, with a daily quota; set `NEXT_PUBLIC_GOOGLE_MAPS_KEY` on the web-viewer
  service in Railway.

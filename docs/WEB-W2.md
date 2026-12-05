# Web W2: profile setup, dashboard, My leagues

Build phase W2 of the web app (`docs/WEB-PARITY.md` sections 8 and 9). Branch `web-w2`, stacked on `web-app` (W1,
PR #15). Decisions continue the WEB-PARITY / WEB-W1 numbering.

## 1. Scope

| Screen | Boards | Android source |
|---|---|---|
| Profile setup (onboarding) | W1 `profile-phone`, `profile-tablet`, `profile-desktop`, `profile-states` | `ProfileSetupScreen.kt`, `ProfileSetupViewModel.kt`, `PhotoCropSheet.kt` |
| Leagues (dashboard tab) | W2 `Main`, `dash-tablet`, `dash-desktop`, `dash-states` | `LeagueDashboardScreen.kt`, `LeagueDashboardViewModel.kt` |
| Area filter | W2 `area-phone` (sheet), `area-desktop` (menu) | `AreaPickerSheet.kt` |
| My leagues (tab) | W2 `my-phone`, `my-desktop`, `my-states` | `MyLeaguesScreen.kt`, `MyLeaguesViewModel.kt` |

League cards open `/leagues/<id>`, which stays the existing public viewer until W3 builds league detail.
Edit profile (from My profile) reuses the same form and is wired in W6 with the My profile tab.

## 2. Decisions

| # | Decision | Why |
|---|---|---|
| D15 | **All Web Push moves to W6**, including the "Turn on notifications" card on My leagues (W2 `push-*` boards). Owner, 2026-12-05. | The ask is pointless without working push, and push needs the Firebase web SDK, a service worker, a VAPID key, a backend `webpush` block in `FcmSender` and `platform: "web"`. Fixes the §8/§9 mismatch in WEB-PARITY. |
| D16 | **"Use my location" on profile setup is hidden on the web until W4.** Owner, 2026-12-05. | The app turns coordinates into state/district with Android's Geocoder; districts have no coordinates in the backend, so the web needs Google geocoding and a browser Maps key. W4 brings that key for the ground map. Until then the web shows the State/District pickers only (differs from the approved W1 board). Dashboard "Near me" is unaffected: it sends lat/lng to `GET /leagues`. Ended by WEB-W4 D23 (built 2026-12-05). |
| D17 | **Profile photos go straight from the browser to S3** with the backend's presigned POST, same as the app. Owner, 2026-12-05. | Our server never handles the file; S3 enforces the policy (own key only, `image/jpeg`, 1 byte to 10 MB). Needs a CORS rule on the media bucket for the web origin and the bucket origin in CSP `connect-src`. |

## 3. Gaps found in the spec

1. WEB-PARITY §8 put Web Push in W6 while §9 put the notifications ask in W2: resolved by D15.
2. "Use my location" has no web geocoder: D16.
3. The board accepts "JPEG, PNG or WebP, up to 5 MB"; the backend accepts JPEG only. The browser crops to a square
   and re-encodes to JPEG (1024 px, quality 0.88, as `PhotoCropSheet.kt`) before uploading. Re-encoding also drops
   EXIF, including GPS.
4. `/profile/setup` was a placeholder from W1 ("use the app").

## 4. Security analysis

- **Upload (D17):** the browser only ever gets a presigned POST for its own `users/{id}/profile-*.jpg` key; the
  request for it goes through the `/api/v1` proxy (session + Origin check). CSP `connect-src` gains the media bucket
  origin only. The file is decoded and re-encoded in the browser, so what is sent is always a plain JPEG.
- **Location:** asked only when the person taps "Near me"; `Permissions-Policy` gets `geolocation=(self)` so
  embedded frames (Turnstile) can't ask. Coordinates go to the backend as today's app does.
- **Caching:** signed-in pages read the session cookie, so they render per request; responses must be
  `private, no-store` so no shared cache keeps one person's profile or leagues.
- **User content:** league names, grounds and logos come from other users. React escapes text; images load only
  over https (CSP `img-src`); removed logos (`logoRemoved`) show the neutral placeholder as in the app.
- **Profile save:** `PUT /profiles/me` through the proxy; the backend stays the only judge of completeness.

## 5. What was built

- `/profile/setup` (`components/app/ProfileForm.tsx`, `PhotoCrop.tsx`), `/leagues` (`Dashboard.tsx`,
  `AreaPicker.tsx`, `LeagueCard.tsx`), `/my-leagues` (`MyLeagues.tsx`); logic in `lib/profile-form.ts`,
  `lib/dashboard-state.ts`, `lib/league-ui.ts` (LeagueUi.kt port: tile colour by Java `hashCode`, short code,
  `₹` fees, dates), `lib/client/photo.ts`, calls in `lib/client/app-api.ts`.
- Session follows completeness: a proxied `PUT /profiles/me` re-seals the cookie with the new
  `profileComplete`; `proxy.ts` keeps incomplete profiles on `/profile/setup` and complete ones off it.
- Headers: CSP `connect-src` + `MEDIA_UPLOAD_ORIGIN` (default the production bucket), `geolocation=(self)`,
  `Cache-Control: private, no-store` on the app pages.
- `useModalFocus` (shared by Dialog, area picker, crop) and `useMediaQuery`.
- The generated OpenAPI types mark every field optional (the spec has no `required` lists); `app-api.ts` types
  responses with every key present, since the backend always sends every field.
- Fixed while here (W1 bug, live on production): sign in's `.split` used `min-height: 100%` inside a
  min-height-only flex column, so on desktop the hero stopped at 361px and the form sat at the top. Page
  containers now `flex: 1 0 auto` in `.app.root`; e2e checks sign in fills the window at 390/834/1280.

### Adaptations (differ from the boards or the app)

- "Create a league" (dashboard) and "Create" (My leagues empty state) are hidden until W4 builds the form.
- Location off: browsers can't open settings, so the card says "Allow location in your browser's site
  settings to see leagues near you, or pick your area below." with only "Not now".
- A complete save goes to `/leagues` (the app opens My profile; that tab is W6).
- Profile State/District/role/style fields are the board's outlined field over a native `<select>` (keyboard,
  screen reader and the phone's own picker); the open list is drawn by the browser, not an M3 menu.
- Photo crop from 600px is a dialog laid out like W4 `crop-desktop` (not yet approved) with the circle window
  and the profile copy ("drag or scroll to adjust"); phone is the app's C3 sheet. Keyboard: arrows move,
  +/- zoom.
- A picked file that isn't JPEG/PNG/WebP, is over 5 MB or can't be decoded shows "Choose a JPEG, PNG or WebP
  photo up to 5 MB." under the photo row (new wording; the app's picker only offers images).
- My leagues row dates follow the app (`d MMM yyyy`, "3 Feb 2027"); the approved W2 board shows "3 Feb".
- Near-me pill uses an em dash ("Showing nearest leagues — tap to clear"), as the W2 canvas note asks.

## 6. Tests

- Unit (vitest, 189 in all): `lib/profile-form.test.ts`, `lib/dashboard-state.test.ts`, `lib/league-ui.test.ts`,
  `lib/client/photo.test.ts`, `lib/server/http.test.ts`, plus proxy/api-proxy cases for the cookie update and
  the completeness redirects.
- e2e `e2e/web-app-w2.spec.ts` (mock backend `e2e/mock-app.mjs`, fake S3): new account → setup (bowling field
  appears for all-rounders, S3 failure then Retry, one-letter name refused) → save lands on Leagues with a new
  cookie and the tabs open; upload URL unavailable; non-image refused; dashboard cards (fee, Free, `n joined`,
  removed logo), state/district search, Esc, no results + Clear filters; near me granted (nearest first, area
  chips locked) and denied (location-off card); My leagues sections, long name keeps its date, empty, couldn't
  load; no sideways scroll and first Tab on the skip link at 390/834/1280.

## 7. Not verified yet

- Real S3 upload from the browser: needs the media bucket CORS rule (below); iOS Safari photo picking and HEIC
  (decode support varies); very large photos on low-memory phones.
- Native select menus against the board's look; the crop dialog against W4's review.
- Location-off copy and "Not now" only; real browsers' permission prompts on Android Chrome and iOS Safari.
- Near me against the real backend's distance order; dashboard and My leagues with real data (long lists, slow
  network).

## 8. Owner tasks before production

- Media bucket CORS: allow `POST` from `https://crichere.com` (and the Railway domain if it is used).

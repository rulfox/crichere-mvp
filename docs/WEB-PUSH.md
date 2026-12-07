# Web Push (web app phase after W6)

Boards: W2 `push-states`, `push-desktop` (ask card on My leagues, browser prompt, blocked); W7 `blocked-notif-states`
"Web: notification settings" and the My profile "Notifications" row (`Main`, `profile-desktop`).
Earlier decisions: WEB-W2 D15 (all Web Push moves to W6), WEB-W6 D32 (own phase).

## 1. Gap analysis

App reference: `CrichereFirebaseMessagingService.kt` (token → `POST /me/device-tokens` platform `ANDROID`; tap opens
`crichere://leagues/{id}`), `AuthNavHost.kt` (asks for the permission on entering the main area), logout unregisters.

Backend (`notification/FcmSender.kt`): every push is `sendToUser(userId, leagueName, body, {leagueId})` through FCM.
Sends today: auction live (players + franchise owners), sold / unsold (player), leave requested / approved / dismissed,
co-organizer added / revoked, organizer handover on account purge. **No outbid push, and followers get nothing.**
`platform` is free text (VARCHAR(10)), the token upsert reassigns a token to whoever registers it, unregister is scoped
to the caller's own token, account deletion drops all tokens.

Gaps found:
1. The boards promise "when a league you follow starts its auction and when you're outbid": neither is sent (D36).
2. Undrawn states: browsers without push (iPhone Safari outside a home-screen app, old browsers), settings while the
   browser blocks notifications, after "Not now" (D37).
3. Web has no service worker yet; FCM web needs one plus the Firebase web config and a Web Push (VAPID) key.

## 2. Decisions

| # | Decision | Why |
|---|---|---|
| D35 | **Firebase web.** Firebase JS SDK (`firebase/messaging`, loaded only when used) gets an FCM token with the project's Web Push key and our own service worker `/push-sw.js`; the token is saved with platform `WEB` through the existing endpoints. The service worker shows the notification and a tap opens `/leagues/{leagueId}`. No backend change. Owner, 2026-12-06. | Reuses FcmSender and the token table; one send path for app and web. |
| D36 | **Copy matches what is sent** (no new sends). Ask card: "Get told when your league's auction starts and about your leagues, even with this tab closed." Settings line: "Auctions starting, sales and league updates." Owner, 2026-12-06. | Same pushes as the app; no promise the backend doesn't keep. |
| D37 | **Hide + reuse** (iPhone Safari: see D39). No push support (or no Firebase web config): no ask card, no Notifications row, `/profile/notifications` goes back to My profile. Blocked: the settings page shows the drawn "Notifications are blocked" card instead of the switch; on My leagues it shows right after Turn on is answered with Block. "Not now" hides the ask on this browser for good; the settings row still turns it on. Owner, 2026-12-06. | Like D20 (unbuilt items hidden); no new boards. |
| D38 | **Web Push key optional.** Without `NEXT_PUBLIC_FIREBASE_VAPID_KEY` the Firebase SDK uses Firebase's default Web Push key; push turns on with the four app values. Owner asked to set everything up from the CLI, 2026-12-06. | Web Push certificates can only be generated in the Firebase console (no CLI/API); the default key is supported by the SDK and sending still needs the project's server credential. A project key can be added later (tokens then re-register). |
| D39 | **iPhone: Add to Home Screen first.** The approved W2 board has this state (sheet "Get notifications on iPhone", 3 steps, Got it); D37 wrongly hid push on iPhone. In an iPhone/iPad Safari tab (no Push API) the ask shows and Turn on opens the sheet; a web app manifest (`app/manifest.ts`, standalone, starts at /leagues) plus `appleWebApp` metadata make the Home Screen app, where iOS 16.4+ has push and the normal flow runs. No settings row in the Safari tab. Owner, 2026-12-06. | Board parity; iPhone users get push before the iOS app ships. |

## 3. Security

- The token goes only to our backend through the `/api/v1` proxy with the session; unregister is the caller's own token.
- Log out unregisters this browser's token first (app parity), so the next person on a shared computer doesn't get
  the previous account's pushes; it also deletes the token at Firebase, so a failed unregister can't keep pushes
  coming (commit security review, 2026-12-06). A sign-in by someone else re-registers a fresh token to them.
- The service worker opens only same-origin `/leagues/{id}` with an id matching `[A-Za-z0-9-]+`; anything else opens `/`.
- Firebase web config and the Web Push key are public by design (`NEXT_PUBLIC_*`); the FCM server credential stays on the backend.
- CSP: `connect-src` adds `https://fcmregistrations.googleapis.com https://firebaseinstallations.googleapis.com` only when push is configured.

## 4. Setup (done 2026-12-06)

Firebase project `crichere` (same as the Android app and the backend's service account), existing Web app
`1:111016291164:web:5bf563c4cf2e702352ef99`; its API key is the "Browser key (auto created by Firebase)", restricted
to Firebase APIs (FCM Registration and Firebase Installations enabled). Railway `web-viewer` now has
`NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_SENDER_ID`,
`NEXT_PUBLIC_FIREBASE_APP_ID`. Web Push key: owner generated the project key pair in the console
(https://console.firebase.google.com/project/crichere/settings/cloudmessaging → Web Push certificates) and
`NEXT_PUBLIC_FIREBASE_VAPID_KEY` was set on Railway the same day, before any real user turned push on, so D38's
default key was never used in production.

## 5. What was built (branch `web-push`, 2026-12-06)

- `lib/push.ts` (rules, unit tested): when the ask / blocked card shows, the settings view, the profile row value,
  token refresh, the notification link, the Firebase web config.
- `lib/client/push.ts`: browser support check, an external store (`usePush`), `enablePush` (browser prompt, service
  worker, token, `POST /me/device-tokens` as `WEB`), `disablePush` (backend unregister + Firebase `deleteToken`),
  `dismissAsk`, `refreshPush` (once per page load on Leagues and My leagues, like the app's `onNewToken`),
  `forgetPushForSignOut`. Firebase SDK 13.4.0, imported dynamically, only when push is used.
- `public/push-sw.js`: shows `notification.title/body` with the Crichere icon; a tap focuses or opens `/leagues/{id}`.
- `PushCard` (ask + blocked) on My leagues; `NotificationSettings` at `/profile/notifications`; My profile
  "Notifications" row (On / Off) between Blocked people and Edit profile; log out unregisters first.
- CSP `connect-src` adds the two Firebase hosts only when the config is set. Icon `notifications_off` (rounded).

### Adaptations
- Firebase `getToken` / `deleteToken` are marked deprecated in SDK 13 in favour of FID-based `register`; the backend
  (firebase-admin 9.9.0) and the Android app send to registration tokens, so the web uses tokens too. Moving all
  three to FIDs is a later change.
- The token is refreshed on Leagues and My leagues (the signed-in tab landings), not on every page.
- Settings failures show a snack ("Couldn't turn on notifications. Try again." / "Couldn't turn off ..."); not drawn.
- Settings on tablet / desktop reuse the Blocked people page layout (only the phone board exists).
- A session that ends on the server (not Log out) leaves the token on the old account until someone signs in on
  this browser again (the upsert moves it then).
- The board's count position on the profile row follows WEB-W6 (count next to the chevron).

### Tests
- Unit `lib/push.test.ts` (11). e2e `e2e/web-app-push.spec.ts` (4) with a stand-in permission + messaging client and
  `e2e/mock-push.mjs`: ask → Turn on → token saved as WEB + service worker registered; settings off (backend + Firebase
  token dropped) and on; Off hides the ask; log out unregisters; another account re-registers the token; Not now on
  desktop (card ≤ 560 px); Block → blocked card on My leagues and settings; no support → nothing shown and the page
  goes back to My profile.
- Two e2e leaks fixed on the way (both showed only when the dev servers are reused between runs): the W2 new-account
  test now resets its profile first, and its "S3 fails" switch covers only its own user's keys (it broke W7's photo
  upload running in parallel). Full suite 90/90 twice on reused servers.
- After the log-out fix (2026-12-06): one fresh full run had a single failure in W3 "report a person from a row"
  (error not captured); not reproduced: the next full run 90/90 and that test 5/5 on its own. Watch for it.
- Computed CSS vs boards (W2 push-states ask + blocked, push-desktop, W7 settings + profile row): only the known
  SVG-vs-icon-font and WEB-W6 count-position differences.

### Real check (2026-12-06, local, real Firebase config)
Chromium in a normal (persistent) profile with the real config: Turn on got a real FCM token (142 chars) from
project `crichere`, saved as `WEB`; an FCM v1 send to it (same notification + `leagueId` shape the backend sends)
returned 200 and the service worker showed "Kochi Premier League / The auction is live -- come bid!" linking to
`/leagues/w3-kpl`; Turn off removed it. Fixed on the way: turning off in a fresh page made Firebase look for its
default `/firebase-messaging-sw.js` (404), so `deleteToken` binds our worker first; and a token that failed to save
left the switch showing On, so a failed save now leaves it Off (with the snack). Playwright's default contexts are
incognito-like (no Push API) and headless reports "denied", so the e2e suite keeps the stand-in.

### Not verified
- Delivery on crichere.com after deploy and from the real backend's FcmSender (same message shape was sent by hand); real permission prompts in
  Chrome, Edge, Firefox, Safari (macOS) and iPhone home-screen apps; a tap on a real notification; the token
  refresh when Firebase rotates it; notifications while the tab is focused (shown by the service worker too).
- Screen readers on the switch and the cards.

## 6. Owner decisions 2026-12-06 (after the build)

- Boards updated to the built copy (D36): W2 push-states + push-desktop (ask text; caption "once you have a league"),
  W7 blocked-notif-states (settings line). Source copies in `docs/design/web/`.
- All built adaptations accepted.
- D39 iPhone sheet + manifest built on branch `web-push-ios`: unit (13), e2e (5 incl. the iPhone tab with a stand-in
  UA and no `PushManager`, manifest served and linked), computed CSS vs W2 push-states board 4 (sheet exact; the scrim
  covers the whole screen like the app's other sheets). Not verified: a real iPhone (Add to Home Screen, the prompt
  inside the Home Screen app, delivery), iPad.

## 7. Production check (2026-12-07)

In the owner's Chrome on crichere.com: notifications already allowed, the token registered on its own (refreshPush on
Leagues), My profile shows On, the ask card is hidden as it should be. A test message sent through the FCM v1 API to
that token in the backend's shape (notification + `leagueId`) was shown by `/push-sw.js` with the right link.
Not yet seen: a push triggered by the backend (auction start, sale, leave request).

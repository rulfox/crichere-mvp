# Web app: full parity with the mobile app

Status: **design stage** (started 2026-12-04). Nothing built yet. Branch `web-design`.

## 1. Goal

Everything a person can do in the Android app, they can do on the web, and it looks the same. Someone who uses
both should never wonder where a button went.

## 2. Decisions

| # | Decision | Notes |
|---|---|---|
| D1 | Full parity with the app | Every screen, state and rule in section 4. Owner, 2026-12-04. |
| D2 | Stack: Next.js, grow `web-viewer` into one app on crichere.com | Chosen over KMM/Compose Multiplatform Web: canvas rendering breaks Indian-script names, browser translate and OTP autofill, and adds a multi-MB first load; iOS stays SwiftUI anyway, and moving the Android UI to Compose Multiplatform would mean a refactor before launch. Owner confirmed 2026-12-04. |
| D10 | Bid step lives inside the Amount field | Owner found the separate "+₹1,000" pill beside Place Bid odd (2026-12-05). Web: a "+ 1,000" chip at the right end of the Amount field fills the next step; Place Bid is full width. **The Android and iOS apps still show the old pill: change them to match** (mobile follow-up, so the app and web stay the same). |
| D9 | Design review one canvas at a time | W6 Auction first; each canvas approved before the next. Every canvas redraws the phone board (390) beside tablet (834) and desktop (1280). Owner, 2026-12-04. |
| D3 | At phone width the web **is** the mobile design | Same screens, same copy, same order. Only web-only differences get phone boards (section 5). |
| D4 | Three widths | phone < 600 · tablet 600–1023 · desktop ≥ 1024. Boards at 390, 834 and 1280. Tablet and desktop get their own layouts. |
| D5 | Web Push included | Browser notifications on Chrome/Edge/Firefox/Android; on iPhone only after "Add to Home Screen" (iOS 16.4+). |
| D6 | Design tool | claude.ai Design System, Design and Whiteboard artifacts. Standalone Claude Design closes 2026-12-14; its projects are saved in `docs/design/` and the owner moved them into Claude on 2026-12-04 ("Crichere - V2": https://claude.ai/artifact/EG7CRMFAScTxxrt2LGxXtu, "Crichere website design": https://claude.ai/artifact/CFP6EdMusdEpMv8zLZBUzj). |
| D7 | The look comes from the mobile app | Tokens from `mobile/androidApp/.../ui/theme/` and `docs/design/mobile/`. **Not** from `docs/design/v2/DESIGN.md` (the admin site's look). |
| D8 | Light only, auction always dark | Same as the app: `CrichereTheme` is light-only; the live auction uses its own dark palette. No dark mode for the rest of the web until the app has one. |

## 3. Design sources

| Source | Use |
|---|---|
| `docs/design/mobile/Crichere All Screens.dc.html` | Every Android screen and state (sections A to N, W). Main reference. |
| `docs/design/mobile/Crichere Update 4.dc.html`, `Update 5.dc.html` | Live auction states, mark completed, date/time, public viewer at 360 / 768 / 1280 |
| `docs/design/mobile/Crichere Account Deletion.dc.html` | Delete account |
| claude.ai Design artifacts: "Auction Settings Redesign", "Bid Steps Design", "App Update Design" | Latest mobile designs (Nov 2026), already built |
| `docs/design/v2/P11 Report & Block.dc.html`, P12, P13 | Report and block, Play compliance, block organizer (built) |
| `docs/design/v2/` P1–P10 | Ideas only: desktop frames and the loading/error rules. Different look; never copy tokens. |
| `docs/design/website/` | Public site (landing, live viewer) already on crichere.com |
| `docs/DESIGN-REVIEW.md` | Where the built app differs from the boards. **The built app wins.** |

## 4. Screen list

Board codes refer to `Crichere All Screens` unless marked (U4 = Update 4, U5 = Update 5, AD = Account Deletion,
P11 = V2 Report & Block). "Phone" means the web reuses the mobile board as is unless section 5 adds a difference.

| Area | Android screen (`AppRoute` / file) | Boards | Tablet / desktop needed |
|---|---|---|---|
| Sign in | `PhoneEntry` | A | yes (centred card) |
| Verify code | `OtpVerify` | B, OTP lockout | yes |
| Profile setup / edit | `ProfileSetup` | C1–C6, C1-edit, C1-discard, U4 C8–C11 | yes (two columns) |
| Start-up | `Starting`, `UpdateRequiredScreen` | App Update Design | web: "new version" banner instead of forced update |
| Suspended | `Suspended` | P11 | yes (centred) |
| Dashboard (tab) | `Main` → `LeagueDashboardScreen` | D1–D7, W12 | yes (filters side panel on desktop) |
| My leagues (tab) | `Main` → `MyLeaguesScreen` | M1, M2, U4 M5 | yes |
| My profile (tab) | `Main` → `OwnProfileScreen` | N1–N5, AD D1 | yes |
| League detail | `LeagueDetail` | E1, E5, U4 E10–E13, U5 E14–E15, P11 rows/menus, AD D9–D10 | yes (main column + side column) |
| Join as player | `JoinLeague` | F3–F9 | yes |
| Claim franchise | `ClaimFranchise` | G2–G7 | yes |
| Payment screenshot viewer | `ScreenshotViewer` | H3, U4 H6 | yes (lightbox) |
| Create / edit league | `LeagueCreation` | I1–I16, U4 I13–I14 | yes (form + live card preview side by side) |
| Ground picker + map | `GroundMapPicker` | I4, I5, I11, I16 | yes (map larger) |
| Area picker | `AreaPickerSheet` | D1 | sheet on phone, popover on desktop |
| Photo crop | `PhotoCropSheet` | C3, G2, I2 | dialog on desktop |
| Auction settings | `AuctionSettings` + `BidStepsSection` | J3–J5, U4 J9–J12, U5 J13–J15, Auction Settings Redesign, Bid Steps Design | yes |
| Co-organizers | `ManageRoles` | K5–K8, U4 K9–K11 | yes |
| Live auction | `AuctionLive` | L6–L10, U4 L11–L18, U5 L19–L21 | **yes, hardest** (desktop console: player, bids, standings side by side) |
| Report / block | `ModerationUi` | P11, P13 | dialog/menu sizes |
| Blocked people | `BlockedPeople` | P11 | yes |
| Delete account | `DeleteAccount` | AD D2–D8 | yes |

Not in the app, so not in parity: a notifications list (the app only has push), a projector view (V2 P6 is
ideas only).

## 5. Web-only work (new boards needed, phone included)

| Item | Why |
|---|---|
| OTP with a bot check | A public OTP form invites SMS-pumping bots; needs a challenge (for example Cloudflare Turnstile) and limits |
| Session expired | Cookie sessions end; return to the same page after one OTP |
| Web Push: ask, allowed, blocked, settings | D5; ask only after a meaningful action, never on first load |
| iPhone "Add to Home Screen" hint | Push on iPhone needs it |
| Offline, 404, unsupported browser | No app-store equivalent |
| Share fallback | Web Share API where present, else copy link + toast |
| Keyboard and focus | Focus ring, Esc closes dialogs, Enter submits; desktop only, the app has no keyboard |
| File pick instead of camera | Upload controls say "Choose photo"; drag and drop on desktop |
| Map | Google Maps JavaScript API instead of the Android map |
| App/web links | "Open in app" where the app is installed; the existing Android App Links keep working |

## 6. How it fits the existing public pages

One Next.js app on crichere.com, grown from `web-viewer/` (D2). Current routes stay:

| Route today | With the web app |
|---|---|
| `/` landing | stays for signed-out visitors; signed-in visitors go to the Dashboard |
| `/leagues/[id]` public viewer + OG image | same URL becomes League detail; signed-out visitors keep the public view, signed-in members get the full page; the OG card stays |
| `/privacy`, `/terms`, `/delete-account` | stay |

admin.crichere.com stays a separate app with its own look.

## 7. Design artifacts

| Artifact | Link | Status |
|---|---|---|
| Crichere Design System | https://claude.ai/artifact/WbfSTErXHWUmfEWttQj1ZV (source copy: `docs/design/web-design-system/`) | first version 2026-12-04, waiting for owner review |
| W6 Auction | https://claude.ai/artifact/EfLA7nC4AaXiaR9TfjRKDH (source copy: `docs/design/web/W6/`) | approved 2026-12-05 after the step chip change (D10) |
| W1 Auth & onboarding | https://claude.ai/artifact/PUyS6ajC8yYyYD2zmuwkRK (source copy: `docs/design/web/W1/`) | approved 2026-12-05 |
| W2 Home & discovery | https://claude.ai/artifact/HW9HdRTtbizDMziZhVebae (source copy: `docs/design/web/W2/`) | approved 2026-12-05 |
| W3 League detail & joining | https://claude.ai/artifact/197XTm7JP8sqyXq3m2Lz5M (source copy: `docs/design/web/W3/`) | approved as drawn 2026-12-05; W3b (8 boards for the undrawn states, WEB-W3 D22) drawn and built 2026-12-05 |
| W4 League creation | https://claude.ai/artifact/24X1uoeQLkCU5NXP8UU6Gp (source copy: `docs/design/web/W4/`) | approved as drawn 2026-12-05 |
| W5 Management | https://claude.ai/artifact/HXR4oCjFrf3C2AEtsMSfBm (source copy: `docs/design/web/W5/`) | approved as drawn 2026-12-06 |
| W7 Account & trust | https://claude.ai/artifact/LSMRS3sTwYJcaySvNYUBJV (source copy: `docs/design/web/W7/`) | approved as drawn 2026-12-06 |
| W8 States | https://claude.ai/artifact/FtkVcDy6pm6xcbWrZaMav3 (source copy: `docs/design/web/W8/`) | approved as drawn 2026-12-06 (built in W1) |
| App map (Whiteboard) | https://claude.ai/artifact/Pa7EXrQQfyXZMmwSDm7gxi | done 2026-12-05: screen flow with links to every canvas |

Each canvas: owner reviews and comments on the artifact, I revise, then the status here becomes "approved".

## 8. Build phases (after design approval)

W1 foundation (app shell, tokens, cookie sessions + OTP abuse protection, typed API client) · W2 profile, dashboard,
my leagues · W3 league detail, join, claim · W4 create/edit league, grounds + map · W5 auction settings, live auction ·
W6 co-organizers, report/block, blocked people, suspended, delete account, Web Push. Each phase: gap analysis →
security analysis → plan → build → tests.

| Phase | Doc | Status |
|---|---|---|
| W1 foundation | `docs/WEB-W1.md` (D11–D14, security findings 1–8) | live on crichere.com 2026-12-05 (PR #16, `WEB_APP_ENABLED=true`) |
| W2 profile, dashboard, my leagues | `docs/WEB-W2.md` (D15 push moves to W6, D16 no web geocoder until W4, D17 direct S3 upload) | live on crichere.com 2026-12-05 (PR #17) |
| W3 league detail, join, claim | `docs/WEB-W3.md` (D18 viewer moves to `/leagues/<id>/auction`, D19 names hidden signed out, D20 unbuilt organizer items hidden, D21 browser QR, D22 boards first for undrawn states) | live on crichere.com 2026-12-05 (PR #18, W3b included) |
| W4 create/edit league, grounds + map | `docs/WEB-W4.md` (D23 Google Maps + Geocoding browser key, D24 generic edit-lock message, D25 " · " in ground rows, D26 create/edit entry points on) | merged 2026-12-06 (PR #19, WEB-W4 §7); Maps key set 2026-12-06 (300/day caps) |
| W5 auction settings, co-organizers, live auction | `docs/WEB-W5.md` (D27 settings + roles + live room, D28 stream direct, D29 one auction page, D30 datetime-local, D31 lookup as the app) | merged 2026-12-06 (PR #20, WEB-W5 §7) |
| W6 My profile, blocked people, delete account (W7 canvas); web states (W8 canvas) | `docs/WEB-W6.md` (D32 Web Push later, D33 edit profile, D34 deletion notices) | merged 2026-12-06 (PR #20) |
| Web Push (W2 push boards, W7 notification settings) | `docs/WEB-PUSH.md` (D35 Firebase web, D36 copy matches the sends, D37 hide + reuse, D38 default Web Push key, D39 iPhone Home Screen) | merged 2026-12-06 (PR #21); Firebase config + project Web Push key on Railway; iPhone sheet + manifest on `web-push-ios` |

## 9. Build hand-off (design → code)

All screens are designed (2026-12-05) and approved (W5, W7, W8 on 2026-12-06).
How to read them: each canvas's boards are in `docs/design/web/<W#>/` (`.dc.html` + `app.css`); read exact CSS
from there, never guess from screenshots. Colours are only design-system tokens (`docs/design/web-design-system/tokens.json`).
The web app's base reset must use zero specificity (`:where(...) button { padding: 0 }` or a plain element selector),
so class rules such as `.pill42 { padding: 0 18px }` keep their padding; the boards had this bug until 2026-12-05.
Every tablet/desktop page board is responsive (2026-12-05), and the build must behave the same:
- **<600 (phone):** sidebar and rail hidden; the bottom bar shows only on the tab screens (Leagues, My leagues,
  My profile; pushed screens such as league detail, create, settings and delete have none, as in the app);
  16px gutter; two-column field grids become one column; side panels (preview, summary) stack under the form;
  form cards lose their frame; Save / primary actions go full width.
- **600-1023 (tablet):** the desktop sidebar collapses to the 88px rail.
- CSS: the "Responsive page shells" block at the end of `docs/design/web/W2/app.css`; hooks `.mrail`, `.mnav`,
  `.actbar`, `.cols`, `.drop`, `.formend`, `.award2.half`. `lib.sidebar(sel, root)` / `lib.rail(sel, root)` emit them.

| Build phase | Canvases / boards |
|---|---|
| W1 foundation | Design system; W2 navigation shell (bar / rail / sidebar); W1 security check, session ended, new version; W8 offline, 404, server error, unsupported browser, keyboard focus |
| W2 profile, dashboard, my leagues | W1 sign in, verify code, profile setup; W2 dashboard, area filter, My leagues (notification ask moved to W6, D15) |
| W3 league detail, join, claim | W3 all boards (detail, public signed-out view, join with UPI QR on desktop, claim, report/block, screenshot lightbox) |
| W4 create/edit league, grounds | W4 all boards (form + preview, ground search/register with web map, crop dialog) |
| W5 auction settings, live auction | W5 auction settings + bid steps; W6 all boards (step chip inside Amount, D10) |
| W6 co-organizers, account, push | W5 co-organizers; W7 My profile, Blocked people, notification settings, Delete account; W2 Web Push states and the notifications ask (D15) |

Open after 2026-12-06 (owner decisions): D30 custom web date-time picker (boards, then build); the mobile follow-ups
below go into the Android launch-readiness phase (next phase).

Mobile follow-ups found while designing: D10 step chip (Android/iOS still show the "+₹1,000" pill); the near-me pill text
"-- tap to clear" and the payment disclaimer "-- that's between" use two hyphens in the app.

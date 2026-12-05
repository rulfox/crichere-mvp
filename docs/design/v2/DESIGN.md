# Crichere — Design tokens

Paste-ready backfill for `docs/DESIGN.md`. Source of truth for values: this workspace +
`app/lib/core/theme/app_colors.dart` / `app_typography.dart` / `app_spacing.dart` / `app_theme.dart`.

**Two registers.** *Daylight* is the working product and follows the system theme. *Floodlight*
is the show — Console, both Projectors, Live Viewer — and is force-dark. Neither bleeds into the other.

---

## 1. Brand & tone

| Aspect | Rule |
|---|---|
| Looks like | A serious tool opened in front of a committee. Hairlines over boxes, whitespace over dividers, colour only where it carries meaning. |
| Sounds like | Plain, specific, unhurried. "Two franchises still need approval before you can start." No exclamation marks, no "Oops!", no raw enums. |
| Never | Casino gold, neon gradients, Material purple. Amber on a settings screen means the screen is wrong. |
| Numbers | Points and money always in tabular IBM Plex Mono, Indian 2-2-3 grouping. |
| The one amber rule | `live` amber is permitted on exactly six things: current bid, leading franchise, live-league badge, connection indicator, countdown, Projector active state. |

---

## 2. Colour roles

### 2.1 Daylight (light)

| Role | Hex | Notes |
|---|---|---|
| canvas | `#F7F8F7` | app background |
| surface-1 | `#FFFFFF` | cards, sheets, app bars |
| surface-2 | `#FAFBFA` | table headers, inset panels |
| surface-3 | `#F4F6F5` | selected rows, chips |
| hairline | `#E3E6E2` | default 1px border |
| hairline-strong | `#DDE2DF` | input borders, dividers under load |
| text-primary | `#0E1116` | |
| text-secondary | `#5C645F` | |
| text-tertiary | `#8A928C` | timestamps, helper text |
| brand-300 | `#5FB294` | |
| brand-400 | `#2E9070` | |
| brand-500 · brand | `#0B6E4F` | primary actions |
| brand-600 | `#0A5F45` | hover |
| brand-700 · brand-ink | `#084C38` | text on brand tint |
| brand-tint | `#C6E3D8` | avatar fallback fill |
| brand-wash | `#E7F3EE` | selected nav, subtle badges |
| live (amber) | `#F2A63B` | six permitted uses only |
| live-ink | `#9A5B12` | amber text on light |
| success | `#1FA971` / ink `#14764F` | SOLD, approved, paid |
| warn | `#D98324` / ink `#9A5B12` | frozen, waitlist, purse-tight |
| danger | `#D64545` / ink `#B62E2E` | destructive, UNSOLD, withdrawn |
| info | `#3B7DD8` / ink `#2A5FA8` | neutral banners |
| numeric | `#0E1116` | tabular mono; never coloured except live/danger |

#### Soft status tints — compose, don't bake

The tint backgrounds are **alpha composites over the surface**, not standalone hexes. Code that
composes at runtime is correct; the hexes below are only the reference result over `surface-1`
(`#FFFFFF`). Note the warn tint: it derives from **live amber**, not from the warn brown — which is
why compositing `#D98324` never lands on it.

| Tint | Recipe | Result over surface-1 | Text on it |
|---|---|---|---|
| success-tint | `#1FA971` @ 10% | `#E9F7F0` | `#14764F` |
| danger-tint | `#D64545` @ 10% | `#FBEAEA` | `#B62E2E` |
| warn-tint | `#F2A63B` @ 14% | `#FDF2E4` | `#9A5B12` |
| info-tint | `#3B7DD8` @ 10% | `#ECF3FC` | `#2A5FA8` |
| brand-wash | `#0B6E4F` @ 10% | `#E7F3EE` | `#084C38` |
| brand-tint | `#0B6E4F` @ 26% | `#C6E3D8` | `#084C38` |

On Floodlight the same percentages composite over `surface-1` `#10161C` — never reuse the light
result hexes on dark. Contrast is measured against the composited layer, not the raw status colour.

### 2.2 Floodlight (dark)

| Role | Hex | Notes |
|---|---|---|
| canvas | `#0A0F14` | |
| surface-1 | `#10161C` | |
| surface-2 | `#161E25` | franchise tiles |
| surface-3 | `#1D262E` | inset chips, empty media fills |
| hairline | `#232D36` | |
| hairline-strong | `#33404B` | active tile edge |
| text-primary | `#F2F5F3` | |
| text-secondary | `#A7B2AC` | |
| text-tertiary | `#74807A` | |
| brand | `#0B6E4F` | same as Daylight |
| brand-tint | `rgba(11,110,79,.24)` | brand @ ~12–24% on dark |
| live (amber) | `#F2A63B` | current bid, leading, countdown |
| success | `#1FA971` | SOLD takeover uses ink `#04261C` on `#1FA971` |
| danger | `#D64545` | |
| dim (disabled) | `#4A5560` | SQUAD FULL, safe-limit-reached |

Franchise colours are user-set and clamped to OKLCH L 35–62%, chroma ≤ 0.14. Rendered only as a
3px edge, a 26px badge, or a bar fill — never a text background.

---

## 3. Typography

Archivo (display / headings) · Inter (UI / body) · IBM Plex Mono (numerals, labels, codes).

| Token | Family / weight | Size / line | Use |
|---|---|---|---|
| display-l | Archivo 700 | 44 / 1.08, `-.025em` | marketing hero |
| display-m | Archivo 700 | 30–40 / 1.1 | page hero, public page |
| title-l | Archivo 700 | 26 / 1.2, `-.02em` | section heads |
| title-m | Archivo 700 | 21–24 / 1.2 | card / panel heads |
| title-s | Archivo 600 | 15–17 / 1.2 | list group heads |
| body-l | Inter 400 | 16 / 1.6 | long-form |
| body-m | Inter 400 | 14 / 1.55 | default body |
| body-s | Inter 400 | 12–13 / 1.5 | helper, captions |
| label-m | Inter 500 | 13–14 / 1 | buttons, field labels |
| label-mono | IBM Plex Mono 500 | 11 / 1, `.1–.14em`, uppercase | eyebrow labels |
| num-l | IBM Plex Mono 600 | 44–84 / 1, tabular | bid, projector figures |
| num-m | IBM Plex Mono 500–600 | 17–30 / 1, tabular | purse, stats |
| num-s | IBM Plex Mono 400–500 | 12–13 / 1, tabular | table cells |

`font-variant-numeric: tabular-nums` on every numeral token — nothing may jump while people watch.

**Notation:** `formatPoints()` for purse, bids, base price, Safe Limit, refills → `1,25,000 pts`.
`formatInr()` for real money (registration and franchise fees, Payments) → `₹500`. `₹` is banned
under `features/auction/**`.

---

## 4. Spacing

4px base. Tokens: `xs 4 · sm 8 · md 12 · lg 16 · xl 20 · 2xl 24 · 3xl 32 · 4xl 40 · 5xl 48 · 6xl 64`.

| Context | Value |
|---|---|
| Card padding (mobile / desktop) | 16 / 22–24 |
| Screen gutter (mobile / desktop) | 14–16 / 32–40 |
| List row vertical | 12–14 |
| Section gap | 56–64 |
| Min tap target | 44 |

Breakpoints (`breakpoints.dart`): mobile < 600 · tablet 600–1024 · desktop ≥ 1024.

---

## 5. Radii & elevation

| Token | Value | Use |
|---|---|---|
| radius-sm | 6–8 | chips, small logos, inputs |
| radius-md | 10–12 | cards, logos ≥ 40, buttons in sheets |
| radius-lg | 14–16 | frames, sheets, hero panels |
| radius-pill | 999 | badges, avatars, filter chips |

| Elevation | Shadow | Use |
|---|---|---|
| e0 | none, 1px hairline | default — the system is hairline-first |
| e1 | `0 1px 2px rgba(14,17,22,.05)` | raised card on canvas |
| e2 | `0 8px 24px rgba(14,17,22,.10)` | menus, popovers |
| e3 | `0 16px 40px rgba(14,17,22,.16)` | modals, bottom sheets |
| focus | `0 0 0 3px #E7F3EE` + 1px brand border | keyboard and active field |

---

## 6. Motion

| Named | Timing | Reduced-motion |
|---|---|---|
| micro | 150ms | colour only, no transform |
| enter / exit | 200ms | opacity only |
| route / sheet | 300ms | instant swap |
| numeral-roll | 180ms, cap 240 | value snaps, one amber flash |
| sold-takeover | 90 in · 900 hold · 200 out | static card, no flash |
| projector-loop | 10s hold · 400 fade | cut, no crossfade |
| live-breathe | 2.4s, dot only | solid dot, no animation |
| upload-spinner | 1 rev/s | static scrim, no spin |

---

## 7. Media tokens *(new — PR #5)*

Shapes: people = circle; organisations (league, franchise, sponsor) = rounded square at 1:1,
`radius-md` from 40px up, `radius-sm` below. Banner = 16:5, cover.

| Role | Daylight | Floodlight |
|---|---|---|
| avatar-fallback-bg | `#C6E3D8` | `rgba(11,110,79,.24)` |
| avatar-fallback-ink | `#084C38` | `#F2F5F3` |
| avatar-ghost-bg / border | `#F4F6F5` / 1px dashed `#C4CBC7` | `#161E25` / 1px dashed `#33404B` |
| avatar-skeleton | `#EBEEEC` | `#1D262E` |
| logo-empty-bg | `#EBEEEC` | `#1D262E` |
| logo-empty-ink | `#5C645F` | `#A7B2AC` |
| logo-empty-icon | `#9AA39E` (`shield`) | `#74807A` |
| banner-scrim | `rgba(0,0,0,.55)`, blend `darken` | same |
| banner-empty | flat surface-1 | flat surface-1 (`#10161C`) |
| upload-badge-bg / ink | `#0B6E4F` / `#FFFFFF`, 2px surface-1 ring | same |
| upload-progress-scrim | `rgba(0,0,0,.35)` + white spinner | same |
| upload-disabled | previous image at 60–70% opacity, no badge | same |

| Size ramp | Values |
|---|---|
| avatar | 24, 34, 36, 40, 46, 56, 84 |
| logo | 16, 18, 22, 40, 48, 56, 64, 76 |
| upload control | 56 (sponsor / franchise), 76 (league logo + banner), 84 (profile) |

| Constraint | Value |
|---|---|
| Accepted types | JPEG, PNG, WebP |
| Max size | 5 MB |
| Fit | cover, centred; no in-app crop (v2) |
| Cache | URLs are UUID-keyed — a new image is a new URL, so there is no stale-cache state |
| Failure | control reverts to its previous state; server message shown as a toast (inline where space allows) |
| Privacy | player photos never render on the zero-auth public page |

## 8. Rulings — ambiguous frames, resolved

### 8.1 Roster (S18) — "Waitlist" bulk action is **dropped**

Waitlisting is a decision made **at approval time**, not after. The bulk bar keeps *Approve* and
*Set Auction Tier* only; an organiser who wants a waitlist puts the player there instead of
approving them. No approved → waitlisted transition exists, and none is being added.

If a demote is ever specified, these are the reserved semantics — recorded so the answer isn't
re-litigated:

| Question | Ruling |
|---|---|
| Queue position after demote | back of the queue, new timestamp |
| A paid registration fee | stays paid; credited if the player is re-approved |
| Where it would live | its own confirm flow on the player row, never a bulk action |

### 8.2 Discovery (S7) — tier filter replaced by **Registration**

Auction Tiers are named per league in `league_tiers`, so "leagues at Tier A" matches almost
everything and means nothing. The filter rail now reads **Registration: Still open · Closing soon ·
Full** — the question a player browsing actually has. League rows carry the same language
(`Registration open · 5,00,000 pts purse`) instead of a league-level tier label, which was the
same confusion in row copy. Tier stays what it is: a per-player attribute inside one league,
filterable on the roster and league-detail player list.

---

## 9. Loading & states *(new — Batch 10, `P10 Loading & States.dc.html`)*

Skeletons previously existed at 375 only. Every route now has both breakpoints plus the
post-first-paint loaders and the failure set.

### 9.1 The six loader rules

1. **Chrome is real.** App bar, sidebar, tab bar, breadcrumb, page title and filter/section nav
   render immediately from the route; only data-fed regions skeleton. Nothing structural shifts
   when data lands.
2. **Skeleton, not spinner.** Spinners are allowed only inside a button, inside a mutating row,
   inside the search field, and on the projector. Page and list loads use shape placeholders at
   the real geometry.
3. **Only two rows breathe.** First two placeholders shimmer; the rest step down in tone.
4. **One 3px indeterminate line** under the app bar for first load, refresh and route change.
5. **120ms / 10s / 30s.** Nothing under 120ms; at 10s add one line of slow-connection copy to the
   same skeleton; at 30s become the error state with Retry.
6. **Floodlight inverts.** Dark surfaces use the dark placeholder ramp, never a white skeleton.

### 9.2 Skeleton tokens

| Token | Daylight | Floodlight |
|---|---|---|
| skeleton-1 (shimmers) | `linear-gradient(90deg,#EBEEEC,#F4F6F5,#EBEEEC)` @ 320px | `linear-gradient(90deg,#131C24,#1D262E,#131C24)` @ 320px |
| skeleton-2 | `#EBEEEC` | `#131C24` |
| skeleton-3 | `#EFF1EF` | `#111A21` |
| skeleton-4 | `#F2F4F2` | `#0F171E` |
| progress-track / bar | `#E7F3EE` / `#0B6E4F` | `#233028` / `#3FBF8F` |
| spinner track / head | `#D7DCD8` / `#0B6E4F` | `#232D36` / `#3FBF8F` |

Timings: shimmer `1.4s linear`, progress `1.4s ease-in-out`, spinner `0.8s linear`.
Socket retry backoff `1s · 3s · 6s`, then manual. Stale threshold: 15s on live surfaces, 2min
elsewhere. Placeholder radii: text `4px`, chip `999px`, card `12px`, avatar `50%`.

### 9.3 Coverage per route

| Route | Skeleton | Empty | Error | Offline | Route-specific |
|---|---|---|---|---|---|
| `/home` | 375 + 1440 | first run | panel | banner + cache | slow >10s |
| `/discover` | 375 + 1440 | no matches | panel | banner | <3 chars prompt |
| `/l/:slug` | 375 + 1440 | per tab | panel | banner + cache | 404 · 403 |
| `/manage/:id/*` | 375 + 1440 | + filtered-empty | panel | read-only | bulk partial failure |
| `/auction/:id/console` | 375 + 1440 dark | no lots left | dark panel | reconnecting | socket drop, bids paused |
| `/auction/:id/projector` | hold card | standing by | hold card | catching up | stale >15s |
| `/notifications` | 375 + 1440 | all caught up | panel | banner + cache | optimistic mark-read |
| `/settings/*` | 375 + 1440 | — | panel | read-only | session expired |
| `/settings/payments` | 375 + 1440 table | no payments | panel | cache | UPI confirming |
| `/auth/otp` | — | — | inline | blocked | rate limit + countdown |

### 9.4 States added in this batch

Offline (banner + cached content, actions disabled — nothing queues silently) · server error panel
(shell intact, mono error code) · 404 league gone (receipts unaffected) · 403 not your league
(offers the public page) · session expired (sheet, returns to the same route after one OTP) · OTP
rate limit (countdown, last code still valid) · maintenance (states the return time) · socket drop
mid-auction (bids paused for everyone, server holds the round) · projector stale data (shows last
known state, labelled) · partial load (one card fails, page survives, per-card retry) ·
filtered-empty (distinct from true empty — offers Clear filters) · paging footer · pull-to-refresh
vs. web refresh line · optimistic write + rollback · in-flight submit / upload / payment.

### 9.5 Rules that constrain implementation

- **Refresh never blanks a list.** Existing rows stay at full opacity on web, 55% under the mobile
  pull-to-refresh spinner. Page 2 never triggers a full-page skeleton.
- **Optimistic UI** is permitted for mark-read, follow and draft saves — never for money or bids.
  A failed optimistic write reverts *and* says so.
- **Bulk actions fail per row**, not per batch: successes commit, failures keep their checkbox and
  gain a retry, and the bulk bar stays until the set is clean.
- **The auction timer never shows a fake number** — it shows `--:--` until the server clock arrives.
- `aria-busy="true"` on skeleton containers, one polite live-region announcement per load,
  `role="alert"` on errors. Reduced motion: no shimmer, no spin — flat tints and static tracks.
- **Copy:** say what happened, whose fault it isn't, and what is safe. Never a bare "Oops".
  Money states always state that nothing was charged or that receipts are intact.

---

## 10. Report & block *(Batch 11 rev 2, `P11 Report & Block.dc.html`)*

Google Play UGC requirement. Two reportable subjects (person, league), one block (person only).
Reports go to the Crichere team; neither the reported person nor the organizer sees them.
Supersedes the P7 "Blocked users" copy, which described behaviour blocking doesn't have.

Rev 2 redraws the host screens to match the app as built: league detail is one scrolling page
(hero with Share + Follow, organizer menu card, Franchises and Players roster cards; no tabs, no
settings gear), no player tiers, no season labels, no announcements, flat league-wide base price
(never shown per player), amounts via `formatPoints(…, abbreviate: false)` → `45,000 pts`.
UI copy uses US spelling ("organizer").

### 10.1 New tokens

| Token | Daylight | Dark |
|---|---|---|
| avatar-neutral-bg / icon | `#EBEEEC` / `#9AA39E` (`person`) | `#1D262E` / `#74807A` |
| logo-neutral | = logo-empty (`shield`) | = logo-empty |
| banner-neutral | `#EBEEEC` 16:5 slot + 28px `image` glyph `#9AA39E` | `#1D262E` / `#74807A` |
| chip-blocked | `#EBEEEC` / `#5C645F`, Inter 500 11, pill | `#1D262E` / `#A7B2AC` |
| sheet / dialog surface | surface-1 + e3 | surface-2 `#161E25` + 1px `#232D36`, no shadow |
| scrim | `rgba(14,17,22,.45)` | `rgba(0,0,0,.6)` |
| control-selected (radio, focus) | brand `#0B6E4F` | `#3FBF8F` |
| danger-ink-dark | — | `#EF8B8B` on danger-tint over surface-2 `#292228` |
| snackbar | `#0E1116` / `#F2F5F3`, action `#5FB294` | inverted `#F2F5F3` / `#0E1116`, action `#0B6E4F` |
| info-note (in dialogs) | surface-3 `#F4F6F5`, `info` icon `#5C645F`, Inter 13/1.5 `#434945` | `#1D262E` / `#A7B2AC` / `#D5DCD8` |

Neutral avatar is used for **blocked** and **removed** images only. It is deliberately not the
brand-tint initials fallback, which means "no photo yet".

### 10.2 Rules

- **Entry points.** Roster rows (Franchises and Players cards): trailing `more_vert` 20px text-tertiary in a 44 target, on other people's rows only (never your own, never "Deleted user"). Row subtitles are playing role only. Organizer actions (Remove, Approve leave, View payment screenshot) stay inline, at most one per row, separated from ⋮ by a 1×24 hairline. Names wrap up to three lines (row min-height 64, padding 10 top/bottom, grows) before truncating; on rows with an organizer action, "Blocked" goes in the subtitle ("Batter · Blocked"), never beside the name. League: "Report league" is a centred text link (flag icon, Inter 500 13, text-secondary, 44 target) at the end of the page after the Players card. Never next to Share / Follow, never in the organizer menu card. Hidden for the organizer and co-organizers.
- **Menu** (anchored, e2, 208 wide, 48 items): subject name header, Report, Block / Unblock. Only Block is red.
- **Report sheet**: step 1 reason (radio rows 52), step 2 details (500 chars, counter warn-ink at limit; required only for "Something else"), "Also block this person" unticked by default, person only. Submitting locks the sheet (no handle, back, scrim or system back). Failure is inline above Retry, text kept.
- **Sent**: person variant "Vishnu won't be told who reported them."; league variant "The organizer won't be told who reported this league."
- **Already reported** is the server's answer to Send (not checked from the menu). Info-tint confirmation; the typed details stay on screen, read-only, until Done.
- **Block** is a centred dialog with four plain consequences; destructive fill; focus on Cancel. Line 2: "Leagues they organize leave your dashboard, unless you've joined them." Only leagues where they are the **main organizer** count; co-organizers don't. When the person co-organizes the league being viewed, an info-note says: "Meera co-organizes this league. It stays on your dashboard because only leagues they run as main organizer are removed." (R7e). Failure stays in the dialog. Success: snackbar "<name> blocked" + Undo (6s, 10s with a screen reader).
- **Unblock** takes effect at once, no confirm, snackbar + Undo. Per-row spinner and per-row failure on the Blocked people list.
- **"Blocked" label** on roster and franchise-owner rows only (where the ⋮ that reverses it lives). Never on the live auction, projector or results.
- **Franchise colour edge stays** when a blocked owner's logo is hidden — it is a setting, not an upload.
- **Organizer viewing a blocked member** (R1e): neutral avatar/logo, name and "Blocked" label stay, every organizer action stays. The receipt icon opens the existing payment screenshot viewer; screenshots are league admin and are never hidden by a block.
- **League by a blocked main organizer**: non-members see a gate (name, logo, banner, description hidden; secondary "Unblock"). Members keep the league usable; logo, banner and description hidden, a quiet strip explains why.
- **Removed by the team**: neutral placeholder for everyone, no public label. Owner gets a one-time dialog per item (dismissal stored server-side): "Your <photo / logo / banner> was removed because it broke our rules. Contact hello@crichere.com if you think this is a mistake." Plus where to replace it: photo → "from Edit profile", league logo / banner → "from Edit league". Franchise logo (to the owner): no replacement line, because owners can't change it yet.
- **Suspended**: after a correct OTP, no session; neutral lock, masked number (this entry only, since the user just typed it), one action "Back to sign in". If suspended while signed in, the next app open or any request (including the live auction stream or a bid) clears the session and replaces the stack with the same screen, without the masked number; no pending bid is sent. For everyone else a suspended user's rows, bids and results stay unchanged, with no label.
- **My Profile**: profile details (State, District, Playing role, Batting style, Bowling style; no phone number), then one quiet "Blocked people" row (own card, mono count hidden at 0), then Edit profile, Log out, Delete account.

### 10.3 Confirmed names

- **"Edit league"** and **"Log out"** are confirmed in the current app.

---

**The media rule:** every surface is designed twice — with the image and without — and both must
be shippable. Colour edges, "Unverified" chips and short codes survive on top of any image.

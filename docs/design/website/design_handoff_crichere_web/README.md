# Handoff: Crichere public web (Landing + Live Auction viewer)

## Overview
Redesign of Crichere's public web experience in the existing `web-viewer` Next.js app:
1. **Landing page** (`/`): marketing page that drives app downloads.
2. **Live Auction viewer** (`/leagues/[id]`): public, no-login, real-time auction page reached from a shared WhatsApp link or the landing CTA.

## About the design files
The files in `design/` are **design references built in HTML**. They are prototypes that show the intended look, motion and behaviour. They are **not production code to copy**. Recreate them inside the existing `web-viewer` codebase (Next.js App Router + TypeScript + CSS Modules, Vitest, Playwright) using its patterns: `lib/api.ts` types, the SSE stream, and `lib/auction.ts` helpers. Open any `.dc.html` file directly in a browser to view it. The sample data and the bid simulation inside the files are for demo only.

## Fidelity
**High-fidelity.** Colours, type, spacing, radii, copy and motion are final. Match them pixel-for-pixel.

## Pages and files
| Route | Design file | Replaces in codebase |
|---|---|---|
| `/` | `design/Crichere Landing.dc.html` | `app/page.tsx` |
| `/leagues/[id]` | `design/Live Auction.dc.html` | `components/LiveAuction.tsx` + `LiveAuction.module.css` |
| `/leagues/[id]` 404 | `Live Auction.dc.html` → view `notFound` | `app/leagues/[id]/not-found.tsx` |
| Shared component | `design/Store Badge.dc.html` | new `components/StoreBadge.tsx` |
| Overview of every state | `design/Design Board.dc.html` | reference only |

The Live Auction file has a `view` prop with 8 states. Open the file and use the Tweaks panel, or see them all side-by-side in Design Board:
`live` (in progress) · `sold` · `unsold` · `notStarted` · `completed` · `reconnecting` · `loading` · `notFound`.

Navigation: wordmark on the auction page → `/`. "Watch a live auction" / "Watch live" / "See one running" / "Open" on the landing page → a live league page (pick a featured league id or env var). The "Get the app" button opens a popover with the store badges.

---

## Design tokens
Replace the current `globals.css` tokens with these.

**Light / brand (landing)**
- primary `#1B5E20`, pressed `#154A19`, primary-container `#D7EBD2`, on-primary-container `#0B2E10`
- background `#F5F6F1`, surface `#FFFFFF`, surface-variant `#EEF1EA`
- outline `#9FAE9A`, outline-variant `#E2E5DC`, ink `#15201A`, ink-muted `#5A665D`

**Auction / dark (live page and dark landing sections)**
- auction-bg `#0B140D`, auction-surface `#13211A`, raised `#1A2A20`
- auction-gold `#F2B544`: bids, leader, SOLD. It's the one loud colour. Hover `#FFD27A`
- auction-alert `#FF6B4A` (LIVE pulse, warnings, reconnect), alert text `#FF8A6E`
- auction-muted `#8FA094`, secondary text on dark `#B4C0B7`, tertiary `#C9D3CB`, chalk `#F5F6F1`
- hairlines on dark `rgba(255,255,255,.06)`; chip borders `rgba(255,255,255,.14)`
- live-feed dot `#7BC47F`
- Franchise badge colours: `oklch(0.76 0.11 <hue>)`, hues 25 / 250 / 300 / 195 / 145 / 340. Initials are set in `#0B140D`.

**Type** (load via `next/font/google`)
- Archivo 700/800: headlines and display. Letter-spacing −0.02 to −0.05em; line-height .9–1.05
- Instrument Sans 400–700: UI and body. Body 15–18px / 1.5–1.55
- JetBrains Mono 400–700: money, bids, timers, labels. Uppercase labels 10–12px, +.06–.08em tracking. Always `tabular-nums`
- Display sizes use container units (`clamp(min, Ncqi, max)`) on a root `container-type: inline-size`, e.g. hero H1 `clamp(54px, 9.4cqi, 118px)`, bid `clamp(48px, 8cqi, 100px)`

**Shape**: cards 16px radius, inner rows 10–12px, icon tiles 12–14px, chips and buttons 999px, store badges 10px. Card shadows on hover `0 24px 40px -28px rgba(11,46,16,.45)`.

**Icons**: Material Symbols Rounded, weight 400, unfilled. SVGs are in `icons/material-symbols-rounded/`. You can also use the Google Fonts icon font.

**Brand**: app icon `design/assets/crichere-icon.png` (green square with a white "C"), shown at 30–34px with a 9–10px radius next to "Crichere" in Archivo 800.

---

## Screen 1: Landing (`/`)
Max content width 1240px; side padding `clamp(20px, 4cqi, 40px)`. Below an 820px container width the nav links collapse and the QR code hides. Below 1180px the floating hero cards hide.

1. **Hero (dark `#0B140D`)**: nav (logo · Features · How auctions work · Watch live with a pulsing dot · "Get the app" pill). Two columns that wrap:
   - Left: eyebrow chip "Local cricket, live auctions" → H1 "Build. / Auction. (gold) / Compete." → subline "The ultimate platform to organize and manage cricket leagues…" → Google Play badge + App Store "Coming soon" badge → "Watch a live auction" link.
   - Right: 300×620 phone mockup with a looping auction. The bid counts up, the leading franchise swaps, and a SOLD stamp lands. There are two floating parallax cards beside it ("Auction is live", "Bids placed tonight 412"). These cards must never overlap the screen content.
   - Background: two drifting radial floodlight glows, a perspective "mowed grass" stripe plane, and 18 twinkling gold sparks.
2. **Features (`#features`, light)**: H2 "From the first sign-up to the last squad." Auto-fit grid `minmax(min(100%,320px),1fr)`, gap 16. White cards, each with an icon tile, title, copy and a mini UI vignette: Discover leagues near you · Create a league in minutes · Join as a player, or claim a franchise (UPI proof) · **Live auction** (full-width dark card, `grid-column: 1 / -1`) · Co-organizers · Notifications · Watch on the web.
3. **How an auction works (`#how`, dark)**: four steps (Set the rules → Under the hammer → Franchises bid live → Squads locked). Each has a gold progress bar, a number, an icon tile, a title and copy. The steps activate one by one as scroll progresses.
4. **Stats strip**: 1,240 leagues organized · 38,600 players registered · 9,64,000 bids placed. These are placeholder numbers. They count up in en-IN grouping.
5. **Download band (`#download`)**: green `#1B5E20` card, radius 24. "Your league is one download away." Store badges, plus a QR card on desktop.
6. **Footer**: logo, tagline, About · Contact · Privacy · Terms, © 2026 Crichere.

## Screen 2: Live Auction (`/leagues/[id]`)
Dark broadcast look. Max width 1280px. The root is a flex column with min-height 100vh.

- **Top bar (sticky, blurred)**: logo → `/`. A connection pill ("Live feed" green dot, or "Reconnecting" with a spinning sync icon). A "Get the app" pill that opens a 250px light popover with both badges.
- **League header**: 64px logo (`league.logoUrl`) · name (Archivo 800 `clamp(26px,3.4cqi,40px)`) · status chip (LIVE alert with a pulse / NOT STARTED outline / COMPLETED green) · meta row with icons: city, district, state · Starts {startsOn} · {format} · ground.
- **In progress**: flex-wrap row, hero column `flex:1.7 1 520px`, standings `flex:1 1 320px`, gap 20.
  - *Player card*: photo (4:5, `clamp(108px,13cqi,164px)`) · "Under the hammer" in gold mono · "Lot N of M" · name · role, bat and bowl chips · base price. Then a divider and the bid row: label ("Current bid" / "Winning bid" / "Opening at base price") · **odometer bid** in gold mono · "Leading franchise" badge and name.
  - *Recent bids*: up to 6 rows (badge · franchise · amount · time ago). The top row is gold-tinted. An empty state shows when there are no bids. The list clears when the player changes.
  - *Franchise standings*: per franchise, badge · name · LEADING/WON tag · squad count · **pips** (one per squad-max slot, with min slots tinted differently) · purse left · purse bar (`scaleX(remaining/purse)`). The leading row gets a gold border and tint.
  - *SOLD overlay*: a scrim over the live area, then a full-width gold band at `top: clamp(56px,8cqi,110px)`: gavel and "SOLD" stamp · player · "to {franchise}" · price, with a gold spark burst. *UNSOLD*: a muted `#1A2A20` band, "{player} returns to the pool", and the photo turns grayscale.
- **Not started**: a notice card ("The auction hasn't started yet", scheduled time, "Get notified in the app" with badges) and a facts aside (base price, purse, squad size, pool size, franchise list).
- **Completed**: summary strip (players sold · unsold · total spent in gold), then an auto-fill grid `minmax(min(100%,330px),1fr)` of franchise cards: badge, name, count, Spent / Purse left tiles, a warning chip when `belowSquadMin` is true (alert border), and a player list with role and price.
- **Reconnecting**: alert banner under the top bar ("Connection lost. Reconnecting… · Last update Ns ago · attempt N"), and live content dimmed to 50%.
- **Loading**: skeleton blocks in the same layout with a shimmer sweep, plus "Connecting to the live auction…".
- **Not found**: large outlined "404", search_off tile, "We couldn't find that league", a line of help copy, a "Go to Crichere" pill and a Play badge.
- **Mobile app banner**: sticky at the bottom when the container is under 720px. Shows the logo, "Watch on the Crichere app / Faster updates + sold alerts", an Open pill and a 44px dismiss button.

### Mapping to existing data (`lib/api.ts`)
- Status → `auction.auctionStatus` via `viewStateFor()`. Reconnecting = EventSource `error` / `readyState === CONNECTING`. Loading = before the first `auction-state` event.
- SOLD / UNSOLD moments: detect when `currentPlayerId` changes. If the previous player shows up in `results.playersWon`, it was SOLD (show that price and franchise). Otherwise it was UNSOLD. Hold the band for about 3s before showing the next player. If the backend can emit explicit sold/unsold events, prefer those.
- Bid ticker → `recentBids`. Leader → `currentLeadingFranchiseId/Name`. Standings and Completed → `fetchResults()` (already refetched when the player changes). Squad pips use `auctionSquadMin/Max`; purse uses `auctionPurse`.
- **Fields the design shows that the API doesn't return yet**: player photo, role, batting/bowling style, lot number, ground name, franchise logo/short code, scheduled auction time. Add them to the DTOs, or hide those elements until they're available.
- Money: always `formatInr()` (en-IN grouping, ₹1,20,000).

## Store Badge component
Props: `kind: 'play' | 'appstore' | 'qr'`, `comingSoon?: boolean`. The badge is black, 54px tall, with a 1px `#A6A6A6` border and a 10px radius. The coming-soon variant has a dashed `#6E6E6E` border, 66% white text, is not a link, and carries a gold "iOS SOON" pill. **Replace the mock glyphs with the official Google Play and Apple badge artwork** before release. The QR is a 132px white card; generate a real code for the Play Store URL.

## Motion
Animate only transform and opacity. Live numbers go in fixed-height, tabular slots, so nothing shifts layout. Use the Web Animations API (or Framer Motion) for event-driven moments.

Easings:
- spring-snappy `cubic-bezier(.34,1.56,.64,1)`
- spring-soft `linear(0, 0.006, 0.025 2.8%, 0.101 6.1%, 0.539 18.9%, 0.721 25.3%, 0.849 31.5%, 0.937 38.1%, 0.968 41.8%, 0.991 45.7%, 1.006 50.1%, 1.015 55%, 1.017 63.9%, 1.001 85.9%, 1)`
- spring-bounce: the `BOUNCE` `linear()` string in the Live Auction logic
- expo-out `cubic-bezier(.22,1,.36,1)`

Feature-detect `linear()` and fall back to the cubic curves.

| Moment | Trigger | Motion | Duration / easing | Reduced motion |
|---|---|---|---|---|
| Scroll reveals | 12% in view, once | opacity + translate 28px→0, 80ms stagger | 600/800ms spring-soft | opacity only |
| Device parallax | scroll | phone −0.05×, cards −0.08/−0.16× | rAF | off |
| Hero phone bid | every 1.5s | count-up + gold glow | 700ms cubic-out / 1000ms expo-out | instant |
| Hero SOLD stamp | after last bid | scale 2.4→1, rotate −14°→−8° | 560ms bounce | 250ms fade |
| Store badges | pointer | magnetic ≤10px, lift 2px, press .97 | 420ms spring-snappy | shadow only |
| How it works | scroll progress | bar scaleX 0→1, step fades in and rises 14px | 700ms | all shown |
| Stats | 40% in view | count-up | 1400ms expo-out | final value |
| Bid odometer | new bid | per-digit column translateY, keyed from the right | 700ms spring-snappy | instant |
| Gold glow | new bid | scale .7→1.25, opacity 0→1→0 | 1000ms expo-out | none |
| Leader swap | leader changes | translateY 110%→0 + fade | 520ms spring-soft | 200ms fade |
| Ticker row | new bid | list slides down one row height, new row fades in | 520/380ms | 200ms fade |
| SOLD | sold | scrim 300ms → band scale(.3,.6)→1 440ms → stamp 560ms bounce → gavel −55°→22°→0 620ms → 30 gold sparks 0.8–1.3s | — | crossfade, no sparks |
| UNSOLD | unsold | band fades up 8px, photo desaturates | 400/600ms ease-out | fade |
| Next player | player changes | card rotateY −75°→0, scale .96→1 | 700ms spring-soft | 250ms fade |
| Purse bar | franchise wins | scaleX down | 900ms `cubic-bezier(.34,1.3,.64,1)` | instant |
| LIVE dot | live | ring scale 1→2.6, fade | 1.6s loop | static |
| Skeleton | loading | sweep translateX | 1.4s loop | static |

Keep the existing global `prefers-reduced-motion` rule, and also branch in JS (skip WAAPI transforms and fall back to fades).

## Sample data used in the designs
Spartanz Premier League · Udhaya Ground, Pathirappally · Pathirappally, Alappuzha, Kerala · T10 · starts 16 Oct · base ₹20,000 · purse ₹5,00,000 · squad 4–6 · 30-player pool.
Franchises: Spartanz, Victory CC, Ashes Komalapuram, Mannancherry United, Rising Stars, UK Kings. Others available: Arsh NYC, Kombanz, Galaxy, Sky Strikers, Cobraz, Auziz, ACC.
Featured player: Aswin Sudarsanan (sold to Victory CC for ₹1,20,000).

## Assets
- `design/assets/crichere-icon.png`: app icon
- `icons/material-symbols-rounded/*.svg`: all 33 icons used
- `icons/brand/google-play-mark.svg`: placeholder mark (replace with the official badge)
- Player photos, league logo, franchise logos: striped placeholders in the design. Use real `logoUrl`s and photos.

## Tests to update
- `components/LiveAuction.test.tsx` and `e2e/*.spec.ts`: update selectors and copy. Add cases for SOLD/UNSOLD detection, reconnecting, the loading skeleton, and below-min flags.
- `e2e/home.spec.ts`: the new landing page content, plus checks that the store links and the "Watch a live auction" link work.

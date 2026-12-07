# Phase 24: Android launch readiness

Date: 2026-12-06. Owner chose this as the next phase (after web parity). Order and dependencies: the approved plan
"Remaining work: prioritized, unblocked order" (owner tasks run in parallel: closed-test testers, lawyer review,
AWS cleanup). Goal: a 1.1.0 build that can go to the closed test now and to production when the gates clear.

## 1. Gap analysis

| # | Gap | Finding | Action |
|---|---|---|---|
| G1 | Phase 22 (bid steps) and 23 (minimum app version) mobile code was written but never compiled | 2026-12-06: `:shared:testAndroidHostTest :androidApp:assembleDebug :androidApp:testDebugUnitTest` BUILD SUCCESSFUL | Run both on the emulator against the local backend (bid ranges settings + live dock, forced update on launch and mid-auction) |
| G2 | D10 (WEB-PARITY): the bid step moved inside the Amount field on the web; Android and iOS still show the "+₹1,000" pill beside Place Bid | Android `AuctionLiveScreen.kt` bid dock; iOS `AuctionLiveView.swift` | Port the web chip (W6 board `.add`: 34 dp, radius 9, gold 12% fill, gold 35% border, mono 13 semibold, "+" icon 16); Place Bid full width |
| G3 | "--" in app text where the web uses "—" / " · " | Payment disclaimer (Join, Claim), near-me pill, ground rows ("{name} -- {district}", WEB-W4 D25) on Android and iOS | Disclaimer and pill: "—" as the web; ground rows: " · " (D25) |
| G4 | Play has only 1.0.0 (1); the closed test should run on the real release | `versionCode 1`, `versionName 1.0.0` | 1.1.0 (2), release AAB + mapping, owner uploads to the closed test |
| G5 | Phase 23's gate must be in the first build real users get | 1.1.0 is that build | After production approval: `MIN_ANDROID_VERSION=1.1.0` |
| G6 | 53 `commonTest` names with commas break Kotlin/Native (iOS tests) | OPEN-ITEMS | Rename while touching shared |

## 2. Security

- D10 and G3 are presentation only; the bid still goes through `onStepBid` / `placeBid` and the backend ladder check.
- Phase 23: the update URL comes from the server (admin setting); a stolen admin session could point it elsewhere
  (PHASE23). Android only opens Play (`ANDROID_UPDATE_URL` default) and the in-app update API; keep it that way.
- Release build: R8 on, mapping archived with the AAB (release folder), no debug flags, `-Penv=prod`.

## 3. Status (2026-12-06)

- G1: compiled; `:shared:testAndroidHostTest :androidApp:assembleDebug :androidApp:testDebugUnitTest` BUILD SUCCESSFUL.
  Emulator (Pixel_9_Pro, 1.1.0 (2) debug, fresh local backend on 8081 via the new `-Penv=local8081`, because an
  older backend from 2026-11-29 still holds 8080), 2026-12-07:
  - Forced update on launch (minimum 9.0.0): "Update Crichere to continue", "You have 1.1.0 · Needed 9.0.0",
    Update on Google Play. Mid-session: the block appears on the app's next request (here, leaving the auction);
    an open auction screen keeps its stream until then. The backend reloads the minimum every minute (PT1M), so a
    change takes up to a minute. Minimum set back to empty afterwards.
  - Bid steps live: "E2E Bid League" with ranges `300:50` and +100 above shows "+50 till 300 · +100 above"; the
    step chip "+ 50" fills ₹150 from the ₹100 opening; Place Bid → "You're leading at ₹150", next at least ₹200.
- G2 done: Android `AmountField` gets `StepChip` (W6 `.add` sizes and colours, "Add ₹X step" for TalkBack, dims with
  the field); the separate pill is gone and Place Bid is full width. iOS `AmountField` the same (SwiftUI); **iOS not
  compiled here** (no Mac).
- G3 done: "—" in the payment disclaimer (Join, Claim) and the near-me pill; " · " in ground rows (D25); Android and iOS.
- G4: version 1.1.0 (code 2) on Android; iOS `CFBundleShortVersionString` 1.1.0, build 2. Release AAB not built yet
  (after the emulator check).
- G6 done: 64 `commonTest` names without commas; Android host tests still pass. The iOS test target compile is
  still unchecked (needs a Mac).

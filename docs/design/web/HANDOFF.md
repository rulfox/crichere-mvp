# Web design: where we are, and how to continue

Last updated 2026-12-05. Branch `web-design` (not pushed). Plan and decisions: `docs/WEB-PARITY.md`.

## State

| Canvas | Link | Status |
|---|---|---|
| Crichere Design System | https://claude.ai/artifact/WbfSTErXHWUmfEWttQj1ZV | live; repo copy `docs/design/web-design-system/` |
| W6 Auction | https://claude.ai/artifact/EfLA7nC4AaXiaR9TfjRKDH | approved |
| W1 Auth & onboarding | https://claude.ai/artifact/PUyS6ajC8yYyYD2zmuwkRK | approved |
| W2 Home & discovery | https://claude.ai/artifact/HW9HdRTtbizDMziZhVebae | approved |
| W3 League detail & joining | https://claude.ai/artifact/197XTm7JP8sqyXq3m2Lz5M | drawn (14 boards), waiting for review |
| W4 League creation | https://claude.ai/artifact/24X1uoeQLkCU5NXP8UU6Gp | drawn (8 boards), waiting for review |
| W5 Management | https://claude.ai/artifact/HXR4oCjFrf3C2AEtsMSfBm | drawn (7 boards), waiting for review |
| W7 Account & trust | https://claude.ai/artifact/LSMRS3sTwYJcaySvNYUBJV | drawn (7 boards), waiting for review |
| W8 States | https://claude.ai/artifact/FtkVcDy6pm6xcbWrZaMav3 | drawn (4 boards), waiting for review |
| App map (Whiteboard) | https://claude.ai/artifact/Pa7EXrQQfyXZMmwSDm7gxi | done |

Each canvas's source (boards, `app.css`, `canvas.json`, generator) is copied to `docs/design/web/<W#>/`.

## How the canvases are made

- Rules: phone board (390×844) copies the Android screen exactly (copy, sizes, colours from the Kotlin files);
  tablet (834) and desktop (1280) boards are pages (`expand: fill`) with a rail / sidebar shell; web-only
  additions are listed on an orange sticky on each canvas; every colour must be a design-system token
  (`check_tokens`); money is ₹ in JetBrains Mono; light only, live auction always dark.
- Button reset must have zero specificity: `:where(.app) button { padding: 0; ... }` (W6: `:where(.au)`). A plain
  `.app button` reset outranks single-class rules like `.pill42 { padding: 0 18px }` and strips the side padding of
  every pill and chip (fixed 2026-12-05). After generating, run `node docs/design/web/check-padding.cjs <web dir>`
  (renders every board headless, lists text that touches its button or background edge; field labels and
  initials tiles are expected hits).
- Page boards must work at any width (the canvas shows them at the viewer's width, so ~390 on a phone). Pass
  `root=True` to `sidebar()`/`rail()` only on tab screens. Avoid inline side-by-side layouts; use `.cols`/`.two`/`.grid2`.
  After generating, run `node docs/design/web/check-overflow.cjs <web dir> [W#] [--shots dir]`: serves the real fonts,
  renders every board at its size and each page board at 834 and 390, and lists sideways scroll, elements past the
  edge, clipped text, wrapped buttons/field values, squeezed columns and a sidebar left showing on phone.
- Generator: `docs/design/web/lib.py` (`mkcss`, `page`, `navbar`, `rail`, `sidebar`, `strip`, `write_canvas`,
  `check_tokens`, `files_map`) plus one `gen.py` per canvas (see `W3/gen.py`, `W4/gen.py`). Working copies live in
  the session scratchpad (`scratchpad/web/`); copy `docs/design/web/` there to start.
- Per canvas: create a Design artifact (type https://claude.ai/artifact/QKN21svewxgyPb6SYRqWnd), upload the three
  fonts from `docs/design/mobile/assets/fonts/` as assets (ids go in `gen.py` `IDS`), run `gen.py`, publish
  `canvas.json` + all files + `project/ds/crichere/tokens.json` copied from the design system, then update
  `docs/WEB-PARITY.md` §7, copy the sources to `docs/design/web/<W#>/` and commit.
- A colour the app draws that is not a token: add it to the design system `tokens.json` (with usage), publish it,
  copy to `docs/design/web-design-system/tokens.json`.

## What's left (all screens designed 2026-12-05)

Only owner review of W3, W4, W5, W7, W8, revisions from that review, and a docs PR when the owner asks. Build phases: `docs/WEB-PARITY.md` §9.

## Original to-do (done)

1. **W5 Management**: `AuctionSettingsScreen.kt` + `BidStepsSection.kt` (boards J3–J15, "Auction Settings
   Redesign" and "Bid Steps Design" artifacts) and `ManageRolesScreen.kt` (K5–K11).
2. **W7 Account & trust**: `OwnProfileScreen.kt` (N1–N5), Edit profile (reuse W1), Blocked people (P11),
   `DeleteAccountScreen.kt` / `AccountDeletionUi.kt` (AD D1–D10), notification settings (Web Push on/off).
3. **W8 States**: offline, 404, server error, unsupported browser, keyboard-focus walk-through.
4. **App map**: a Whiteboard artifact of the screen flow linking each canvas.
5. **Close-out**: `WEB-PARITY.md` §9 build hand-off per build phase, DESIGN-REVIEW unverified lists for W3–W8,
   memory update, docs PR to `master` only when the owner says so.

## Prompt to continue in a new session

> Continue the Crichere web design. Read `docs/design/web/HANDOFF.md` and `docs/WEB-PARITY.md` first. W6, W1 and
> W2 are approved; W3 and W4 are drawn. Design the remaining canvases in order (W5 Management, W7 Account & trust,
> W8 States), then the app-map Whiteboard and the close-out, using the generator in `docs/design/web/` and the
> same rules (phone = exact Android copy, tablet/desktop web layouts, tokens only). Keep going until all screens
> are designed; commit after each canvas on branch `web-design`.

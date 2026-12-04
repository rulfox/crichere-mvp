repo: rulfox/crichere-platform
branch: master
path: app/lib

## Last sync
date: 2026-11-04T04:03:42Z

### Updated in this project
- **P11 Report & Block rev 2:** host screens redrawn to the current app (one-page league detail, no tiers/tabs/seasons, flat base price, `formatPoints` full amounts); new R1e, R6c, R7e, R12c/d, R13b–d; dark R1e, R7e.
- Read only (no files copied): `core/utils/format_inr.dart`, label search across `features/**` to check "Edit league" and "Sign out".

## Sync history

### 2026-08-16T00:00:00Z

### Updated in this project
- **Media system added (PR #5):** Foundations §07 now specifies Avatar, Logo/Crest, Banner (16:5) and the single Image-upload control, with every state at mobile + desktop in both registers.
- Media placed across P1–P7: profile photo (S4 upload, S9a + identity rows), league logo/banner (S16 Branding group, S6/S7 cards, S9 hero, S27a public hero), franchise logo (S13 admin uploader, S19 approvals, S23/S27b Floodlight tiles, S28 results), sponsor logo (S16 form + list, S9 strip, S27a pills).
- **New frame P9 · Notifications (S8):** populated / empty / loading / error, mobile + desktop, six typed rows, home bell wired with an unread badge. Needs a backend list endpoint.
- **DESIGN.md** written at the project root — paste-ready colour, type, spacing, radii, elevation, motion and new media token tables for the repo doc backfill.
- Decisions locked: 1:1 for all three org logos · banner 16:5, public hero + settings preview only · no in-app cropper (as-is cover fit) · 5 MB max · franchise logo admin-only · player photos stay off the public page.

### Previous sync — 2026-07-30
- **Spec fix (§G4):** purse, bids, base price, Safe Limit and refills now render as points (`1,25,000 pts`) everywhere; `₹` kept only for registration/joining fees and Payments (§F1/F2).
- Foundations §03 and P8 §02 now define two helpers — `formatPoints()` and `formatInr()` — plus `PointsText` / `MoneyText` widgets and a lint rule banning `₹` under `features/auction/**`.
- Logo set explored; **1C "Crease C"** selected as the Crichere mark.
- Foundations (Prompt 0): colour both modes with contrast, type scale, spacing/grid, layout contract, components, spot illustrations, motion, icon roles.
- All 40 surfaces designed across batches P1–P7 at mobile and desktop, each with empty / loading / error / in-flight states.
- P8 handoff: app_colors / app_typography / app_spacing / app_theme, theme-mode policy, widget map, staged port plan.

## Screen map
| Project screen | Repo files |
|---|---|
| Crichere Foundations.dc.html | app/lib/core/theme/app_icons.dart, app_spacing.dart, app/lib/core/layout/breakpoints.dart |
| P1 Auth & Onboarding.dc.html | app/lib/features/auth/*, app/lib/features/profile/presentation/settings_screen.dart |
| P2 Home, Discovery & League Creation.dc.html | app/lib/features/league/* |
| P3 League Detail & Public Page.dc.html | app/lib/features/league/*, public page routes in app/lib/routing/app_router.dart |
| P4 Management Surfaces.dc.html | app/lib/features/league/manage/* |
| P5 Auction Console.dc.html | app/lib/features/auction/* |
| P6 Projector & Live Viewer.dc.html | app/lib/features/auction/* (projector, live, interest) |
| P7 Trust & Account Surfaces.dc.html | app/lib/features/profile/*, optout + delete-account routes |
| P8 Flutter Handoff.dc.html | app/lib/core/theme/*, app/lib/widgets/*, app/lib/main.dart |
| P9 Notifications.dc.html | S8 `/notifications` — route + list endpoint not built yet; app/lib/features/notifications/* (device register + mark-read only) |
| Crichere Foundations.dc.html §07 Media | app/lib/widgets/app_avatar.dart, app_logo.dart, image_picker_field.dart, identity_cell.dart |
| P11 Report & Block.dc.html | app/lib/features/league/presentation/league_detail_screen.dart, profile/presentation/settings_screen.dart, auction/presentation/widgets/on_block_card.dart, core/utils/format_inr.dart |
| DESIGN.md | docs/DESIGN.md (token tables to backfill) |

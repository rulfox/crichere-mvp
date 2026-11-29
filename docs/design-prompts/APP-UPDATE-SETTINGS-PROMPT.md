# Claude Design prompt: Admin "App update" page (Phase 23 admin setting)

Project: "Crichere - V2" (uses its DESIGN.md). Add to the existing `P15 Admin ...` boards, same sidebar,
page head, one-sentence summary, panels, dialogs and toasts as the Suspended and Audit log screens.
Plan: `docs/PHASE23.md`, section "Admin setting".

---

Add an "App update" page to the Crichere admin site. It lets the owner force people on old app builds to
update. Builds older than a platform's minimum version see a full-screen "Update required" page in the app,
with an Update button that opens the platform's update link.

Use the existing admin design exactly: sidebar item "App update" (Material Symbols icon `system_update`) placed
after "Suspended", before "Audit log". No new colours, type or components unless needed; reuse panels, fields,
status chips, banners, dialogs with a required note box, and toasts from the admin boards.

Page content:
1. Page head "App update" and a one-sentence summary, for example:
   "Android builds older than **1.1.0** are blocked. iOS has **no minimum**, so no build is blocked."
2. Two panels side by side on desktop (stacked on phone), one per platform, Android first, then iOS. Each shows:
   - Minimum version (IBM Plex Mono), or a neutral status "No minimum" when empty.
   - Update link (truncated, opens in a new tab), or "No link set" (warn status on iOS, since a minimum can't be
     set without one).
   - "Changed 28 Nov, 6:40 pm by aranyventures" in secondary text, or "Never changed".
   - An "Edit" button.
3. Edit state (inline in the panel or a dialog, your choice, same for both platforms):
   - Field "Minimum version", placeholder `1.1.0`, help "Leave empty to block no build. Format: 1.2.0".
   - Field "Update link", help for Android "Play Store link" and for iOS "App Store or TestFlight link".
   - Inline field errors: "Use numbers like 1.2.0", "Use a Play Store link (https://play.google.com/...)",
     "Use an App Store or TestFlight link", "Add an update link before setting a minimum".
   - Cancel and "Review change" buttons.
4. Confirm dialog with a required note (same pattern as Suspend):
   - Title "Block older Android builds?" when raising or setting a minimum; body
     "Builds older than **1.1.0** on Android will be blocked until people update. People mid-auction are
     blocked too." Danger primary button "Block older builds".
   - Title "Turn off the Android check?" when clearing the minimum; body "No Android build will be blocked."
     Primary button "Turn off".
   - Link-only change: title "Change the Android update link?", primary "Save link".
   - Shows before and after values (old -> new) for what changed.
5. After save: toast "Android minimum is now 1.1.0." / "Android check is off." / "Android link saved."
6. States: loading, failed to load (retry), save failed with the server's message and "Nothing was changed",
   session expired (existing pattern).

Desktop 1440 and phone 390, light and dark. Copy: plain, specific, sentence case, US spelling, no exclamation marks.

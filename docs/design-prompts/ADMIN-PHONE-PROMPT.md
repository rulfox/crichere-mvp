# Claude Design prompt: admin web phone boards for the remaining screens (Phase 20 follow-up)

Project: "Crichere - V2". Add to `P16 Admin Screens.dc.html` through the same kit (`admin-kit.js`, `AK.phone`),
next to O3, M8, L7 and U7. Plan and data: `docs/PHASE20.md`; built phone screens: `docs/DESIGN-REVIEW.md`
(Phase 20 phone layout, 2026-11-29).

---

The admin site's phone layout (390 wide) is built for Overview (O3), Reports (M8), Leagues (L7) and Users (U7):
the `.pbar` title bar, `.pbody` stack, `.pcard` lists and the five bottom tabs (Overview, Reports, Leagues,
Users, More). Every other screen still reflows the desktop layout and breaks on a phone. Draw phone boards for
them, light and dark, with the existing phone kit only: `.pbar` (back arrow and section name on detail pages),
`.pbody`, `.pcard`, `.pk`, panels, status chips, segmented controls, banners, dialogs and toasts. No new
colours or type.

Problems seen on a 390 phone today (2026-11-29), which the boards need to answer:
- Report detail (M2): the evidence block keeps two columns (image, then a 170px key/value grid), so values wrap
  one letter per line and the page scrolls sideways. The four action buttons (Dismiss, Resolve, Remove photo,
  Suspend) wrap onto two rows above the content.
- League detail (L2 to L6): the header keeps the banner, the 64px square, the title and the long ID side by side;
  the title wraps word by word, the ID breaks across three lines, and Copy ID / Open public page sit beside it.
  The seven tabs run off the right edge. Players, Auction (lots, 5 settings) and Franchises are wide tables.
- User detail (U3 to U6): the header holds the avatar, name, two chips, the Internal switch, Copy ID and Suspend
  in one row. The six tabs overflow. The 26-week activity calendar is wider than the phone.
- Suspended (M6) and Audit log (M7) are wide tables.
- There is no way to reach Suspended, Audit log, the health warning, the theme switch, Sign out or Sign out
  everywhere on a phone: the More tab opens the Audit log and the account menu lives in the hidden sidebar.
- Global search (S5) has no entry point on a phone.
- Dialogs (M3 to M5, L4 payment proof, U2 phone lookup) are desktop-width cards; toasts sit behind the bottom tabs.

Boards to draw (phone 390, light; dark for the busiest two):
1. M9 Report detail: header (reason chip, subject, age), evidence image full width then the key/value list
   stacked, reporter's note, decision note, the reported person and reporter cards, history. Where the four
   actions live (for example a sticky action bar above the tabs, or one primary plus a More sheet), with Suspend
   still the only filled red action.
2. M10 Suspend confirm and Remove image confirm as phone sheets or full-width dialogs, with the required note.
3. L8 League detail header and tab strip (scrolling tabs or a menu), then the Overview tab; L9 Players and
   Auction tabs as cards (fee state, membership, auction result; lot, result, price, franchise); L10 payment
   proof viewer on a phone, with the "recorded in the audit log" banner.
4. U8 User detail header (where the Internal switch, Copy ID and Suspend go) and tabs; U9 Activity tab with the
   calendar sized to fit (fewer weeks or scrolling, your choice, and say which).
5. M11 Suspended (accounts and blocked numbers) and M12 Audit log as cards.
6. X5 the More tab: Suspended, Audit log, App update (new page, see
   `docs/design-prompts/APP-UPDATE-SETTINGS-PROMPT.md`), the health warning row, theme (Device, Light, Dark),
   Sign out, Sign out everywhere, and the signed-in email.
7. X6 Search on a phone: where it opens from (for example a search icon in `.pbar`) and the results list.
8. X7 Toast and dialog placement above the bottom tabs.

Copy: plain, specific, sentence case, US spelling, no exclamation marks. Sample data fictional.

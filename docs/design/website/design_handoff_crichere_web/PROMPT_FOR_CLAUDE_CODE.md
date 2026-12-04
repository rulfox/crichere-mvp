Paste this into Claude Code from the root of the `web-viewer` repo, after copying this `design_handoff_crichere_web/` folder into the repo.

---

Read `design_handoff_crichere_web/README.md` fully, then open the HTML references in `design_handoff_crichere_web/design/` (they're design references, not code to copy).

Implement the redesign in this Next.js app in this order. Commit after each step and keep `npm test` and the Playwright e2e passing (update tests where copy or structure changed):

1. **Tokens and fonts**: replace the `globals.css` tokens with the README's light and dark palettes. Load Archivo, Instrument Sans and JetBrains Mono via `next/font/google`, and add Material Symbols Rounded. Add the Crichere app icon (`design/assets/crichere-icon.png`) as the favicon and logo.
2. **`components/StoreBadge.tsx`**: Google Play, App Store, App Store "Coming soon", and QR, with the magnetic hover. Store URLs come from env vars.
3. **Landing page (`app/page.tsx`)**: all six sections from "Screen 1", responsive from 360px to 1440px+, with scroll reveals, parallax, the animated hero phone, the How-it-works scroll sequence and stat count-ups. Respect reduced motion.
4. **Live Auction (`components/LiveAuction.tsx` + module CSS)**: rebuild every state in "Screen 2": loading skeleton, not started, in progress (odometer bid, leader swap, ticker, standings with pips and purse bars), SOLD and UNSOLD bands, completed results, reconnecting banner, sticky mobile app banner, "Get the app" popover. Use the existing `lib/api.ts` SSE and results flow, and follow "Mapping to existing data" for SOLD/UNSOLD detection and reconnect handling. Hide any field the API doesn't return yet, and list those fields for me at the end.
5. **`app/leagues/[id]/not-found.tsx`**: match the `notFound` view.
6. **Motion**: implement the README's motion table exactly (transform/opacity only, `linear()` springs with cubic fallbacks, a JS reduced-motion branch).

Ask me before adding any new dependency (e.g. Framer Motion). At the end, report what you couldn't match and why.

# Mobile app design source (current app)

A copy of the Claude Design project "Crichere KMM Mobile App Design", saved on 2026-12-04 from the owner's
zip export. Standalone Claude Design closes by 2026-12-14, so this folder is now the reference for how the
mobile app looks, and for how the web app must look at phone width (see `docs/WEB-PARITY.md`).

**This is the look the app ships with:** Archivo (headings), Instrument Sans (UI), JetBrains Mono (numbers),
green `#1B5E20`, live amber `#F2B544`. The same fonts are in `mobile/androidApp/src/main/res/font`. Where a board
and the built app differ, the built app wins; known differences are in `docs/DESIGN-REVIEW.md`.

| File | What it is |
|---|---|
| `Crichere All Screens.dc.html` | Every Android screen and state, updated to the implemented app. Main reference. |
| `Crichere Update 4.dc.html` | Design update #4 (L11–L18, E10–E13, K9–K11, I13–I14, M5, H6, C8–C11, J9–J12, W1–W4) |
| `Crichere Update 5.dc.html` | Design update #5 (L19–L26, E14–E17, J13–J15, W5–W9) |
| `Crichere Account Deletion.dc.html` | Phase 16 account deletion |
| `Crichere League Share Card.dc.html`, `Crichere OG Card.dc.html` | Phase 13 share cards; `export/` holds the rendered PNGs |
| `Crichere App.dc.html`, `Crichere App v1.dc.html`, `Crichere All Screens v1.dc.html` | Earlier rounds, kept for history |
| `Asset Sheet.dc.html`, `Shot.dc.html`, `android-frame.jsx` | Asset overview and frame helpers the boards use |
| `assets/` | Brand marks, icons (filled / outlined), placeholders, crop masks, palette, fonts; see `assets/README.md` |
| `github.md` | Claude Design's sync notes (screen to repo file map) |

The exported SVGs are larger than the originals because the export adds a C2PA provenance block; the drawing
is unchanged. To view: serve this folder and open `preview.html`.

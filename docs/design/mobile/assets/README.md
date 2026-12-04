# Crichere: design assets (SVG)

Exported from the Crichere redesign (`Crichere App.dc.html` / `Crichere All Screens.dc.html`) for the KMM app in `mobile/`.
All icons are **Material Symbols Rounded, weight 400, 24dp grid** (Apache-2.0). Colors use `currentColor` so they tint.

## How to use in the Android app
- **Vector drawables:** Android Studio → *File › New › Vector Asset › Local file (SVG)* for each file, or batch-convert with `vd-tool`/`svg2vector`. Put them in `androidApp/src/main/res/drawable/`, keeping the `ic_*` names.
- **Alternative:** the same glyphs ship as `androidx.compose.material:material-icons-extended` (`Icons.Rounded.*`). The SVGs here are the source of truth for exact shapes.
- **Launcher:** `brand/ic_launcher_foreground.svg` + `ic_launcher_background.svg` replace the existing adaptive-icon XMLs (108dp, safe zone 66dp). `ic_launcher_monochrome.svg` is for Android 13+ themed icons. `ic_launcher_full_512.svg` is for the Play Store.
- **Notification:** `brand/ic_notification.svg` is the flat white bell already used by `CrichereFirebaseMessagingService`.
- **Fonts** (`fonts/`, OFL): Archivo (headlines, 700/800), Instrument Sans (UI text), JetBrains Mono (money, phone, OTP, timers). Copy them to `res/font/` (rename to lowercase_snake, e.g. `archivo_variable.ttf`).
- **Wordmark:** outlined paths from Archivo ExtraBold, so no font is needed.

## Colors
| Token | Hex |
|---|---|
| primary (launcher green) | #1B5E20 |
| primary-pressed | #154A19 |
| primary-container | #D7EBD2 |
| on-primary-container | #0B2E10 |
| background | #F5F6F1 |
| surface | #FFFFFF |
| surface-variant | #EEF1EA |
| outline | #9FAE9A |
| outline-variant | #E2E5DC |
| ink | #15201A |
| ink-muted | #5A665D |
| error / error-container | #B3261E / #FBE3DF |
| warning-container / on-warning | #FFF3D6 / #6E4700 |
| auction-bg / auction-surface | #0B140D / #13211A |
| auction-gold / auction-alert / auction-muted | #F2B544 / #FF6B4A / #8FA094 |

See `palette/palette.svg`.

## Folders
- `brand/`: wordmark (green/white/ink), launcher icon set, notification icon, login hero
- `placeholders/`: banner (16:9, light and dark auction variant), player photo, initials avatar, league logo tile, franchise badge, upload dropzone, payment receipt
- `crop-masks/`: overlays for the image-preview step (circle = profile photo, square = league/franchise logo, 16:9 = banner)
- `icons/outlined/`: 64 icons
- `icons/filled/`: 10 filled variants used for active/success states

## Icon → where it's used
| Icon | Used for |
|---|---|
| ic_account_circle | Nav: My Profile · filled variant available |
| ic_add | FAB create league |
| ic_add_a_photo | Profile/logo empty slot |
| ic_add_photo_alternate | Upload dropzone |
| ic_admin_panel_settings | Co-organizers |
| ic_arrow_back | Top-app-bar back |
| ic_arrow_drop_down | Dropdown fields |
| ic_arrow_drop_up | Open dropdown |
| ic_block | Resends exhausted |
| ic_celebration | Free league |
| ic_check | Checklist, selected option |
| ic_check_circle | Success / attached (filled) · filled variant available |
| ic_chevron_right | Menu rows |
| ic_close | Close full-screen form/viewer |
| ic_cloud_off | Load error |
| ic_content_copy | Copy UPI ID |
| ic_delete | Remove attachment/photo |
| ic_done_all | No pending requests |
| ic_edit | Edit league / change banner |
| ic_error | Field + upload errors |
| ic_event | League start-date chip |
| ic_gavel | Auction card, SOLD banner (filled) · filled variant available |
| ic_groups | Nav: My Leagues · filled variant available |
| ic_hourglass_top | Leave request pending |
| ic_info | No UPI app notice |
| ic_link | Copy league link |
| ic_location_off | Location denied banner |
| ic_location_on | Location permission; map pin (filled) · filled variant available |
| ic_lock | Read-only / locked settings |
| ic_lock_clock | OTP lockout |
| ic_logout | Leave request row |
| ic_military_tech | Awards: runner-up (filled) · filled variant available |
| ic_my_location | Use my location |
| ic_near_me | Near me filter chip |
| ic_notifications | Follow league |
| ic_notifications_active | Following (filled) · filled variant available |
| ic_open_in_full | Enlarge thumbnail |
| ic_open_in_new | Pay via UPI app |
| ic_person_add | Join as player |
| ic_person_off | Number not on Crichere |
| ic_person_remove | Remove co-organizer |
| ic_photo_camera | Avatar edit badge |
| ic_photo_library | Choose new photo |
| ic_radio_button_checked | Reject reason (on) |
| ic_radio_button_unchecked | Reject reason (off) |
| ic_refresh | Retry upload |
| ic_schedule | Auction not started |
| ic_search | Searchable picker / map search |
| ic_share | Share league |
| ic_shield | Claim franchise / pending claim |
| ic_sports_cricket | Nav: Dashboard; empty states · filled variant available |
| ic_stadium | Ground field / map sheet |
| ic_star | Awards: man of series (filled) · filled variant available |
| ic_swap_horiz | Replace attachment |
| ic_task_alt | Mark completed |
| ic_trending_up | Outbid alert |
| ic_trophy | Awards: winner (filled) · filled variant available |
| ic_tune | Auction settings |
| ic_undo | Undo last bid |
| ic_visibility | View photo / watcher notice |
| ic_wallpaper | Banner empty slot |
| ic_warning | Not-a-receipt warning |
| ic_zoom_in | Viewer zoom |
| ic_zoom_out | Viewer zoom out |

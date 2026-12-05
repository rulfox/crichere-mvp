# Icons

Material Symbols Rounded, weight 400, 24px grid (Apache-2.0), exactly the set the Android app ships.
`outlined/` is the default; `filled/` holds the ten selected or done variants (nav tabs, following, SOLD, awards).

The files draw in `currentColor`, which an `<img>` cannot set: in these tiles they show black. In the app and on
the web they take the text colour around them, usually `ink`, `ink-muted`, `primary` for selected, or
`on-primary-container` inside a selected pill. On the web, use the Material Symbols Rounded font with the same
glyph names (drop the `ic_` prefix).

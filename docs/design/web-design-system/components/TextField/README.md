# TextField

Outlined field from `CrichereFields.kt`: 54px tall (52px in the league form, white fill), 12px corners (`radius-field`), 1px `outline` border at rest.

- Placeholder shows the label inside the field. Once there is a value, the label moves into a notch on the top border (Instrument Sans 500 11px) and the notch is painted with the colour behind the field (`background`, or `surface` on a card).
- **Active**: 2px `primary` border, `surface` fill, label in `primary`.
- **Error**: 2px `error` border, `error-field` fill, label and message in `error`.
- **Disabled**: `field-disabled-*` colours, with a lock icon where the app shows one.
- A 16px helper row is always reserved under the field, so a message never moves the layout.

Dropdowns use the same frame with `arrow_drop_down` at the end. On the web they open as a menu under the field (a sheet on phone, like the app).

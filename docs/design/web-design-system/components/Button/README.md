# Button

Full-width 52px pill buttons, as in the app's `CricherePrimaryButton` and `CrichereOutlinedButton`.

- **Primary** (`primary` fill, white Instrument Sans 600 15px) for the one main action on a screen. While saving it keeps its width, shows a 22px spinner and the "…ing" label at 85% opacity.
- **Disabled** uses `disabled-container` with `ink-subtle` text.
- **Outlined** (1px `outline` border, `primary` text) for the second action.
- **Compact** 42px pills sit inside empty states ("Browse leagues", "Create a league").
- **Text** buttons are dialog actions; the destructive one uses `error-strong`.

Web additions: hover darkens a filled button to `primary-pressed` and tints an outlined one with `primary-container`; keyboard focus shows a 2px `primary` ring 2px outside. Proposed, to confirm on the canvases: on tablet and desktop, form buttons stop being full width: they size to their label with a 200px minimum and sit at the end of the form.

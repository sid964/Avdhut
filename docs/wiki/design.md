# Design

Premium and quiet: black or warm paper, one red accent, large light serif headings, a lot of room. Improve it without changing who it is.

- **Tokens** are in `polish.css`, section 1 (`--bg --paper --nav --ink --muted --line --accent`), for both themes. Dark is the default.
- **Type:** Instrument Sans/Manrope for the interface (`--font-ui`), PsychDesk Display for headings (`--font-display`), Caveat for the one handwritten label (`--font-hand`). All are in `vendor/fonts`; nothing comes from Google Fonts.
- **Order:** `styles.order.json` joins 52 files into `app.css`. Newer files come last; `polish.css` has the final word. Prefer a token or an existing rule to another override.
- **Layers and `!important`:** inside `@layer` the order is reversed for `!important`: a layered one **beats** an unlayered one, whatever the specificity. A new `!important` rule that must win over `polish.css` belongs in `@layer polish`. This is why a hidden menu item once stayed visible ([issues.md](issues.md), 7).
- **Breakpoints:** 899 px (phone and tablet: bottom bar), 1100 px (one column in Dictionary and Timeline), 820 px height (the shelf drops its description).
- **Controls:** 44 px to touch, a visible focus ring, a name for every icon. A label is never cut off: give it a row.
- **Words:** sentence case, plain, no exclamation marks. The same thing has the same name everywhere.

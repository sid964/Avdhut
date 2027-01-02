# Design

Premium and quiet: black or warm paper, one red accent, large light serif headings, a lot of room. Improve it without changing who it is.

- **Tokens** are in `polish.css`, section 1 (`--bg --paper --nav --ink --muted --line --accent`), for both themes. Dark is the default.
- **Type:** Instrument Sans/Manrope for the interface (`--font-ui`), PsychDesk Display for headings (`--font-display`), Caveat for the one handwritten label (`--font-hand`). All are in `vendor/fonts`; nothing comes from Google Fonts.
- **Order:** `styles.order.json` joins 52 files into `app.css`. Newer files come last; `polish.css` has the final word. Prefer a token or an existing rule to another override.
- **Layers and `!important`:** inside `@layer` the order is reversed for `!important`: a layered one **beats** an unlayered one, whatever the specificity. A new `!important` rule that must win over `polish.css` belongs in `@layer polish`. This is why a hidden menu item once stayed visible ([issues.md](issues.md), 7).
- **Breakpoints:** 899 px (phone and tablet: bottom bar), 1100 px (one column in Dictionary and Timeline), 820 px height (the shelf drops its description).
- **Controls:** 44 px to touch, a visible focus ring, a name for every icon. A label is never cut off: give it a row.
- **Mouse, pen and finger:** a laptop can have all three, so a media query cannot tell which is in use. `<html data-input="touch">` can (`design-accessibility.js`, and `reader-frame.js` in the books). Write `:hover` as usual in the 52 files; the build makes it wait for a mouse or pen. In `reader-page.css` and `reader-theme.css`, which are not built, write `:hover:where(html:not([data-input=touch]) *)`. Nothing may be readable only by pointing at it.
- **Shared parts** are in `polish.css`, sections 16 to 20. Use these before writing a new one:
  - *Panel:* `--paper`, one `--line` border, 16 px corners. `.card`, `.note-card`, `.material-card`, `.task-row`.
  - *Fold:* `<details>` with `studio-disclosure`, `psy-own` or `ref-advanced`, or an empty `.fold-mark` at the end of the summary. "+" when closed, "–" when open. No other arrows.
  - *Things to tick:* `.check-rows` around `.check-row`. The box is 20 px, the row 44 px.
  - *Choices:* chips in a wrapping row with `aria-pressed`. A `select` draws its own arrow from `--chevron`.
  - *Dialog:* the heading and Close stay at the top while the rest scrolls. Explanations are 14 px. Settings are `.settings-section`, with `.settings-line` for words on the left and a button on the right.
  - *Sizes:* labels 13/600 in `--muted`, text 14 to 16, a small heading 20/600, a page heading in `--font-display`. Nothing in capitals.
- **Words:** sentence case, plain, no exclamation marks. The same thing has the same name everywhere.

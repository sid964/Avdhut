# Working on PsychDesk

Start at [docs/wiki/index.md](docs/wiki/index.md). It says how the app fits together, which mistakes have already been made, and why.

Before changing anything
- Read the wiki page for the part you are touching, and search [issues.md](docs/wiki/issues.md) for the symptom. Many "glitches" have a known cause.
- Reproduce a problem in a real browser before fixing it. Fix the cause, not the symptom: no timers that hide a problem.

While changing it
- Plain JavaScript and CSS. No framework, bundler, paid service, tracking or new dependency.
- Edit the source stylesheets, never `app.css`; then `node scripts/build-styles.cjs`.
- Seven books are generated from `counseling-psychotherapy-corey-9e.html`; then `node scripts/build-notes.cjs`. Never edit `study-notes/shell.html`.
- A changed file needs a new `?v=` wherever it is loaded. `node scripts/prepare-release.cjs <name>` does that, every build above and the offline name. See [release.md](docs/wiki/release.md).
- Saved data must still open: old browser records, old cloud records, old backup files.
- This repository is public. Never add textbook text or figures, keys or personal data.

After changing it
- `node scripts/verify.cjs` (seconds), and the browser tests of that part: `node scripts/verify.cjs --browser <names>`.
- Add or extend a browser test that fails on the old code.
- Update the wiki page that is no longer true, add a row to `issues.md` or `decisions.md` if it applies, and one line to [log.md](docs/wiki/log.md). A page that disagrees with the code is a bug.

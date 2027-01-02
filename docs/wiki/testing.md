# Testing

```sh
node --test tests/*.test.mjs tests/*.test.cjs functions/tests/*.test.cjs   # a few seconds, no browser
node scripts/build-styles.cjs --check
node scripts/build-notes.cjs --check
python3 -m http.server 8765 &                                              # then, with playwright (and axe-core):
node tests/startup-browser.cjs                                             # one browser test
```

`.github/workflows/browser-audit.yml` lists the browser tests and runs them on every pull request. They stop at the first failure, so an early one hides the rest: that is how the sidebar bug and three outdated tests went unnoticed.

| If you changed | Run |
| --- | --- |
| Start-up, routing, `index.html`, `sw.js` | `startup`, `addresses` (every page with a damaged address), `site-screens`, `release-upgrade`, `service-worker-routing` |
| The 3D shelf | `startup`, `shelf-3d`, `desktop-bookshelf` |
| Saving, sync | `data-safety`, `study-safety`, `account-sync` (`ONLY=<word>` for one part), `persistence`, `audit-regressions` |
| A reader | `startup`, `student-part1` (all twelve books, two sizes; `BOOK=<id>` for one), `student-desk`, `book-reader`, `companion-reading`, `biological-companion` |
| Cards, timer, look-up, search, backup | `student-desk` (`ONLY=5` for one section), `student-part1` with `FLOWS=1` |
| Styles | `interface` (the shared look on a computer; `ONLY=search` for one part), `site-screens`, `accessibility`, `transitions` |

Writing one
- Make it fail on the old code first. `git worktree add ../base origin/main`, serve that folder on another port and point the test at it.
- For a glitch, sample **every frame** from before the first paint (`watch()` in `startup-browser.cjs`). A screenshot after loading shows nothing.
- Wait for a state, never for a time. Screens load their code when first opened, so `await PsychDeskCore.setTab(...)`.
- Google is always mocked. `tests/support/google-stand-in.cjs` answers for sign-in, the cloud record (it refuses what `firestore.rules` refuses, and a commit to a record that has moved on) and the Drive owner check, so the real `firebase-sync.js` runs on several "devices" at once. It says nothing about Google's own behaviour: a real sign-in and a real Drive still have to be tried by hand.
- Software 3D in a test machine takes about 80 ms a frame, so long tasks measured there say nothing about a real computer.

`tests/fixtures/before-student-desk.json` was made by the release before books joined the record: what a browser had saved, and a backup it exported. Keep it. If the way data is saved changes again, make a new one with the **old** code first and test both.

`page.waitForFunction(async () => …)` does not wait: the promise itself counts as true. To wait for something asynchronous (the offline copy, say), loop inside `page.evaluate()`.

Start a 3D check with `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`. On GitHub the 3D shelf check often stopped for good at "into the notes" (opening a book from its 3D view), with Playwright 1.56.1 (Chromium 141), on the release of 30 December 2026 as well as after it. With 1.63.0 (Chrome 159) the same check has always finished. The cause was not found in the app; since 2 January 2027 the workflow uses 1.63.0. The check prints each stage, has a time limit, and runs last.

# Testing

```sh
node scripts/verify.cjs                            # syntax, generated files, versions and unit tests: a few seconds, no browser
node scripts/verify.cjs --browser startup grid     # these browser tests as well; without names, every one (about 20 minutes)
node scripts/verify.cjs --list                     # the browser tests and how long they take
```

Browser tests need `npm install --no-save --no-package-lock playwright@1.63.0 axe-core@4.14.1`. `verify` serves the folder on a free port, gives each test its address (`BASE_URL`), goes on after a failure and lists all of them at the end. To run one by hand: `python3 -m http.server 8765 &`, then `node tests/startup-browser.cjs`.

On GitHub, `test.yml` runs the quick part on every push, and `browser-audit.yml` every `tests/*-browser.cjs` on four computers at once; a new test joins by itself. Until 2 January 2027 a list in the workflow named them, it stopped at the first failure, and four tests were missing from it: that is how the sidebar bug and three outdated tests went unnoticed.

| If you changed | Run |
| --- | --- |
| Start-up, routing, `index.html`, `sw.js` | `startup`, `addresses` (every page with a damaged address), `site-screens`, `release-upgrade`, `service-worker-routing` |
| The 3D shelf | `startup`, `shelf-3d`, `desktop-bookshelf` |
| Saving, sync | `data-safety`, `study-safety`, `account-sync` (`ONLY=<word>` for one part), `persistence`, `audit-regressions` |
| A reader | `startup`, `student-part1` (all twelve books, two sizes; `BOOK=<id>` for one), `student-desk`, `book-reader`, `companion-reading`, `biological-companion` |
| Search | `site-search` (`ONLY=own` for one part), `student-desk` 18, `interface` search |
| Cards, timer, look-up, backup | `student-desk` (`ONLY=5` for one section), `student-part1` with `FLOWS=1` |
| Scripts, generators, versions | `release-tools` (in a throwaway copy) |
| Anything dragged, swiped, selected or shown on hover | `touch-laptop` (a mouse and a touchscreen together; `ONLY=shelf` for one part) |
| Styles | `interface` (the shared look on a computer; `ONLY=search` for one part), `site-screens`, `accessibility`, `transitions` |

Writing one
- Make it fail on the old code first. `git worktree add ../base origin/main`, serve that folder on another port and point the test at it.
- For a glitch, sample **every frame** from before the first paint (`watch()` in `startup-browser.cjs`). A screenshot after loading shows nothing.
- Wait for a state, never for a time. Screens load their code when first opened, so `await PsychDeskCore.setTab(...)`.
- Google is always mocked. `tests/support/google-stand-in.cjs` answers for sign-in, the cloud record (it refuses what `firestore.rules` refuses, and a commit to a record that has moved on) and the Drive owner check, so the real `firebase-sync.js` runs on several "devices" at once. It says nothing about Google's own behaviour: a real sign-in and a real Drive still have to be tried by hand.
- Software 3D in a test machine takes about 80 ms a frame, so long tasks measured there say nothing about a real computer.
- A test must also be right on a slow computer. Something that lasts a moment is noted by the page itself, not looked for afterwards; something that moves with the pictures is given time in pictures, not by the clock. Two things that are compared are measured in the same instant. GitHub has no graphics card, so there each picture is slow. Try a new or changed browser test that way before pushing: `node --require ./tests/support/slow-pictures.cjs tests/<name>-browser.cjs`. It finds more than a slowed-down processor.

`tests/fixtures/before-student-desk.json` was made by the release before books joined the record: what a browser had saved, and a backup it exported. Keep it. If the way data is saved changes again, make a new one with the **old** code first and test both.

`page.waitForFunction(async () => …)` does not wait: the promise itself counts as true. To wait for something asynchronous (the offline copy, say), loop inside `page.evaluate()`.

Start a 3D check with `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`. On GitHub the 3D shelf check often stopped for good at "into the notes" (opening a book from its 3D view), with Playwright 1.56.1 (Chromium 141), on the release of 30 December 2026 as well as after it. With 1.63.0 (Chrome 159) the same check has always finished. The cause was not found in the app; since 2 January 2027 the workflow uses 1.63.0. The check prints each stage and has a time limit.

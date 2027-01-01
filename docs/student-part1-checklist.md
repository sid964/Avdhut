# Student experience — Part 1 correction checklist

Scope: Part 1 only, on `work/student-part1`. No deploy or pull request.

| # | Correction | Verification |
|---|---|---|
| 1 | Semantic anchors, stable layout, visible user scrolling only; restored hidden reader width | Reader browser matrix; legacy positions preserved |
| 2 | Inline dictionary/timeline selection, unchanged result nodes, related concepts stay anchored | Browser flows, 390 and 1280; 1100 breakpoint |
| 3 | Cross-tab timer lock, stable session ID, automatic log, undo, tab title, opt-in notifications, sound | Two-tab browser flow and persistence tests |
| 4 | Visible mobile Open study notes action, including reduced-motion/no-WebGL fallback | Responsive CSS and fallback; real GPU check recommended |
| 5 | Account-scoped reader snapshots, guest migration, merged per-chapter position/annotations with deletion history, limit notice | Mocked Firestore sync, persistence, two tabs; real Google account check required |
| 6 | Reusable exact topic URL; old routes retained | All reader routes in the browser matrix |
| 7 | Ranked keyword index derived from existing notes; current book, dictionary, other books | Browser and index tests; dictionary and universal search use same routes |
| 8 | Shared selection menu; editable sourced flashcard, DSM-5 quote action | Companion and selection browser checks |
| 9 | Compact Revise/Recall on desktop and mobile | Browser matrix |
| 10 | Phone back, contents, search, menu and mode row; one collapse control | Reader browser matrix |
| 11 | Chapter wording; module retained only when an edition genuinely has modules | Source review and existing reader tests |
| 12 | Stacked cover and full-width actions; Start/Continue from real reading state | Mobile book front pages |
| 13 | Screen/chapter/book title with timer prefix | Browser timer and route flows |
| 14 | Again requeues at end of review session; differentiated intervals | Unit and three-card browser test |
| 15 | Full-screen review, keyboard, swipe, one-step Undo and summary | Keyboard/undo browser flow; native touch swipe needs device check |
| 16 | Single and chapter question actions using existing Q/A; duplicates prevented; exact source route | All twelve books, duplicate and question-route checks |

## Run checks locally

Serve the repository with `python3 -m http.server 8765`, then run:

`node --test tests/*.test.{cjs,mjs}`

`node tests/student-part1-browser.cjs`

`node tests/student-part1-offline-browser.cjs`

`node tests/companion-reading-browser.cjs`

Browser checks use Playwright and local fixtures only. They do not sign into Google. To run only one book in the Part 1 matrix, set `BOOK` to its book ID; `FLOWS=1` runs the dictionary, timeline, card and timer checks without the readers.

To refresh generated files: `node scripts/build-notes.cjs`, `node scripts/build-topics.cjs`, `node scripts/build-styles.cjs`. Do not edit the generated notes shell or app.css by hand. Bump the service worker cache when releasing a later update.

## Manual account/real-device checks

- Export a guest backup before sign-in. Guest reader records remain separate; copy them to an account only by intentionally importing the backup while signed in.
- Sign in to account A and annotate/read on two devices. Confirm independent additions converge, deletion does not resurrect, and the latest position wins. Sign out, sign in to account B and verify neither A's notes nor timer is visible.
- Import an older backup and a current backup. Confirm existing reading work is retained. Exercise an over-limit test only with disposable data: local saving/backup should work and cloud sync should clearly report its size limit.
- Verify soft Focus completion sound with system audio enabled and notifications after explicit opt-in. Browsers may block sound before a user gesture, and OS notification permissions apply.
- Verify hardware-accelerated Shelf/Wave/Index controls and real touch swipes on the phone. The fallback is still usable without 3D. Check screen-reader operation on your device.
- Open a book from the main app or use Open separately for the account-aware companion. Old raw reader URLs still open the legacy standalone reader for compatibility; they do not establish a Google account session on their own.
- The offline copy (about 42 MB) is made in the background after the first visit, screens first and then the books. On a new device leave PsychDesk open for a few minutes before going offline. On Data Saver or 2G it waits for a better connection.

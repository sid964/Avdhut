# PsychDesk

Study notes for twelve psychology textbooks, with the tools to learn from them. A static site: no build server and no account needed.

**Live site:** https://sid964.github.io/psychdesk/

## What is in it

| Screen | What it does |
| --- | --- |
| Search everything | The button at the top. Finds words in the notes of all books, concepts, terms, questions, dates, pages and settings, and in everything you wrote or saved. |
| Bookshelf | The twelve books in 3D, as an index, a wave or a shelf. Each opens its study notes in the reader. |
| Concept Lab | Interactive experiments and 3D models for concepts from the notes, and "Test yourself". |
| My cards | Your own flashcards, brought back by spaced repetition. Open it from Concept Lab, Dictionary or More. |
| Dictionary | 324 built-in definitions, your own terms, and glossaries you import. |
| Timeline | Milestones in psychology, with your own events and reflections. |
| Library | Your notes, and the books and files you keep in your own Google Drive. |
| PDF reader | Reads PDFs from your device or Drive, up to 80 MB, with highlights. |
| References | Sources, DOI lookup, RIS and BibTeX import and export, and draft APA citations. |
| Sticky notes, Focus | Quick thoughts, and a study timer. |

On a computer the screens are in the sidebar. On a phone, Bookshelf, Concepts, Dictionary and Focus are in the bottom bar and the rest are under **More**.

The books: Abnormal Psychology (Butcher), Biological Psychology (Kalat), Biopsychology (Pinel), Cognitive Psychology (Sternberg), Counseling and Psychotherapy (Corey), DSM-5, ICD-11 CDDR, Psychology (Ciccarelli), Psychopathology (Barlow), A Short Textbook of Psychiatry (Ahuja), Tests, Measurements and Research Methods (Singh), and Social Psychology (Branscombe and Baron).

### Keyboard shortcuts

| Keys | Action |
| --- | --- |
| Ctrl/Cmd + K | Search everything (inside a book, search that book) |
| Ctrl/Cmd + Alt + N | New note |
| Ctrl/Cmd + `\` | Fold or open the sidebar |
| Alt + 1 to 9 | Bookshelf, Concept Lab, Dictionary, Timeline, Library, PDF reader, References, Sticky notes, Focus |
| Esc | Close a dialog |

## Your data

- As a guest, everything stays in this browser. With Google sign-in, study data syncs to a Firestore document only your account can read. The synced copy is limited to 750,000 bytes; reader notes, places, studied chapters, highlights and bookmarks count toward that limit. Book files stay outside the snapshot.
- Notes save as you type. A recovery draft and up to eight earlier versions of each note are kept on the device. If the browser's storage is full, the editor stays open and offers **Retry saving**, **Copy text** and **Download .txt**.
- **Searches stay on the device**, in Search everything and in the Dictionary. Only the **Search Wikipedia** button sends the words you typed to wikipedia.org. **Find research** sends them to Europe PMC and OpenAlex, also only when pressed.
- Imported glossaries (`.csv`, `.jsonl` or `.ndjson`, with `term` and `definition`; `category`, `example` and `source` are optional) are kept in this browser and are not synced.
- Backups contain notes, cards, study logs, reading places, studied chapters, bookmarks, highlights, book notes and settings, not book files. Legacy browser-only book records are copied to the guest workspace, not silently assigned to a Google account. Export a guest backup and import it into your account only if you want to transfer that work.
- The app works offline after the first visit. The service worker downloads the larger readers in the background during first installation. Allow the service worker to become active before disconnecting; this ensures all twelve readers are cached. A failed installation leaves the previous offline release intact.

## Working on the site

Plain JavaScript and CSS, with no framework or bundler. The data code is in `app.js`; other files each add one screen or tool.

```sh
python3 -m http.server 8765      # then open http://127.0.0.1:8765
```

- **Styles:** edit the source stylesheets, never `app.css`. Then run `node scripts/build-styles.cjs`; `--check` reports a stale bundle. Their order is in `styles.order.json`.
- **Study notes:** see [BOOKS.md](BOOKS.md).
- **Checks:** `node scripts/verify.cjs` in a few seconds, every browser test too with `--browser` ([testing.md](docs/wiki/testing.md)).
- **Before a release:** `node scripts/prepare-release.cjs <name>`. What it does, and what is left to you, is in [release.md](docs/wiki/release.md).
- **Deployment:** GitHub Pages publishes the root of `main`. `verify-live-release.yml` then compares the live files with the repository.

### Reader links and saved data

Use `PsychDeskTopics.href(bookId, partId, headingId)` for a link or `PsychDeskTopics.open(bookId, partId, headingId)` for navigation. Omitting the heading keeps the chapter route. Run `node scripts/build-topics.cjs` after rebuilding notes to refresh the heading index. Questions without a one-to-one heading use a question anchor within the reading part.

The embedded readers use the active workspace snapshot. Original shared reader keys are retained and copied to the guest workspace. Sign-in on an empty account can import guest work. Cloud conflicts still use the account controls. Export a safety backup before resolving a conflict.

### Tests

Node.js 24. The first command is what CI runs on every pull request.

```sh
node --test tests/*.test.mjs tests/*.test.cjs functions/tests/*.test.cjs
node --test tests/site-consistency.test.cjs     # one file
```

Browser tests need the local server above, and `playwright` (some also need `axe-core`):

```sh
node tests/startup-browser.cjs         # what is on screen from the first paint onwards
node tests/study-safety-browser.cjs    # full storage, slow hosts, dictionary privacy, card review
node tests/site-screens-browser.cjs    # every screen at six widths
node tests/shelf-3d-browser.cjs        # 3D bookshelf
node tests/concept-lab-browser.cjs     # Concept Lab
```

`.github/workflows/browser-audit.yml` runs these and the other main browser tests. Google sign-in and Drive are mocked; they can only be checked with a real account.

## More

- [How PsychDesk works, and what has gone wrong before](docs/wiki/index.md)
- [Google and Firebase setup](docs/google-setup.md)
- [Third-party software, fonts, models and text](docs/ATTRIBUTION.md)
- [Earlier release notes](docs/release-notes-2026.md)

Never commit keys, tokens, study exports, client records or textbook files. This repository is public.

# Architecture

A static site on GitHub Pages: plain scripts, one stylesheet, no build server. The browser holds the data; Google sign-in, sync and Drive are optional and never hold up the page.

## Layers

| Layer | Files | Owns |
| --- | --- | --- |
| Shell | `index.html` | First paint: sidebar, navigation, the Bookshelf as plain links, the saved theme |
| Core | `app.js` → `window.PsychDeskCore` | The data, saving, cards, timer, settings, dialogs, `setTab()` and `render()`. Shared by every script: `esc`, `webLink` (which address may become a link), `saveFile` (hand over a file) |
| Router | `world/world-bridge.js`, `companion-workspace.js` | Address ↔ screen. `#pd-<screen>` and `#companion/<book>/<place>` |
| Screens | `book-reader.js` (Bookshelf), `psychology-knowledge.js` (Dictionary, Timeline), `concepts.js`, `materials.js` (Library), `reference-manager.js`, `site-search.js` (Search), … | One screen each; `render()` asks them for HTML |
| On demand | `feature-loader.js` | Groups of scripts fetched when their screen first opens |
| Books | `<book>.html`, `study-notes/`, `*-assets/` | The twelve readers, each a page of its own shown in an iframe |
| Motion | `motion-runtime.js` → `PsychDeskMotionEngine` | The only place animations are started; see [animation.md](animation.md) |
| Account | `firebase-sync.js`, `cloud.js`, `drive-*.js` | See [firebase.md](firebase.md) |
| Offline | `sw.js`, `offline-assets.js` (generated) | See [startup.md](startup.md) |

`render()` in `app.js` replaces the content of `#main`. Anything a screen adds to `#main` afterwards must survive that or be put back by a `MutationObserver` on `#main` (as `book-motion.js` does for the 3D shelf).

## How a screen opens

`setTab(tab)` → if its scripts are not here yet, `PsychDeskFeatures.load(tab)` and then `setTab` again → `render()` → focus on the heading → event `psychdesk:tab-changed` → the router writes the address. `setTab` returns a promise only when something had to load.

## How a book opens

A click on a book pushes `#companion/<id>`; `companion-workspace.js` hides `#main`, shows the closed book and creates the iframe. The book page calls `parent.PsychDeskCompanion.progress()` while its parts arrive and `.ready()` when its own header has drawn; the cover then opens on it.

- `companion-workspace.js` copies the iframe's place into the address (`syncFrameRoute`). It may do so **only while the address still names a book**; otherwise it undoes the visitor's Back.
- Every book page loads `reader-start.js` (the paper colour, and it removes a damaged address before the book reads it) and the reader stylesheets in its `<head>`, and `reader-place.js`, `reader-frame.js`, `reader-type.js`, `silk-reader.js` at the end.

| Books | Source | After an edit |
| --- | --- | --- |
| Counseling (Corey) | `counseling-psychotherapy-corey-9e.html` | `node scripts/build-notes.cjs` (it is also the template below) |
| Seven newer books | `study-notes/source/*.txt`, `books.json`, `pages.json`, diagrams | `node scripts/build-notes.cjs` |
| Research Methods (Singh) | `singh-research-methods.html` | by hand, same change as Corey |
| Key notes of six books (Butcher, Sternberg, ICD-11, Barlow, DSM-5, Kalat) | `key-notes/<book>.txt`, drawn by `key-notes/reader.js`. DSM-5 has them for every section with content of its own | `node scripts/build-key-notes.cjs`, then `build-topics.cjs` |
| Biological Psychology, Psychopathology, DSM-5 | `*-assets/part-*.txt`, joined in the browser by `<book>.html` | by hand in the parts; keep the part count. Biological Psychology's pictures are beside them in `pictures-<chapter>.txt`. After any change to a part: `build-practice.cjs`, and `build-concepts.cjs` if a note or a picture changed (Concept Lab shows the notes) |

### Key notes

Six books open with short points for exam study: headings, one fact to a line, the page of the book after it. `key-notes/<book>.js` (the text and `reader.js` in one file) loads before the reader draws, and the reader calls `PsychDeskKeyNotes.dress(part)` in the same step, so nothing flashes. Below the points, under "Full notes", comes the chapter as the book always drew it, open and unchanged: the explanations are there, and Revise, Recall, practice questions, concepts, links and highlights use them.

- A part without key notes looks as it always did. `topics()` puts one line, Key points, above the chapter's own topics in the contents; `text()` and `search()` give the highlighter and the book's search the points.
- A point has `data-para` from 30000. A highlight is found again by its words, so points may be added or moved. Topic ids start with `key-` and come from the title: a changed title breaks links to it.
- From 1100 px each book has its own layout (`reader-page.css`, at the end; the list is in `decisions.md`, 21). `html()` only marks the pieces: `.kn-parts`, `.kn-part`, `.kn-side` (DSM-5, ICD-11), `.kn-letter`, `.kn-word` (Kalat), `.kn-box`. Their order stays that of the text, so a phone shows them one below the other.
- ◆ marks a point whose passage was jumbled in the scanned text and was put back in order by reasoning. Check those against the book first.

## Data

One JSON record per account in `localStorage`: `psychdesk-v1` for a guest, `psychdesk-user-<uid>` when signed in. `commitChange(fn)` is the safe way to change it: it restores the old data if saving fails. `replaceData()` swaps the whole record (import, cloud); it redraws the page only when the data is different.

Outside the record, and never in sync or in a backup: `autopilot/studio.js` prepares draft cards from notes and keeps them in the browser's database `psychdesk-autopilot-v1`. They repeat words of the note, so `forget()` removes them when the note is deleted or reworded, for the account that is open, at every scan and also when preparation is off.

### Work done inside books

`data.readers["psychdesk-reader:…"]` holds, per book: studied chapters, bookmarks, highlights, notes, and the place in each chapter (`places[<chapter>] = {topic, into, mode, at}`). It is part of the record, so it is in the backup, in sync, and separate for each account.

- A book gets its copy from `parent.PsychDeskReading.open(key)` and saves through it. `reader-place.js` keeps the place and marks `readAt`, `bookId` and `lastTitle`: the time decides which of two copies is newer, and Search uses the book's id to lead back to a highlight or note.
- Two copies are combined by `mergeReaderRecord()`: marks are joined, a removal is remembered (`itemChanges`), two different notes are both kept, the newest place wins.
- Before 2027 these records lived under their own `localStorage` keys, shared by every account. `migrateReaders()` copies them into the guest record once and leaves the originals.
- A book page opened **on its own** still uses its bare key. `takeStandalone()` and `psychdeskReaderRaw()` hand a guest the newer of the two. A signed-in reader's record is never shown outside PsychDesk.

### Links to a topic

`#companion/<book>/read%3D<chapter>%26topic%3D<topic>` in the app, `<book>.html#read=<chapter>&topic=<topic>` on its own. Make them with `PsychDeskTopics.href(book, chapter, topic)`. `topic=question-<n>` opens a question in Recall. The topic is taken out of the address once it has been reached, so that a reload returns to the reader's own place.

### Search

`site-search.js` is the page "Search everything", loaded when it first opens (the button at the top of the sidebar, the magnifier on a phone, Ctrl/Cmd + K, "All books" in a reader). It looks in these places, each loaded by itself so that one failure leaves the others:

| Kind | From |
| --- | --- |
| Book topics | `study-notes/search-index.json` and `key-notes/topics.json` (titles), `topic-index.js` (the words of each topic; also Look up in a book) |
| Books and chapters | `topic-parts.json`: every part of the twelve notes, and the words a part has outside its topics (objectives, key terms, summaries, questions, captions, years); `textbooks-data.js` for the chapters of the books themselves |
| Concept Lab, Questions | `concepts/index.json`, `study-notes/practice-index.json` |
| Dictionary, Timeline | `psychology-knowledge.js`, with the reader's own terms, events and imported glossaries |
| The reader's own work | the record: notes, stickies, cards, study plan, library, PDF highlights, references, and the highlights, notes and saved places inside books (`data.readers`) |
| Pages and tools | the list `PAGES` in the file. **A new screen or setting needs a line there** |
| Book files | only when asked for: the reader's own `.md` files in the browser's database. The text of PDFs is not searched |

- The index files hold single words with the places they occur, never sentences: this repository is public. `topic-parts.json` also covers the questions of the three books whose questions are not copied.
- Words may come in any order and match the beginning of a word; `concept-search.js` evens out spelling and knows the abbreviations. Order: exact title, title, chapter, text.
- Nothing typed is sent anywhere. After changing notes: `node scripts/build-search.cjs` and `node scripts/build-topics.cjs`.

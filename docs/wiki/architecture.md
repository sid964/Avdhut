# Architecture

A static site on GitHub Pages: plain scripts, one stylesheet, no build server. The browser holds the data; Google sign-in, sync and Drive are optional and never hold up the page.

## Layers

| Layer | Files | Owns |
| --- | --- | --- |
| Shell | `index.html` | First paint: sidebar, navigation, the Bookshelf as plain links, the saved theme |
| Core | `app.js` → `window.PsychDeskCore` | The data, saving, cards, timer, settings, dialogs, `setTab()` and `render()` |
| Router | `world/world-bridge.js`, `companion-workspace.js` | Address ↔ screen. `#pd-<screen>` and `#companion/<book>/<place>` |
| Screens | `book-reader.js` (Bookshelf), `psychology-knowledge.js` (Dictionary, Timeline), `concepts.js`, `materials.js` (Library), `reference-manager.js`, … | One screen each; `render()` asks them for HTML |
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
- Every book page loads `reader-start.js` and the reader stylesheets in its `<head>`, and `reader-place.js`, `reader-frame.js`, `reader-type.js`, `silk-reader.js` at the end.

| Books | Source | After an edit |
| --- | --- | --- |
| Counseling (Corey) | `counseling-psychotherapy-corey-9e.html` | `node scripts/build-notes.cjs` (it is also the template below) |
| Seven newer books | `study-notes/source/*.txt`, `books.json`, `pages.json`, diagrams | `node scripts/build-notes.cjs` |
| Research Methods (Singh) | `singh-research-methods.html` | by hand, same change as Corey |
| Biological Psychology, Psychopathology, DSM-5 | `*-assets/part-*.txt`, joined in the browser by `<book>.html` | by hand in the parts; keep the part count |

## Data

One JSON record per account in `localStorage`: `psychdesk-v1` for a guest, `psychdesk-user-<uid>` when signed in. `commitChange(fn)` is the safe way to change it: it restores the old data if saving fails. `replaceData()` swaps the whole record (import, cloud); it redraws the page only when the data is different.

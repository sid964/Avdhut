# Issues and root causes

Newest last. Each was reproduced in a browser before it was fixed. "Guard" is the test that fails if it comes back.

| # | What was seen | Severity | Root cause | Fix | Guard |
| --- | --- | --- | --- | --- | --- |
| 1 | Bookshelf: the painted page fades to black and back a moment after it appears | High | `motion.js` ran the page-entrance fade on the page `index.html` had already painted | Nothing already painted is animated in (`painted`) | `startup-browser` 1 |
| 2 | Bookshelf: the covers vanish, the stage is empty for 0.7–1.5 s, then the 3D books fly up from below | High | `shelf-3d.js` removed the still covers as soon as the canvas existed; the books started 5 units off screen | Each 3D book starts exactly over its cover and the covers dissolve (`matchCovers`, `handover`) | `startup-browser` 1 |
| 3 | The words under the books jump up by about 100 px when the 3D shelf arrives | Medium | The stand-in had no description or button, so the real one was taller | The stand-in has the same words and button | `startup-browser` 1 |
| 4 | A label floats over the page title in a plain font, then moves to its book | Medium | It was placed from off-screen books and shown before its font had loaded | Shown when its book has arrived and the font is there | by eye |
| 5 | Opening Concept Lab, Dictionary… by address or reload shows the Bookshelf first, for over a second | High | `studio.js` always drew the Bookshelf; the router opened the right page only after its scripts had loaded | Nothing is drawn until the router has decided (`routing`, `routed()`) | `startup-browser` 2 |
| 6 | Book pages open cream, then as an older design with another cover, then dark. Layout shift 0.21 | High | The current stylesheets and the theme were added at the **end** of each book page | They are in the `<head>`; `reader-start.js` sets the paper before the first paint | `startup-browser` 3 |
| 7 | A "Syllabus" item without an icon in the sidebar that only opens the Bookshelf | Medium | `[hidden]` rule written outside `@layer`; for `!important`, a layered `display:flex` wins | The rule is in the same layer and more specific | `startup-browser` 1, `desktop-bookshelf-browser` |
| 8 | Signed in: the page is redrawn twice after it opens, and a dialog opened in the first seconds closes itself | High | Restoring the same account, and then the same cloud copy, went through `closeModal({force})` and `replaceData()` → `render()` | The same account keeps its dialogs; `replaceData()` redraws only when the data differs (`sameData`) | `startup-browser` 4 |
| 9 | Every redraw of the Bookshelf blinks the 3D books | Medium | `is-arriving` faded the canvas in from nothing each time | The stage is moved into the new page and drawn in the same frame | `startup-browser` 1, 4 |
| 10 | Browser Back does not leave a book; the book opens again | High | On the way out `syncFrameRoute()` wrote the book's address over the page being returned to | It writes only while the address still names a book | `startup-browser` 5 |
| 11 | "Sign in" reads "Sign"; "Sync conflict" is cut off | Low | Four icons shared one 219 px row with the account button | The account button has its own row | `startup-browser` 1 |
| 12 | On a slow line everything crawls for minutes after the first visit | High | The offline copy (42 MB) was fetched at normal priority beside the page, and again after every release | Lowest priority, confirmed instead of re-sent, slower on 3G, skipped on 2G and Data Saver | `service-worker-routing` |
| 13 | On a connection that is up but not answering, a returning visitor sees a blank window | High | Every page and file waited for the network without limit, although a saved copy existed | Exact versions come from the saved copy; a page waits 4 s at most | `service-worker-routing` |
| 14 | Settings opens with the cursor in the Syllabus checkbox instead of at the top | Low | The field lacked `data-quiet` | Added | `transitions-browser` |
| 15 | White flash before the dark page | Low | Nothing told the browser the page was dark until the stylesheet arrived | `color-scheme` and the page colour are in the first bytes | recordings |
| 16 | `favicon.ico` 404 on every book page | Low | The written-in page had no icon link | Added with the head | console |
| 17 | Phone: typing a word exactly and then tapping it in the Dictionary closes its meaning | Medium | The search had already opened it, and a second tap closes | The first tap after an automatic opening keeps it open | `study-safety-browser` |
| 18 | Desktop: a book shown again is narrower, so the text reflows under the reader | Medium | The page of notes did not get the whole window back | `setReading()` when the book is shown again | `student-part1-browser` |
| 19 | Phone: DSM-5 shows its whole contents list above the text | High | The list is open by default and stands above the page on a phone | Closed on phones, without changing the saved choice | `student-part1-browser` |
| 20 | Reloading inside the World drops the reader on the page behind it | Medium | That page's files arrive after `restore()` has finished, and its `tab-changed` was written to the history as a new visit | `behind` names the page being fetched; its arrival no longer counts as a visit | `world-navigation-browser` |
| 21 | Below about 1,220 px the Tools panel can be opened but not closed, except through Menu | High | The compact toolbar hides the Tools button, and the panel had no button of its own | The panel has Close and answers Escape; the word Tools stays in the bar beside an open panel | `student-desk-browser` 10, `companion-opening-browser` |
| 22 | Phone: nothing shows which of Learn, Revise and Recall is chosen | Medium | The mark was written only in the wide layout | The same mark in the compact layout | `student-desk-browser` 10 |

## Known and open

- The site's own metadata (canonical link, `og:url`, `sitemap.xml`) names `https://sid964.github.io/psychdesk/`. Since the repository was renamed on 1 January 2027 that address is a 404 and the site is at `/Avdhut/`. Renaming the repository back repairs every old link, bookmark and installed app at once; otherwise the metadata has to change. This is the owner's decision.

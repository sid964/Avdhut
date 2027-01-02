# Log

Newest last. Add lines; do not rewrite old ones.

- 2027-01-01 · Wiki started. Live site recorded frame by frame; 16 problems found and fixed, two left open (see [issues.md](issues.md)). Start-up, service worker, book pages and the 3D shelf's arrival reworked. `versions.lock.json` and `tests/startup-browser.cjs` added; four outdated browser tests brought up to date.
- 2027-01-01 · Student list, 23 items. Items 3–5 and 7–16 brought in from `work/student-part1` and fitted to the reading-place and topic-link code already on `main`; 1, 2, 6 and 17–22 checked and corrected where needed; 23 waits for the books.
- 2027-01-01 · Interface pass for computers, all screens: one style each for folds, boxes to tick, selects, panels, numbers and dialogs; Settings regrouped; My cards, Search, References, Library, Dictionary and Syllabus tidied. Six faults found on the way ([issues.md](issues.md), 23 to 28). `tests/interface-browser.cjs` added. Checked by measuring in the browser at 1024 to 1920 px, dark and light, not by eye.
- 2027-01-02 · Published as #123 (cache v153). GitHub's browser check moved to a current browser, 3D checks last.
- 2027-01-01 · Audit loop, cycle 1. Repository is called `psychdesk` again, so all old links work; the live check and README follow. Biological Psychology opens with its words and fetches pictures by chapter (slow phone: 30.0 → 8.5 s). 44 px to touch in every bar; World text at least 12 px. #124 brought in.
- 2027-01-01 · Audit loop, cycle 2. Pages no longer jump back while scrolling, Back closes only the dialog on a phone, long words stay in their chapter card. The 3D shelf check now ends when it fails.
- 2027-01-01 · Undo after deleting one item; My cards has one clear start and a search. At the owner's wish not tried in a browser before the push.
- 2027-01-01 · Cycle 3: a half-written form comes back with Undo (`dismissModal`); "Save and add another" and Ctrl+Enter for cards; the Library's subject list shows how much each one holds. Not tried in a browser.
- 2027-01-01 · Cycle 4: the Dictionary puts the term itself first; every search takes words in any order; an empty result says what to do and offers it. Not tried in a browser.
- 2027-01-01 · Cycle 5: ← and → turn the notes in every book. Not tried in a browser.
- 2027-01-01 · Cycle 6: importing a backup can be undone right afterwards, and Settings says when the last backup file was saved. Not tried in a browser.
- 2027-01-01 · Cycle 7: a Focus session can have any length from 5 to 180 minutes. Not tried in a browser.
- 2027-01-01 · Cycle 8: a practice test goes on after a visit to another page, and is scored over the questions answered; a subject that cannot be deleted says what it holds. Not tried in a browser.
- 2027-01-01 · Cycle 9: the PDF reader steps through every page with the searched words, searches whole books instead of 250 pages, and turns pages with ← and →. Not tried in a browser.
- 2027-01-01 · Cycle 10: deleting a subject or a Library entry happens at once with Undo, like cards and notes. Not tried in a browser. `companion-reading-browser` reads the place at the moment Learn is left.
- 2027-01-01 · Cycle 11: a book's contents keep the current topic marked when the text settles or the list is redrawn; Today says when the daily goal is reached. Not tried in a browser.
- 2027-01-01 · Checks that scroll a book by script send a wheel event first, so the book does not put the saved place back (`issues.md` row 38).
- 2027-01-01 · Cycle 12: "Dispute the belief" in Concept Lab works on fast screens and lets go when the slider is moved (`issues.md` row 39). Not tried in a browser.
- 2027-01-01 · Cycle 13: an exam date in the Syllabus gives the days left and the pace to finish; the next exam shows under Today. `companion-reading-browser` waits for the book's new width before it scrolls. Not tried in a browser.
- 2027-01-01 · Cycle 14: a Library file or link can be moved to another subject; links work without typing https://; the Library without subjects offers to add one. Not tried in a browser.
- 2027-01-01 · Cycle 15: the account window says in plain words how the sync stands; the two actions that replace a whole copy are folded away unless there is a conflict. Not tried in a browser.
- 2027-01-02 · A Drive is used only when it belongs to the signed-in Google account (`issues.md` row 40). Tried with a stand-in for Google, not with a real account.
- 2027-01-02 · The Drive service (not deployed) survives a replaced encryption key, and its request handler has tests: owner, other user, anonymous, other site (`issues.md` row 41).
- 2027-01-02 · Drafts prepared from a note are removed with the note and when it is reworded, also those already left in people's browsers (`issues.md` row 42).
- 2027-01-02 · The simple PDF reader shows every file as a PDF, never as a page (`issues.md` row 43). The dictionary workflow may only read the repository, and axe-core has a fixed version.
- 2027-01-02 · PDF.js 4.10.38 and the World's Three.js 0.180.0 are kept in `vendor/` instead of coming from cdnjs and jsdelivr at every visit. The same published versions; opened PDFs now also work without a connection. `pdf-reader-browser` opens a real, made-up PDF.
- 2027-01-02 · `concept-lab-browser` no longer reads a moving slider (`issues.md` row 44). `release-upgrade-browser` fails when the site changed but `CACHE` did not; on a branch it compares with the place where the branch left main.
- 2027-01-02 · New `account-sync-browser`: first sign-in, second device, offline work, conflict, two people on one computer, and faults, with the real `firebase-sync.js` and a stand-in for Google. It found a false conflict after a lost answer, now fixed (`issues.md` row 45). A failed sign-in names the site's own address.
- 2027-01-02 · Every page opens with a damaged or unknown address; incomplete rows of a backup take no screen away; the backup date waits for the file; no link to the withdrawn mind maps (`issues.md` rows 46 to 49). New `addresses-browser`.
- 2027-01-02 · Removed the code of seven withdrawn screens that nothing could open (`decisions.md` 18), and replaced six copies of the link check, seven of the download and four of the record check by one each. All 31 screens and all files are the same as before.
- 2027-01-02 · A save reads the record once, not sixty times. Search, the largest books and Concept Lab were measured and left alone: no slow part was found in our own code.
- 2027-01-02 · New: `scripts/verify.cjs` (all checks), `scripts/prepare-release.cjs` (builds, versions, offline name), `--check` for every generator, the skill `release-review`, and browser tests on four computers at once (`decisions.md` 19). Testing and release pages rewritten.
- 2027-01-02 · The grid test measured before its own overlay had moved; it had never run on GitHub before. It waits for the overlay now and checks the book sections again.
- 2027-01-02 · Two more browser tests were only right on a fast computer (`issues.md` 53, 54): a flight that was over before the test looked, and a game that runs slower where pictures are slow. The app was right both times.
- 2027-01-02 · The connection dialog after signing in no longer replaces its buttons twice a second: keyboard and slow presses work.
- 2027-01-02 · Correction: waiting for the overlay was not enough for the grid test. The page slides in when a tab opens, and the overlay kept a place from the middle of that slide (`issues.md` 52).

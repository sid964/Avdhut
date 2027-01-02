# Decisions

Short records: what, why, and what was not chosen.

**1. No framework or bundler.** The site is edited by people and assistants in many short sessions; plain files can be read, changed and published without a build. Cost: load order matters, and versions are kept by hand (see 6).

**2. The Bookshelf is in `index.html` as real HTML.** It is readable before any script arrives, and it is the fallback when 3D is not possible. Cost: the book list exists twice; `site-consistency.test.cjs` compares them.

**3. Hold the first drawing instead of drawing a guess.** When the address names another page, `app.js` waits for the router. Not chosen: moving the router before the screens (it depends on them), or repeating its table of routes in `app.js`.

**4. The covers turn into the books.** The opening keeps its 3D character, but the animation now starts from what is already on screen. Not chosen: removing the 3D shelf, or a loading screen in front of it.

**5. Redraw only when data differs.** `replaceData()` compares, so every caller benefits: account restore, cloud copy, import. Not chosen: a special case in the sync code.

**6. Saved files by exact version.** A `?v=` address is answered from the saved copy without asking the network. That is only safe if a changed file always gets a new version, so `scripts/lock-versions.cjs` records what each version contained and a test fails otherwise. Not chosen: renaming files by their hash (every link and test would change), or asking the network every time (one slow answer holds up the page).

**7. Book styles in the head, for all twelve.** The books are still separate pages with their own scripts. Joining them into one reader would remove a lot of repetition, but it is a project of its own and risks reading places and highlights.

**8. Sidebar: the account button has its own row.** Its text changes ("Saving…", "✓ Synced", "Sync conflict"). Sharing a row would either cut it off or move the icons each time.

**9. What was left alone on purpose.** 52 stylesheets with many overrides and about 45 start-up scripts. Both are untidy, but neither causes a visible problem now: start-up work outside the 3D shelf is well under 100 ms on a desktop. Merging them would be a large change with no gain a reader would notice.

**10. Reading work lives in the account's own record.** One more part of the record, instead of a second thing to sync. Cost: it counts towards the 750,000 bytes; PsychDesk says so when the limit is reached and keeps saving on the device.

**11. "Again" comes back in the same session.** A new card: Again now, Hard tomorrow, Good in 2 days, Easy in 4. Later gaps grow by 1.2, 2.2 and 3. The card's fields are the old ones.

**12. A finished Focus session is logged by itself.** It has a run id, so two tabs log it once, and Undo takes it back. Notifications stay off until asked for.

**13. The offline copy is made after the first visit, not during it.** Screens first, then the books. Installing everything at once would make the first visit wait for 42 MB.

**14. One look for shared parts, in one place.** Folds, boxes to tick, selects, panels, numbers and dialogs were styled screen by screen and had drifted apart. They now share one rule each at the end of `polish.css`. Not chosen: rewriting the 52 stylesheets (see 9). Made for computers; phones keep their own layouts and only got what the shared parts need.

**15. Importing a glossary is behind a fold.** It is used once or twice, and stood above every look-up. It opens by itself if an import fails, and stays as it was left.

**16. Deleting one item offers Undo and does not ask first.** `removeWithUndo` in `app.js` is used for cards, notes, stickies, terms, milestones, references, topics and PDF highlights; the message stays for 8 seconds. Whatever replaces or removes much at once (a backup, a subject, a map, a library file) still asks.

**17. No code from public code servers.** PDF.js and the World's Three.js came from cdnjs and jsdelivr, which could have changed them for every visitor, and learned who opened a PDF. They are in `vendor/` now, unchanged from npm (2.5 MB, fetched only when used). Google sign-in and Firebase still load their code from Google's own servers, which sign-in needs anyway.

**18. Code of withdrawn screens goes when nothing can open it.** `setTab()` sends the names of withdrawn screens (`retiredTabs`) to a page that exists, so their drawing code could never run. Seven were removed: preparation, planner, activity, the old notebook page, the old references page, dictation and the activity calendar. The data stays: old sessions, topics and dictated notes are kept, synced and backed up as before. Pen pages, boards, mind maps and the other withdrawn modules are still in the repository, because they hold people's own work and whether to drop them is not decided.

**19. One command checks, one prepares, and a person publishes.** `verify.cjs` and `prepare-release.cjs` do what always goes the same way, without new packages. Judgement is in the skill `release-review`, which Claude Code loads only when somebody types it. None of them commits, pushes or merges, because a merge to `main` is live at once: Pages does not wait for the tests (on 1 January 2027 a commit with a failing browser test was published). Making it wait is a setting of the repository.

**20. Short points first, the full notes open below them.** The owner asked for the six books that matter most for the M.Phil. entrance to be read again. For a day the new points stood alone, with the old notes folded away; the owner missed the size and the explanations, so the full notes are open again and the points are their short version. What the new reading found wrong is corrected in the full notes. The points are in our own words: a check looked for runs of eight words or more that are also in the book, and what was left is names, numbers and fixed clinical terms.

**21. A page with key points is for looking things up, and each book has its own layout.** The notes were laid out as one large thought at a time: a title across the screen, 40 px letters, a number alone in the middle. With short points on top, the first of them stood at the bottom edge of a laptop screen. The owner chose, for computers: a smaller title, the empty right side in use, full notes in the letters of the points without empty screens between them, and a layout of its own for each book. What the points say decides which:

| Book | Layout | Why |
|---|---|---|
| DSM-5 | criteria on the left, quick facts beside them | the criteria are learned with their letters |
| ICD-11 | disorder, what it needs, what differs from DSM-5 | it is read to compare |
| Butcher | one card for each heading | small separate groups: causes, treatment, easily confused |
| Sternberg | two columns, like a newspaper | many short headings about theories and experiments |
| Kalat | the word, and what it means | most points explain a term |
| Barlow | headings in the margin, *Remember* and *Easily confused* in a box | nearly every module has such a part |

The six other books keep the large opening. The phone is unchanged: the order in the page stays that of the text. Nothing has to be laid out by hand for a new point.

**22. The Bookshelf has no Today section.** The owner asked for it to go: the strip with "Continue reading", cards due, minutes and the next exam. The Bookshelf is the shelf, the notes and the books. Every book still opens where it was left, due cards are counted in My cards and All tools, and exam dates are on the Syllabus page.

**23. One search for everything, and its button is always in sight.** Search knew titles only, and its button was a small icon at the foot of the sidebar. It now finds the words inside the notes too, and everything in PsychDesk that can be opened (the list is in `architecture.md`). Results stay in groups with a fixed order, because one mixed list would bury a reader's own note under hundreds of topics; only a group with the exact title goes first. Left out: PDFs, and ink pages, boards and mind maps, which no screen opens any more.

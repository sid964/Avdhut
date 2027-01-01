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

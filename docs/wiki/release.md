# Release

GitHub Pages publishes the root of `main`. `verify-live-release.yml` then compares the live files with the repository.

1. `node scripts/prepare-release.cjs <name>`, with a short new name such as `reader-2`. It builds every generated file (styles, notes, key notes, search, topics, practice, offline list), gives each changed file `?v=<name>` where it is loaded (`index.html`, `feature-loader.js`, the book pages, `import()` in other scripts), writes `versions.lock.json` and raises `CACHE` in `sw.js` once. Run it again after further changes, with the same name. It refuses a name that is already published.
2. By hand, when they apply: a new start-up file joins `FILES` in `sw.js`; Concept Lab texts of the five older books come from `build-concepts.cjs`, which needs a browser and a local server.
3. `node scripts/verify.cjs --browser` ([testing.md](testing.md)). `release-upgrade` in it fails when the site changed and `CACHE` did not.
4. Open the site once at 1440 px and once at 390 px, in dark and light, and look at the first two seconds.
5. In Claude Code, `/release-review <name>` does steps 1 to 4, reads the change for lost data, leaks and broken rules, and stops before publishing (`.claude/skills/release-review/`). It runs only when somebody types it; deleting the folder removes it.
6. Old data: open a backup made before the change, and a browser that still has the previous release.
7. After publishing: the live address opens, the console is empty, a second visit opens from the saved copy.
8. Update the wiki and add a line to [log.md](log.md).

To go back: revert the merge on `main` **and** raise `CACHE` again, so that visitors leave the withdrawn version.

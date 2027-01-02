# Release

GitHub Pages publishes the root of `main`. `verify-live-release.yml` then compares the live files with the repository.

1. Styles changed → `node scripts/build-styles.cjs`. Book text or the shared reader changed → `node scripts/build-notes.cjs`. Files added or removed → `node scripts/build-offline.cjs`.
2. Every changed file has a new `?v=` where it is loaded (`index.html`, `feature-loader.js`, the book pages, `import()` in other scripts).
3. `node scripts/lock-versions.cjs`. It stops if a version was used again for different content.
4. Raise `CACHE` in `sw.js`, and add a new start-up file to its `FILES`. `release-upgrade-browser` fails when the site changed and the name did not.
5. Run the tests ([testing.md](testing.md)). Open the site once at 1440 px and once at 390 px, in dark and light, and look at the first two seconds.
6. Old data: open a backup made before the change, and a browser that still has the previous release.
7. After publishing: the live address opens, the console is empty, a second visit opens from the saved copy.
8. Update the wiki and add a line to [log.md](log.md).

To go back: revert the merge on `main` **and** raise `CACHE` again, so that visitors leave the withdrawn version.

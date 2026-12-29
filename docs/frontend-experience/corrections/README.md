# Frontend correction review

Base: production merge `619e2046c8c9bec86d73f4878c65c12db41dfe8b`. This follow-up changes presentation, layout and feedback handling only. No routes, book text, Firebase configuration, access rules, database schema, SEO or authenticated operations changed. Production has not been updated by this branch.

## Actual browser screenshots

The prior column links to the already captured previous upgrade; these are not AI mockups. New screenshots are lossless captures of the branch, with the dark-theme guest bookshelf.

| View | Previous upgrade | Correction |
| --- | --- | --- |
| 1440 × 900 | [Before](../after-1440.webp) | [After](bookshelf-1440.webp) |
| 390 × 844 | [Before](../after-390.webp) | [After](bookshelf-390.webp) |
| Exploration 1440 | Previously static | [Scroll-linked](exploration-1440.webp) |
| Exploration 390 | Previously static | [Scroll-linked](exploration-390.webp) |
| Grid 1440 | [Before](../grid-1440.webp) | [After](grid-1440.webp) |
| Grid 390 | [Before](../grid-390.webp) | [After](grid-390.webp) |

## Corrections

- Restored the original three visible sidebar routes (Bookshelf, Focus, More tools). The other five buttons remain in the markup and all seven destinations are available from More tools.
- The normal bookshelf's existing exploration introduction now has a restrained dark-to-light transition and opposite-direction transforms, driven by scroll, with the chapter links in normal document flow. On desktop the introduction uses sticky positioning within its own section; its travel is limited by existing content height. On mobile and tablet below 900px the heading scrolls normally. The optional welcome tour still releases after its existing sticky sequence. No extra spacer or forced scrolling.
- Theme-independent ink switches at opacity .447, where the calculated WCAG relative-luminance contrast is 4.56:1 for black and 4.60:1 for white. No continuous text-colour animation. The changing layer is scoped to the existing noninteractive introduction; the global workspace theme is unchanged.
- The welcome and bookshelf scroll effects share the existing motion-runtime's single event-driven frame queue. No idle polling. Layout measurement uses resize observation; preference changes, rerenders and hidden pages suspend the effect.
- More tools launchers now inherit or repeat the viewport tracks, including the details content and collapsed rail. Removed obsolete initial margin/spacing declarations in the same stylesheet. Existing nested tool internals and resizable companion panes retain their intrinsic layout.
- Action feedback prevents duplicate helper registration and restores the prior ARIA-disabled/busy semantics instead of indiscriminately removing them. The actual operation continues to own the success/error result.
- Updated changed asset versions and the offline release cache.

## Interaction states

| Group | Default/hover/press/focus | Loading | Success, error, disabled |
| --- | --- | --- | --- |
| Shelf, navigation, launchers, chapter links | Inherited 150ms/2px arrow/.97 press/focus ring | Not applicable | Existing navigation and disabled rules |
| Existing asynchronous buttons | Same shared styling | Existing in-button indicator, busy, duplicate guard | Actual result, live announcement, restore prior ARIA state |
| Forms, editors and direct manipulation | Native input and shared focus ring | Existing operation status where applicable | Existing validation and native disabled rules |
| Reduced motion, Quiet and Off | Static presentation, no sticky heading | Existing static indicator where applicable | Unchanged functionality |

## Verification

- Chromium and Firefox: new correction browser check passed at 1920, 1440, 1024, 768, 390 and 360px in each engine (12 runs). Forward, midpoint, end and reverse opacity values, layer movement, no overlap between heading and chapter controls, responsive sticky configuration, dynamic reduced motion, original sidebar, all seven tool destinations, details expand/collapse and document overflow verified. Desktop sticky release is bounded by the last section rather than adding artificial trailing height; an entire viewport of hold is not guaranteed.
- Chromium grid overlay check passed at all six sizes, including shell, shelf, chapters and collapsed rail track count. The overlay is never shipped in the production entry.
- Existing desktop bookshelf smoke passed, including suggestion modal, collapse, dictionary, focus, local PDF, companion shell fixture, note save, panel resize, history and chapter navigation. Existing experience browser check passed at 1440 and 390, including the welcome scroll hold/release and DOI failure/retry and RIS success. Browser tests do not authenticate or write cloud data.
- 18 axe-core WCAG-tagged scans in the two themes at 390px, reduced motion, reported zero violations. This is a sampled automated check, not WCAG certification. Real screen-reader and native touch/device tests remain outstanding.
- All repository JavaScript syntax checks in the existing workflow passed. The root is a static site without a packaging build or lint script.
- Full Node test suite: 254 passed, 23 failed, total 277. Base was 253 passed, 23 failed, total 276. The additional scheduler test passed; failing test titles are identical. Legacy assertions concerning old Home/garden, navigation, World history, old cache version strings, and retired UI remain unresolved. No tests have been disabled or deleted. Investigating the historical route expectations and refactoring all retired UI is a separate scope.
- WebKit could not launch in this environment because libwoff2dec.so.1.0.2 is unavailable. Native Safari, real Android, live Google/Firebase authentication, Firestore and Drive transactions remain unverified. The previous upgrade's browser results are not reused as new evidence.
- Firebase preview deployment is not available through the connected repository tooling. No preview URL is claimed.

## Measured performance

Three alternating guest runs on the same local server per viewport, comparing the exact base tree to this correction. Replayed existing external assets. Median Chromium callback timing, not real hardware/compositor throughput.

| Metric | Previous production | Correction |
| --- | ---: | ---: |
| FCP, 1440 | 168 ms | 188 ms |
| FCP, 390 | 136 ms | 140 ms |
| Scroll fps 1440 / 390 | 60 / 60 | 60 / 60 |
| Scroll p95 interval 1440 / 390 | 16.7 / 16.7 ms | 16.7 / 16.7 ms |
| CLS (both widths, rounded) | 0.0000 | 0.0000 |

One corrected mobile run measured 58.7 fps with one frame interval over 25ms. FCP was slower in this small sample, so this is not evidence of improved startup speed.

## Changed files

| File | Reason |
| --- | --- |
| academic-workspace.css | Shared launcher tracks, responsive exploration layout and contrast, fewer redundant spacing rules |
| autopilot/studio.css | Restore pre-upgrade sidebar visibility |
| book-reader.js | Wrap existing exploration copy and noninteractive background layers |
| motion-runtime.js | Shared scroll frame queue and cancellation |
| motion.js | Mounted, reversible exploration motion, preference/resize lifecycle |
| tour.js | Use shared scroll scheduler |
| design-accessibility.js | Preserve caller ARIA state and avoid duplicate feedback registration |
| index.html | Cache-bust the changed assets |
| sw.js | Release cache version |
| tests/corrections-browser.cjs | Public presentation and tool navigation regression |
| tests/motion-lifecycle.test.cjs | Shared queue/cancellation regression |
| docs/frontend-experience/corrections/ | Report and six rendered screenshots |

The correction makes the previous upgrade more visible and consistent, but does not complete a wholesale consolidation of legacy CSS or every deeply nested form/editor and companion document. Those remain exceptions rather than being described as fully upgraded. Live account tests require controlled test credentials and authorized service access; physical-device and screen-reader tests need an appropriate environment.

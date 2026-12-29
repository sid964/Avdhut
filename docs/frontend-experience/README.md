# PsychDesk frontend review

Review branch `upgrade/frontend-experience` from `4cc8dfe`. The site is a static, local-first study workspace. The production branch remains untouched. The implementation keeps the existing name **PsychDesk**, study text, typography, destinations, book assets, authentication providers, Firestore transactions and schema. There are no new runtime dependencies.

## Rendered comparisons

These are lossless browser captures of the running local site. Each pair uses the same viewport, a fresh dark-theme guest profile and the existing dismissed-tour preference. Images are linked at their original resolution. The overlay and tour are captured separately.

| 1440 × 900 before | 1440 × 900 after |
| --- | --- |
| [![Desktop baseline](before-1440.webp)](before-1440.webp) | [![Desktop upgrade](after-1440.webp)](after-1440.webp) |
| **390 × 844 before** | **390 × 844 after** |
| [![Phone baseline](before-390.webp)](before-390.webp) | [![Phone upgrade](after-390.webp)](after-390.webp) |
| **Desktop grid** | **Phone grid** |
| [![Desktop tracks](grid-1440.webp)](grid-1440.webp) | [![Phone tracks](grid-390.webp)](grid-390.webp) |
| **Desktop welcome during pin** | **Phone welcome during pin** |
| [![Desktop tour](tour-1440.webp)](tour-1440.webp) | [![Phone tour](tour-390.webp)](tour-390.webp) |

## Scope and audit

The [reference](https://prompts.miftahul.com/site/) served eight prompt cards with instructions and verification criteria, a banner and copy controls. No separate executable demos appeared in the retrieved page. The grid, scroll and interaction prompts drove the changes. Hierarchy, type, color, WebGL and reveal guidance informed review only. No WebGL hero, font replacement or text reveal was added.

The starting snapshot matched the upstream Git tree. The app loads layered global CSS and deferred scripts from index.html. app.js renders tabs, book-reader.js supplies the shelf, companion-workspace.js manages reader frames, and the motion runtime controls preferences. Previous styles combined viewport padding, a centered width cap and fixed book widths. They also hid five existing rail buttons, reserved 116 px for a phone status dot and applied overlapping press effects. A delayed invitation could cover Save note while reading.

The shelf is a working library. The optional **Take a tour** welcome screen is the only presentation viewport. Scroll inside it or use Settings → Replay introduction. Its existing symbol, background and four labels respond to native scroll. Only transform and opacity change. The heading and body scroll normally. Opaque surfaces isolate all text and controls from the changing background. The decorative psi alone crosses the blend. The sticky sequence lasts one local viewport and releases before the end. Next, Skip and Escape never depend on reaching the end. Reduced motion, Quiet and Off use a static guide.

## Grid alignment

| Width | Columns | Gutter | Insets | Main start, expanded |
| --- | ---: | ---: | ---: | --- |
| 1920, 1440 | 12 | 24 px | 72 px | Column 3 |
| 1024 | 8 | 16 px | 48 px | Column 3 |
| 768 | 8 | 16 px | 48 px | Column 1 |
| 390, 360 | 4 | 16 px | 20 px | Column 1 |

The breakpoints are 650, 900 and 1200 px. Insets are measured inside the browser scrollbar gutter. The rail occupies two tracks when open and one when collapsed. The mobile header keeps Settings on the same row. The bookshelf uses two tracks per cover at the tested sizes. The narrow fallback below 350 px uses a single book per row. Major page spacing uses 4, 8, 16, 24, 48 and 96 px tokens. Prose in the main introductions, details, disclaimers and dialogs is capped at 65ch or the narrower existing measure.

The Chromium overlay test checked the expanded rail brand's start, toolbar, main container, shelf header, book grid, individual book cards, exploration section and chapter buttons within 1 CSS px of a column edge. No mismatches were found across the six widths. A separate assertion checks track count after collapse. Use a local server on 127.0.0.1 port 8765 and run `node tests/grid-browser.cjs --inspect-grid` with Playwright installed. Press G to toggle. The helper is injected by the developer test only, ignores editing targets and does not intercept pointers. The static production entry and service worker do not load it.

**Exceptions.** The companion iframe and resizable tools retain their independent layout. Toolbar icons, mobile bottom navigation, intrinsic action widths, form controls inside panels and floating dialogs use local sizing. The desktop suggestion button aligns at the right and the mobile one at the left. The compact tablet topbar keeps a flexible secondary wordmark. Legacy controls and self-contained companion documents retain some existing spacing and text measures. The grid check does not certify every nested control.

## Interaction matrix

All enabled groups use a 150 ms return with a shared easing curve. Hover is restricted to fine hover pointers for the shared effects. Press uses the individual scale property. Motion Off and reduced motion suppress movement. Keyboard focus uses contrasting dark and light rings. Native disabled controls retain their own availability rules.

| Control | Default | Hover | Press | Keyboard focus | Loading | Success | Error | Disabled or unavailable |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Rail, tabs, mobile navigation | Current page indicated | Opacity or surface | 0.97 | Ring | — | Active route | — | Existing hidden or unavailable state |
| Book covers, note links, chapters, launchers | Original label or image | Opacity, marked arrows move 2 px | 0.97 on transformable targets | Ring | — | Existing destination | Existing fallback | Per control |
| Settings, theme, dialogs, tour, local actions | Original labels | Opacity | 0.97 | Ring | — | Existing state or confirmation | Existing validation | Existing disabled state |
| Focus duration and session controls | Current duration selected | Opacity | 0.97 | Ring | — | Timer state | Existing validation | Duration blocked while running |
| PDF file picker | Visible file label | Opacity | 0.97 | Ring on label | File status | Viewer | Reader alert | Native chooser rules |
| DOI, bibliography import, citation copy | Existing labels | Opacity | 0.97 | Ring | In-button spinner or static ellipsis | Check and announcement, review form or toast | Exclamation and message | Pending activation blocked |
| Research search, dictionary import and term save | Existing labels | Opacity | 0.97 | Ring | Same indicator | Check and results or count | Exclamation and existing explanation | Existing busy guard plus pending block |
| Firebase sign-in, manual sync, reload, overwrite and sign-out | Account state | Opacity | 0.97 | Ring | Same indicator while mounted | Actual completion and existing account UI | Existing conflict, setup or error UI | Pending block plus existing guards |
| Drive connection, backup, restore, upload and remote PDF | Existing Drive state | Opacity | 0.97 | Ring | Indicator and existing status or progress | Confirmed operation or viewer | Existing retry, alert or toast | Pending block and operation guards |
| Inputs, reading and direct manipulation | Native state | Field or tool styling | No added scaling | Visible focus | Existing status where applicable | Existing behavior | Existing validation | Native rules |

A pending action keeps its label in layout and sets aria-busy and aria-disabled. A polite status region reports outcomes. The completion icon clears after 1.4 seconds without delaying the action or retry. Canceled or stale requests clear silently. When an existing action immediately replaces the button, feedback continues through the live region or destination UI. Background saves, automatic lookup and provider-operated dialogs keep their existing lifecycle. The matrix describes implementation, including paths that require a real account and could not be run here.

## Verification results

- Chromium 141, Firefox 153 and Playwright WebKit 26.5 exercised the six widths, nine views each (162 view/width/engine combinations). No document overflow was observed in the settled layouts. The views were Bookshelf, Dictionary, Timeline, References, Sticky Notes, PDF reader, Focus, More tools and Library. The motion checks separately covered forward, reverse, sticky hold, release and dynamic reduced motion in all three engines at all six widths.
- Chromium verified the skip link, Tab focus, 150 ms hover, 2 px arrow shift, immediate 0.97 mouse and emulated touch press, and release without stranded hover. Both tested widths retained the DOI button dimensions. The error path used an aborted request, retry used a locally replayed genuine Crossref response, and the RIS preview used a local file. A second click during the pending request did not start another lookup. No real bibliography was modified.
- The existing bookshelf smoke exercised suggestion modal, sidebar collapse, dictionary lookup, Focus and World entry, native PDF blob, reader navigation, lookup, note save, panel resize, focus mode, history and the actual Biological Psychology companion with a chapter refresh. The first-visit test completed and replayed the tour. An additional guest run opened all eight rail destinations, started and paused Focus, kept a temporary sticky and light theme across reload, and displayed five offline shelf entries and six World navigation destinations from the cache. It verified the presence of the offline entries, without following every destination.
- A guest Firebase SDK session and the signed-out account dialog loaded. Existing automated tests exercise sign-in scope, account changes, stale transactions, revision handling, snapshot encoding and Drive isolation with fixtures. No live sign-in, private Drive transfer, Firestore write, production change or account-specific authorization was attempted.
- axe-core 4.14.1 ran WCAG 2 A, AA, 2.1 AA and 2.2 AA rule tags at 390 px on eight main screens and the welcome dialog in both themes, reduced motion enabled. The final 18 scans reported zero violations. Earlier scans identified four low-contrast elements in Tools, Focus and Sticky Notes. This is partial evidence. Real screen-reader output, all zoom combinations, physical touch hardware, Android battery use and native Safari remain unverified.
- No page exceptions were recorded in the layout runs. WebKit logged TLS warnings for the two Google Fonts preconnects. Direct browser requests to third-party origins were unreliable in this environment. The comparative runs used local responses from the original font, Google client and Firebase SDK URLs. This does not establish external service uptime or production network behavior.

### Performance

Chromium on the same local static server, alternating old and upgraded snapshots in fresh guest contexts. Three runs per case, median values. Each shelf pass requested 90 animation-frame scroll increments. The welcome pass used 120 increments down and back. Frame timing is a browser callback measurement. It cannot establish compositor throughput or real device performance.

| Metric | Before | After |
| --- | ---: | ---: |
| 1440 px shelf first contentful paint | 136 ms | 132 ms |
| 390 px shelf first contentful paint | 148 ms | 124 ms |
| Shelf frame rate at 1440 / 390 | 60 / 60 fps | 60 / 60 fps |
| Shelf frame interval p95 at 1440 / 390 | 16.7 / 16.8 ms | 16.7 / 16.7 ms |
| Median load CLS at 1440 / 390, rounded to four decimals | 0 / 0 | 0 / 0 |
| Local entry HTML, scripts and CSS, uncompressed | 1,060,930 B | 1,080,156 B |
| Same 97 files, gzip level 9 per file | 329,546 B | 334,960 B |

The new welcome scroll measured 60 fps at 1440 and 59.5 fps at 390. There was no baseline scroll sequence in the old welcome. With the old full-screen blur retained, two development runs measured 34 and 32.6 fps at 1440. Removing that filter preserved the dimmed backdrop and reduced rendering work. A separate six-width load check recorded a largest CLS of 0.00023. The small paint differences are within normal local run variation. Gzip growth was 5,414 bytes, about 1.6%. Screenshots and tests are outside the application load.

### Build and test boundaries

The repository has no root package, production bundler or standalone lint script. The static entry was served directly. All workflow JavaScript syntax checks, public concept validation, the 32-test dictionary workflow subset, six PDF compatibility tests and four Functions tests passed. The release verifier matched all 26 critical files against a local HTTPS server. The worker installed 118 entries in v117. Firebase configuration declares Functions only. No Hosting target, preview deployment or live release check was used.

The full Node command was `node --test tests/*.test.mjs tests/*.test.cjs functions/tests/*.test.cjs`. Both baseline and upgraded code passed **253 of 276**. The same 23 test names failed. The pre-existing failures below include unresolved functional assertions as well as obsolete release checks.

- handwriting accepts input immediately, even before the next animation frame
- accessible tab announcement does not replace route and settings handlers
- new assets are cached with a changed version
- homepage protects the living world but hides optional material until requested
- desktop and mobile share five primary routes, with advanced tools still reachable
- mobile landing compacts the first screen without removing the living garden
- personal desk uses only existing records to explain the last reading and notebook
- memory postcard is opt-in and derived only from saved curated concepts
- Drive status reflects live connection, not only Firebase sign-in
- homepage uses natural copy and retains the interactive garden
- navigation checks the network, with fallback restricted to new cache
- malformed imported subject color does not become arbitrary CSS or an external tracking URL
- Phase 1 reader, Phase 2 preparation, accounts and Settings icon survive release
- navigation, assets and cache release include the new course
- repaired entrypoint scripts do not reuse their obsolete HTTP-cache URLs
- World → notes → Back → Forward preserves route order
- World → recall → Back → Forward preserves route order
- World → garden → Back → Forward preserves route order
- closing an ordinarily opened World goes Back and Forward reopens it
- native anchor \#main preserves its study view through Back/Forward
- native anchor \#studio-tool-group-3 preserves its study view through Back/Forward
- World tour fallback, navigation and release cache stay accessible
- Main project preserves user data and world is lazy-loaded


The 24 existing standalone browser scripts were run on the base and the upgrade. The base passed two. Three passed on the upgrade after targeted retesting, including the previously failing studio-expanded contrast scan. The existing bookshelf script initially hit an invitation covering Save note. It passed again after the invitation was confined to the shelf. Both new browser scripts also passed. Older scripts still waiting for the retired garden, older navigation structures or stale controls were left intact. Some failures need separate investigation.

| Existing script in tests/ | Base | Upgrade |
| --- | --- | --- |
| accessibility-browser.cjs | Fail | Fail |
| biological-companion-browser.cjs | Fail | Fail |
| book-reader-browser.cjs | Fail | Fail |
| browser-audit.cjs | Fail | Fail |
| desktop-bookshelf-browser.cjs | Pass | Pass on rerun |
| first-visit-intro-browser.cjs | Pass | Pass |
| library-reference-browser.cjs | Fail | Fail |
| navigation-browser.cjs | Fail | Fail |
| notebook-writing-browser.cjs | Fail | Fail |
| pdf-reader-browser.cjs | Fail | Fail |
| phase11-achievements-browser.cjs | Fail | Fail |
| phase2-browser.cjs | Fail | Fail |
| phase4-browser.cjs | Fail | Fail |
| phase6-browser.cjs | Fail | Fail |
| preparation-browser.cjs | Fail | Fail |
| psychopathology-browser.cjs | Fail | Fail |
| release-upgrade-browser.cjs | Fail | Fail |
| repair-browser.cjs | Fail | Fail |
| review-workflow-browser.cjs | Fail | Fail |
| studio-expanded-browser.cjs | Fail | Pass |
| studio-interaction-browser.cjs | Fail | Fail |
| study-desk-browser.cjs | Fail | Fail |
| world-browser.cjs | Fail | Fail |
| world-navigation-browser.cjs | Fail | Fail |

The biological companion script calls first.waitFor on a method. The release-upgrade script was also run with its specified preceding archive and timed out expecting the retired garden after upgrade. The opt-in landscape benchmark depends on git history absent from the archive checkout. A temporary comparison using the specified historical file fetched from GitHub failed its geometry equality assertion. The landscape source is byte-identical to the current base. No historical assertions or study content were rewritten to force a passing suite.

### Changed files and reasons

| File | Reason |
| --- | --- |
| academic-workspace.css | Shared grid and spacing, responsive rails and shelf, toolbar fit, text measures, gallery wrapping and contrast fixes |
| amoled.css | Restrict dark-theme hover rules to compatible pointers |
| autopilot/studio.css | Remove the obsolete rule hiding five existing rail destinations |
| book-reader.js | Isolate the existing Explore topics arrow for translation |
| cloud.js | Show Drive operation outcomes while preserving confirmations, calls and error handling |
| design-accessibility.js | Handle touch press cancellation, live status, pending guards and completion feedback |
| desktop-bookshelf.css | Gate hover styles and remove cover lift |
| drive-indicator.js | Reflect connection feedback and skip identical status DOM rewrites |
| fast-pdf-reader.js | Make native file selection keyboard reachable and report Drive PDF loading |
| firebase-sync.js | Connect user-triggered account buttons to existing operation outcomes, leaving provider and database operations intact |
| index.html | Update asset revision URLs for changed scripts and styles |
| materials.js | Report upload, save failure and retry outcomes |
| motion-lively.css | Remove competing navigation zoom |
| motion.css | Shared timing, scale, arrow, focus, status and reduced-motion styles |
| motion.js | Remove duplicate post-click navigation animation |
| psychology-academic.js | Map publication search outcomes and stale requests to feedback |
| psychology-imports.js | Announce import processing and completion |
| psychology-knowledge.css | Separate active selection from hover |
| psychology-online.js | Report dictionary saves and avoid success on duplicate terms |
| quick-note.css | Restrict Drive chip hover |
| reference-manager.js | Wire DOI lookup, citation copy and bibliography preview states |
| study-clarity.css | Gate workspace tab hover |
| study-extras.css | Gate tool hover and remove competing lift |
| sw.js | Refresh offline cache version without changing fetch routing |
| tour.css | Scope sticky scroll surfaces and reduced-motion behavior, prevent invitation obstruction and remove costly blur |
| tour.js | Bind the optional welcome sequence to scroll and tear down listeners on exit |
| tests/grid-browser.cjs (new) | Inject the local G overlay and check alignment, input exclusion and rail collapse |
| tests/experience-browser.cjs (new) | Check reversible motion, reduced motion, duplicate prevention, failure and local import success |
| docs/frontend-experience/README.md (new) | Record audit, verification, state matrix and limitations |
| docs/frontend-experience/before-1440.webp and before-390.webp (new) | Original guest shelf captures |
| docs/frontend-experience/after-1440.webp and after-390.webp (new) | Upgraded guest shelf captures |
| docs/frontend-experience/grid-1440.webp and grid-390.webp (new) | Development alignment evidence |
| docs/frontend-experience/tour-1440.webp and tour-390.webp (new) | Pinned welcome motion samples |

To rerun locally, serve the repository root with `python3 -m http.server 8765 --bind 127.0.0.1`. In another terminal with Playwright and Chromium available, run `node tests/grid-browser.cjs`, `node tests/experience-browser.cjs`, `node tests/desktop-bookshelf-browser.cjs` and `node tests/first-visit-intro-browser.cjs`.

# Performance

Laboratory measurements, 1 January 2027, old `main` (ace42cd) against the stability branch. Same machine, same local server (gzip, ETag, `max-age=600` like GitHub Pages), Chrome, median of 3. Nothing here is real-user data: the site has no analytics, on purpose. The test machine draws 3D in software, so times that involve the 3D shelf are far longer than on a real computer, and INP cannot be judged there.

Slow phone: 390×844, 1.6 Mbps, 150 ms delay, processor 4× slower. Times in milliseconds.

| | Largest paint (LCP) | Right page, steady | Ready to use | Layout shift (CLS) |
| --- | --- | --- | --- | --- |
| Home, first visit, desktop | 1080 → **224** | 737 → **199** ¹ | 737 → **199** | 0 → 0 |
| Home, return visit, desktop | 616 → **220** | 588 → **189** ¹ | 588 → **189** | 0 → 0 |
| Home, first visit, slow phone | 2420 → 2388 | 2371 → 2337 | 4544 → 4430 | 0 → 0 |
| Home, return after 10 minutes, slow phone | 1868 → **612** | 1769 → **1269** ¹ | 1769 → **1269** | 0 → 0 |
| Concept Lab by address, desktop | 1124 → 816 | 922 → **764** | 922 → 764 | 0 → 0 |
| Concept Lab by address, slow phone | 4560 → 5032 ² | 6392 → **4837** | 6392 → **4837** | 0 → 0 |
| Biological Psychology page, desktop | 572 → 584 | 511 → 509 | | 0.214 → **0.001** |

¹ The old page was painted early but then faded out and in again; this is when it stopped changing.
² The old largest paint was the Bookshelf, which was the wrong page.

The 3D books are complete a little **later** than before (desktop 0.74 → 1.11 s, slow phone 7.8 → 8.4 s in software 3D). They are now prepared in small steps behind the covers, which stay on screen all the time. Before, the covers left first and the stage stood empty.

| Opening | Strip |
| --- | --- |
| Bookshelf | ![Before and after](evidence/opening-bookshelf.webp) |
| Concept Lab by address | ![Before and after](evidence/opening-concept-lab.webp) |
| A book page on its own | ![Before and after](evidence/opening-book-page.webp) |

## Targets

LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1. Met in every row above except Concept Lab by address on a slow phone.

## What is left

- **Biological Psychology is 5.5 MB compressed** because its pictures are inside the text. On the slow phone it does not open within 20 s, before or after. Moving the pictures into files that load as they are reached is the largest gain still available.
- First paint on a slow phone is decided by `app.css` (72 KB compressed, 374 KB of rules from 52 files) competing with fonts, covers and 45 scripts.
- All start-up scripts together are about 250 KB compressed. They run in under 100 ms on a desktop, so they cost download time, not smoothness.

## Measuring again

Serve the old and the new version from the same server, load each page three times in a fresh browser, and read `largest-contentful-paint`, `layout-shift`, `longtask` and the moment the wanted heading is on screen at full opacity. For glitches, record frames (`Page.startScreencast`) and start both clocks at navigation, not at the first painted frame.

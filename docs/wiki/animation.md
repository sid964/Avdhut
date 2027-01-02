# Animation

- **One owner.** `PsychDeskMotionEngine.play()` starts every effect with the Web Animations API, cancels the previous one on the same element, and returns `null` when motion is off. Scroll effects go through its `queueScroll()`, which runs once per frame and only when something changed.
- **When it is off:** the device's reduced-motion setting, Settings → Motion → Off, or a hidden tab. `quiet` keeps only responses to the visitor. Nothing may depend on an animation having run.
- **What may move:** `opacity`, `transform`/`translate`, and short `filter: blur` on headings. Not size, margin or position.

| Effect | Where | Note |
| --- | --- | --- |
| Page change | `motion.js` `enter()` | Fade plus 24 px. Never on the page that `index.html` painted |
| Headline letters | `motion.js` `introduce()` | Once per screen per visit |
| Scroll scene | `motion.js` `scrollScene()` | Positions cached; frames only write |
| 3D shelf | `shelf-3d.js` (Three.js subset) | Draws only while something moves and the stage is on screen |
| Book opening and closing | `book-motion.js` (GSAP Flip), `companion-workspace.js` | A copy flies; the real elements stay put |
| Reader text | `silk-reader.js`, `reader-type.js` | Settles at once on selection, copy, print or a hidden tab |

## The covers become the books

`mountShelf()` prepares everything while the flat covers are still on the page: textures are made one book at a time, shaders compiled with `compileAsync`, pictures sent to the graphics card one by one. `attach()` then puts each 3D book exactly over its own cover, as thin as the picture (`matchCovers`), draws once, dissolves the covers for 200 ms and lets go. The loop is held (`handover`) until then; a resize in between redraws in place.

- The stage must never be empty and the words under it must not move. If you change the covers' CSS (`.shelf3d-still`), `matchCovers` reads size and angle from the page, so it follows.
- The wave stands where the words under it leave room. `clearWords()` measures the name, line and summary of all twelve books whenever the stage is measured, and moves the whole wave up or aside, or makes it smaller, until no cover lies under any of them; it keeps one place for all books, so nothing jumps from one to the next. The heading is kept free as well.
- On a phone the handwritten label is left out when it does not fit beside its book: it lay on the printed title.
- Back covers and title pages are drawn after the shelf has settled (`dress`), or at once if a book is taken out first.
- The handwritten label appears when its book has arrived and its font has loaded.
- When `#main` is drawn again, `attach()` moves the stage into the new page and draws in the same frame. No fade.

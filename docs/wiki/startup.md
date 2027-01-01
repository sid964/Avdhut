# Start-up

What happens between the click and a usable page, and the rules that keep it calm. Guarded by `tests/startup-browser.cjs`.

1. **`index.html` head.** An inline script sets `data-theme` and the page colour from `localStorage`, so nothing is ever drawn in the wrong theme. `<meta name="color-scheme">` keeps the browser's own blank page dark too. `theme.js` is deferred and owns later changes.
2. **First paint.** `app.css` is the only thing that blocks it. The Bookshelf is already in the HTML as plain links, with five flat covers, the title, the description and the button exactly where the 3D stage will have them. The covers are `fetchpriority="low"` so they never delay the stylesheet or the words.
3. **Another page was asked for.** For any address other than the Bookshelf, an inline script swaps the shelf for one waiting line (visible only after 250 ms) and marks the right item in the navigation. `app.js` then draws **nothing** (`routing`) until the router has opened that page or called `PsychDeskCore.routed()`.
4. **Deferred scripts** run in order. `autopilot/studio.js` triggers the first `render()`. The page that is already painted is not faded in again (`painted` in `motion.js`).
5. **Idle:** `book-motion.js` fetches the 3D engine and `shelf-3d.js` together, then the optional flight library. The still covers stay until the books are ready; see [animation.md](animation.md).
6. **Firebase** (`firebase-sync.js`, `async`) arrives whenever it arrives. Restoring the account that is already on screen redraws nothing and closes nothing.
7. **After `load`, when idle:** the service worker is registered and the offline copy starts.

## Rules

- Never hide something that has been painted in order to animate it in.
- Never draw one page while waiting for another.
- A stand-in must take the same room as the thing it stands in for.
- No stylesheet at the end of a body: it paints the page once without it.
- No timer to cover a race. Hold, then release on the event itself. (A network timeout is not such a timer.)

## Service worker (`sw.js`)

| Request | Answer |
| --- | --- |
| A page | The network; the saved page if it is offline **or has not answered in 4 s** |
| Anything with `?v=` | The saved file if that exact version is saved, otherwise the network, then saved |
| Large book parts, `concepts/` | The network, then saved for offline |
| Everything else | The network; the saved file when offline |

Because an exact version is never asked for twice, a changed file **must** get a new `?v=`; `tests/asset-versions.test.cjs` checks it. The offline copy is about 42 MB. It is fetched at the lowest priority, confirmed rather than sent again where possible, slowed on 3G and skipped on 2G or Data Saver.

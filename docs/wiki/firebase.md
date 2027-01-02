# Firebase, sync and Drive

Project `psystudy-e4854`. Hosting is GitHub Pages, not Firebase. The web configuration in `firebase-config.js` is public by design; secrets live only in Firebase Functions.

- **Loading:** `firebase-sync.js` is a module with `async`, so a slow or blocked Google host delays nothing. `page-ready.js` makes it wait for the deferred scripts.
- **Who is signed in:** `app.js` opens the last account's own record at once (`psychdesk-last-user-v3`), before Firebase has answered. `accountChanged()` then confirms it. If it is the same account, open dialogs stay open and nothing is drawn again.
- **Cloud record:** one document, `users/<uid>/psychdesk/state`, with the whole study record as JSON text (`dataJson`, format `psychdesk-json-v1`). Text, because Firestore rejects arrays inside arrays. Older map-shaped records are still read. Limit 750,000 bytes.
- **Reads and writes:** one read at sign-in, one listener afterwards, one write 1.3 s after the last change, in a transaction that checks `revision`. Two devices that both changed are never merged silently: the visitor chooses. What was sent last is noted (`psychdesk-posted-<uid>`, a checksum), so a save whose answer was lost is recognised as this browser's own (`ownSave()`).
- **Rules** (`firestore.rules`): a signed-in person can read and write only their own `state` document; everything else is closed.
- **Listener clean-up:** `accountEpoch` is raised on every account change; late answers from an earlier account are ignored and the old listener is stopped.
- **Drive:** the optional Functions service (`functions/`) is not deployed; `PSYCHDESK_DRIVE_BACKEND_URL` is empty, so Drive asks again when its short permission ends.
- **Whose Drive:** the Google window lets a person choose any account. While someone is signed in, `driveRequest()` in `cloud.js` sends nothing to Drive, and reads nothing from it, before Google has named the same account as its owner; a check that fails is tried again at the next request. A guest has no account to compare with, so for a guest any chosen Drive is used.

Do not: block the page on Firebase, call `replaceData()` with data the page already shows and expect a redraw, or store anything in the record without checking `validateSnapshot()` in `app.js` and `valid()` in `firebase-sync.js`.

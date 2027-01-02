'use strict';
// The reading page inside PsychDesk: one layout and one set of controls for every book,
// with the reader's own highlights, notes and progress still saved by each book.
// Guest only; serve the repository on 127.0.0.1:8765. No cloud access.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = process.env.BASE_URL || 'http://127.0.0.1:8765/';
const only = process.env.BOOK;
const BOOKS = ['counseling-psychotherapy-corey-9e','biological-psychology-14e','psychopathology-9e','singh-research-methods','dsm5-2013','biopsychology-pinel-11e'].filter(id => !only || id === only);

// When the sidebar folds, the book gets wider and puts the reader's place back for the new width. A test scrolls after that.
const resized = frame => frame.waitForFunction(() => innerWidth === frameElement.clientWidth).then(() => frame.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))))));

async function read(browser, id) {
  const ctx = await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block',reducedMotion:'reduce'});
  await ctx.addInitScript(() => localStorage.setItem('psychdesk-tour-v1','done'));
  const page = await ctx.newPage(), problems = []; page.on('pageerror', error => problems.push(error.message)); page.setDefaultTimeout(20000);
  await page.goto(base); await page.locator('.desktop-bookshelf').waitFor();
  assert.equal(await page.locator('.desktop-rail').evaluate(e => e.offsetWidth), 248);
  await page.evaluate(id => { location.hash = '#companion/' + id; }, id);
  await page.waitForFunction(() => document.querySelector('#companionWorkspace.has-reader-bar:not(.is-opening)'));
  const book = page.frameLocator('#companionFrame'), dsm = id === 'dsm5-2013';
  const frame = () => page.frames().find(f => new URL(f.url()).pathname.endsWith(id + '.html'));
  const saved = () => frame().evaluate(() => parent.PsychDeskCore.getData().readers?.[KEY]||null);
  // One sidebar at a time, and the choice saved for the rest of PsychDesk is left alone.
  assert.equal(await page.locator('.desktop-rail').evaluate(e => e.offsetWidth), 76, 'icons beside an open book');
  assert.equal(await page.evaluate(() => localStorage.getItem('psychdesk-rail')), null);
  assert.equal(await book.locator('.pd-modes').isVisible(), false, 'no modes on the book overview');
  await book.locator('#continueBtn').click();

  // The page of notes has the window to itself: a centred column, and controls named in words.
  await page.waitForFunction(() => document.querySelector('.desktop-rail').offsetWidth === 0);
  assert.equal(await page.evaluate(() => localStorage.getItem('psychdesk-rail')), null);
  // Where a book has key notes, its earlier notes wait below them. They keep the page's own layout.
  await book.locator('.pd-dressed').waitFor(); const keys = await book.locator('.kn').count() > 0; if (keys) { assert.ok(await book.locator('.kn li').first().isVisible()); await book.locator('.kn-earlier>summary').click(); }
  const text = book.locator(dsm ? '.reader article p' : '.reader-opening,.classroom-topic-body p').first(); await text.waitFor();
  const look = await frame().evaluate(() => {
    const box = s => document.querySelector(s).getBoundingClientRect(), page = box('#viewport'), column = box('.reader-shell,.reader');
    const buttons = [...document.querySelectorAll('.top-end button,body>header>div:last-child button')].filter(b => b.offsetWidth);
    return {
      modes:[...document.querySelectorAll('.pd-modes button')].map(b => b.textContent + b.getAttribute('aria-pressed')).join(),
      title:box('.reader-title,.reader>h1').top, size:parseFloat(getComputedStyle(document.querySelector('.classroom-topic-body>p,.reader article>p')).fontSize),
      dim:[...document.querySelectorAll('.top-start button,.reader-meta-row span,.reader>.meta span')].filter(e => e.offsetWidth).map(e => { const c = v => { const x = document.createElement('canvas').getContext('2d'); x.fillStyle = v; x.fillRect(0,0,1,1); return [...x.getImageData(0,0,1,1).data].slice(0,3).map(n => (n /= 255) <= .03928 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4).reduce((t,n,i) => t + n * [.2126,.7152,.0722][i],0); }, a = c(getComputedStyle(e).color), b = c(getComputedStyle(document.body).backgroundColor); return (Math.max(a,b) + .05) / (Math.min(a,b) + .05); }).reduce((a,b) => Math.min(a,b),21),
      off:Math.abs((column.left - page.left) - (page.right - column.right)), over:document.documentElement.scrollWidth - innerWidth,
      named:buttons.every(b => (b.getAttribute('aria-label') || b.textContent).trim()), words:buttons.map(b => b.dataset.word).join(),
      twice:[...document.querySelectorAll('#coreyModes,#learningModes,.modebar [data-mode]')].some(e => e.offsetWidth)
    };
  });
  assert.equal(look.modes, 'Learntrue,Revisefalse,Recallfalse');
  assert.ok(look.title < 300 && look.size >= 26 && look.dim >= 4.5, JSON.stringify(look));
  assert.ok(look.off <= 2 && look.over <= 0, JSON.stringify(look));
  assert.ok(look.named && !look.twice, JSON.stringify(look)); assert.equal(look.words, 'Search,Save,Notes,Text,'+(id==='biopsychology-pinel-11e'?'Book':'PDF')+',All books,Tools,Focus');

  // Learn, Revise and Recall show different things, and Learn comes back where it was left.
  const shows = () => frame().evaluate(() => document.querySelector('.reader-shell,.reader').innerText);
  const learn = await shows();
  await resized(frame());
  await frame().evaluate(() => { dispatchEvent(new WheelEvent('wheel')); scrollTo({top:Math.min(700,document.documentElement.scrollHeight - innerHeight),behavior:'instant'}); }); // A reader's scroll comes with a wheel, a finger or a key; without one, reader-place.js takes it for the page settling and puts the place back.
  await frame().waitForFunction(() => document.querySelector('.top-caption strong').textContent === document.querySelector('.reader-title,.reader>h1').textContent.trim(), null, {timeout:3000}); // the title moves into the header
  // The place is read as Learn is left: a picture that arrives above it may have moved it since.
  const mid = await frame().evaluate(() => { const at = scrollY; document.querySelector('.pd-modes [data-pd-mode=revise]').click(); return at; }); assert.ok(mid > 300, 'scrolled '+mid); const revise = await shows();
  assert.equal(await frame().evaluate(() => scrollY), 0);
  await book.locator('.pd-modes [data-pd-mode=recall]').click(); const recall = await shows();
  assert.equal(await book.locator('.pd-modes [data-pd-mode=recall]').getAttribute('aria-pressed'), 'true');
  assert.ok(revise.length > 200 && recall.length > 80 && new Set([learn,revise,recall]).size === 3, [learn.length,revise.length,recall.length].join());
  assert.ok(await book.locator('.self-check-item:visible,.q:visible').count(), 'questions to answer');
  await book.locator('.pd-modes [data-pd-mode=learn]').click();
  const back = await frame().evaluate(() => scrollY); assert.ok(Math.abs(back - mid) <= 2, 'left at '+mid+', back at '+back); assert.equal((await shows()).length, learn.length);

  // Contents lies over the page: it opens from its word, and leaves on Escape or a press beside it.
  const list = book.locator('#studySidebar,#sidebar'), toggle = book.locator('.top-start [data-open=contents],#toggleContents');
  const gone = () => list.waitFor({state:'hidden'});
  assert.equal(await list.isVisible(), false); await toggle.click(); await list.waitFor(); assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  await page.keyboard.press('Escape'); await gone(); assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
  await toggle.click(); await list.waitFor(); await page.mouse.click(1200, 450); await gone(); assert.equal(await book.locator('#drawer:visible').count(), 0);
  await page.keyboard.press('Control+\\'); await page.waitForFunction(() => document.querySelector('.desktop-rail').offsetWidth === 76); await page.keyboard.press('Control+\\'); await page.waitForFunction(() => document.querySelector('.desktop-rail').offsetWidth === 0);
  if (!dsm) {
    // The list follows the reader, and a chapter with one module opens straight to its topics.
    const third = async () => { await resized(frame()); await frame().evaluate(() => { const t = document.querySelectorAll('.kn-mark')[1] || document.querySelectorAll('.classroom-topic')[2]; dispatchEvent(new WheelEvent('wheel')); scrollTo({top:scrollY + t.getBoundingClientRect().top - 90,behavior:'instant'}); }); await frame().waitForFunction(() => document.querySelectorAll('.study-topic[aria-current]').length === 1, null, {timeout:3000}).catch(async error => { throw new Error('no current topic: '+JSON.stringify(await frame().evaluate(() => ({scrollY,height:document.documentElement.scrollHeight,tops:[...document.querySelectorAll('.classroom-topic')].slice(0,4).map(t => Math.round(t.getBoundingClientRect().top)),rows:document.querySelectorAll('.study-topic').length,current:document.querySelectorAll('.study-topic[aria-current]').length})))+' '+error.message); }); };
    await third();
    await book.locator('.pd-fold').evaluate(b => b.click()); assert.equal(await book.locator('.classroom-topic[open]').count(), 0); await book.locator('.pd-fold').evaluate(b => b.click()); assert.equal(await book.locator('.classroom-topic:not([open])').count(), 0);
    // Folding takes the reader to the top of the page, where a book may have a figure before its first topic. Go back down once it has.
    await frame().waitForFunction(() => { const t = document.querySelectorAll('.kn-mark')[1] || document.querySelectorAll('.classroom-topic')[2], off = t.getBoundingClientRect().top - 90; if (Math.abs(off) > 4) { scrollTo({top:scrollY + off,behavior:'instant'}); return false; } return document.querySelectorAll('.study-topic[aria-current]').length === 1; }, null, {timeout:5000,polling:150});
    await toggle.click(); await list.waitFor(); await book.locator('.study-chapter:nth-of-type(2)>summary').click(); assert.ok(await book.locator('.study-chapter:nth-of-type(2) :is(.study-topic,.study-module>summary):visible').count());
    await book.locator('.study-topic[aria-current]').click(); await gone();
  }

  // A topic's diagram stands beside its key points, whole and inside the window.
  const beside = await frame().evaluate(async () => { const out = []; for (const g of document.querySelectorAll('.topic-study-grid.has-figure')) { for (const i of g.querySelectorAll('img')) { i.loading = 'eager'; await i.decode(); } const a = g.querySelector('.topic-study-points').getBoundingClientRect(), b = g.querySelector('.topic-study-figures').getBoundingClientRect(); out.push(b.left > a.right && b.top < a.bottom && b.width > 480 && b.right < innerWidth && [...g.querySelectorAll('img')].every(i => i.offsetHeight > 0 && i.offsetHeight <= innerHeight - 250)); } return out; });
  assert.ok((dsm || beside.length) && beside.every(Boolean), 'diagrams beside the key points: ' + beside);

  // What the reader does is still saved by the book itself.
  await frame().evaluate(() => { scrollTo({top:0,behavior:'instant'}); const p = (document.querySelector('.classroom-topic-body p[data-para],.kn-earlier article p[data-para]') || document.querySelector('article p[data-para]')), r = document.createRange(), t = p.firstChild; r.setStart(t,0); r.setEnd(t,20); getSelection().removeAllRanges(); getSelection().addRange(r); document.dispatchEvent(new MouseEvent('mouseup',{bubbles:true})); document.dispatchEvent(new Event('selectionchange')); });
  await book.locator('#highlightAction').click(); await book.locator('#viewport mark').first().waitFor();
  await book.locator('#bookmarkBtn').click();
  await book.locator(dsm ? '#markBtn' : '.pd-mark').click(); await page.waitForTimeout(60);
  if (!dsm) assert.equal(await book.locator('.pd-mark').getAttribute('aria-pressed'), 'true');
  const kept = await saved(); assert.deepEqual([kept.highlights.length,kept.bookmarks.length,kept.done.length], [1,1,1]);
  await book.locator(dsm ? '#notesBtn' : '.top-end [data-open=notes]').click(); await book.locator('#noteInput').fill('kept'); assert.ok(JSON.stringify((await saved()).notes).includes('kept'));
  await book.locator(dsm ? '#closeDialog' : '#drawerClose').click();

  // The reader's own type size and typeface still rule the page.
  const face = () => frame().evaluate(() => { const s = getComputedStyle(document.querySelector('.classroom-topic-body>p,.reader article>p')); return [parseFloat(s.fontSize),s.fontFamily]; });
  const was = await face(); await book.locator('#settingsBtn').click();
  assert.equal((await book.locator('#fontChoice option').first().textContent()).trim(), 'Instrument Sans');
  await book.locator('#fontChoice').selectOption({index:1}); await book.locator('dialog[open] input[type=range]').first().evaluate(e => { e.value = 24; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true})); });
  await page.keyboard.press('Escape'); const now = await face(); assert.ok(now[0] > was[0] && now[1] !== was[1], JSON.stringify([was,now]));

  // Next, focus mode, and back to the shelf with the sidebar as it was.
  const before = await book.locator('.reader-title,.reader>h1').textContent(); await book.locator('#nextBtn').click();
  await page.waitForTimeout(150); assert.notEqual(await book.locator('.reader-title,.reader>h1').textContent(), before);
  assert.equal(await book.locator('.pd-modes [data-pd-mode=learn]').getAttribute('aria-pressed'), 'true');
  await book.locator('.pd-focus').click(); assert.equal(await page.locator('.desktop-rail').evaluate(e => e.offsetWidth), 0);
  await book.locator('.pd-focus').click();
  await book.locator('.pd-back').click(); assert.equal(await page.locator('.desktop-rail').evaluate(e => e.offsetWidth), 248, 'the sidebar returns');
  assert.deepEqual(problems, []); await ctx.close(); console.log(id + ' OK');
}

// With motion on, the text comes into focus without being cut up, and nothing is left blurred.
async function reveal(browser, id) {
  const ctx = await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});
  await ctx.addInitScript(() => localStorage.setItem('psychdesk-tour-v1','done'));
  const page = await ctx.newPage(), problems = []; page.on('pageerror', error => problems.push(error.message)); page.setDefaultTimeout(20000);
  await page.goto(base + '#companion/' + id); await page.waitForFunction(() => document.querySelector('#companionWorkspace.has-reader-bar:not(.is-opening)'));
  await page.frameLocator('#companionFrame').locator('#continueBtn').click(); await page.waitForTimeout(900);
  const earlier = page.frameLocator('#companionFrame').locator('.kn-earlier>summary'); if (await earlier.count()) { await earlier.click(); await page.waitForTimeout(300); }
  const frame = page.frames().find(f => new URL(f.url()).pathname.endsWith(id + '.html'));
  const start = await frame.evaluate(() => ({waiting:PsychDeskType.pending(),pieces:document.querySelectorAll('#viewport :is(.classroom-topic-body>p,.reader article>p) :not(b,strong,em,i,mark)').length}));
  assert.ok(start.waiting > 2, 'text waits below'); assert.equal(start.pieces, 0, 'no letters wrapped');
  // Selecting while letters are still blurred clears them, and gives the plain text.
  await resized(frame);
  const picked = await frame.evaluate(() => { const p = [...document.querySelectorAll('.classroom-topic-body>p,.reader article>p')].find(e => !PsychDeskType.lit(e)); dispatchEvent(new WheelEvent('wheel')); scrollTo({top:scrollY + p.getBoundingClientRect().top - innerHeight * .7,behavior:'instant'}); const r = document.createRange(); r.selectNodeContents(p); getSelection().removeAllRanges(); getSelection().addRange(r); p.dispatchEvent(new Event('selectstart',{bubbles:true})); const out = [getSelection().toString().trim() === p.textContent.trim(),PsychDeskType.lit(p)]; getSelection().removeAllRanges(); return out; });
  assert.deepEqual(picked, [true,true]);
  await frame.evaluate(async () => { const step = Math.max(160, document.documentElement.scrollHeight / 45); dispatchEvent(new WheelEvent('wheel')); for (let y = 0; y < document.documentElement.scrollHeight; y += step) { scrollTo({top:y,behavior:'instant'}); await new Promise(requestAnimationFrame); } });
  await frame.waitForFunction(() => [...document.querySelectorAll('#viewport :is(p,h1,h2,summary>span)')].filter(e => { const r = e.getBoundingClientRect(); return r.height && r.top < innerHeight; }).every(PsychDeskType.lit), null, {timeout:5000});
  assert.deepEqual(problems, []); await ctx.close(); console.log(id + ' reveal OK');
}

(async () => {
  const browser = await chromium.launch({args:['--disable-3d-apis']});
  try { for (let i = 0; i < BOOKS.length; i += 3) await Promise.all(BOOKS.slice(i, i + 3).map(id => read(browser, id).then(() => reveal(browser, id)).catch(error => { error.message = id + ': ' + error.message; throw error; }))); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

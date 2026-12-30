'use strict';
// The reading page inside PsychDesk: one layout and one set of controls for all five books,
// with the reader's own highlights, notes and progress still saved by each book.
// Guest only; serve the repository on 127.0.0.1:8765. No cloud access.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = process.env.PSYCHDESK_URL || 'http://127.0.0.1:8765/';
const only = process.env.BOOK;
const BOOKS = ['counseling-psychotherapy-corey-9e','biological-psychology-14e','psychopathology-9e','singh-research-methods','dsm5-2013'].filter(id => !only || id === only);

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
  const saved = () => frame().evaluate(() => Object.keys(localStorage).map(k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }).find(v => v && Array.isArray(v.highlights) && Array.isArray(v.done) && v.resume && (v.highlights.length || v.done.length || v.bookmarks.length)) || null);
  // One sidebar at a time, and the choice saved for the rest of PsychDesk is left alone.
  assert.equal(await page.locator('.desktop-rail').evaluate(e => e.offsetWidth), 76, 'icons beside an open book');
  assert.equal(await page.evaluate(() => localStorage.getItem('psychdesk-rail')), null);
  assert.equal(await book.locator('.pd-modes').isVisible(), false, 'no modes on the book overview');
  await book.locator('#continueBtn').click();

  // The notes start in the upper part of the page, in a centred column, one icon to a button.
  const text = book.locator(dsm ? '.reader article p' : '.reader-opening,.classroom-topic-body p').first(); await text.waitFor();
  const look = await frame().evaluate(() => {
    const box = s => document.querySelector(s).getBoundingClientRect(), page = box('#viewport'), column = box('.reader-shell,.reader');
    const buttons = [...document.querySelectorAll('.top-end button,body>header>div:last-child button')].filter(b => b.offsetWidth);
    return {
      modes:[...document.querySelectorAll('.pd-modes button')].map(b => b.textContent + b.getAttribute('aria-pressed')).join(),
      note:[...document.querySelectorAll('.classroom-topic-body p,.reader article p')][0].getBoundingClientRect().top,
      off:Math.abs((column.left - page.left) - (page.right - column.right)), over:document.documentElement.scrollWidth - innerWidth,
      named:buttons.every(b => (b.getAttribute('aria-label') || b.textContent).trim()), signs:buttons.every(b => b.querySelectorAll('svg').length + (getComputedStyle(b,'::before').content === 'none' ? 0 : 1) === 1), count:buttons.length,
      twice:[...document.querySelectorAll('#coreyModes,#learningModes,.modebar [data-mode]')].some(e => e.offsetWidth)
    };
  });
  assert.equal(look.modes, 'Learntrue,Revisefalse,Recallfalse');
  assert.ok(look.note < 650, 'the first note starts at ' + look.note);
  assert.ok(look.off <= 2 && look.over <= 0, JSON.stringify(look));
  assert.ok(look.named && look.signs && look.count === 7 && !look.twice, JSON.stringify(look));

  // Learn, Revise and Recall show different things, and Learn comes back where it was left.
  const shows = () => frame().evaluate(() => document.querySelector('.reader-shell,.reader').innerText);
  const learn = await shows();
  const mid = await frame().evaluate(() => { scrollTo({top:Math.min(700,document.documentElement.scrollHeight - innerHeight),behavior:'instant'}); return scrollY; });
  await frame().waitForFunction(() => document.querySelector('.top-caption strong').textContent === document.querySelector('.reader-title,.reader>h1').textContent.trim(), null, {timeout:3000}); // the title moves into the header
  await book.locator('.pd-modes [data-pd-mode=revise]').click(); const revise = await shows();
  assert.equal(await frame().evaluate(() => scrollY), 0);
  await book.locator('.pd-modes [data-pd-mode=recall]').click(); const recall = await shows();
  assert.equal(await book.locator('.pd-modes [data-pd-mode=recall]').getAttribute('aria-pressed'), 'true');
  assert.ok(revise.length > 200 && recall.length > 80 && new Set([learn,revise,recall]).size === 3, [learn.length,revise.length,recall.length].join());
  assert.ok(await book.locator('.self-check-item:visible,.q:visible').count(), 'questions to answer');
  await book.locator('.pd-modes [data-pd-mode=learn]').click();
  assert.ok(Math.abs(await frame().evaluate(() => scrollY) - mid) <= 2); assert.equal((await shows()).length, learn.length);

  // Contents opens and closes beside the page.
  const list = book.locator('#studySidebar,#sidebar'), toggle = book.locator('.top-start [data-open=contents],#toggleContents');
  assert.equal(await list.isVisible(), true); await toggle.click(); assert.equal(await list.isVisible(), false, 'contents hidden'); assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
  await toggle.click(); assert.equal(await list.isVisible(), true, 'contents shown'); assert.equal(await book.locator('#drawer:visible').count(), 0);
  if (!dsm) {
    // The list follows the reader, and a chapter with one module opens straight to its topics.
    await frame().evaluate(() => { const t = document.querySelectorAll('.classroom-topic')[2]; scrollTo({top:scrollY + t.getBoundingClientRect().top - 90,behavior:'instant'}); });
    await frame().waitForFunction(() => document.querySelectorAll('.study-topic[aria-current]').length === 1, null, {timeout:3000});
    await book.locator('.pd-fold').evaluate(b => b.click()); assert.equal(await book.locator('.classroom-topic[open]').count(), 0); await book.locator('.pd-fold').evaluate(b => b.click()); assert.equal(await book.locator('.classroom-topic:not([open])').count(), 0);
    await book.locator('.study-chapter:nth-of-type(2)>summary').click(); assert.ok(await book.locator('.study-chapter:nth-of-type(2) :is(.study-topic,.study-module>summary):visible').count());
  }

  // What the reader does is still saved by the book itself.
  await frame().evaluate(() => { scrollTo({top:0,behavior:'instant'}); const p = document.querySelector('.classroom-topic-body p[data-para],article p[data-para]'), r = document.createRange(), t = p.firstChild; r.setStart(t,0); r.setEnd(t,20); getSelection().removeAllRanges(); getSelection().addRange(r); document.dispatchEvent(new MouseEvent('mouseup',{bubbles:true})); document.dispatchEvent(new Event('selectionchange')); });
  await book.locator(dsm ? '#highlightBtn' : '#highlightAction').click(); await book.locator('#viewport mark').first().waitFor();
  await book.locator('#bookmarkBtn').click();
  await book.locator(dsm ? '#markBtn' : '.pd-mark').click(); await page.waitForTimeout(60);
  if (!dsm) assert.equal(await book.locator('.pd-mark').getAttribute('aria-pressed'), 'true');
  const kept = await saved(); assert.deepEqual([kept.highlights.length,kept.bookmarks.length,kept.done.length], [1,1,1]);
  await book.locator(dsm ? '#notesBtn' : '.top-end [data-open=notes]').click(); await book.locator('#noteInput').fill('kept'); assert.ok(JSON.stringify((await saved()).notes).includes('kept'));
  await book.locator(dsm ? '#closeDialog' : '#drawerClose').click();

  // Next, focus mode, and back to the shelf with the sidebar as it was.
  const before = await book.locator('.reader-title,.reader>h1').textContent(); await book.locator('#nextBtn').click();
  await page.waitForTimeout(150); assert.notEqual(await book.locator('.reader-title,.reader>h1').textContent(), before);
  assert.equal(await book.locator('.pd-modes [data-pd-mode=learn]').getAttribute('aria-pressed'), 'true');
  await book.locator('.pd-focus').click(); assert.equal(await list.isVisible(), false, 'focus leaves only the page');
  await book.locator('.pd-focus').click(); assert.equal(await list.isVisible(), true);
  await book.locator('.pd-back').click(); assert.equal(await page.locator('.desktop-rail').evaluate(e => e.offsetWidth), 248, 'the sidebar returns');
  assert.deepEqual(problems, []); await ctx.close(); console.log(id + ' OK');
}

(async () => {
  const browser = await chromium.launch({args:['--disable-3d-apis']});
  try { for (let i = 0; i < BOOKS.length; i += 3) await Promise.all(BOOKS.slice(i, i + 3).map(id => read(browser, id).catch(error => { error.message = id + ': ' + error.message; throw error; }))); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

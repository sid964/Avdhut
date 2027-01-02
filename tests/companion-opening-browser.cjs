'use strict';
// The study book opening, loading, closing, and the study tools panel beside it.
// Guest only; serve the repository on 127.0.0.1:8765. No cloud access.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = process.env.BASE_URL || 'http://127.0.0.1:8765/';
const PARTS = /psychopathology-assets\/part-(\d+)/;

async function open(browser, options = {}) {
  const ctx = await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block',...options});
  await ctx.addInitScript(() => localStorage.setItem('psychdesk-tour-v1','done'));
  const page = await ctx.newPage();
  page.problems = [];
  page.on('pageerror', error => page.problems.push(error.message));
  page.setDefaultTimeout(20000);
  return {ctx,page};
}
const shelfReady = page => page.waitForFunction(() => window.Flip && window.CustomEase && document.querySelector('.book3d'));
const cover = (page, id) => page.locator('.desk-book-cover[href="./'+id+'.html"]');
const settled = page => page.waitForFunction(() => {
  const host = document.querySelector('#companionWorkspace');
  return !host.classList.contains('is-opening') && host.classList.contains('has-reader-bar') && !document.querySelector('.book-flight');
});
// Nothing temporary may outlive the animation or sit over the book.
async function clean(page) {
  assert.deepEqual(await page.evaluate(() => {
    const frame = document.querySelector('#companionFrame'), style = getComputedStyle(frame);
    return [style.opacity, style.clipPath, document.querySelector('.companion-desk').hidden, document.querySelector('.companion-cover').hidden, document.querySelector('.companion-type').hidden, document.querySelectorAll('.book-flight').length];
  }), ['1','none',true,true,true,0]);
}

async function loading(browser, width) {
  const {ctx,page} = await open(browser, {viewport:{width,height:width<650?844:900}});
  // Hold the last chapters back to see the wait.
  let release; const held = new Promise(done => { release = done; });
  await page.route(PARTS, async route => { if (Number(PARTS.exec(route.request().url())[1]) > 11) await held; await route.continue().catch(() => {}); });
  await page.goto(base); await shelfReady(page);
  const book = cover(page,'psychopathology-9e'); await book.scrollIntoViewIfNeeded(); await book.click();
  await page.waitForFunction(() => {
    const line = document.querySelector('.companion-progress');
    return !line.classList.contains('is-unknown') && !document.querySelector('.book-flight') && getComputedStyle(document.querySelector('.companion-wait')).opacity === '1';
  });
  const wait = await page.evaluate(() => {
    const box = s => document.querySelector(s).getBoundingClientRect(), book = box('.companion-desk-book'), text = box('.companion-status'), slot = box('.companion-frame-slot');
    return {scale:Number(/scaleX\(([\d.]+)\)/.exec(document.querySelector('.companion-progress i').style.transform)[1]), frame:getComputedStyle(document.querySelector('#companionFrame')).opacity,
      status:document.querySelector('.companion-status').textContent, below:text.top >= book.bottom, inside:text.bottom <= slot.bottom && book.left >= slot.left && book.right <= slot.right, header:document.querySelector('.companion-standalone').offsetHeight > 0};
  });
  assert.ok(wait.scale > .3 && wait.scale < .8, 'the line shows real progress: '+wait.scale);
  assert.equal(wait.frame, '0', 'the loading page is never shown');
  assert.match(wait.status, /Opening Psychopathology/);
  // The book's own words stand behind it, lit as far as the chapters have arrived.
  const rows = await page.evaluate(() => [...document.querySelectorAll('.companion-type>span')].map(row => [row.textContent.split(' ')[0],row.classList.contains('is-lit')]));
  assert.equal(rows.length, 11); assert.equal(rows[0][0], 'Psychopathology');
  assert.ok(rows[0][1] && !rows[10][1], 'words light up with progress');
  assert.equal(await page.evaluate(() => document.querySelector('#companionWorkspace').getBoundingClientRect().height === innerHeight && document.documentElement.scrollWidth <= innerWidth), true, 'the workspace fills the window at '+width);
  assert.ok(wait.below && wait.inside && wait.header, 'book, text and header all fit at '+width);
  release();
  // Once the cover has swung away it never comes back over the page.
  await page.waitForFunction(() => document.querySelector('.is-unfolding'));
  const peek = await page.evaluate(() => new Promise(done => { const seen = []; (function look() {
    const host = document.querySelector('.is-unfolding'); if (!host) return done(seen);
    seen.push(Number(getComputedStyle(host.querySelector('.companion-cover')).opacity)); requestAnimationFrame(look); })(); }));
  assert.ok(peek.every((value,i) => !i || value <= peek[i-1]+.01), 'the cover only leaves');
  await settled(page); await clean(page);
  // Opening it a second time needs no loading, and closing returns the book.
  await page.frameLocator('#companionFrame').locator('.pd-back').click();
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.waitForFunction(() => !document.querySelector('.book-flight'));
  assert.equal(await book.evaluate(el => getComputedStyle(el).visibility), 'visible');
  await book.click(); await settled(page); await clean(page);
  assert.deepEqual(page.problems, []);
  await ctx.close();
}

async function interrupted(browser) {
  const {ctx,page} = await open(browser);
  await page.goto(base); await shelfReady(page);
  const book = cover(page,'counseling-psychotherapy-corey-9e');
  // Leave at every stage: in flight, landed, opening, and open.
  for (const delay of [60,300,480,620,1500]) {
    await book.click(); await page.waitForTimeout(delay); await page.goBack();
    assert.equal(await page.locator('#companionWorkspace').isVisible(), false);
    // Closing begins on the next frame, so look only after it has had the chance to start.
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    await page.waitForFunction(() => !document.querySelector('.book-flight'));
    assert.equal(await book.evaluate(el => getComputedStyle(el).visibility), 'visible', 'the book is back after '+delay+'ms');
  }
  await book.click(); await page.waitForTimeout(150); await page.setViewportSize({width:1100,height:800});
  await settled(page); await clean(page);

  // The tools panel slides, turns back part-way, and always ends where it was told to.
  const reader = page.frameLocator('#companionFrame'), toggle = reader.locator('.pd-tools'), panel = page.locator('#companionTools');
  // A slide takes 0.2 to 0.28 s, on a slow computer less than the next question to the page. So each one
  // is noted when it begins, with whether the panel takes input at that moment.
  await panel.evaluate(el => { const animate = el.animate; window.slides = []; el.animate = function (...how) { slides.push(el.inert ? 'leaves, takes no input' : 'comes'); return animate.apply(this,how); }; });
  const slid = async (...expected) => { await page.waitForFunction(n => slides.length >= n, expected.length); assert.deepEqual(await page.evaluate(() => slides), expected); };
  const opened = () => page.waitForFunction(() => { const el = document.querySelector('#companionTools'); return !el.hidden && !el.inert && !el.getAnimations().length && getComputedStyle(el).position === 'relative'; });
  await toggle.click(); await slid('comes'); await opened();
  await toggle.click(); await slid('comes','leaves, takes no input');
  await page.waitForTimeout(60); await toggle.click(); await slid('comes','leaves, takes no input','comes'); await opened();
  await toggle.click(); await panel.waitFor({state:'hidden'});
  assert.deepEqual(page.problems, []);
  await ctx.close();
}

async function failure(browser) {
  const {ctx,page} = await open(browser);
  await page.route(PARTS, route => route.fulfill({status:503,body:''}));
  await page.goto(base+'#companion/psychopathology-9e');
  await page.frameLocator('#companionFrame').getByText('Could not open Psychopathology').waitFor();
  await page.waitForFunction(() => !document.querySelector('.is-opening'));
  await clean(page);
  await page.locator('.companion-back').click(); // this window's own header stays in reach
  await page.locator('.desktop-bookshelf').waitFor();
  await ctx.close();
}

async function still(browser) {
  const {ctx,page} = await open(browser, {reducedMotion:'reduce'});
  await page.goto(base); await page.locator('.book3d').first().waitFor();
  await cover(page,'psychopathology-9e').click();
  assert.equal(await page.locator('.companion-type').isVisible(), false, 'no kinetic type');
  assert.equal(await page.evaluate(() => document.querySelector('#companionWorkspace').getAnimations({subtree:true}).length), 0, 'reduced motion stays still');
  await settled(page); await clean(page);
  await page.frameLocator('#companionFrame').locator('.pd-tools').click();
  assert.equal(await page.locator('#companionTools').evaluate(el => el.getAnimations().length), 0);
  await page.goBack();
  assert.equal(await page.locator('.book-flight').count(), 0);
  assert.deepEqual(page.problems, []);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({args:['--disable-3d-apis']});
  try {
    await Promise.all([
      loading(browser,1440).then(() => loading(browser,390)).then(() => console.log('open, wait and return OK at 1440/390')),
      interrupted(browser).then(() => console.log('interruptions and tools panel OK')),
      failure(browser).then(() => still(browser)).then(() => console.log('failed load and reduced motion OK'))
    ]);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

'use strict';
// Guest-only check of the Bookshelf, Library and Sticky Notes presentation.
// Serve the repository on 127.0.0.1:8765 first. No sign-in, no cloud writes.
const assert = require('node:assert/strict');
const { chromium, firefox, webkit } = require('playwright');
const url = process.env.PSYCHDESK_URL || 'http://127.0.0.1:8765/';
const WIDTHS = (process.env.WIDTHS || '1920,1440,1024,768,390,360').split(',').map(Number);
const ROUTES = ['materials','focus','stickies','reader-fast','research','dictionary','timeline'];

const frames = page => page.evaluate(() => new Promise(done =>
  requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));
const tab = (page, name) => page.evaluate(name => PsychDeskCore.setTab(name), name);
const scroll = async (page, y) => { await page.evaluate(y => scrollTo({top:y,behavior:'instant'}), y); await frames(page); };

function readScene() {
  const pick = s => document.querySelector(s);
  const section = pick('.desk-explore');
  const channel = v => { v /= 255; return v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4; };
  const lum = c => .2126*channel(c[0]) + .7152*channel(c[1]) + .0722*channel(c[2]);
  const rgb = v => v.match(/[\d.]+/g).slice(0,3).map(Number);
  const p = Number(pick('.desk-explore-light').style.opacity);
  const from = rgb(getComputedStyle(pick('.desk-explore-backdrop')).backgroundColor);
  const to = rgb(getComputedStyle(pick('.desk-explore-light')).backgroundColor);
  const surface = from.map((v,i) => v + (to[i]-v)*p);
  const contrast = Math.min(...[...section.querySelectorAll('h2,p,strong,small,.desk-explore-entry>span')].map(el => {
    const a = lum(rgb(getComputedStyle(el).color)), b = lum(surface);
    return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  }));
  const heading = pick('.desk-explore h2').getBoundingClientRect();
  return { day:p, contrast, far:pick('.desk-bookshelf-header').style.translate,
    near:pick('.desk-book-cover').style.translate, headingTop:heading.top, sectionTop:section.getBoundingClientRect().top };
}

async function verify(browser, width, theme, name) {
  const page = await browser.newPage({viewport:{width,height:width<650?844:900},serviceWorkers:'block'});
  const problems = [];
  page.on('pageerror', error => problems.push(error.message));
  page.setDefaultTimeout(10000);
  await page.addInitScript(() => {
    localStorage.setItem('psychdesk-tour-v1','done');
    window.shift = 0;
    try { new PerformanceObserver(list => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.shift += e.value; }).observe({type:'layout-shift',buffered:true}); } catch {}
  });
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.locator('#main.scroll-scene .desk-explore').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1300);
  if (await page.evaluate(theme => document.documentElement.dataset.theme !== theme, theme)) await page.locator('#themeToggle').click();
  await page.waitForTimeout(300);

  for (const view of ['today','materials']) {
    await tab(page, view); await page.waitForTimeout(1300);
    const limit = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    await scroll(page, 0);
    const zero = await page.evaluate(readScene);
    assert.equal(zero.day, 0, view+' starts at night');
    // Every 24px, down: monotonic, and every text element passes AA throughout.
    let last = -1, lowest = 99, held = 0;
    const forward = new Map();
    for (let y = 0; ; y = Math.min(limit, y+24)) {
      await scroll(page, y);
      const now = await page.evaluate(readScene);
      forward.set(y, now);
      assert.ok(now.day >= last); last = now.day;
      lowest = Math.min(lowest, now.contrast);
      if (now.sectionTop < 0 && now.headingTop >= -1) held = Math.max(held, -now.sectionTop);
      if (y === limit) break;
    }
    assert.equal(last, 1, view+' ends in daylight');
    assert.ok(lowest >= 4.5, view+' contrast fell to '+lowest);
    assert.ok(held > 40, view+' heading must pin, held '+held);
    // Reverse passes through the same states.
    for (const y of [...forward.keys()].reverse().filter((_,i) => i%6 === 0)) {
      await scroll(page, y);
      const back = await page.evaluate(readScene), there = forward.get(y);
      for (const key of ['day','far','near']) assert.equal(back[key], there[key], view+' reverse '+key+' at '+y);
    }
    await scroll(page, limit/2);
    const middle = await page.evaluate(readScene);
    const offset = value => parseFloat(value.split(' ')[1] || 0);
    assert.ok(offset(middle.far) > 0 && offset(middle.near) < 0, 'far layer lags, near layer leads');
    // Keyboard focus never rests on faded, covered or off-screen content.
    await scroll(page, 0);
    const targets = page.locator('.desk-book-read,.desk-explore-entry');
    for (let i = 0; i < await targets.count(); i++) {
      await targets.nth(i).focus(); await frames(page);
      const state = await targets.nth(i).evaluate(el => {
        const box = el.getBoundingClientRect(), item = el.closest('.desk-book-item,.desk-explore-entry');
        const hit = document.elementFromPoint(box.left+box.width/2, box.top+box.height/2);
        return {opacity:getComputedStyle(item).opacity, clear:el.contains(hit)};
      });
      assert.deepEqual(state, {opacity:'1',clear:true}, view+' focus target '+i+' at '+width);
    }
    if (view === 'materials') {
      await scroll(page, 0);
      const nav = await page.evaluate(() => {
        const a = document.querySelector('.study-workspace-nav').getBoundingClientRect();
        return a.bottom <= document.querySelector('.desk-bookshelf-header').getBoundingClientRect().top + 1;
      });
      assert.ok(nav, 'Library tabs sit above the shelf');
    }
    if (width === 1440) console.log(' ',view,theme,'lowest contrast',lowest.toFixed(2),'pinned for',Math.round(held)+'px');
  }

  // Sticky notes: reveal, save, land, reload the wall.
  await tab(page, 'stickies'); await page.waitForTimeout(1300);
  await page.locator('.sticky-compose textarea').fill('Working memory holds a small amount of information.');
  await page.locator('[data-sticky=save]').click();
  await page.locator('.sticky-wall .sticky-paper').first().waitFor();
  await page.waitForTimeout(400);
  await page.locator('.sticky-wall .sticky-paper').first().scrollIntoViewIfNeeded(); await frames(page);
  assert.equal(await page.locator('.sticky-wall .sticky-paper').count(), 1);

  for (const name of ROUTES) {
    await tab(page, name); await frames(page);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name+' overflows at '+width);
  }
  assert.ok(await page.evaluate(() => window.shift) < .1, 'layout shift');

  // Reduced motion, applied live: complete, unpinned and untransformed.
  await tab(page, 'today');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(() => !document.querySelector('.scroll-scene'));
  const still = await page.evaluate(() => {
    const all = [...document.querySelectorAll('#main *')];
    return { moved:all.filter(el => !el.closest('svg') && (el.style.translate || el.style.opacity)).length,
      split:document.querySelectorAll('reveal-text').length,
      sticky:getComputedStyle(document.querySelector('.desk-explore-intro')).position,
      layer:getComputedStyle(document.querySelector('.desk-explore-backdrop')).display };
  });
  assert.deepEqual(still, {moved:0,split:0,sticky:still.sticky,layer:'none'});
  assert.notEqual(still.sticky, 'sticky');
  assert.deepEqual(problems, []);
  await page.close();
}

async function reveal(browser) {
  const page = await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:'block'});
  await page.addInitScript(() => localStorage.setItem('psychdesk-tour-v1','done'));
  await page.goto(url); await page.locator('.desk-books-grid').waitFor(); await page.waitForTimeout(1300);
  for (const view of ['stickies','materials']) {
    const during = await page.evaluate(view => {
      PsychDeskCore.setTab(view);
      const h1 = document.querySelector('#main h1');
      return {name:h1.getAttribute('aria-label'), hidden:h1.firstElementChild.getAttribute('aria-hidden'), text:h1.textContent.trim(), letters:h1.querySelectorAll('.reveal-letter').length};
    }, view);
    assert.equal(during.name, during.text); assert.equal(during.hidden, 'true'); assert.ok(during.letters > 5);
    await page.waitForTimeout(1300);
    assert.equal(await page.locator('#main reveal-text').count(), 0, 'original heading is restored');
    assert.equal(await page.locator('#main h1').getAttribute('aria-label'), null);
    await tab(page, 'focus'); await tab(page, view);
    assert.equal(await page.locator('#main reveal-text').count(), 0, 'plays once per visit');
  }
  await page.close();
}

(async () => {
  for (const name of process.argv.slice(2).length ? process.argv.slice(2) : ['chromium']) {
    const browser = await {chromium,firefox,webkit}[name].launch({args:['--disable-3d-apis']});
    try {
      await reveal(browser);
      for (const theme of ['dark','light']) for (const width of WIDTHS) {
        await verify(browser,width,theme,name); console.log(name,theme,width,'OK');
      }
    } finally { await browser.close(); }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

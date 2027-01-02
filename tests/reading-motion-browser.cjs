'use strict';
// Guest-only check of the hardcover shelf, the shelf-to-reader flight and Silk
// Editorial Motion. Serve the repository on 127.0.0.1:8765. No cloud access.
const assert = require('node:assert/strict');
const { chromium, firefox, webkit } = require('playwright');
const base = process.env.BASE_URL || 'http://127.0.0.1:8765/';
const BOOKS = ['biological-psychology-14e','psychopathology-9e','singh-research-methods','dsm5-2013','counseling-psychotherapy-corey-9e'];
const WIDTHS = [1920,1440,1024,768,390,360];
const PASSAGE = '.classroom-topic-body>p,.reader article p';

async function context(browser, width, options = {}) {
  const ctx = await browser.newContext({viewport:{width,height:width<650?844:900},serviceWorkers:'block',...options});
  await ctx.addInitScript(() => {
    localStorage.setItem('psychdesk-tour-v1','done');
    // A flight lasts a third of a second. On a busy computer it is over before the test can ask
    // for it, so the page itself notes each one, with whether it lets clicks through.
    window.flights = [];
    addEventListener('DOMContentLoaded', () => new MutationObserver(list => {
      for (const {addedNodes} of list) for (const el of addedNodes)
        if (el.className === 'book-flight') flights.push(getComputedStyle(el).pointerEvents);
    }).observe(document.body, {childList:true}));
  });
  const page = await ctx.newPage();
  page.problems = [];
  page.on('pageerror', error => page.problems.push(error.message));
  page.setDefaultTimeout(20000);
  return {ctx,page};
}
async function read(page, id, still) {
  await page.goto(base+id+'.html');
  await page.waitForFunction(still => document.querySelector('[data-read]') && window.PsychDeskSilk && (still || !!window.SplitText), still);
  const text = await page.evaluate(() => {
    document.querySelector('[data-read]').click();
    return new Promise(done => setTimeout(() => done(document.querySelector('#viewport').textContent), 0));
  });
  await page.locator('.reader-title,.reader>h1').waitFor();
  return text;
}
// Six pictures in a row without movement. One is not enough: a new page begins its entrance two
// pictures after the old one has left, and what scrolls into view begins one picture later.
const calm = page => page.evaluate(() => new Promise((done,fail) => {
  const since = performance.now(); let quiet = 0;
  (function look() {
    quiet = PsychDeskSilk.active() === 0 && !document.querySelector('.silk-ghost') ? quiet+1 : 0;
    if (quiet > 5) done();
    else if (performance.now()-since > 20000) fail(Error('Still moving after 20 s: '+PsychDeskSilk.active()));
    else requestAnimationFrame(look);
  })();
}));
const landed = page => page.waitForFunction(() => !document.querySelector('.book-flight'));
const residue = page => page.evaluate(() => document.querySelectorAll('.silk-word,.silk-line,.silk-cascade,.silk-ghost').length);

async function books(browser, width) {
  const {ctx,page} = await context(browser,width,{hasTouch:width<650});
  await page.goto(base); await page.locator('.book3d').first().waitFor();
  assert.equal(await page.locator('.book3d').count(), 12);
  await page.waitForFunction(() => !!window.Flip && !!window.CustomEase && !!window.PsychDeskSpring);
  await page.waitForTimeout(1200);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const angle = () => page.evaluate(() => { const v=/rotateY\((-?[\d.]+)deg/.exec(document.querySelector('.book3d').style.transform); return v ? Number(v[1]) : null; });
  if (width >= 900) {
    await page.locator('.desk-book-cover').first().scrollIntoViewIfNeeded(); // The chapter list comes first.
    const box = await page.locator('.desk-book-cover').first().boundingBox();
    await page.mouse.move(box.x+box.width*.95, box.y+box.height/2, {steps:3}); await page.waitForTimeout(900);
    const right = await angle();
    await page.mouse.move(box.x+box.width*.05, box.y+box.height/2, {steps:3}); await page.waitForTimeout(900);
    const left = await angle();
    assert.ok(right > left+10 && right < 0, 'turns towards the reader and tracks the pointer '+left+' '+right);
    await page.mouse.move(5, 5);
    await page.waitForFunction(() => Math.abs(Number(/rotateY\((-?[\d.]+)deg/.exec(document.querySelector('.book3d').style.transform)?.[1])+45) < .2); // returns to rest
  }
  const cover = page.locator('.desk-book-cover[href$="corey-9e.html"]');
  if (width < 650) {
    // A scroll gesture that begins on a book must neither tilt nor open it.
    await page.locator('.desk-book-cover').first().scrollIntoViewIfNeeded();
    const at = await page.locator('.desk-book-cover').first().boundingBox();
    const client = await ctx.newCDPSession(page);
    await client.send('Input.synthesizeScrollGesture',{x:at.x+40,y:at.y+60,yDistance:-160,gestureSourceType:'touch'});
    assert.equal(await page.evaluate(() => location.hash.startsWith('#companion')), false);
    assert.equal(await angle(), null, 'touch never leaves a hover pose');
  }
  // Open, interrupt with Back during the flight, go Forward, then return.
  await cover.scrollIntoViewIfNeeded(); await cover.click();
  assert.match(await page.evaluate(() => location.hash), /^#companion\/counseling/); // routing is immediate
  await page.waitForFunction(() => flights.length > 0);
  assert.deepEqual(await page.evaluate(() => flights), ['none'], 'one flight, and it never catches a click');
  await page.waitForTimeout(200); await page.goBack();
  await page.locator('.desktop-bookshelf').waitFor({state:'visible'});
  await page.waitForTimeout(1200); await landed(page);
  assert.equal(await cover.evaluate(el => getComputedStyle(el).visibility), 'visible');
  await page.goForward(); await page.locator('#companionWorkspace').waitFor({state:'visible'});
  await page.waitForTimeout(1200); await landed(page);
  await page.frameLocator('#companionFrame').locator('.pd-back').click(); await page.waitForTimeout(1200); await landed(page);
  assert.equal(await cover.evaluate(el => getComputedStyle(el).visibility), 'visible');
  // Keyboard opens a book too.
  await cover.focus(); await page.keyboard.press('Enter');
  await page.locator('#companionWorkspace').waitFor({state:'visible'});
  assert.deepEqual(page.problems, []);
  await ctx.close();
}

async function reader(browser, id, width) {
  const {ctx,page} = await context(browser,width);
  const text = await read(page,id);
  await calm(page);
  assert.equal(await residue(page), 0, id+' restores its markup');
  assert.equal(await page.evaluate(() => document.querySelector('#viewport').textContent), text, id+' text is unchanged');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id+' overflows at '+width);
  const measure = await page.locator(PASSAGE).first().evaluate(el => el.offsetWidth/parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--measure')));
  assert.ok(measure <= 1.01, id+' keeps the reading width');
  if (width < 650) assert.ok(await page.locator(PASSAGE).first().evaluate(el => el.offsetWidth > innerWidth*.7), id+' uses the phone width');
  // Natural scrolling: nothing on screen is ever left hidden, and nothing replays.
  const step = 260, length = await page.evaluate(() => Math.min(document.documentElement.scrollHeight-innerHeight, 5200));
  for (let y = 0; y <= length; y += step) { await page.evaluate(y => { dispatchEvent(new WheelEvent('wheel')); scrollTo({top:y,behavior:'instant'}); }, y); await page.waitForTimeout(90); }
  await calm(page);
  const hidden = () => page.evaluate(q => [...document.querySelectorAll(q)].filter(el => {
    const b = el.getBoundingClientRect(); return b.height && b.bottom > 90 && b.top < innerHeight*.85 && getComputedStyle(el).opacity !== '1';
  }).length, PASSAGE+',.classroom-topic-body li,.reader-copy h2');
  assert.equal(await hidden(), 0);
  await page.evaluate(() => { dispatchEvent(new WheelEvent('wheel')); scrollTo({top:0,behavior:'instant'}); }); await page.waitForTimeout(150);
  assert.equal(await page.evaluate(() => PsychDeskSilk.active()), 0, id+' plays once');
  // A jump to the end is readable at once.
  await page.evaluate(() => { dispatchEvent(new WheelEvent('wheel')); scrollTo({top:1e7,behavior:'instant'}); }); await page.waitForTimeout(700);
  assert.equal(await hidden(), 0);
  assert.equal(await page.evaluate(() => document.querySelector('#viewport').textContent), text);
  assert.deepEqual(page.problems, []);
  await ctx.close();
}

async function studying(browser) {
  const {ctx,page} = await context(browser,1280);
  const text = await read(page,'counseling-psychotherapy-corey-9e');
  // Resize while lines are moving.
  await page.waitForTimeout(300); await page.setViewportSize({width:800,height:900}); await calm(page);
  assert.equal(await residue(page), 0);
  assert.equal(await page.evaluate(() => document.querySelector('#viewport').textContent), text);
  await page.setViewportSize({width:1280,height:900});
  // Selecting during a reveal finishes it, keeps the selection and still highlights.
  await page.evaluate(() => { dispatchEvent(new WheelEvent('wheel')); scrollTo({top:700,behavior:'instant'}); }); await page.waitForTimeout(120);
  const passage = page.locator('.classroom-topic-body>p').nth(1);
  await passage.scrollIntoViewIfNeeded();
  const box = await passage.boundingBox();
  await page.mouse.move(box.x+20,box.y+14); await page.mouse.down(); await page.mouse.move(box.x+260,box.y+14,{steps:6}); await page.mouse.up();
  const chosen = await page.evaluate(() => getSelection().toString());
  assert.ok(chosen.length > 10, 'text stays selectable');
  await page.evaluate(() => { window.__ink = false; new MutationObserver(() => { if (document.querySelector('mark.silk-ink')) window.__ink = true; }).observe(document.querySelector('#viewport'),{childList:true,subtree:true,attributes:true,attributeFilter:['class']}); });
  await page.locator('#highlightAction').click();
  const mark = page.locator('.classroom-topic-body mark');
  await mark.waitFor(); assert.equal(await mark.textContent(), chosen);
  await page.waitForFunction(() => window.__ink); // New ink blooms,
  await page.waitForFunction(() => !document.querySelector('mark.silk-ink')); // then returns to the edition highlight.
  // Chapter change: old page dissolves, saved highlight survives, Back works.
  // The old page is there for a third of a second: watched for, not looked for now and then.
  await page.evaluate(() => { window.__ghost = new Promise(seen => new MutationObserver((_,watch) => { if (document.querySelector('.silk-ghost')) { watch.disconnect(); seen(true); } }).observe(document.body,{childList:true})); });
  await page.locator('#nextBtn').click();
  await page.evaluate(() => window.__ghost);
  assert.equal(await page.evaluate(() => document.querySelectorAll('#viewport .reader-title').length), 1);
  await calm(page); assert.equal(await residue(page), 0);
  await page.goBack(); await calm(page); assert.equal(await mark.textContent(), chosen);
  // Rapid chapter changes leave nothing behind.
  for (let i = 0; i < 5; i++) { await page.locator('#nextBtn').click(); await page.waitForTimeout(60); }
  await calm(page); assert.equal(await residue(page), 0);
  // The reader's own search still finds text.
  await page.keyboard.press('Control+k'); await page.locator('#searchInput').fill('empathy');
  await page.locator('#drawerBody [data-read],#drawerBody [data-topic]').first().waitFor();
  await page.keyboard.press('Escape');
  // Every theme keeps the page intact.
  for (const theme of ['white','dark','sepia']) {
    await page.locator('#settingsBtn').click(); await page.locator('[data-theme-choice='+theme+']').click();
    await page.locator('[data-close-modal]').last().click();
    assert.equal(await page.evaluate(() => document.body.dataset.theme), theme);
  }
  assert.deepEqual(page.problems, []);
  await ctx.close();
}

async function reduced(browser) {
  const {ctx,page} = await context(browser,1280,{reducedMotion:'reduce'});
  for (const id of BOOKS) {
    await read(page,id,true); await page.waitForTimeout(200);
    assert.deepEqual(await page.evaluate(() => [!!window.gsap,document.querySelectorAll('.silk-word,.silk-line,.silk-ghost,.silk-ink').length]), [false,0]);
  }
  await page.goto(base); await page.locator('.book3d').first().waitFor(); await page.waitForTimeout(1800);
  assert.deepEqual(await page.evaluate(() => [!!window.gsap,!!window.PsychDeskSpring]), [false,false], 'no engine is downloaded');
  await page.locator('.desk-book-cover').first().click();
  await page.locator('#companionWorkspace').waitFor({state:'visible'});
  assert.deepEqual(await page.evaluate(() => flights), [], 'nothing flies');
  assert.deepEqual(page.problems, []);
  await ctx.close();
}

(async () => {
  for (const name of process.argv.slice(2).length ? process.argv.slice(2) : ['chromium']) {
    const browser = await {chromium,firefox,webkit}[name].launch({args:['--disable-3d-apis']});
    try {
      for (const width of WIDTHS) { await books(browser,width); console.log(name,'books',width,'OK'); }
      for (const id of BOOKS) { for (const width of WIDTHS) await reader(browser,id,width); console.log(name,'reader',id,'OK at',WIDTHS.join('/')); }
      await studying(browser); console.log(name,'select, highlight, resize, search, themes, history OK');
      await reduced(browser); console.log(name,'reduced motion OK');
    } finally { await browser.close(); }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

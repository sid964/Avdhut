'use strict';
// Run against the local static site. Each pass has a new guest profile.
// Never sign in, send a real lookup or write to a cloud account.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

async function verify(page) {
  await page.addInitScript(() => localStorage.setItem('psychdesk-tour-v1','done'));
  await page.goto(process.env.BASE_URL||'http://127.0.0.1:8765/');
  await page.locator('.desk-books-grid').waitFor();
  await page.keyboard.press('g');
  assert.equal(await page.locator('#dev-grid').count(),0);
  await page.evaluate(() => window.PsychDeskTour.start());
  const port = page.locator('.tour-scroll');
  await port.waitFor();
  const frames = await port.evaluate(async el => {
    const scene = el.querySelector('.tour-scene');
    const start = scene.parentElement.offsetTop - parseFloat(getComputedStyle(el).paddingTop);
    const height = el.clientHeight;
    const frames = [];
    for (const y of [0,start/2,start+8,start+height-8,el.scrollHeight,start/2,0]) {
      el.scrollTop = y;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      frames.push({
        y:scene.getBoundingClientRect().top,
        light:Number(el.querySelector('.tour-day').style.opacity),
        background:el.querySelector('.tour-sky').style.transform,
        foreground:el.querySelector('.tour-welcome-symbol').style.transform
      });
    }
    return frames;
  });
  assert.equal(frames[0].light,0);
  assert.ok(frames[1].light > 0 && frames[1].light < 1);
  assert.equal(frames[2].light,1);
  assert.notEqual(frames[1].background,frames[0].background);
  assert.notEqual(frames[1].foreground,frames[0].foreground);
  assert.ok(Math.abs(frames[2].y - frames[3].y) < 1);
  assert.ok(frames[4].y < frames[3].y);
  assert.deepEqual(frames[5],frames[1]);
  assert.deepEqual(frames[6],frames[0]);
  await page.emulateMedia({reducedMotion:'reduce'});
  await port.waitFor({state:'detached'});
  assert.equal(await page.locator('.tour-scene').evaluate(el => getComputedStyle(el).position),'static');
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.PsychDeskCore.setTab('research'));
  const button = page.locator('[data-ref="lookup"]');
  const size = () => button.evaluate(el => [el.offsetWidth,el.offsetHeight]);
  const original = await size();
  const input = page.locator('#refLookupInput');
  await input.fill('invalid');
  await button.click();
  assert.match(await page.locator('#refLookupStatus').innerText(),/valid DOI/);
  await input.fill('10.1037/0033-295X.84.2.191');
  let calls = 0, resume;
  const pending = new Promise(resolve => { resume = resolve; });
  await page.route('https://api.crossref.org/**',async route => {
    calls++;
    await pending;
    await route.abort();
  });
  await Promise.all([page.waitForRequest('https://api.crossref.org/**'),button.click()]);
  assert.equal(await button.getAttribute('aria-busy'),'true');
  assert.deepEqual(await size(),original);
  await button.evaluate(el => el.click());
  resume();
  await page.locator('[data-ref="lookup"][data-feedback="error"]').waitFor();
  assert.equal(calls,1);
  assert.equal(await button.getAttribute('aria-disabled'),null);
  assert.deepEqual(await size(),original);
  assert.match(await page.locator('.action-announcement').innerText(),/Failed/);

  await page.locator('.ref-advanced summary').click();
  await page.locator('#referenceImportFile').setInputFiles({
    name:'test.ris',mimeType:'text/plain',buffer:Buffer.from('TY  - BOOK\nTI  - Test reference\nER  - \n')
  });
  await page.locator('.ref-import-preview').waitFor();
  assert.equal(await page.locator('[data-ref="import"]').getAttribute('data-feedback'),'success');
  await page.locator('[data-ref="cancelImport"]').click();
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [1440,390]) {
      const page = await browser.newPage({viewport:{width,height:width===390?844:900},hasTouch:width===390,serviceWorkers:'block'});
      page.setDefaultTimeout(7500);
      try { await verify(page); console.log(width,'OK'); } finally { await page.close(); }
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });

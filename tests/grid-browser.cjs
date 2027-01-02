'use strict';
// DevTools helper injected only by Playwright. No production entry point.
// Run node tests/grid-browser.cjs --inspect-grid for a live local session.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

function installGrid() {
  if (window.top !== window || !['localhost', '127.0.0.1'].includes(location.hostname)) return;
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.repeat || event.isComposing || event.ctrlKey ||
        event.altKey || event.metaKey || event.key.toLowerCase() !== 'g') return;
    if (event.composedPath().some(el => el.isContentEditable ||
        el.matches?.('input,textarea,select,[role="textbox"],[role="combobox"],[role="searchbox"]'))) return;
    const current = document.getElementById('dev-grid');
    if (current) return current.remove();
    const layer = document.createElement('div');
    layer.id = 'dev-grid';
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText = 'position:fixed;inset:0;display:grid;grid-template-columns:repeat(var(--columns),minmax(0,1fr));gap:var(--gutter);pointer-events:none;z-index:2147483647';
    layer.place = () => {
      // The page area has its own columns, beside the sidebar.
      const main = document.getElementById('main'), box = main.getBoundingClientRect(), pad = getComputedStyle(main);
      layer.style.left = box.left + parseFloat(pad.paddingLeft) + 'px';
      layer.style.right = 'auto';
      layer.style.width = box.width - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight) + 'px';
      const count = Number(getComputedStyle(layer).getPropertyValue('--columns'));
      if (layer.childElementCount === count) return;
      layer.replaceChildren(...Array.from({length: count}, () => {
        const col = document.createElement('i');
        col.style.cssText = 'background:#5498ef22;border-inline:1px solid #5498ef99';
        return col;
      }));
    };
    document.body.append(layer);
    // A page slides in when its tab opens. That changes its place and not its size, so the grid
    // follows it with every picture.
    const follow = () => { if (layer.isConnected) { layer.place(); requestAnimationFrame(follow); } };
    follow();
  });
}

// The cascade of books is one art-directed scene, so its books are not tracks.
async function check(page) {
  await page.keyboard.press('g');
  for (const width of [1920, 1440, 1024, 768, 390, 360]) {
    await page.setViewportSize({width, height:width < 500 ? 844 : 900});
    const count = width >= 1200 ? 12 : width >= 650 ? 8 : 4;
    await page.waitForFunction(width => innerWidth === width, width);
    const exceptions = await page.evaluate(() => {
      document.getElementById('dev-grid').place(); // Grid and page are compared as they are at this instant.
      const rects = Array.from(document.querySelectorAll('#dev-grid i'), e => e.getBoundingClientRect());
      const names = ['.desk-bookshelf-section','.desk-explore','.desk-suggest'];
      const gone = names.filter(name => !document.querySelector(name)).map(name => name+' is not on the page');
      return gone.concat(Array.from(document.querySelectorAll(names.join())).filter(el => {
        if (!el.offsetWidth) return false;
        const box = el.getBoundingClientRect();
        return !rects.some(r => Math.abs(r.left-box.left)<1) || !rects.some(r => Math.abs(r.right-box.right)<1);
      }).map(e => e.className));
    });
    assert.equal(await page.locator('#dev-grid i').count(), count, 'Columns at '+width);
    assert.deepEqual(exceptions, [], 'Off grid at '+width+': '+exceptions);
    // The first moment of the slide is 24 px to the right, cut off by the page: what counts is where it rests.
    assert.equal(await page.evaluate(() => {
      for (const slide of document.getElementById('main').getAnimations()) slide.finish();
      return document.body.scrollWidth <= innerWidth;
    }), true, 'The page is wider than the screen at '+width);
    if (width >= 900) {
      // Every page starts at the same edge, with the sidebar full, slim or hidden.
      for (const state of ['open','closed','hidden']) {
        await page.evaluate(state => { const s = document.querySelector('.app-shell').classList; s.toggle('academic-rail-collapsed',state==='closed'); s.toggle('rail-hidden',state==='hidden'); }, state);
        const edges = [];
        for (const name of ['files','dictionary','timeline','research','stickies','focus','reader-fast']) {
          await page.evaluate(name => PsychDeskCore.setTab(name), name);
          await page.waitForTimeout(700);
          // On a slow computer the page may still be sliding in: it counts where it comes to rest.
          edges.push(Math.round(await page.locator('#main h1').first().evaluate(el => {
            for (const slide of document.getElementById('main').getAnimations()) slide.finish();
            return el.getBoundingClientRect().left;
          })));
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, name+' overflows at '+width);
        }
        assert.equal(new Set(edges).size, 1, 'Page edges differ at '+width+' '+state+': '+edges);
      }
      await page.evaluate(() => { document.querySelector('.app-shell').classList.remove('rail-hidden','academic-rail-collapsed'); PsychDeskCore.setTab('today'); });
      await page.waitForTimeout(700);
    }
    if ([1440,390].includes(width) && process.env.GRID_SHOTS) {
      await page.screenshot({path:process.env.GRID_SHOTS+'/grid-'+width+'.png'});
    }
  }
  await page.keyboard.press('g');
  await page.evaluate(() => window.PsychDeskCore.setTab('dictionary'));
  await page.locator('#psyDictionaryQuery').press('g');
  assert.equal(await page.locator('#dev-grid').count(), 0);
}

if (require.main === module) (async () => {
  const inspect = process.argv.includes('--inspect-grid');
  const browser = await chromium.launch({headless:!inspect});
  try {
    const page = await browser.newPage({serviceWorkers:'block'});
    await page.addInitScript(installGrid);
    if (!inspect) await page.addInitScript(() => localStorage.setItem('psychdesk-tour-v1','done'));
    await page.goto(process.env.BASE_URL||'http://127.0.0.1:8765/');
    await page.locator('.desk-books-grid').waitFor();
    if (inspect) await page.waitForEvent('close',{timeout:0});
    else await check(page);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
module.exports = {installGrid,check};

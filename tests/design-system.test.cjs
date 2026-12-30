const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('design skill is a standalone final stylesheet using the approved UI typeface', () => {
  const html = read('index.html');
  const css = read('design-system.css');
  const order = JSON.parse(read('styles.order.json')), bundled = Array.isArray(order) ? order : order.files;
  assert.ok(bundled.indexOf('design-system.css') > bundled.indexOf('garden-refresh.css'));
  assert.equal(bundled.at(-1), 'polish.css', 'the current design layer is last');
  assert.doesNotMatch(html, /fonts\.googleapis\.com|family=DM\+Sans/, 'fonts are served from this site');
  assert.match(css, /--pd-font:\s*var\(--font-ui\)/);
  assert.match(read('fonts.css'), /--font-ui:[^;]*Manrope|Manrope/);
  assert.match(css, /--pd-ease:\s*cubic-bezier\(\.22,1,\.36,1\)/);
  assert.match(read('polish.css'), /--bg:\s*#f7f4ec/);
  assert.match(read('polish.css'), /--bg:\s*#000/);
});

test('mobile design preserves the garden with usable typography and reduced motion', () => {
  const css = read('design-system.css');
  assert.match(css, /\.garden-home \.garden-landing/);
  assert.match(css, /\.garden-home \.garden-art-wrap/);
  assert.match(css, /@media \(max-width:570px\)/);
  assert.match(css, /font-size:16px!important;line-height:24px!important/);
  assert.match(css, /@media \(max-width:390px\)/);
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)/);
  assert.match(read('autopilot/garden.css'), /garden-canopy/);
});

test('accessible tab announcement does not replace route and settings handlers', () => {
  const html = read('index.html');
  const script = read('design-accessibility.js');
  assert.match(html, /id="settingsBtn"/);
  assert.match(html, /id="main"/);
  assert.equal((html.match(/class="nav-item(?: active)?"/g) || []).length, 5);
  assert.match(script, /MutationObserver/);
  assert.match(script, /setAttribute\('aria-current', 'page'\)/);
  assert.match(script, /removeAttribute\('aria-current'\)/);
});

test('new assets are cached with a changed version', () => {
  const sw = read('sw.js');
  assert.match(sw, /const CACHE='psychdesk-academic-workspace-v\d+'/);
  assert.match(sw, /'\.\/app\.css'/);
  assert.match(sw, /'\.\/design-accessibility\.js'/);
});

test('mobile header retains brand and five operable controls', () => {
  const css = read('design-system.css');
  const js = read('design-accessibility.js');
  assert.match(css, /\.topbar \.brand strong\{display:block!important/);
  assert.match(css, /\.topbar \.account-chip::before/);
  for (const state of ['ready', 'connecting', 'reconnect']) assert.match(read('app.css'), new RegExp('\\.drive-status-chip\\[data-state="' + state + '"\\]'), 'Drive shows ' + state);
  assert.match(js, /Google account and sync:/);
  assert.match(js, /accountObserver\.observe\(account/);
  assert.match(read('index.html'), /design-accessibility\.js\?v=design-skill-2/);
});

// The garden homepage was retired in favour of the Bookshelf (#93). The checks on its old
// wording and markup went with it; these cover what the first screen and navigation do now.
test('home opens on the Bookshelf and keeps the memory garden and postcard helpers safe',()=>{
 const home=read('autopilot/studio.js');
 assert.match(home,/function renderHome\(\)\{\s*return window\.PsychDeskBooks\?\.renderHome\?\.\(\)/);
 assert.doesNotMatch(home,/class="home-archive"|class="garden-stories"|Back to <em>reading/);
 assert.match(home,/const older=safeSaved\(\)\.filter/);
 assert.match(home,/Date\.now\(\)-Date\.parse\(x\.savedAt\)>2\*86400000/);
 assert.match(home,/data-auto="postcard"/);
});

test('every page in the menu is a live page, and small screens keep a More button',()=>{
 const html=read('index.html'),app=read('app.js'),bridge=read('world/world-bridge.js');
 const pages=name=>[...html.split('<nav class="'+name+'"')[1].split('</nav>')[0].matchAll(/data-tab="([^"]+)"/g)].map(m=>m[1]);
 const retired=eval(app.match(/retiredTabs=new Set\((\[[^\]]+\])\)/)[1]),allowed=eval(bridge.match(/allowed=new Set\((\[[^\]]+\])\)/)[1]);
 for(const name of ['rail-nav','bottom-nav'])for(const page of pages(name)){
  assert.ok(!retired.includes(page),page+' is retired');assert.ok(allowed.includes(page),page+' has no address');
 }
 assert.equal(pages('bottom-nav').at(-1),'tools');
 assert.doesNotMatch(html,/class="rail-quote"/);
});

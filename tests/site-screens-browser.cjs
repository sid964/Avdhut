/* Every screen of the current site at six widths, and the small jobs done on them: saving a
   sticky, logging a session, adding a term, recovering damaged data. Guest profile only. */
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.BASE_URL||'http://127.0.0.1:8765/';
const screens={today:/Bookshelf/,concepts:/mind works/i,dictionary:/Dictionary/,timeline:/Timeline/,files:/Library/,'reader-fast':/PDF reader/,research:/References/,stickies:/Sticky notes/,focus:/Focus/,cards:/My cards/,tools:/All tools/};
// Screens from earlier designs. Old links and bookmarks to them must still land somewhere useful.
const retired={psychology:'tools',university:'tools',psychopathology:'tools',ink:'tools',voice:'tools',recall:'cards',planner:'tools',board:'tools',mindmap:'tools',connections:'tools',insights:'tools',notes:'files'};
const blocked=/gstatic|googleapis|google\.com|jsdelivr|cdnjs/;
async function visit(browser,options={}){
 const context=await browser.newContext({viewport:{width:1280,height:850},serviceWorkers:'block',reducedMotion:'reduce',...options});
 await context.addInitScript(()=>localStorage.setItem('psychdesk-tour-v1','done'));
 await context.route(blocked,route=>route.abort());
 const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
 return {context,page,errors,go:async()=>{await page.goto(base);await page.waitForFunction(()=>window.PsychDeskCore&&document.querySelector('#main h1'));}};
}
async function everyScreen(browser,[width,height]){
 const {context,page,errors,go}=await visit(browser,{viewport:{width,height}});await go();
 for(const id of ['themeToggle','accountBtn','driveStatusChip','settingsBtn'])
  assert.ok((await page.locator('#'+id).getAttribute('aria-label'))?.length>3,'Unlabelled control '+id);
 const before=await page.evaluate(()=>JSON.stringify(PsychDeskCore.getData()));
 const nav=width>=900?'.rail-link':'.bottom-nav .nav-item';
 for(const [tab,title] of Object.entries(screens)){
  await page.evaluate(tab=>PsychDeskCore.setTab(tab),tab);
  const seen=await page.evaluate(nav=>{
   const shown=element=>{const style=getComputedStyle(element);return style.display!=='none'&&style.visibility!=='hidden'&&element.getBoundingClientRect().width>0};
   const boxes=[...document.querySelectorAll('.topbar button,.rail-account button,.desktop-rail button')].filter(shown).map(element=>[element,element.getBoundingClientRect()]),overlaps=[];
   for(const [i,[one,a]] of boxes.entries())for(const [two,b] of boxes.slice(i+1))
    if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>3&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>3)overlaps.push([one.id||one.className,two.id||two.className]);
   return {layout:document.querySelector('#main').dataset.studyLayout,heading:document.querySelector('#main h1')?.textContent||'',length:document.querySelector('#main').innerText.trim().length,
    wide:document.documentElement.scrollWidth-innerWidth,overlaps,current:[...document.querySelectorAll(nav+'[aria-current=page]')].map(item=>item.dataset.tab),links:[...document.querySelectorAll(nav)].map(item=>item.dataset.tab)};
  },nav);
  const where=tab+' at '+width+'px';
  assert.equal(seen.layout,tab,where);assert.match(seen.heading,title,where);assert.ok(seen.length>60,'Empty screen: '+where);
  assert.ok(seen.wide<=2,'Sideways scrolling, '+where+': '+seen.wide+'px');assert.deepEqual(seen.overlaps,[],'Buttons on top of each other, '+where);
  if(seen.links.includes(tab))assert.deepEqual(seen.current,[tab],'Menu marks the current screen, '+where);
 }
 for(const [tab,target] of Object.entries(retired)){
  await page.evaluate(tab=>PsychDeskCore.setTab(tab),tab);
  assert.equal(await page.locator('#main').getAttribute('data-study-layout'),target,'Old link '+tab);
 }
 await page.evaluate(()=>PsychDeskCore.setTab('tools'));
 for(const tab of Object.keys(screens).filter(tab=>tab!=='tools')){
  await page.locator('#main [data-tab="'+tab+'"]').click();
  assert.equal(await page.locator('#main').getAttribute('data-study-layout'),tab,'All tools opens '+tab);
  await page.evaluate(()=>PsychDeskCore.setTab('tools'));
 }
 await page.locator('.skip-link').focus();await page.keyboard.press('Enter');
 assert.equal(await page.locator('#main').getAttribute('data-study-layout'),'tools','The skip link stays on the screen');
 assert.equal(await page.evaluate(()=>JSON.stringify(PsychDeskCore.getData())),before,'Looking around changes nothing saved');
 assert.deepEqual(errors,[],'Script errors at '+width);
 await context.close();
}
async function smallJobs(browser){
 const {context,page,errors,go}=await visit(browser);page.on('dialog',dialog=>dialog.accept());await go();
 const data=()=>page.evaluate(()=>PsychDeskCore.getData());
 await page.evaluate(()=>PsychDeskCore.setTab('stickies'));
 await page.fill('#stickyText','Encoding, storage, retrieval');await page.click('[data-sticky=save]');
 await page.waitForFunction(()=>PsychDeskCore.getData().stickies.length===1);
 // The dialog keeps the keyboard inside it, forwards and backwards.
 await page.evaluate(()=>PsychDeskCore.setTab('dictionary'));await page.click('[data-psy=addTerm]');
 const inside=()=>page.evaluate(()=>Boolean(document.activeElement?.closest('#modalRoot .modal')));
 for(const key of ['Shift+Tab','Tab','Tab','Shift+Tab']){await page.keyboard.press(key);assert.ok(await inside(),key+' leaves the dialog');}
 const field=name=>page.locator('#modalRoot [name="'+name+'"]');
 await field('term').fill('Audit term');await field('definition').fill('A definition kept when saving fails.');
 // Storage is full: say so, keep what was written, and do not pretend it was saved.
 await page.evaluate(()=>{window.__set=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('full')}});
 await page.locator('#modalRoot [type=submit]').click();
 assert.equal(await field('term').inputValue(),'Audit term');assert.equal((await data()).dictionaryEntries.length,0);
 await page.evaluate(()=>{Storage.prototype.setItem=window.__set});await page.locator('#modalRoot [type=submit]').click();
 await page.waitForFunction(()=>PsychDeskCore.getData().dictionaryEntries.length===1);
 // A running timer survives a reload and can be finished and logged.
 await page.evaluate(()=>PsychDeskCore.setTab('focus'));await page.click('[data-action=startTimer]');
 await page.evaluate(()=>{const key='psychdesk-timer-v2:'+PsychDeskCore.getStorageKey(),timer=JSON.parse(localStorage.getItem(key));timer.endsAt-=120000;localStorage.setItem(key,JSON.stringify(timer))});
 await page.click('#themeToggle');const theme=await page.evaluate(()=>document.documentElement.dataset.theme);
 await go();await page.evaluate(()=>PsychDeskCore.setTab('focus'));
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),theme,'Theme is remembered');
 await page.locator('[data-action=completeTimer]:not([disabled])').click();
 // Saved inside a lock, so that two tabs cannot log one session twice: a moment after the click, not during it.
 await page.waitForFunction(()=>PsychDeskCore.getData().sessions.length>0);
 const saved=await data();assert.deepEqual([saved.sessions.length,saved.stickies.length,saved.dictionaryEntries.length],[1,1,1]);
 assert.deepEqual(errors,[]);await context.close();
}
async function damagedData(browser){
 const {context,page}=await visit(browser,{viewport:{width:390,height:844}});
 // A real sign-out callback would rightly switch this browser to guest storage.
 await page.route('**/firebase-sync.js*',route=>route.fulfill({contentType:'application/javascript',body:''}));
 const broken='{"version":2,"notes":[{"title":"do not erase"}],BROKEN';
 await page.addInitScript(raw=>{localStorage.setItem('psychdesk-last-user-v3','alice');localStorage.setItem('psychdesk-user-alice',raw)},broken);
 await page.goto(base);await page.waitForSelector('.recovery-warning');
 assert.equal(await page.evaluate(()=>PsychDeskCore.save()),false);
 assert.equal(await page.evaluate(()=>localStorage.getItem('psychdesk-user-alice')),broken);
 await page.evaluate(()=>{const make=URL.createObjectURL.bind(URL);URL.createObjectURL=blob=>{window.__blob=blob;return make(blob)};HTMLAnchorElement.prototype.click=function(){window.__name=this.download}});
 await page.click('[data-action=downloadRecovery]');
 assert.equal(await page.evaluate(()=>window.__blob.text()),broken);
 assert.match(await page.evaluate(()=>window.__name),/^psychdesk-unreadable-study-recovery-/);
 await context.close();
}
(async()=>{
 const browser=await chromium.launch({args:['--disable-3d-apis']});
 try{
  await Promise.all([smallJobs(browser),damagedData(browser),...[[320,700],[390,844],[768,1024]].map(size=>everyScreen(browser,size))]);
  await Promise.all([[360,800],[1024,768],[1440,900]].map(size=>everyScreen(browser,size)));
  console.log('Every screen passed');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});

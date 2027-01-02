'use strict';
// What the eye catches between two screens: nothing overlaps, nothing loses its look on the way out,
// nothing slides out from under the sidebar. Serve the repo on 127.0.0.1:8765 first.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.BASE_URL||'http://127.0.0.1:8765/';
(async()=>{
 const browser=await chromium.launch({args:['--disable-3d-apis'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 const open=async(width=1280,height=800,extra={})=>{
  const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block',...extra});page.errors=[];page.on('pageerror',e=>page.errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('psychdesk-tour-v1','done'));
  await page.route(/gstatic|googleapis|accounts\.google/,r=>r.abort());
  await page.goto(base);await page.waitForFunction(()=>window.PsychDeskCore&&document.querySelector('.desk-book-item'));return page;
 };
 const crossing=(page,selector)=>page.evaluate(selector=>{
  const boxes=[...document.querySelectorAll(selector)].filter(e=>e.offsetWidth).map(e=>[e.textContent.trim().slice(0,30),e.getBoundingClientRect()]),out=[];
  boxes.forEach(([a,p],i)=>boxes.slice(i+1).forEach(([b,q])=>{if(Math.min(p.right,q.right)-Math.max(p.left,q.left)>2&&Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top)>2)out.push(a+' / '+b);}));return out;
 },selector);
 try{
  await Promise.all([
   (async()=>{ // The shelf without 3D, on a computer and on a phone.
    for(const width of [1440,390]){
     const page=await open(width,900,{reducedMotion:'reduce'});await page.waitForTimeout(400);
     assert.deepEqual(await crossing(page,'.desk-bookshelf-header h1,.desk-bookshelf-header p,.desk-bookshelf-section>h2,.desk-section-lead,.desk-book-item'),[],'Headings and books stand clear of each other at '+width);
     assert.equal(await page.locator('.desk-book-item').count(),12);assert.deepEqual(page.errors,[]);await page.close();
    }
   })(),
   (async()=>{ // A dialog keeps its styling until it is gone, and the page keeps its place.
    const page=await open(),look=root=>page.evaluate(root=>['.modal','.modal-overlay','.close','.modal button.primary'].map(s=>{const c=getComputedStyle(document.querySelector(root+' '+s));return [s,c.backgroundColor,c.borderRadius,c.color,c.fontSize].join(' ');}),root);
    await page.click('#settingsBtn');await page.waitForTimeout(600);
    assert.equal(await page.evaluate(()=>document.activeElement.classList.contains('modal')),true,'Settings opens without a keyboard');
    const before=await look('#modalRoot');await page.keyboard.press('Escape');
    assert.deepEqual(await look('.modal-exit'),before,'A closing dialog looks like the open one');
    await page.waitForFunction(()=>!document.querySelector('.modal-exit'));
    // A page arrives with a fade and a short step.
    const frames=await page.evaluate(async()=>{await PsychDeskCore.setTab('dictionary');return document.querySelector('#main').getAnimations()[0].effect.getKeyframes().map(f=>[+f.opacity,Math.abs(parseFloat(f.transform.match(/\((-?[\d.]+)/)?.[1]||0))]);});
    assert.equal(frames[0][0],0);assert.ok(Math.max(...frames.map(f=>f[1]))<=24,'No page slides out from under the sidebar');
    // Forwards comes from the right, backwards from the left; then everything is still.
    const step=tab=>page.evaluate(tab=>{PsychDeskCore.setTab(tab);return parseFloat(document.querySelector('#main').getAnimations()[0].effect.getKeyframes()[0].transform.match(/\((-?[\d.]+)/)[1])},tab);
    const moving=()=>page.evaluate(()=>document.querySelector('#main').getAnimations().length);
    await page.waitForTimeout(600);assert.ok(await step('timeline')>0,'Forward enters from the right');
    await page.waitForTimeout(600);assert.ok(await step('dictionary')<0,'Backward enters from the left');
    await page.waitForTimeout(600);assert.equal(await moving(),0);
    assert.equal(await page.evaluate(()=>{PsychDeskCore.render();return document.querySelector('#main').getAnimations().length}),0,'Saving does not replay the movement');
    await page.evaluate(()=>scrollTo({top:500,behavior:'instant'}));await page.waitForTimeout(300);
    const place=await page.evaluate(()=>{const y=scrollY;PsychDeskCore.setTab('timeline');PsychDeskCore.setTab('dictionary');return [y,scrollY]});
    assert.ok(place[0]>200&&Math.abs(place[0]-place[1])<3,'A screen keeps its scroll position: '+place);
    await page.evaluate(()=>{for(const tab of ['focus','files','timeline','dictionary'])PsychDeskCore.setTab(tab)});
    assert.match(await page.locator('#main h1').innerText(),/Dictionary/,'Fast switching ends on the last screen');
    await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(500);
    await page.evaluate(()=>PsychDeskCore.setTab('timeline'));assert.equal(await moving(),0,'Reduced motion: no movement');
    await page.emulateMedia({reducedMotion:'no-preference'});await page.waitForTimeout(200);
    // One theme at a time.
    await page.waitForTimeout(500);
    assert.equal(await page.evaluate(()=>{document.querySelector('#themeToggle').click();return document.getAnimations().filter(a=>a instanceof CSSTransition).length;}),0,'No colour lags behind a theme change');
    assert.deepEqual(page.errors,[]);await page.close();
   })(),
   (async()=>{ // The reader shows one page at a time.
    const page=await open();await page.click('a[href="./biopsychology-pinel-11e.html"]');
    let frame;for(let i=0;i<80&&!(frame=page.frames().find(f=>f!==page.mainFrame()&&f.url().includes('biopsychology')));i++)await page.waitForTimeout(100);
    await frame.waitForSelector('[data-read]');await page.waitForTimeout(1800);
    await frame.evaluate(()=>document.querySelector('[data-read]').click());await frame.waitForFunction(()=>window.SplitText&&window.CustomEase);await page.waitForTimeout(1800);
    const both=await frame.evaluate(()=>new Promise(done=>{const seen=[];let left=0;
     // The old page is gone after a moment, on a slow computer before the first picture. So its coming is noted.
     new MutationObserver(list=>{for(const {addedNodes} of list)for(const el of addedNodes)if(el.classList?.contains('silk-ghost'))left++;}).observe(document.body,{childList:true});
     document.querySelector('#nextBtn').click();const t=performance.now();(function look(){
     const ghost=document.querySelector('.silk-ghost>*'),now=document.querySelector('#viewport>*');
     if(ghost&&now)seen.push(Math.min(+getComputedStyle(ghost).opacity,+getComputedStyle(now).opacity));
     if(performance.now()-t<900)requestAnimationFrame(look);else done([left,Math.max(0,...seen)]);})();}));
    assert.equal(both[0],1,'The old page leaves with a transition');assert.ok(both[1]<.05,'Two pages are never readable at once: '+both[1]);
    assert.deepEqual(page.errors,[]);await page.close();
   })()]);
  console.log('Transitions passed');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});

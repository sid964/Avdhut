'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=(process.env.BASE_URL||'http://127.0.0.1:8765/').replace(/\/$/,'');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  for(const width of [1024,1280,1600]){
   const ctx=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
   const page=await ctx.newPage();
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   let release;const held=new Promise(done=>release=done);
   await page.route('**/SplitText.min.js*',async route=>{await held;await route.continue();});
   await page.goto(base+'/biological-psychology-14e.html',{waitUntil:'domcontentloaded',timeout:90000});
   await page.locator('.chapter-card').first().waitFor({timeout:60000});
   assert.equal(await page.locator('.chapter-card').count(),14);
   assert.equal(await page.locator('#studySidebarToggle').count(),0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   // The chapter is opened while only the first of the animation files has arrived.
   await page.waitForFunction(()=>window.gsap);assert.equal(await page.evaluate(()=>typeof window.SplitText),'undefined');
   await page.evaluate(()=>location.hash='read=bp14-m12-1');
   await page.locator('.kn li').first().waitFor();await page.locator('.classroom-topic').first().waitFor();
   await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(done)))));
   assert.deepEqual(errors,[]);release();await page.waitForFunction(()=>window.SplitText);
   assert.equal(await page.locator('.classroom-topic').count(),11);
   assert.equal(await page.locator('#studySidebar').isVisible(),width>=1040);
   const btn=page.locator('#topbar [data-open=contents]');
   await btn.click();
   if(width>=1040){
    assert.equal(await page.locator('#studySidebar').isVisible(),false);
    assert.equal(await btn.getAttribute('aria-expanded'),'false');
    await btn.click();assert.equal(await page.locator('#studySidebar').isVisible(),true);
   }else{
    assert.equal(await page.locator('#drawer').isVisible(),true);await page.keyboard.press('Escape');
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.deepEqual(errors,[]);
   if(width===1280){
    // A mark in a rewritten note stays after a reload. An old mark whose words are gone is skipped, and the page still opens.
    const KEY=await page.evaluate(()=>Object.keys(localStorage).find(k=>/"highlights"/.test(localStorage[k])));
    const open=async()=>{await page.goto(base+'/biological-psychology-14e.html?again='+Math.random()+'#read=bp14-m7-1',{waitUntil:'domcontentloaded'});await page.locator('#classroom-topic-bp14-m7-1-h07').waitFor();};
    await open();
    const quote=await page.evaluate(()=>{const p=[...document.querySelectorAll('.classroom-bullets p[data-para]')].sort((a,b)=>b.dataset.para-a.dataset.para)[0],r=document.createRange();r.selectNodeContents(p);const s=getSelection();s.removeAllRanges();s.addRange(r);document.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));return p.textContent;});
    await page.waitForFunction(()=>!document.querySelector('#selectionMenu').hidden);await page.evaluate(()=>document.querySelector('#highlightAction').click());
    await page.evaluate(k=>{const v=JSON.parse(localStorage[k]);v.highlights.push({id:'hl-old',partId:'bp14-m7-1',paragraphIndex:20036,start:0,end:20,quote:'They include the mec'});localStorage[k]=JSON.stringify(v);},KEY);
    await open();
    assert.deepEqual(await page.locator('.classroom-topic mark').allTextContents(),[quote]);
    assert.match(await page.locator('#classroom-topic-bp14-m7-1-h07').textContent(),/A cat scratches itself three to four times per second, whatever caused the itch\./);
    assert.deepEqual(errors,[]);
   }
   await ctx.close();
  }
  console.log('BIOLOGICAL_COMPANION_LAYOUT_SMOKE_OK');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

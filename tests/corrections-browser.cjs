'use strict';
// Guest-only browser regression of the public presentation, responsive
// launchers and navigation. No authenticated reads or writes.
const assert = require('node:assert/strict');
const { chromium, firefox, webkit } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const url = process.env.PSYCHDESK_URL || 'http://127.0.0.1:8765/';
const frames = page => page.evaluate(() => new Promise(resolve =>
  requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
async function verify(browser, width, name) {
  const page = await browser.newPage({viewport:{width,height:width<650?844:900},serviceWorkers:'block'});
  page.setDefaultTimeout(10000);
  await page.addInitScript(() => localStorage.setItem('psychdesk-tour-v1','done'));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  const intro = page.locator('.desk-explore-intro');
  await intro.waitFor();
  await page.waitForFunction(() => document.querySelector('.desk-explore-motion'));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  const limits=await page.evaluate(()=>{
    const section=document.querySelector('.desk-explore');
    let top=0;for(let el=section;el;el=el.offsetParent)top+=el.offsetTop;
    return {start:Math.max(0,top-innerHeight*.8),end:Math.min(top,document.documentElement.scrollHeight-innerHeight)};
  });
  const read=()=>page.evaluate(()=>({
    opacity:Number(document.querySelector('.desk-explore-light').style.opacity),
    back:document.querySelector('.desk-explore-backdrop').style.transform,
    front:document.querySelector('.desk-explore-copy').style.transform,
    top:document.querySelector('.desk-explore-intro').getBoundingClientRect().top,
    sticky:getComputedStyle(document.querySelector('.desk-explore-intro')).position
  }));
  const scroll=async y=>{await page.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),y);await frames(page);return read();};
  const zero=await scroll(0),mid=await scroll((limits.start+limits.end)/2),end=await scroll(limits.end),reverse=await scroll(0);
  assert.equal(zero.opacity,0);
  assert.ok(mid.opacity>0&&mid.opacity<end.opacity,JSON.stringify({limits,zero,mid,end}));
  assert.notEqual(mid.back,zero.back);
  assert.notEqual(mid.front,zero.front);
  assert.equal(reverse.opacity,zero.opacity);
  assert.equal(reverse.back,zero.back);
  assert.equal(reverse.front,zero.front);
  assert.equal(end.sticky,width>=900?'sticky':'relative');
  const overlaps=await page.evaluate(()=>{
    const a=document.querySelector('.desk-explore-intro').getBoundingClientRect();
    return [...document.querySelectorAll('.desk-explore-entry')].some(el=>{
      const b=el.getBoundingClientRect();
      return a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1;
    });
  });
  assert.equal(overlaps,false,'The presentation must not overlap chapter buttons');
  if(process.env.CORRECTION_SHOTS&&name==='chromium'&&[1440,390].includes(width)){
    const dir=process.env.CORRECTION_SHOTS;fs.mkdirSync(dir,{recursive:true});
    await page.screenshot({path:path.join(dir,'bookshelf-'+width+'.png')});
    await scroll(limits.end);
    await page.screenshot({path:path.join(dir,'exploration-'+width+'.png')});
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>!document.querySelector('.desk-explore-motion'));
  assert.equal((await read()).sticky,'relative');
  assert.equal((await read()).back,'');
  assert.equal((await read()).front,'');
  if(width>=900){
    const visible=await page.locator('.rail-link').evaluateAll(els=>els.filter(e=>e.offsetWidth).map(e=>e.dataset.tab));
    assert.deepEqual(visible,['today','focus','tools']);
    await page.locator('.desktop-rail [data-tab=tools]').click();
  }else await page.locator('.bottom-nav [data-tab=tools]').click();
  const launchers=page.locator('.study-tool-launcher');
  assert.equal(await launchers.count(),7);
  for(const tab of ['materials','focus','stickies','reader-fast','research','dictionary','timeline']){
    const button=page.locator('.study-tool-launcher[data-tab='+tab+']');
    await button.click();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.evaluate(()=>PsychDeskCore.setTab('tools'));
  }
  await page.locator('.study-tools-more>summary').click();
  assert.equal(await page.locator('.study-tool-launcher[data-tab=dictionary]').isVisible(),false);
  await page.locator('.study-tools-more>summary').click();
  assert.equal(await page.locator('.study-tool-launcher[data-tab=dictionary]').isVisible(),true);
  console.log(name,width,JSON.stringify({zero:zero.opacity,mid:mid.opacity,end:end.opacity,reverse:reverse.opacity,sticky:end.sticky,tools:7}));
  await page.close();
}
(async()=>{
 for(const name of process.argv.slice(2).length?process.argv.slice(2):['chromium']){
   const engine={chromium,firefox,webkit}[name],browser=await engine.launch();
   try{for(const width of [1920,1440,1024,768,390,360])await verify(browser,width,name);}
   finally{await browser.close();}
 }
})().catch(error=>{console.error(error);process.exitCode=1;});

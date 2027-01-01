/* axe-core on every current screen and on each kind of book page, dark and light.
   Needs axe-core beside playwright. Automated checks only: not a full WCAG audit. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright');
const axe=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8'),base=process.env.BASE_URL||'http://127.0.0.1:8765/';
const screens=['today','concepts','dictionary','timeline','files','reader-fast','research','stickies','focus','tools'];
const books=['social-psychology-branscombe-baron-14e','counseling-psychotherapy-corey-9e','singh-research-methods','biological-psychology-14e','psychopathology-9e','dsm5-2013','textbooks'];
(async()=>{
 const browser=await chromium.launch({args:['--disable-3d-apis']}),problems=[];let checked=0;
 const open=async(theme,width)=>{
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',serviceWorkers:'block'});
  await context.addInitScript(theme=>{localStorage.setItem('psychdesk-tour-v1','done');localStorage.setItem('psychdesk-theme',theme)},theme);
  await context.route(/gstatic|googleapis|google\.com|jsdelivr/,route=>route.abort());return context.newPage();
 };
 const check=async(page,where)=>{
  await page.evaluate(axe);checked++;
  const found=await page.evaluate(async()=>(await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice'],resultTypes:['violations']})).violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.html.slice(0,120)).join(' | ')));
  for(const item of found)problems.push(where+' '+item);
 };
 try{
  await Promise.all([['dark',1440],['light',1440],['dark',390],['light',390]].map(async([theme,width])=>{
   const page=await open(theme,width),at=' ('+theme+', '+width+'px)';
   await page.goto(base);await page.waitForFunction(()=>window.PsychDeskCore&&document.querySelector('#main h1'));
   for(const tab of screens){
    await page.evaluate(tab=>{PsychDeskCore.setTab(tab);document.querySelectorAll('#main details').forEach(item=>{item.open=true})},tab);
    await page.waitForTimeout(700);await check(page,tab+at);
   }
   await page.click('#settingsBtn');await page.waitForTimeout(400);await check(page,'settings'+at);
  }));
  await Promise.all(['dark','light'].map(async theme=>{
   const page=await open(theme,1280);
   for(const book of books){
    await page.goto(base+book+'.html');await page.waitForFunction(()=>document.body?.innerText.length>1000,null,{timeout:30000});
    await page.waitForTimeout(700);await check(page,book+' ('+theme+')');
   }
  }));
  assert.deepEqual(problems,[]);console.log('Accessibility checks passed on '+checked+' pages');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});

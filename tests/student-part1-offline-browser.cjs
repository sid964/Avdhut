'use strict';
// Open a fresh local workspace, wait for complete installation, then disconnect.
// PSYCHDESK_URL=http://127.0.0.1:8765/ node tests/student-part1-offline-browser.cjs
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.env.PSYCHDESK_URL||'http://127.0.0.1:8765/';
(async()=>{const browser=await chromium.launch({headless:true});try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await ctx.addInitScript(()=>localStorage.setItem('psychdesk-tour-v1','done'));
 await ctx.route(url=>!url.href.startsWith(base),r=>r.abort());
 const page=await ctx.newPage();await page.goto(base);
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});
 // The screens' code is saved first, then the books, in the background. Wait for the whole copy.
 await page.evaluate(async()=>{
  const wanted=['topic-index.js',...[['dsm5-assets',14],['psychopathology-assets',23],['biological-psychology-assets/comprehensive-20261122',29]].flatMap(([dir,n])=>Array.from({length:n},(_,i)=>dir+'/part-'+String(i).padStart(2,'0')+'.txt'))];
  for(const end=Date.now()+180000;Date.now()<end;await new Promise(r=>setTimeout(r,500)))if((await Promise.all(wanted.map(p=>caches.match(new URL(p,location.href).href)))).every(Boolean))return;
  throw Error('The offline copy was not finished');
 });
 await ctx.setOffline(true);await page.reload();await page.waitForFunction(()=>window.PsychDeskTopics?.search&&window.PsychDeskCore?.ready);await page.evaluate(()=>PsychDeskFeatures.load('lookup'));
 const rows=await page.evaluate(()=>[...new Map(window.PsychDeskTopicIndex.map(row=>[row[0],row])).values()]);
 assert.equal(rows.length,12);
 for(const row of rows){await page.evaluate(row=>window.PsychDeskTopics.open(...row.slice(0,3)),row);await page.frameLocator('#companionFrame').locator('.reader-title,.reader>h1').waitFor({timeout:25000});console.log('PASS offline',row[0]);}
 await ctx.close();
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});

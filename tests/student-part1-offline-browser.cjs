'use strict';
// Open a fresh local workspace, wait for complete installation, then disconnect.
// PSYCHDESK_URL=http://127.0.0.1:8765/ node tests/student-part1-offline-browser.cjs
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.env.PSYCHDESK_URL||'http://127.0.0.1:8765/';
(async()=>{const browser=await chromium.launch({headless:true});try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await ctx.addInitScript(()=>localStorage.setItem('psychdesk-tour-v1','done'));
 await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const page=await ctx.newPage();await page.goto(base);
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});
 const warm=await page.evaluate(async()=>{
  const names=await caches.keys(),cache=await caches.open(names.find(n=>n.startsWith('psychdesk-academic-workspace-v')));
  const keys=(await cache.keys()).map(r=>r.url);
  return [['dsm5-assets',14],['psychopathology-assets',23],['biological-psychology-assets/comprehensive-20261122',29]].every(([dir,n])=>Array.from({length:n},(_,i)=>new URL(dir+'/part-'+String(i).padStart(2,'0')+'.txt',location.href).href).every(url=>keys.includes(url)));
 });
 assert.ok(warm,'all reader chunks must be cached before a new worker controls the page');
 await ctx.setOffline(true);await page.reload();await page.waitForFunction(()=>window.PsychDeskTopics?.search);
 const rows=await page.evaluate(()=>[...new Map(window.PsychDeskTopicIndex.map(row=>[row[0],row])).values()]);
 assert.equal(rows.length,12);
 for(const row of rows){await page.evaluate(row=>window.PsychDeskTopics.open(...row.slice(0,3)),row);await page.frameLocator('#companionFrame').locator('.reader-title,.reader>h1').waitFor({timeout:25000});console.log('PASS offline',row[0]);}
 await ctx.close();
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});

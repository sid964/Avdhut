/* The World and the account set-up card, with stand-ins: no sign-in, no Drive request. */
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.BASE_URL||'http://127.0.0.1:8765/';
(async()=>{
 const browser=await chromium.launch();
 try{
  const context=await browser.newContext(),page=await context.newPage();
  await context.addInitScript(()=>localStorage.setItem('psychdesk-tour-v1','done'));
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  // Screens other than the first are saved in the background, just after the first visit.
  await page.evaluate(async()=>{for(const end=Date.now()+60000;Date.now()<end;await new Promise(r=>setTimeout(r,300)))if((await Promise.all(['world/index.html','world/world.js','world/world-ui.js','world/world.css'].map(p=>caches.match(new URL(p,location.href).href)))).every(Boolean))return;throw Error('The World was not saved for offline use');});
  await context.setOffline(true);
  await page.goto(base+'world/index.html',{waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('.world-places [data-visit]').count(),6);
  assert.equal(await page.locator('#main').count(),0,'Offline, the World must not contain the app itself');
  await page.locator('.world-places [data-visit="notes"]').click();
  await page.waitForFunction(()=>!!window.PsychDeskCore&&document.querySelector('#main')?.dataset.studyLayout==='files');
  await context.setOffline(false);await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.PsychDeskCore);
  await context.close();
  const setup=await browser.newPage();
  await setup.addInitScript(()=>localStorage.setItem('psychdesk-tour-v1','done'));
  await setup.route('**/firebase-sync.js*',route=>route.fulfill({contentType:'application/javascript',body:''}));
  await setup.goto(base,{waitUntil:'domcontentloaded'});
  await setup.waitForFunction(()=>window.PsychDeskSetup&&window.PsychDeskCloud);
  await setup.evaluate(()=>{
   window.__driveChecks=0;
   window.PsychDeskFirebase={getConnectionStatus:()=>({signedIn:true,uid:'isolated',email:'student@example.test',synced:true})};
   window.PsychDeskCloud.isConnected=()=>true;
   window.PsychDeskCloud.verifyDriveConnection=async()=>{
    await Promise.resolve();window.__driveChecks++;
    if(window.__driveChecks>4)throw Error('Repeated verification regression');
    window.dispatchEvent(new Event('psychdesk:drive-connected'));
    return {email:'student@example.test'};
   };
   window.PsychDeskSetup.start();
  });
  await setup.waitForFunction(()=>/ready to study/i.test(document.getElementById('setup-title')?.textContent||''));
  assert.equal(await setup.evaluate(()=>window.__driveChecks),1,'Drive is checked once');
  console.log('World and set-up passed');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});

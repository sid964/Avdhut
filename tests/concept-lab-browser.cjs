/* Concept Lab: opens, lists every concept, runs each experiment, returns with Back, and links to the notes.
   Usage: python3 -m http.server 8765, then node tests/concept-lab-browser.cjs */
const {chromium}=require('playwright'),assert=require('node:assert');
(async()=>{const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
for(const width of (process.env.WIDTHS||'1440,390').split(',').map(Number)){
 const context=await browser.newContext({viewport:{width,height:width<700?844:900},serviceWorkers:'block'});await context.addInitScript(()=>localStorage.setItem('psychdesk-tour-v1','done'));
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.URL||'http://127.0.0.1:8765/');await page.click('[data-tab=concepts]:visible');await page.waitForSelector('.clab-card');
 assert.match(await page.textContent('.clab-count'),/of 1,977 concepts/);
 await page.fill('.clab-hero [data-query]','memory');assert(await page.locator('.clab-found button').count()>1,'the first search box lists matches');
 await page.fill('#clabSearch','transference');assert(await page.locator('.clab-card').count()>0);
 const spill=()=>page.evaluate(()=>[...document.querySelectorAll('.clab *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1&&!e.closest('.clab-arc')&&!e.closest('svg')).length);
 assert.equal(await spill(),0,'home overflows at '+width);
 for(let i=0;i<10;i++){await page.evaluate(i=>PsychDeskConcepts.openLab(i),i);await page.waitForSelector('.clab-lesson');const act=page.locator('.clab-actions button').first();if(await act.count())await act.click();
  const range=page.locator('.clab-panel input').first();if(await range.count()){const before=await page.textContent('.clab-panel dl');await range.focus();for(let k=0;k<6;k++)await range.press('ArrowRight');assert.notEqual(await page.textContent('.clab-panel dl'),before,'experiment '+i+' ignores its control');}
  assert.equal(await spill(),0,'experiment '+i+' overflows at '+width);assert(await page.textContent('.clab-lead'));await page.goBack();await page.waitForSelector('.clab-story');}
 await page.evaluate(()=>PsychDeskConcepts.open(4,60));await page.waitForSelector('.clab-lesson');await page.click('[data-point="1"]');assert.match(await page.textContent('.clab-say'),/reality principle/);
  // The model arrives with a labelled line to each key point, or as a picture where 3D is not possible.
  await page.waitForSelector('.clab-bay.is-ready,.clab-flat',{timeout:60000});assert.equal(await page.locator('.clab-leads g').count(),await page.locator('.clab-pick button').count());
 await page.click('.clab-source');await page.waitForFunction(()=>location.hash.includes('corey9-ch04-m01'));
 assert.deepEqual(errors,[]);console.log(width,'ok');await context.close();}
await browser.close();})().catch(e=>{console.error(e);process.exit(1);});

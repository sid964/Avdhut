/* Concept Lab: opens, lists every concept, runs each experiment, returns with Back, and links to the notes.
   Usage: python3 -m http.server 8765, then node tests/concept-lab-browser.cjs */
const {chromium}=require('playwright'),assert=require('node:assert');
(async()=>{const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
for(const width of (process.env.WIDTHS||'1440,390').split(',').map(Number)){
 const context=await browser.newContext({viewport:{width,height:width<700?844:900},serviceWorkers:'block'});await context.addInitScript(()=>localStorage.setItem('psychdesk-tour-v1','done'));
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.BASE_URL||'http://127.0.0.1:8765/');await page.click('[data-tab=concepts]:visible');await page.waitForSelector('.clab-card');
 const y=()=>page.evaluate(()=>Math.round(scrollY)),settle=ms=>page.waitForTimeout(ms);
 // The memory game moves on by at most 0.05 s with each picture, so where pictures are slow it takes longer by the clock.
 // It needs about 5 seconds of its own time and gets 10.
 const asked=()=>page.waitForFunction(()=>{const now=performance.now(),own=window.ownTime||={last:now,ms:0};own.ms+=Math.min(50,now-own.last);own.last=now;
  if(/number keys/.test(document.querySelector('.clab-say').textContent))return true;if(own.ms>10000)throw new Error('The memory game never asks for the digits');return false;},null,{timeout:120000});
 // The slider shows the same value for six frames in a row, so nothing is moving it.
 const still=()=>page.evaluate(()=>new Promise(done=>{let last,same=0;const look=()=>{const v=document.querySelector('.clab-panel input')?.value;same=v===last?same+1:0;last=v;same>5?done():requestAnimationFrame(look);};look();}));
 assert.match(await page.textContent('.clab-count'),/448 concepts in 14 chapters/);assert.match(await page.textContent('.clab-hero'),new RegExp(require('../concepts/index.json').reduce((n,b)=>n+b.concepts.length,0).toLocaleString('en-US')+' concepts'));
 // Nothing holds the page still: the experiments follow straight after the first screen.
 assert(await page.evaluate(()=>{const s=document.querySelector('.clab-story'),l=document.querySelector('.clab-labs');return l.getBoundingClientRect().top-s.getBoundingClientRect().bottom<2&&s.offsetHeight<=Math.max(innerWidth<700?1500:0,innerHeight);}),'the first screen is no taller than the window');
 if(width>=900){await page.mouse.move(900,400);await page.mouse.wheel(0,300);await page.waitForFunction(()=>Math.round(scrollY)>=300,null,{timeout:10000}).catch(()=>{});await settle(300);assert.equal(await y(),300,'the wheel scrolls over the model');}
 for(const part of ['check','labs','catalogue']){await page.click('.clab-nav [data-jump='+part+']');await page.waitForFunction(p=>{const t=document.querySelector('[data-part='+p+']').getBoundingClientRect().top;return Math.abs(t)<90||scrollY+innerHeight>=document.documentElement.scrollHeight-2;},part);}
 // Chapters open, and a visit to a concept comes back to the same place.
 await page.click('[data-book="3"]');await page.locator('.clab-shelf details').nth(5).locator('summary').click();const card=page.locator('.clab-shelf details').nth(5).locator('.clab-card').nth(3);await card.scrollIntoViewIfNeeded();await settle(300);const was=await y();await card.click();await page.waitForSelector('.clab-lesson');assert.equal(await y(),0);
 await page.reload();await page.waitForSelector('.clab-lesson',{timeout:60000});await page.goBack();await page.waitForSelector('.clab-story');await page.click('[data-tab=concepts]:visible');await page.waitForSelector('.clab-card');
 await page.click('[data-book="3"]');const again=page.locator('.clab-shelf .clab-card').first();await again.scrollIntoViewIfNeeded();await settle(300);await page.evaluate(()=>addEventListener('click',()=>{window.clickedAt=Math.round(document.querySelector('.clab-shelf .clab-card').getBoundingClientRect().top);},{capture:true,once:true}));await again.click();const at=await page.evaluate(()=>clickedAt);await page.waitForSelector('.clab-lesson');
 if(await page.locator('.clab-next [data-open]').count()){await page.locator('.clab-next [data-open]').first().click();await settle(300);}
 await page.click('[data-home]');await page.waitForSelector('.clab-story');await settle(300);const back=await page.evaluate(()=>Math.round(document.querySelector('.clab-shelf .clab-card').getBoundingClientRect().top));assert(Math.abs(back-at)<3,'the card was at '+at+' and is now at '+back);assert(was>0);
 await page.evaluate(()=>scrollTo(0,0));assert.match(await page.textContent('#clabSearchStatus'),new RegExp(require('../concepts/index.json').reduce((n,b)=>n+b.concepts.length,0).toLocaleString('en-US')+' concepts across 12 books'));
 await page.fill('#clabSearch','ocd');assert.match(await page.textContent('#clabSearchResults'),/OCD|Obsessive.compulsive/i);
 await page.fill('#clabSearch','memory');assert.equal(await page.locator('#clabSearchResults button').count(),24);
 await page.click('[data-search-more]');assert.equal(await page.locator('#clabSearchResults button').count(),48);
 await page.fill('#clabSearch','transference');assert(await page.locator('#clabSearchResults .clab-card').count()>0);
 await page.locator('[data-search-book]').selectOption('4');assert(await page.locator('#clabSearchResults .clab-card').count()>0);
 await page.locator('#clabSearch').focus();await page.keyboard.press('ArrowDown');assert(await page.locator('#clabSearchResults button').first().evaluate(e=>e===document.activeElement));
 await page.keyboard.press('Enter');await page.waitForSelector('.clab-lesson');await page.click('[data-home]');await page.waitForSelector('#clabSearch');
 assert.equal(await page.inputValue('#clabSearch'),'transference');assert.equal(await page.inputValue('[data-search-book]'),'4');
 await page.click('[data-clear-search]');assert.equal(await page.inputValue('#clabSearch'),'');
 await page.click('[data-book="0"]');assert.match(await page.textContent('.clab-count'),/448 concepts in 14 chapters/);
 await page.click('[data-start-practice]');await page.waitForSelector('[data-practice-setup]');
 const spill=()=>page.evaluate(()=>[...document.querySelectorAll('.clab *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1&&!e.closest('svg')).length);
 assert.equal(await spill(),0,'home overflows at '+width);
 for(let i=0;i<10;i++){await page.evaluate(i=>PsychDeskConcepts.openLab(i),i);await page.waitForSelector('.clab-bay');const act=page.locator('.clab-actions button').first();if(await act.count())await act.click();
  // A hand on the slider ends what the button started: the slider stays where it is put. Only then are two readings compared.
  const range=page.locator('.clab-panel input').first();if(await range.count()){await range.press('End');const top=await range.inputValue();await still();assert.equal(await range.inputValue(),top,'experiment '+i+' takes its slider back');
   const before=await page.textContent('.clab-panel dl');await range.press('Home');assert.notEqual(await page.textContent('.clab-panel dl'),before,'experiment '+i+' ignores its control');}
  assert.equal(await spill(),0,'experiment '+i+' overflows at '+width);assert(await page.textContent('.clab-lead'));await page.goBack();await page.waitForSelector('.clab-story');}
 // The number keys answer the memory game.
 await page.evaluate(()=>PsychDeskConcepts.openLab(2));await page.waitForSelector('.clab-keys');await page.click('[data-act=hold]');await asked();for(let k=0;k<4;k++)await page.keyboard.press('5');await page.waitForFunction(()=>/It was|Correct/.test(document.querySelector('.clab-panel dl').textContent));
 // Every concept opens with its own models, and they are drawn, not replaced by flat pictures.
 for(const [b,n] of [[0,0],[1,25],[2,216],[3,85],[4,59]]){await page.evaluate(([b,n])=>PsychDeskConcepts.open(b,n),[b,n]);await page.waitForSelector('.is-model .clab-model');assert((await page.textContent('.is-model figcaption')).length>10);await page.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('.mesh')));await settle(900);assert.equal(await page.locator('.clab-flat').count(),0,b+':'+n+' has no 3D');assert.equal(await spill(),0);}
 // Below them, a region of the brain is named, and a figure of the book or a drawing is shown.
 await page.evaluate(()=>PsychDeskConcepts.open(0,57));await page.waitForSelector('.is-model');assert.match(await page.textContent('.is-model figcaption'),/thalamus/);
 await page.evaluate(()=>PsychDeskConcepts.open(0,12));await page.waitForFunction(()=>document.querySelector('.is-print img')?.naturalWidth>100);
 await page.evaluate(()=>PsychDeskConcepts.open(4,60));await page.waitForFunction(()=>document.querySelector('.is-drawn img')?.naturalWidth>100);assert(await page.locator('.clab-points li').count()>0);assert.equal(await spill(),0,'a concept overflows at '+width);
 await page.click('.clab-source');await page.waitForFunction(()=>location.hash.includes('corey9-ch04-m01'));
 assert.deepEqual(errors,[]);console.log(width,'ok');await context.close();}
await browser.close();})().catch(e=>{console.error(e);process.exit(1);});

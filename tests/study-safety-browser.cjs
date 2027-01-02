/* Writing, cards and the first screen when things go wrong: full storage, slow Google hosts, no internet.
   Guest profile and synthetic data only. Serve on 127.0.0.1:8765, then node tests/study-safety-browser.cjs */
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.BASE_URL||'http://127.0.0.1:8765/';
const optional=/gstatic|googleapis|google\.com|wikipedia/;
const sizes={phone:{width:390,height:844},desktop:{width:1440,height:900}};
async function visit(browser,size,{tour=false,answer=route=>route.abort()}={}){
 const context=await browser.newContext({viewport:sizes[size],serviceWorkers:'block',reducedMotion:'reduce',acceptDownloads:true});
 const outside=[];await context.route(optional,route=>{outside.push(route.request().url());return answer(route);});
 if(!tour)await context.addInitScript(()=>localStorage.setItem('psychdesk-tour-v1','done'));
 const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
 return {context,page,errors,outside,go:async()=>{await page.goto(base,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.PsychDeskCore?.ready);await page.evaluate(()=>PsychDeskFeatures.load('concepts'));}};
}
// Storage fails as a full disk does. 'main' leaves room for the small recovery draft only.
const fill=(page,mode)=>page.evaluate(mode=>{
 const real=window.__set||=Storage.prototype.setItem;
 Storage.prototype.setItem=mode?function(key,value){if(mode==='all'||/^psychdesk-(v1|line)/.test(key))throw new DOMException('full','QuotaExceededError');return real.call(this,key,value);}:real;
},mode);
const notes=page=>page.evaluate(()=>PsychDeskCore.getData().notes.map(n=>n.body));
const newNote=async(page,text)=>{await page.evaluate(()=>PsychDeskCloud.noteEditor());await page.fill('#notebookBody',text);};
const open=page=>page.locator('#noteForm').isVisible();

async function writing(browser){
 const {context,page,errors,go}=await visit(browser,'desktop');await go();
 let answer=false;page.on('dialog',dialog=>answer?dialog.accept():dialog.dismiss());
 // 1. Nothing can be stored: no way of closing takes the words away, and nothing claims a draft exists.
 await fill(page,'all');await newNote(page,'Encoding specificity');
 for(const [name,close] of [['Escape',()=>page.keyboard.press('Escape')],['close button',()=>page.click('#modalRoot .close')],['backdrop',()=>page.mouse.click(5,5)],['another caller',()=>page.evaluate(()=>PsychDeskCore.closeModal())]]){
  await close();assert.ok(await open(page),name+' keeps the editor');assert.equal(await page.inputValue('#notebookBody'),'Encoding specificity',name);
 }
 const said=()=>page.innerText('#noteForm');
 assert.doesNotMatch(await said(),/Draft kept|Draft protected/);assert.match(await page.innerText('#noteRescueText'),/could not save the note or a recovery draft/);
 // Leaving the page asks first.
 assert.equal(await page.evaluate(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented;}),true);
 // Copy and download carry the whole text.
 await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__copied=text;}}}));
 await page.click('[data-rescue=copy]');assert.equal(await page.evaluate(()=>window.__copied),'Encoding specificity');
 const [file]=await Promise.all([page.waitForEvent('download'),page.click('[data-rescue=download]')]);
 assert.match(file.suggestedFilename(),/\.txt$/);assert.equal(require('node:fs').readFileSync(await file.path(),'utf8'),'Encoding specificity');
 // A dialog that replaces the editor hands it back afterwards, words included.
 await page.evaluate(()=>PsychDeskCore.settings());assert.equal(await open(page),false);
 await page.keyboard.press('Escape');assert.ok(await open(page),'the editor returns');assert.equal(await page.inputValue('#notebookBody'),'Encoding specificity');
 // Discarding is a choice, and is asked about.
 await page.click('[data-rescue=leave]');assert.ok(await open(page),'declining keeps the editor');
 // Retry fails honestly, then works.
 await page.click('[data-rescue=retry]');assert.deepEqual(await notes(page),[]);
 await fill(page,'');await page.click('[data-rescue=retry]');assert.deepEqual(await notes(page),['Encoding specificity']);
 assert.equal(await page.locator('#noteRescue').isVisible(),false);
 assert.equal(await page.evaluate(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented;}),false);
 await page.keyboard.press('Escape');assert.equal(await open(page),false);assert.deepEqual(await notes(page),['Encoding specificity'],'closing does not save it twice');
 // 2. Only the draft fits: say so once, then let the editor close. The draft survives a reload.
 await fill(page,'main');await newNote(page,'State-dependent memory');
 await page.keyboard.press('Escape');assert.ok(await open(page));assert.match(await page.innerText('#noteRescueText'),/Draft kept for recovery/);
 assert.match(await page.evaluate(()=>Object.entries(localStorage).find(([k])=>k.endsWith(':draft:new'))[1]),/State-dependent memory/,'the draft is really there');
 await page.keyboard.press('Escape');assert.equal(await open(page),false);
 await go();await page.evaluate(()=>PsychDeskCloud.noteEditor());assert.equal(await page.inputValue('#notebookBody'),'State-dependent memory');
 await page.click('#noteForm [type=submit]');assert.deepEqual((await notes(page)).sort(),['Encoding specificity','State-dependent memory']);
 // 3. An account change must close the editor. The words are kept for this visit.
 await fill(page,'all');await newNote(page,'Levels of processing');
 await page.evaluate(()=>PsychDeskCore.closeModal({force:true}));assert.equal(await open(page),false);
 await page.evaluate(()=>PsychDeskCloud.noteEditor());assert.equal(await page.inputValue('#notebookBody'),'Levels of processing');
 answer=true;await page.click('[data-rescue=leave]').catch(async()=>{await page.keyboard.press('Escape');await page.click('[data-rescue=leave]');});
 assert.equal(await open(page),false,'a confirmed discard closes');
 assert.deepEqual(errors,[]);await context.close();
}

async function firstScreen(browser,size){
 // The optional hosts never answer. Hold back the app's own scripts too, to see the first paint.
 let hold=true;const waiting=[];
 const {context,page,errors,outside}=await visit(browser,size,{tour:true,answer:()=>{}});
 await context.route(url=>url.href.startsWith(base)&&/\.js$/.test(url.pathname)&&!url.pathname.endsWith('/theme.js'),route=>{if(hold)waiting.push(route);else route.continue();});
 await page.goto(base,{waitUntil:'commit'});await page.locator('#main h1',{hasText:'Bookshelf'}).waitFor();
 assert.equal(await page.evaluate(()=>Boolean(window.PsychDeskCore)),false);
 assert.equal(await page.evaluate(()=>new Set([...document.querySelectorAll('#main a.desk-book-read')].map(a=>a.getAttribute('href'))).size),12,'twelve books before any script');
 hold=false;waiting.forEach(route=>route.continue());
 await page.waitForFunction(()=>window.PsychDeskCore?.ready&&!document.querySelector('[data-first-paint]'));
 assert.ok(outside.some(url=>/firebase/.test(url)));assert.ok(!outside.some(url=>/gsi/.test(url)),'Google consent waits until Drive is wanted');
 await page.click('#accountBtn');assert.match(await page.innerText('#modalRoot'),/works without an account/);await page.keyboard.press('Escape');
 // The welcome card covers no control and is easy to put away.
 const card=page.locator('#psychdeskTourInvite');await card.waitFor();
 const covered=await page.evaluate(()=>[...document.querySelectorAll('.topbar button,.bottom-nav button,.desktop-rail button,.desktop-bookshelf button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('#psychdeskTourInvite');}).length);
 assert.equal(covered,0);
 const box=await card.locator('[data-tour-invite=dismiss]').boundingBox();assert.ok(box.width>=44&&box.height>=44,JSON.stringify(box));
 await card.locator('[data-tour-invite=dismiss]').click();assert.equal(await card.count(),0);
 assert.deepEqual(errors,[]);await context.close();
}

async function cardsAndDictionary(browser){
 const {context,page,errors,outside,go}=await visit(browser,'phone');await go();
 await page.evaluate(()=>PsychDeskCore.setTab('dictionary'));
 // Typing stays here. The notice stands beside the field before anything is typed.
 assert.match(await page.innerText('#psySearchPrivacy'),/stays on this device/);
 await page.fill('#psyDictionaryQuery','negative reinforcement');await page.waitForTimeout(900);
 assert.ok(await page.locator('#psyDictionaryResults .psy-entry').count()>0,'local search needs no internet');
 assert.equal(outside.filter(url=>/wikipedia/.test(url)).length,0,'typing sends nothing');
 await page.click('#psyOnlineSearch');await page.locator('#psyOnlineRetry').waitFor();
 assert.equal(outside.filter(url=>/wikipedia/.test(url)).length,1,'the button sends one request');
 // The import button is in its fold, works, and the fold stays open through a redraw.
 assert.equal(await page.locator('#psyPackImportBtn').isVisible(),false);await page.click('#psyOwnGlossary>summary');
 for(const [name,mimeType,text] of [['a.csv','text/csv','term,definition\nZeta csvterm,A definition long enough to keep.'],['b.jsonl','application/x-ndjson','{"term":"Zeta jsonlterm","definition":"A definition long enough to keep."}'],['c.ndjson','application/x-ndjson','{"term":"Zeta ndjsonterm","definition":"A definition long enough to keep."}']]){
  const before=await page.evaluate(()=>PsychDeskDictionaryPacks.count());
  const [picker]=await Promise.all([page.waitForEvent('filechooser'),page.click('#psyPackImportBtn')]);await picker.setFiles({name,mimeType,buffer:Buffer.from(text)});
  await page.waitForFunction(async n=>await PsychDeskDictionaryPacks.count()===n,before+1);
 }
 await page.click('[data-psy=category][data-value=Learning]');await page.locator('#psyPackImportBtn').waitFor();
 await page.click('[data-psy=category][data-value=All]');
 // A built-in term and an imported one become cards.
 await page.fill('#psyDictionaryQuery','negative reinforcement');await page.locator('#psyDictionaryResults [data-psy=selectTerm]').first().click();
 await page.click('[data-psy=cardTerm]');await page.fill('#psyDictionaryQuery','zeta csv');await page.locator('[data-pack-id]').first().click();await page.click('[data-pack-action=flash]');
 const cards=()=>page.evaluate(()=>PsychDeskCore.getData().cards);
 await page.waitForFunction(()=>PsychDeskCore.getData().cards.length===2);
 // They are still there after a reload, and Concept Lab leads to the review.
 await go();assert.equal((await cards()).length,2);
 await page.click('.bottom-nav [data-tab=concepts]');await page.locator('.clab-mine').waitFor();assert.match(await page.innerText('.clab-mine'),/2 cards saved, 2 ready to review/);
 await page.click('.clab-mine [data-action=reviewCards]');assert.match(await page.innerText('#main h1'),/My cards/);assert.match(page.url(),/#pd-cards$/);
 assert.equal(await page.evaluate(()=>document.activeElement.dataset.action),'flip');
 await page.click('[data-action=flip]');await page.click('[data-rating=good]');
 const today=await page.evaluate(()=>PsychDeskCore.today()),after=await cards();
 assert.equal(after.filter(card=>card.due>today&&card.reps===1&&card.interval===2).length,1,"Good on a new card: in two days (Hard is tomorrow)");assert.equal(await page.evaluate(()=>PsychDeskCore.getData().reviews.length),1);
 // The schedule and the address survive a reload.
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.PsychDeskCore?.ready&&/My cards/.test(document.querySelector('#main h1')?.textContent));
 assert.deepEqual(await cards(),after);assert.equal(await page.evaluate(()=>PsychDeskCore.dueCards().length),1);
 await page.click('.bottom-nav [data-tab=tools]');assert.match(await page.innerText('#main [data-tab=cards]'),/1 card is ready to review/);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.deepEqual(errors,[]);await context.close();
}
(async()=>{
 const browser=await chromium.launch({args:['--disable-3d-apis']});
 try{
  await writing(browser);console.log('Writing survives full storage');
  await firstScreen(browser,'phone');await firstScreen(browser,'desktop');console.log('Bookshelf appears while optional hosts are pending');
  await cardsAndDictionary(browser);console.log('Dictionary stays private, imports, and its cards can be reviewed');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});

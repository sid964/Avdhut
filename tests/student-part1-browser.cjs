'use strict';
// Run against a local HTTP server only. No Google account, external network, or user data.
// PSYCHDESK_URL=http://127.0.0.1:8765/ node tests/student-part1-browser.cjs
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.PSYCHDESK_URL||'http://127.0.0.1:8765/';
const sizes=[[1280,800],[390,844]];
const books=['abnormal-psychology-butcher','social-psychology-branscombe-baron-14e','cognitive-psychology-sternberg-6e','biopsychology-pinel-11e','psychology-ciccarelli-5e','icd-11-cddr','short-textbook-psychiatry-ahuja-7e','biological-psychology-14e','psychopathology-9e','dsm5-2013','singh-research-methods','counseling-psychotherapy-corey-9e'];
const errors=[];
async function setup(browser,width,height){
 const ctx=await browser.newContext({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'});
 await ctx.addInitScript(theme=>{localStorage.setItem('psychdesk-tour-v1','done');localStorage.setItem('psychdesk-amoled-v2-seen','1');localStorage.setItem('psychdesk-theme',theme);},width===390?'light':'dark');
 await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 return ctx;
}
async function ready(page,id){
 const f=page.frameLocator('#companionFrame');
 await f.locator('.reader-title,.reader>h1').waitFor({timeout:20000});
 await page.waitForFunction(()=>document.querySelector('#companionWorkspace.has-reader-bar:not(.is-opening)'));
 const frame=page.frames().find(f=>new URL(f.url()).pathname.endsWith(id+'.html'));
 await frame.waitForFunction(()=>typeof window.PsychDeskCompanion==='undefined'&&!!window.PsychDeskPlace);
 await page.waitForTimeout(1050);
 return {f,frame};
}
async function reader(browser,id,width,height){
 const ctx=await setup(browser,width,height),page=await ctx.newPage(),problems=[];
 page.on('pageerror',e=>problems.push(e.message));
 try{
  await page.goto(base);await page.waitForFunction(()=>window.PsychDeskTopics&&window.PsychDeskCompanion&&window.PsychDeskCore?.ready);await page.evaluate(()=>PsychDeskFeatures.load('lookup'));
  const target=await page.evaluate(id=>{
   const list=window.PsychDeskTopicIndex.filter(r=>r[0]===id),part=list[0][1],row=list.find((r,i)=>i>0&&r[1]===part&&r[2])||list[0];
   return {part:row[1],topic:row[2],link:window.PsychDeskTopics.href(...row.slice(0,3))};
  },id);
  await page.goto(base+target.link);let {frame,f}=await ready(page,id);
  if(id!=='dsm5-2013')await frame.waitForFunction(topic=>{const n=document.getElementById('classroom-topic-'+topic)||document.getElementById(topic);return n&&Math.abs(n.getBoundingClientRect().top-95)<180;},target.topic,{timeout:6000});
  const exact=await frame.evaluate(topic=>{
   const n=document.getElementById('classroom-topic-'+topic)||document.getElementById(topic)||document.getElementById('guide-copy');
   return n?.getBoundingClientRect().top;
  },target.topic);
  assert.ok(exact!==undefined&&Math.abs(exact-95)<180||id==='dsm5-2013',id+' exact topic '+exact);
  await page.mouse.move(width/2,height*.65);await page.mouse.wheel(0,420);await page.waitForTimeout(350);
  const saved=()=>frame.evaluate(()=>{const p=typeof currentPart==='undefined'?current:currentPart;PsychDeskPlace.flush();const at=state.places?.[p.id];const el=at?.topic&&PsychDeskPlace.find(at.topic); // Where the topic is on the screen: what the reader sees, whatever stands above it.
   return {y:el?Math.round(el.getBoundingClientRect().top):scrollY,scrolled:scrollY,key:KEY,anchor:at?{topic:at.topic,into:Math.round(at.into*50)/50}:null,part:p.id};});
  const original=await saved();assert.ok(original.anchor&&original.scrolled>0,id+' saved reading anchor');
  async function check(label){const state=await saved();assert.deepEqual(state.anchor,original.anchor,id+' '+label+' changed saved anchor');assert.equal(state.part,original.part);assert.ok(Math.abs(state.y-original.y)<=12,id+' '+label+' moved '+original.y+' → '+state.y);}
  for(let i=0;i<3;i++){await page.reload();({frame,f}=await ready(page,id));await check('reload '+(i+1));}
  await f.locator('.pd-back').click();await page.locator('.desk-continue').waitFor({timeout:8000});await page.locator('.desk-continue').click();({frame,f}=await ready(page,id));await check('Continue reading');
  await page.evaluate(()=>window.PsychDeskCore.setTab('dictionary'));await page.locator('#psyDictionaryQuery').waitFor();await page.goBack();({frame,f}=await ready(page,id));await check('browser back');
  const url=page.url();await page.close();const reopened=await ctx.newPage();await reopened.goto(url);({frame,f}=await ready(reopened,id));await check('closed tab');
  await f.locator('.pd-modes [data-pd-mode=revise]').click();await reopened.waitForTimeout(100);
  const revision=await frame.evaluate(()=>{const selectors='#coreyRevision>h3,.revision-panel>h3,.pd-revision li,.classroom-topic>summary,.reader article .point';return [...document.querySelectorAll(selectors)].filter(e=>e.getClientRects().length).map(e=>e.getBoundingClientRect().top).sort((a,b)=>a-b)[0]});
  assert.ok(revision<height/3,id+' first revision item is at '+revision);
  await f.locator('.pd-modes [data-pd-mode=recall]').click();await reopened.waitForTimeout(100);
  const practice=await frame.evaluate(()=>({top:[...document.querySelectorAll('.self-check-item,details.q')].find(e=>e.getClientRects().length)?.getBoundingClientRect().top,overflow:document.documentElement.scrollWidth-innerWidth,mode:document.querySelector('.pd-modes [data-pd-mode=recall]').getAttribute('aria-pressed')}));
  assert.equal(practice.mode,'true');assert.ok(practice.top<height/3,id+' recall is at '+practice.top);assert.ok(practice.overflow<=1);
  assert.ok(await f.locator('.pd-add-chapter:visible').count(),id+' chapter question action');
  if(width===390){await f.locator('.pd-more').click();for(const word of ['Bookmark','Notes','Text','Tools','Focus'])assert.ok(await f.locator('.pd-options button',{hasText:word}).count());await f.locator('.pd-options button',{hasText:'Close'}).click();}
  assert.deepEqual(problems,[]);console.log('PASS',id,width+'x'+height,Math.round(practice.top));await reopened.close();
 }finally{await ctx.close();}
}
async function appFlows(browser,width,height){
 const ctx=await setup(browser,width,height),page=await ctx.newPage(),problems=[];page.on('pageerror',e=>problems.push(e.message));
 try{
  await page.goto(base);await page.waitForFunction(()=>window.PsychDeskTopics?.search);
  await page.evaluate(()=>window.PsychDeskCore.setTab('dictionary'));
  await page.locator('#psyDictionaryQuery').fill('memory');
  const rows=page.locator('#psyDictionaryResults>button');await rows.nth(1).waitFor();await rows.nth(1).evaluate(b=>window.testRow=b);await rows.nth(1).click();
  assert.ok(await rows.nth(1).evaluate(b=>b===window.testRow));
  if(width<=1100)assert.equal(await rows.nth(1).evaluate(b=>b.nextElementSibling.id),'psyDefinitionDetail');
  if(width<=1100)assert.ok(await page.locator('#psyDefinitionDetail .psy-definition').evaluate(e=>{const r=e.getBoundingClientRect(),list=e.closest('#psyDictionaryResults').getBoundingClientRect();return r.top>=list.top&&r.top<Math.min(list.bottom,innerHeight); }));
  const related=page.locator('#psyDefinitionDetail .psy-related button').first();
  if(await related.count()){await related.click();assert.ok(await rows.nth(1).evaluate(b=>b===window.testRow));}
  await page.evaluate(()=>window.PsychDeskCore.setTab('timeline'));await page.locator('#psyTimelineEvents button[data-id]').nth(1).click();
  if(width<=1100)assert.equal(await page.locator('#psyTimelineEvents button[data-id]').nth(1).evaluate(b=>b.nextElementSibling.id),'psyEventDetail');
  await page.evaluate(()=>{const api=window.PsychDeskCore;api.commitChange(d=>{for(let i=1;i<=3;i++)d.cards.push({id:'test-'+i,question:'Test '+i,answer:'Answer '+i,due:api.today(),subjectId:'',interval:0,reps:0})});api.setTab('cards');});
  await page.locator('[data-action=beginReview]').click();const d=page.locator('#reviewRoom[open]');
  const question=()=>d.locator('h1').textContent();
  assert.equal(await question(),'Test 1');await page.keyboard.press('Space');await page.keyboard.press('1');
  assert.equal(await question(),'Test 2');await page.keyboard.press('Space');await page.keyboard.press('1');
  assert.equal(await question(),'Test 3');await page.keyboard.press('Space');await page.keyboard.press('3');
  assert.equal(await question(),'Test 1');await d.locator('[data-action=undoRating]').click();assert.equal(await question(),'Test 3');
  await page.keyboard.press('3');assert.equal(await question(),'Test 1');
  // Seed a legacy running timer to exercise expiry/reload across two real tabs.
  await page.evaluate(()=>{const api=window.PsychDeskCore;api.setTab('focus');localStorage.setItem('psychdesk-timer-v2:'+api.getStorageKey(),JSON.stringify({duration:15,remaining:2,startedTotal:900,endsAt:Date.now()+1800,running:true,subjectId:'',runId:'focus-browser-test'}));});
  const second=await ctx.newPage();await Promise.all([page.reload(),second.goto(base)]);await page.waitForFunction(()=>window.PsychDeskCore?.getData().sessions.some(s=>s.id==='focus-browser-test'));await second.waitForFunction(()=>window.PsychDeskCore?.getData().sessions.some(s=>s.id==='focus-browser-test'));
  assert.equal(await page.evaluate(()=>window.PsychDeskCore.getData().sessions.filter(s=>s.id==='focus-browser-test').length),1);
  await page.locator('#focusUndo button',{hasText:'Undo'}).click();await second.waitForFunction(()=>!window.PsychDeskCore.getData().sessions.some(s=>s.id==='focus-browser-test'));
  await page.reload();assert.equal(await page.evaluate(()=>window.PsychDeskCore.getData().sessions.filter(s=>s.id==='focus-browser-test').length),0);
  assert.deepEqual(problems,[]);
  console.log('PASS dictionary, timeline, review queue, timer and undo',width+'x'+height);
 }finally{await ctx.close();}
}
(async()=>{const browser=await chromium.launch({headless:true});try{
 const jobs=process.env.FLOWS?[]:sizes.flatMap(([w,h])=>books.filter(id=>!process.env.BOOK||id===process.env.BOOK).map(id=>()=>reader(browser,id,w,h)));
 if(!process.env.BOOK)jobs.push(...sizes.map(([w,h])=>()=>appFlows(browser,w,h)));
 let cursor=0;await Promise.all(Array.from({length:3},async()=>{while(cursor<jobs.length){try{await jobs[cursor++]();}catch(e){errors.push(e.message);console.error('FAIL',e.message);}}}));
 if(errors.length)throw Error(errors.length+' failed browser checks');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});

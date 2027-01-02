/* Opening PsychDesk: what is on screen from the first paint onwards. Each check is a glitch that was once visible.
   Needs the local server on port 8765 and playwright. Background: docs/wiki/issues.md */
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const BASE=process.env.BASE_URL||'http://127.0.0.1:8765/';
// Samples the page in every frame, from before its first paint.
const watch=()=>{
 const seen=window.__seen=[];let n=0;
 const box=el=>{const r=el?.getBoundingClientRect();return r&&r.width?Math.round(r.top):null;};
 const tick=()=>{
  const main=document.querySelector('#main'),title=document.querySelector('.shelf3d-title'),shelf=window.PsychDeskShelf3D?.state?.();
  const covers=document.querySelector('.shelf3d-still'),stage=document.querySelector('.shelf3d canvas');
  seen.push({opacity:main?+getComputedStyle(main).opacity:1,title:title&&box(title)!==null?box(title)+scrollY:null,shelf:!!document.querySelector('.desktop-bookshelf'),covers:!!covers,stage:!!stage,
   books:shelf?shelf.x.filter(x=>Math.abs(x)<2).length:null,theme:document.body?.dataset.theme||null,heading:document.querySelector('#main h1')?.textContent||null});
  if(++n<600)requestAnimationFrame(tick);
 };requestAnimationFrame(tick);
 window.__shift=0;new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.__shift+=e.value;}).observe({type:'layout-shift',buffered:true});
};
(async()=>{
 const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const open=async(path,{routes,seed}={})=>{
  const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'}),errors=[];
  await context.addInitScript(watch);if(seed)await context.addInitScript(seed);
  if(routes)await routes(context);else await context.route(/gstatic|googleapis|google\.com/,route=>route.abort());
  const page=await context.newPage();page.on('pageerror',error=>errors.push(String(error)));
  await page.goto(BASE+path);return {page,errors,seen:()=>page.evaluate(()=>window.__seen),shift:()=>page.evaluate(()=>window.__shift),close:()=>context.close()};
 };
 try{
  // 1. The Bookshelf stays put while its covers become the 3D books.
  let t=await open('');
  await t.page.waitForFunction(()=>window.PsychDeskShelf3D&&!document.querySelector('.shelf3d-still'),null,{timeout:30000});await t.page.waitForTimeout(1500);
  let seen=(await t.seen()).filter(s=>s.shelf);
  assert.ok(seen.every(s=>s.opacity===1),'the painted page is never faded out and in again');
  assert.ok(seen.every(s=>s.covers||s.books>0),'there is always a book on the stage');
  const tops=[...new Set(seen.map(s=>s.title).filter(v=>v!==null))];
  assert.ok(Math.max(...tops)-Math.min(...tops)<=1,'the words under the books do not jump: '+tops);
  assert.ok(await t.shift()<.05);
  assert.equal(await t.page.locator('.rail-link:visible').count(),9,'a hidden Syllabus is really hidden');
  assert.ok(await t.page.evaluate(()=>{const b=document.querySelector('#accountBtn');return b.scrollWidth<=b.clientWidth;}),'the account button shows its whole label');
  assert.deepEqual(t.errors,[]);await t.close();
  console.log('Bookshelf opening: ok');

  // 2. An address that names another page never shows the Bookshelf first.
  for(const [hash,tab] of [['#pd-concepts','concepts'],['#pd-dictionary','dictionary'],['#pd-files','files']]){
   t=await open(hash);await t.page.waitForFunction(()=>document.querySelector('#main h1'));await t.page.waitForTimeout(400);
   seen=await t.seen();
   assert.ok(seen.slice(1).every(s=>!s.shelf),hash+' does not show the Bookshelf on the way');
   assert.equal(await t.page.locator('.rail-link.active').getAttribute('data-tab'),tab);
   assert.deepEqual(t.errors,[]);await t.close();
  }
  t=await open('#pd-nothing-here');await t.page.locator('.desktop-bookshelf').waitFor();await t.close(); // an unknown page still opens the Bookshelf
  console.log('Direct addresses: ok');

  // 3. Book pages open on their own paper, already laid out.
  for(const [id,theme,want] of [['biological-psychology-14e','dark','dark'],['dsm5-2013','dark','dark'],['biopsychology-pinel-11e','light','sepia'],['counseling-psychotherapy-corey-9e','dark','dark']]){
   t=await open(id+'.html',{seed:`localStorage.setItem('psychdesk-theme','${theme}')`});
   await t.page.waitForFunction(()=>document.body?.dataset.theme&&document.querySelector('#viewport h1,#viewport h2,main h1'),null,{timeout:30000});await t.page.waitForTimeout(800);
   const papers=new Set((await t.seen()).map(s=>s.theme).filter(Boolean));
   assert.deepEqual([...papers],[want],id+' never shows another paper first');
   assert.ok(await t.shift()<.1,id+' layout shift '+await t.shift());assert.deepEqual(t.errors,[]);await t.close();
  }
  console.log('Book pages: ok');

  // 4. A signed-in visitor: restoring the same account redraws nothing and closes nothing.
  const sdk={app:'export const initializeApp=()=>({});',
   auth:'export const getAuth=()=>({});export class GoogleAuthProvider{addScope(){}};export const onAuthStateChanged=(a,next)=>setTimeout(()=>next({uid:"reader1",displayName:"Reader",email:"r@example.test"}),600);export const signInWithPopup=async()=>{};export const signOut=async()=>{};',
   firestore:'const record=()=>({revision:3,dataFormat:"psychdesk-json-v1",dataJson:window.__cloud});const snap=()=>({exists:()=>true,data:record,metadata:{}});export const getFirestore=()=>({});export const doc=()=>({});export const getDocFromServer=async()=>{window.__asked=true;return snap();};export const runTransaction=async()=>4;export const onSnapshot=()=>()=>{};export const serverTimestamp=()=>0;'};
  const routes=context=>context.route(/gstatic|googleapis|google\.com/,route=>{const name=/firebase-(app|auth|firestore)\.js/.exec(route.request().url())?.[1];return name?route.fulfill({contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:sdk[name]}):route.abort();});
  t=await open('',{seed:"localStorage.setItem('psychdesk-last-user-v3','reader1');localStorage.setItem('psychdesk-revision-reader1','3')",routes:async context=>{
   await context.addInitScript(()=>{Object.defineProperty(window,'__cloud',{get:()=>localStorage.getItem('psychdesk-user-reader1')});window.__draws=0;
    document.addEventListener('DOMContentLoaded',()=>new MutationObserver(list=>{if(list.some(m=>[...m.removedNodes].some(n=>n.nodeType===1)))window.__draws++;}).observe(document.querySelector('#main'),{childList:true}));});
   await routes(context);}});
  await t.page.waitForFunction(()=>window.PsychDeskCore?.ready);const drawn=await t.page.evaluate(()=>{window.__draws=0;document.querySelector('#settingsBtn').click();return !!document.querySelector('#modalRoot .modal');});
  assert.ok(drawn);await t.page.waitForFunction(()=>window.__asked&&window.PsychDeskFirebase.getConnectionStatus().synced,null,{timeout:15000});
  assert.equal(await t.page.evaluate(()=>window.__draws),0,'the same data does not redraw the page');
  assert.equal(await t.page.locator('#modalRoot .modal').count(),1,'a dialog opened meanwhile stays open');
  assert.deepEqual(t.errors,[]);await t.close();
  console.log('Returning account: ok');

  // 5. One press of Back leaves a book, and the address afterwards is the page on screen.
  t=await open('');await t.page.waitForFunction(()=>window.PsychDeskCore?.ready);
  for(const leave of [()=>t.page.goBack(),()=>t.page.evaluate(()=>window.PsychDeskCompanion.exit())]){
   await t.page.evaluate(()=>document.querySelector('.desk-book-cover[href="./biopsychology-pinel-11e.html"]').click());
   await t.page.waitForFunction(()=>/companion.*library/.test(location.hash),null,{timeout:20000});
   await leave();await t.page.waitForTimeout(700);
   assert.equal(await t.page.evaluate(()=>document.querySelector('#companionWorkspace').hidden),true,'the book closes at once');
   assert.match(t.page.url(),/#pd-today$/);assert.equal(await t.page.locator('.desktop-bookshelf').isVisible(),true);
  }
  assert.deepEqual(t.errors,[]);await t.close();
  console.log('Leaving a book: ok');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});

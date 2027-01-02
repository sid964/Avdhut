// The key notes of six books (key-notes/): shown first, the earlier notes kept below, and everything that leads to either.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {read,books}=require('../scripts/build-key-notes.cjs');
const base=(process.env.BASE_URL||'http://127.0.0.1:8765/').replace(/\/$/,'');
const FIRST={'abnormal-psychology-butcher':'abnormal-psychology-butcher-ch01-m01','biological-psychology-14e':'bp14-m1-1','cognitive-psychology-sternberg-6e':'cognitive-psychology-sternberg-6e-ch05-m01','dsm5-2013':'dsm5-2013-c08-panic-disorder','icd-11-cddr':'icd-11-cddr-ch08-m01','psychopathology-9e':'psych9-c05-m02'};

// As a student opens it: inside PsychDesk. Every open is a fresh one.
async function open(page,book,part,topic=''){
 await page.goto('about:blank');await page.goto(base+'/index.html#companion/'+book+'/'+encodeURIComponent('read='+part+(topic&&'&topic='+encodeURIComponent(topic))));
 return inside(page,book);
}
async function inside(page,book){
 await page.waitForFunction(()=>document.querySelector('#companionWorkspace.has-reader-bar:not(.is-opening)'));
 await page.frameLocator('#companionFrame').locator('.pd-dressed').waitFor();
 return page.frames().find(f=>new URL(f.url()).pathname.endsWith(book+'.html'));
}
const visible=(page,css)=>page.locator(css).first().isVisible();
// A mode is pressed where the book has its own buttons, and chosen through the frame where it has none.
const mode=(page,name)=>page.evaluate(name=>{
 const own=[...document.querySelectorAll('#coreyModes button,.modebar [data-mode]')].find(b=>(b.dataset.coreyMode||b.dataset.mode)===name);
 if(own)own.click();else window.PsychDeskReaderFrame.mode(name);
},name);

async function look(browser,book,width){
 const context=await browser.newContext({viewport:{width,height:820},serviceWorkers:'block',reducedMotion:'reduce'}),tab=await context.newPage(),faults=[];
 await context.addInitScript(()=>{if(location.protocol!=='about:')localStorage.setItem('psychdesk-tour-v1','done');});await context.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 tab.on('pageerror',e=>faults.push(e.message));
 const part=FIRST[book],notes=read(book)[part],points=notes.flatMap(t=>t.g.flatMap(g=>g[1]));
 let page=await open(tab,book,part);
 // All of this chapter's points, in order, with their pages; the old notes are there, closed.
 const shown=await page.locator('.kn li').evaluateAll(list=>list.map(li=>[li.querySelector('p').textContent,li.querySelector('small')?.textContent.trim()||'']));
 assert.deepEqual(shown,points.map(([text,page,r])=>[text.replace(/\*/g,''),((page?'p. '+page:'')+(r?' ◆':'')).trim()]),book);
 assert.ok(await visible(page,'.kn li'),book+': key notes are not visible');
 assert.equal(await page.locator('.kn-earlier').evaluate(d=>d.open),false,book+': earlier notes start open');
 assert.ok(await page.locator('.kn-earlier p').count()>0,book+': the earlier notes are gone');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),book+': wider than the screen at '+width);
 const low=await page.evaluate(()=>{const g=getComputedStyle(document.querySelector('.kn li'));return parseFloat(g.fontSize);});assert.ok(low>=15,book+': text of '+low+' px');

 // Revise and Recall still show what they showed.
 await mode(page,'revise');assert.equal(await visible(page,'.kn'),false,book+': key notes stay in Revise');
 assert.ok(await page.evaluate(()=>[...document.querySelectorAll('#viewport :is(#coreyRevision li,.pd-revision li,.classroom-bullets li,.reader article .point)')].some(e=>e.getClientRects().length)),book+': Revise is empty');
 await mode(page,'recall');assert.equal(await visible(page,'.kn'),false,book+': key notes stay in Recall');
 assert.ok(await page.evaluate(()=>[...document.querySelectorAll('#viewport :is(.self-check-item,details.q)')].some(e=>e.getClientRects().length)),book+': Recall is empty');
 await mode(page,'learn');assert.ok(await visible(page,'.kn li'),book+': key notes do not come back');
 assert.equal(await page.locator('.kn-earlier').evaluate(d=>d.open),false,book+': earlier notes stay open after Revise');

 // A point can be marked, and the mark is there after a reload, in words that also cross a bold one.
 const quote=await page.evaluate(()=>{
  const p=document.querySelectorAll('.kn li p')[1],walk=document.createTreeWalker(p,4),all=[];while(walk.nextNode())all.push(walk.currentNode);
  const range=document.createRange(),last=all.at(-1);range.setStart(all[0],0);range.setEnd(last,Math.min(last.length,12));
  const s=getSelection();s.removeAllRanges();s.addRange(range);document.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));return s.toString();
 });
 if(book==='dsm5-2013')await page.evaluate(()=>document.querySelector('#highlightBtn').click());
 else{await page.waitForFunction(()=>!document.querySelector('#selectionMenu').hidden);await page.evaluate(()=>document.querySelector('#highlightAction').click());}
 const marked=()=>page.locator('.kn li').nth(1).locator('mark').evaluateAll(l=>l.map(m=>m.textContent).join(''));
 assert.equal(await marked(),quote,book+': the mark');await tab.reload();page=await inside(tab,book);
 assert.equal(await marked(),quote,book+': the mark after a reload');

 if(book!=='dsm5-2013'){
  // Links from the dictionary, the search and the concepts lead to earlier topics: that part opens and the topic is in view.
  const old=await page.locator('.kn-earlier .classroom-topic').last().getAttribute('id');
  page=await open(tab,book,part,old.replace('classroom-topic-',''));
  await page.waitForFunction(id=>{const t=document.getElementById(id),r=t.getBoundingClientRect();return document.querySelector('.kn-earlier').open&&r.height>0&&r.top>-40&&r.top<innerHeight;},old);
  // Marked as studied there, the page is drawn again and the earlier notes stay open; after a reload the reader is back in them.
  await page.evaluate(()=>document.querySelector('#markReadBtn').click());await page.waitForFunction(()=>document.querySelector('#markReadBtn').getAttribute('aria-pressed')==='true');
  assert.equal(await page.locator('.kn-earlier').evaluate(d=>d.open),true,book+': a redraw closes the earlier notes');
  await page.evaluate(id=>{dispatchEvent(new WheelEvent('wheel'));scrollTo({top:scrollY+document.getElementById(id).getBoundingClientRect().top-90,behavior:'instant'});},old);
  await page.waitForFunction(()=>Object.values(parent.PsychDeskCore.getData().readers||{}).some(r=>Object.values(r.places||{}).some(p=>p.earlier)));
  await tab.reload();page=await inside(tab,book);
  await page.waitForFunction(id=>{const r=document.getElementById(id).getBoundingClientRect();return r.height>0&&r.top>-40&&r.top<innerHeight;},old);
  // The contents name the new topics; one of them leads to its place.
  const names=await page.locator('.study-topic[data-study-part="'+part+'"]').allTextContents();
  assert.deepEqual(names.map(s=>s.trim()),notes.length>1?notes.map(t=>t.t):notes[0].g.map(g=>g[0]),book+': contents');
  const to=await page.locator('.study-topic[data-study-part="'+part+'"]').last().getAttribute('data-study-topic');
  page=await open(tab,book,part,to);
  await page.waitForFunction(id=>{const r=document.getElementById(id).getBoundingClientRect();return r.top>-5&&r.top<innerHeight;},to);
  const word=points[0][0].replace(/\*/g,'').split(' ').slice(0,4).join(' ');
  assert.ok(await page.evaluate(word=>searchItems(word).some(r=>r.topicId?.startsWith('key-')),word),book+': search does not find a key note');
 }
 assert.deepEqual(faults,[],book);await context.close();
}

(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  assert.deepEqual(books,Object.keys(FIRST).sort());
  const jobs=[...books.map(book=>[book,book==='dsm5-2013'||book==='icd-11-cddr'?390:1280]),['biological-psychology-14e',390],['dsm5-2013',1280]];
  for(let i=0;i<jobs.length;i+=3)await Promise.all(jobs.slice(i,i+3).map(([book,width])=>look(browser,book,width).catch(error=>{error.message=book+' '+width+': '+error.message;throw error;})));
  // A chapter without key notes stays as it was: its notes open, nothing above them.
  const tab=await browser.newPage();await tab.addInitScript(()=>{if(location.protocol!=='about:')localStorage.setItem('psychdesk-tour-v1','done');});const page=await open(tab,'psychopathology-9e','psych9-c02-m08');
  assert.equal(await page.locator('.kn').count(),0);assert.ok(await visible(page,'.classroom-topic'));
  console.log('Key notes: six books, the earlier notes, modes, marks, links and search passed');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});

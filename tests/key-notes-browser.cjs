// The key points of six books (key-notes/): shown first, the full notes open below, and everything that leads to either.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {read,books}=require('../scripts/build-key-notes.cjs');
const base=(process.env.BASE_URL||'http://127.0.0.1:8765/').replace(/\/$/,'');
const FIRST={'abnormal-psychology-butcher':'abnormal-psychology-butcher-ch01-m01','biological-psychology-14e':'bp14-m1-1','cognitive-psychology-sternberg-6e':'cognitive-psychology-sternberg-6e-ch05-m01','dsm5-2013':'dsm5-2013-c08-panic-disorder','icd-11-cddr':'icd-11-cddr-ch08-m01','psychopathology-9e':'psych9-c05-m02'};
// What a computer shows: criteria beside quick facts, a table to compare, cards, newspaper columns, a word list, headings in the margin.
const LAYOUT={'dsm5-2013':'sheet','icd-11-cddr':'table','abnormal-psychology-butcher':'cards','cognitive-psychology-sternberg-6e':'columns','biological-psychology-14e':'words','psychopathology-9e':'margin'};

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
// The button a student presses: the book's own, or the one the frame adds.
const mode=(page,name)=>page.evaluate(name=>{
 const own=[...document.querySelectorAll('#coreyModes button,.modebar [data-mode],.pd-modes button')].filter(b=>(b.dataset.coreyMode||b.dataset.mode||b.dataset.pdMode)===name);
 (own.find(b=>b.getClientRects().length)||own[0]).click();
},name);

async function look(browser,book,width){
 const context=await browser.newContext({viewport:{width,height:820},serviceWorkers:'block',reducedMotion:'reduce'}),tab=await context.newPage(),faults=[];
 await context.addInitScript(()=>{if(location.protocol!=='about:')localStorage.setItem('psychdesk-tour-v1','done');});await context.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 tab.on('pageerror',e=>faults.push(e.message));
 const part=FIRST[book],notes=read(book)[part],points=notes.flatMap(t=>t.g.flatMap(g=>g[1]));
 let page=await open(tab,book,part);
 // All of this chapter's points, in order, with their pages; the full notes are on the same page, open, and one press away.
 const shown=await page.locator('.kn li').evaluateAll(list=>list.map(li=>[li.querySelector('p').textContent,li.querySelector('small')?.textContent.trim()||'']));
 assert.deepEqual(shown,points.map(([text,page,r])=>[text.replace(/\*/g,''),((page?'p. '+page:'')+(r?' ◆':'')).trim()]),book);
 assert.ok(await visible(page,'.kn li'),book+': key notes are not visible');
 const full=await page.evaluate(()=>{const all=[...document.querySelectorAll('#guide-copy p')].filter(p=>!p.closest('.kn')&&p.getClientRects().length&&p.textContent.trim());return {words:all.map(p=>p.textContent).join(' ').split(/\s+/).length,after:all.every(p=>p.compareDocumentPosition(document.querySelector('.kn-full'))&2)};});
 assert.ok(full.words>120,book+': only '+full.words+' words of full notes are open');assert.ok(full.after,book+': full notes above their heading');
 const top=css=>page.evaluate(css=>{const r=document.querySelector(css).getBoundingClientRect();return r.top>-5&&r.top<innerHeight*.5;},css);
 assert.equal(await top('.kn-full'),false,book+': nothing to go to');await page.evaluate(()=>{dispatchEvent(new WheelEvent('wheel'));document.querySelector('.kn-name button').click();});assert.equal(await top('.kn-full'),true,book+': the button does not lead to the full notes');await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),book+': wider than the screen at '+width);
 const low=await page.evaluate(()=>{const g=getComputedStyle(document.querySelector('.kn li'));return parseFloat(g.fontSize);});assert.ok(low>=15,book+': text of '+low+' px');

 // On a computer the points start on the first screen, each book has the layout that fits its points, and nothing but a
 // little room is between the full notes and their first words. On a phone everything stays one below the other.
 const plan=await page.evaluate(()=>{
  const all=s=>[...document.querySelectorAll('.kn '+s)],box=e=>{const r=e.getBoundingClientRect();return {left:Math.round(r.left),right:Math.round(r.right),top:Math.round(r.top+scrollY),bottom:Math.round(r.bottom+scrollY)};};
  const beside=(a,b)=>!!a&&!!b&&box(a).right<=box(b).left&&box(b).top<box(a).bottom,line=(e,side)=>!!e&&parseFloat(getComputedStyle(e)['border'+side+'Width'])>0;
  const parts=all('.kn-part'),side=all('.kn-side')[0],word=all('.kn-word')[0],letter=all('.kn-letter b')[0],full=document.querySelector('.kn-full'),next=[...document.querySelectorAll('#guide-copy p')].find(p=>!p.closest('.kn')&&p.getClientRects().length&&p.textContent.trim());
  const is={sheet:beside(side?.previousElementSibling,side)&&!!letter&&getComputedStyle(letter).float==='left',table:beside(all('.kn-title')[0],all('.kn-parts')[0])&&beside(side?.previousElementSibling,side),cards:line(parts[0],'Left')&&parts.slice(1).some((p,i)=>beside(parts[i],p)),
   columns:!line(parts[0],'Left')&&!side&&parts.slice(1).some((p,i)=>box(p).left>box(parts[i]).right),words:!!word&&getComputedStyle(word).float==='left'&&line(all('li')[0],'Bottom'),margin:!!parts.length&&parts.every(p=>beside(p.firstElementChild,p.lastElementChild))};
  return {is:Object.keys(is).filter(k=>is[k]).join(),stacked:parts.every((p,i)=>box(p).left===box(parts[0]).left&&(!i||box(p).top>=box(parts[i-1]).bottom-1)&&box(p.lastElementChild).top>=box(p.firstElementChild).bottom-1),first:box(document.querySelector('.kn li')).top,
   gap:box(next).top-box(full).bottom,sizes:[getComputedStyle(next).fontSize,getComputedStyle(document.querySelector('.kn li')).fontSize],numbers:getComputedStyle(full,'::before').content};
 });
 if(width>=1100){
  assert.equal(plan.is,LAYOUT[book],book+': '+JSON.stringify(plan));
  assert.ok(plan.first<450,book+': the first point is at '+plan.first);assert.ok(plan.gap<140,book+': '+plan.gap+' px before the full notes');assert.equal(plan.sizes[0],plan.sizes[1],book+': two sizes of letters');assert.equal(plan.numbers,'none');
 }else{assert.equal(plan.is,'',book+': a computer layout on a phone');assert.ok(plan.stacked,book+': points side by side on a phone');}

 // Revise and Recall still show what they showed.
 await mode(page,'revise');assert.equal(await visible(page,'.kn')||await visible(page,'.kn-full'),false,book+': key points stay in Revise');
 assert.ok(await page.evaluate(()=>[...document.querySelectorAll('#viewport :is(#coreyRevision li,.pd-revision li,.classroom-bullets li,.reader article .point)')].some(e=>e.getClientRects().length)),book+': Revise is empty');
 await mode(page,'recall');assert.equal(await visible(page,'.kn')||await visible(page,'.kn-full'),false,book+': key points stay in Recall');
 assert.ok(await page.evaluate(()=>[...document.querySelectorAll('#viewport :is(.self-check-item,details.q)')].some(e=>e.getClientRects().length)),book+': Recall is empty');
 await mode(page,'learn');assert.ok(await visible(page,'.kn li'),book+': key notes do not come back');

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
  // Links from the dictionary, the search and the concepts lead to topics of the full notes.
  const old=await page.locator('.classroom-topic').last().getAttribute('id');
  page=await open(tab,book,part,old.replace('classroom-topic-',''));
  await page.waitForFunction(id=>{const t=document.getElementById(id),r=t.getBoundingClientRect();return r.height>0&&r.top>-40&&r.top<innerHeight;},old);
  // Marked as studied there, the page is drawn again; after a reload the reader is back at that topic.
  await page.evaluate(()=>document.querySelector('#markReadBtn').click());await page.waitForFunction(()=>document.querySelector('#markReadBtn').getAttribute('aria-pressed')==='true');
  await page.evaluate(id=>{dispatchEvent(new WheelEvent('wheel'));scrollTo({top:scrollY+document.getElementById(id).getBoundingClientRect().top-90,behavior:'instant'});},old);
  await page.waitForFunction(topic=>Object.values(parent.PsychDeskCore.getData().readers||{}).some(r=>Object.values(r.places||{}).some(p=>p.topic===topic)),old.replace('classroom-topic-',''));
  await tab.reload();page=await inside(tab,book);
  await page.waitForFunction(id=>{const r=document.getElementById(id).getBoundingClientRect();return r.height>0&&r.top>-40&&r.top<innerHeight;},old);
  // The contents name the key points first and then every topic of the full notes, and say which one is being read.
  const names=(await page.locator('.study-topic[data-study-part="'+part+'"]').allTextContents()).map(s=>s.trim());
  assert.equal(names[0],'Key points',book+': contents');assert.ok(names.length>2&&names.length>await page.locator('.classroom-topic').count(),book+': contents name '+names.length+' places');
  await page.waitForFunction(()=>document.querySelector('.study-topic[aria-current]'));
  await page.evaluate(()=>{dispatchEvent(new WheelEvent('wheel'));scrollTo({top:scrollY+document.querySelector('.kn li').getBoundingClientRect().top-90,behavior:'instant'});});
  await page.waitForFunction(()=>document.querySelector('.study-topic[aria-current]')?.textContent.trim()==='Key points');
  // A link from Search leads to one heading of the key points.
  const to=await page.locator('.kn-mark').last().getAttribute('id');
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
  // The longest title of DSM-5 breaks at its stroke, so the page does not move sideways on a phone.
  await tab.setViewportSize({width:320,height:740});const long=await open(tab,'dsm5-2013','dsm5-2013-c11-depersonalization-derealization-disorder');
  assert.ok(await long.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'a long title is wider than a phone');
  console.log('Key notes: six books, the full notes, modes, marks, links and search passed');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});

'use strict';
// Search everything: the button that is always there, what it finds, where each result leads, and what happens when a
// list does not arrive. Guest only, with a made-up desk; serve the repository on 127.0.0.1:8765.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.BASE_URL||'http://127.0.0.1:8765/',only=process.env.ONLY,singh='singh-tmrms-c01-m01';
const own=([singh])=>PsychDeskCore.commitChange(d=>{const now='2026-12-01T10:00:00.000Z';
 d.notes.push({id:'n1',title:'Lecture four',body:'Quoll <img src=x onerror=window.broken=1> pathways',tags:'',subjectId:'',createdAt:now,updatedAt:now},{id:'n2',body:null});
 d.stickies.push({id:'s1',groupId:'s1',title:'Quoll sticky',lines:['tomorrow'],color:'butter',createdAt:now});
 d.cards.push({id:'c1',question:'What does a quoll eat?',answer:'Insects',subjectId:'',due:PsychDeskCore.today(),interval:0,reps:0});
 d.tasks.push({id:'t1',title:'Read about the quoll',subjectId:'',due:'',minutes:25,done:false,completedAt:''});
 d.research.push({id:'r1',title:'The quoll paper',authors:'Miller, G.',year:1956,journal:'Review',type:'article',subjectId:'',createdAt:now,updatedAt:now});
 d.materials.push({id:'m1',title:'Quoll reader',kind:'link',url:'https://example.org/quoll',subjectId:'',createdAt:now});
 d.pdfHighlights.push({id:'h1',materialId:'gone',page:3,text:'The quoll is nocturnal',rects:[],note:'',createdAt:now});
 d.dictionaryEntries.push({id:'custom-1',term:'Quoll effect',definition:'A made-up effect.',category:'Social',example:''});
 d.timelineEvents.push({id:'event-1',title:'Quoll discovered',year:1770,description:'A made-up event.',era:'foundations'});
 (d.readers??={})['psychdesk-reader:singh:tests-measurements-research-methods:scan-v1']={highlights:[{partId:singh,quote:'A quoll is measured twice'}],notes:{[singh]:'my quoll remark'},bookmarks:[singh]};
});
(async()=>{
 const browser=await chromium.launch({args:['--disable-3d-apis']}),failed=[];
 const open=async(width=1440,height=900,{data=false,rail='open',route}={})=>{
  const context=await browser.newContext({viewport:{width,height},serviceWorkers:'block',reducedMotion:'reduce',hasTouch:width<900}),page=await context.newPage();
  page.errors=[];page.asked=[];page.setDefaultTimeout(15000);page.on('pageerror',e=>page.errors.push(e.message));page.on('request',r=>page.asked.push(r.url()));
  await page.addInitScript(rail=>{localStorage.setItem('psychdesk-tour-v1','done');localStorage.setItem('psychdesk-rail',rail);},rail);
  await page.route(u=>!u.href.startsWith(base),r=>r.abort());if(route)await route(page);
  await page.goto(base);await page.waitForFunction(()=>window.PsychDeskCore?.ready&&document.querySelector('.desk-book-item'));
  if(data)await page.evaluate(own,[singh]);return page;
 };
 const ready=page=>page.waitForFunction(()=>document.querySelector('#searchResults')&&!/Loading/.test(document.querySelector('#searchResults').innerText));
 const ask=async(page,text)=>{if(!await page.locator('#studySearchInput').count())await page.evaluate(()=>PsychDeskExtras.openSearch());await page.fill('#studySearchInput',text);await ready(page);};
 const group=(page,name)=>page.locator('#searchResults section').filter({has:page.locator('h2',{hasText:new RegExp('^'+name+'$')})});
 const part=async(name,run)=>{if(only&&only!==name)return;try{await run();console.log('ok   '+name);}catch(e){failed.push(name);console.log('FAIL '+name+': '+e.message.split('\n').slice(0,8).join(' '));}};
 const done=async page=>{assert.deepEqual(page.errors,[]);await page.context().close();};
 await Promise.all([
  part('button',async()=>{ // On every width a button that can be seen, a field that is ready, and nothing fetched before that.
   for(const [width,height,rail] of [[1440,900,'open'],[1280,720,'closed'],[1024,768,'open'],[390,844,'open'],[320,640,'open']]){
    const page=await open(width,height,{rail}),button=page.locator('[data-tab=search]:visible'),at=rail+' '+width;
    assert.equal(await button.count(),1,at+': one search button');
    const r=await button.evaluate(b=>{const r=b.getBoundingClientRect(),top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {name:b.getAttribute('aria-label'),inside:r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,free:b.contains(top),h:r.height};});
    assert.equal(r.name,'Search everything');assert.ok(r.inside&&r.free&&r.h>=36,at+': '+JSON.stringify(r));
    assert.ok(!page.asked.some(u=>/search-index|topic-|site-search|practice-index|concepts\/index/.test(u)),'the lists wait until they are used');
    await button.click();await page.locator('#studySearchInput').waitFor();await page.waitForFunction(()=>document.activeElement?.id==='studySearchInput');
    await page.keyboard.type('memory');await ready(page);assert.ok(await page.locator('.study-search-hit').count()>10);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),at+': nothing past the edge');
    await page.evaluate(()=>PsychDeskCore.setTab('focus'));await page.keyboard.press('Control+k');
    await page.waitForFunction(()=>document.activeElement?.id==='studySearchInput');assert.equal(await page.inputValue('#studySearchInput'),'memory');
    await done(page);
   }
  }),
  part('site',async()=>{ // Words inside the notes, chapters, questions, terms, dates and pages.
   const page=await open();
   const has=async(text,name,pattern)=>{await ask(page,text);const rows=await group(page,name).locator('.study-search-hit').allInnerTexts();assert.ok(rows.some(r=>pattern.test(r)),`"${text}" in ${name}: ${rows.slice(0,3).join(' / ')||'none'}`);};
   await has('working memory','Book topics',/^Working Memory\n/);
   await has('dopamine','Book topics',/found in the text/); // a word of a note, not of its title
   // A word that stands only in the objectives, key terms or questions of a part.
   const beside=await page.evaluate(async()=>{const {parts,words}=await (await fetch('topic-parts.json')).json();const [word,at]=Object.entries(words).find(([w,l])=>/^[a-z]{9,}$/.test(w)&&l.length===1&&parts[l[0]][0]==='biological-psychology-14e'&&!Object.hasOwn(PsychDeskTopicTerms,w));return [word,parts[at[0]][2]];});
   await has(beside[0],'Books and chapters',new RegExp('^'+beside[1].replace(/\W/g,'.')+'[^]*found in the text'));
   await has('memory','Books and chapters',/The book itself · chapter \d+, p\. \d+/);
   await has('Ciccarelli','Books and chapters',/^Psychology\nStudy notes/);
   await has('anankastia','Questions',/Anankastia/);
   await has('OCD treatment','Concept Lab',/obsessive.compulsive|OCD/i);
   await has('wundt','Timeline',/1879/);await has('1879','Timeline',/Wundt/);
   await has('dark mode','Pages and tools',/Dark or light theme/);await has('backup','Pages and tools',/Export a backup/);
   for(const [word,title] of [['behaviour',/behavior/i],['behavior',/behaviour/i],['theories',/theory/i],['dreams',/dream\b/i]])assert.ok(await page.evaluate(([word,title])=>PsychDeskSearch.items(word,'topics').some(r=>new RegExp(title,'i').test(r.title)),[word,title.source]),word); // spelling and number
   await has('what is the role of glutamate','Book topics',/Role of Glutamate/);
   await ask(page,'schizofrenia');await page.locator('[data-find-word=schizophrenia]').click();await ready(page);
   assert.equal(await page.inputValue('#studySearchInput'),'schizophrenia');assert.ok(await page.locator('.study-search-hit').count()>10);
   // One kind, all of its rows, and back.
   await ask(page,'memory');const chip=page.locator('.study-filter-row [data-find=topics]'),total=Number((await chip.locator('span').innerText()).replace(/\D/g,''));
   await group(page,'Book topics').locator('.study-search-more').click();assert.equal(await page.locator('#searchResults section').count(),1);assert.equal(await page.locator('.study-search-hit').count(),60);
   while(await page.locator('[data-find-more]').count())await page.locator('[data-find-more]').click();
   assert.equal(await page.locator('.study-search-hit').count(),total,'the number on the filter is the number of rows');
   await page.locator('.study-filter-row [data-find=all]').click();
   // The keys: down into the list, up to the field, Enter opens the first.
   await ask(page,'dark mode');await page.focus('#studySearchInput');await page.keyboard.press('ArrowDown');assert.ok(await page.evaluate(()=>document.activeElement.matches('.study-search-hit')));
   await page.keyboard.press('ArrowUp');assert.equal(await page.evaluate(()=>document.activeElement.id),'studySearchInput');
   const theme=await page.evaluate(()=>document.documentElement.dataset.theme);await page.keyboard.press('Enter');await page.waitForFunction(was=>document.documentElement.dataset.theme!==was,theme);
   // Back from a book leads to the same results.
   await ask(page,'working memory');await page.locator('#searchResults a.study-search-hit').first().click();await page.waitForFunction(()=>/^#companion\//.test(location.hash));
   await page.goBack();await page.locator('#studySearchInput').waitFor();assert.equal(await page.inputValue('#studySearchInput'),'working memory');
   assert.ok(!page.asked.some(u=>/wundt|glutamate|anankastia|schizo/i.test(u)),'no word is sent anywhere');
   await done(page);
  }),
  part('own',async()=>{ // What the reader wrote, and where each result leads.
   const page=await open(1440,900,{data:true}),go=async name=>{await ask(page,'quoll');await group(page,name).locator('.study-search-hit').first().click();},shut=()=>page.evaluate(()=>PsychDeskCore.closeModal());
   await ask(page,'quoll');
   const names=await page.locator('#searchResults h2').allInnerTexts();
   assert.deepEqual([...names].sort(),['Dictionary','Flashcards','Library','My book highlights','Notes','PDF highlights','References','Sticky notes','Study plan','Timeline']);
   assert.equal(await group(page,'My book highlights').locator('.study-search-hit').count(),2);
   assert.equal(await page.locator('#searchResults img').count(),0);assert.equal(await page.evaluate(()=>window.broken),undefined,'a note stays text');
   await go('Notes');assert.equal(await page.inputValue('#noteForm [name=title]'),'Lecture four');await shut();
   await go('Flashcards');assert.match(await page.locator('#modalRoot').innerHTML(),/quoll eat/);await shut();
   await go('Study plan');assert.match(await page.locator('#modalRoot').innerHTML(),/Read about the quoll/);await shut();
   await go('Sticky notes');assert.equal(await page.inputValue('#stickyText'),'tomorrow');
   await go('References');await page.waitForFunction(()=>document.activeElement?.dataset.ref==='edit');assert.match(await page.locator('#main').innerText(),/The quoll paper/);
   await go('Dictionary');await page.locator('.psy-entry.active',{hasText:'Quoll effect'}).waitFor();
   await go('Timeline');await page.locator('.psy-timeline-card.active',{hasText:'Quoll discovered'}).waitFor();
   await go('PDF highlights');await page.waitForFunction(()=>/no longer in your Library/.test(document.querySelector('#toast').textContent)); // its PDF was removed
   await ask(page,'quoll');assert.equal(await group(page,'Library').locator('a').getAttribute('href'),'https://example.org/quoll');
   await go('My book highlights');await page.waitForFunction(part=>decodeURIComponent(location.hash).includes('singh-research-methods/read='+part),singh);
   await page.evaluate(()=>PsychDeskCompanion.exit());
   // A change is found at once; another person on this computer does not see the words of the last one.
   await page.evaluate(()=>PsychDeskCore.commitChange(d=>{d.notes[0].title='Wombat';}));await ask(page,'wombat');assert.equal(await group(page,'Notes').locator('.study-search-hit').count(),1);
   await page.evaluate(()=>{dispatchEvent(new Event('psychdesk:session-reset'));});assert.equal(await page.inputValue('#studySearchInput'),'');assert.equal(await page.locator('.study-search-hit').count(),0);
   await page.evaluate(()=>PsychDeskCore.commitChange(d=>{d.preferences.syllabusEnabled=true;}));await page.evaluate(()=>PsychDeskCore.setTab('search'));await ask(page,'piaget and vygotsky');
   await group(page,'Study plan').locator('.study-search-hit').first().click();await page.waitForFunction(()=>document.activeElement?.dataset.syllabusDone==='PSY-MJ-101-0-2');
   await done(page);
  }),
  part('files',async()=>{ // The text of the reader's own book files, when asked for.
   const id='biopsychology-pinel-11e',text=['# One','','Nothing here.','','# Two','','The <b>wandering</b> albatross sleeps.','','End.'].join('\n');
   const data='window.PsychDeskTextbooks='+JSON.stringify([{id,title:'Biopsychology',by:'Test',files:{md:{size:1,sha:'x',starts:[1,5],end:9},pdf:{size:1,sha:'y',starts:[1,2],offset:0,end:3}},chapters:[['Signals',1,id+'-ch01-m01'],['Sleep',10,id+'-ch02-m01']]}])+';';
   const page=await open(1440,900,{route:page=>page.route('**/textbooks-data.js*',r=>r.fulfill({contentType:'text/javascript',body:data}))});
   await ask(page,'wandering albatross');assert.equal(await page.locator('.study-search-hit').count(),0);assert.equal(await page.locator('[data-find=files]').count(),0,'no files, no offer');
   await page.evaluate(([id,text])=>new Promise((yes,no)=>{const r=indexedDB.open('psychdesk-textbooks',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onerror=()=>no(r.error);r.onsuccess=()=>{const t=r.result.transaction('files','readwrite'),s=t.objectStore('files');s.put({blob:new Blob([text]),name:'a.md',known:true},id+':md');s.put({blob:new Blob(['%PDF-1.4']),name:'a.pdf',known:true},id+':pdf');t.oncomplete=()=>{r.result.close();localStorage.setItem('psychdesk-textbooks-have',JSON.stringify({[id]:['md','pdf']}));yes();};};}),[id,text]);
   await ask(page,'wandering albatros');await page.locator('#searchResults [data-find=files]').click();
   const hit=page.locator('.study-search-hit');await hit.waitFor();assert.match(await hit.innerText(),/Sleep\nChapter 2 · Biopsychology\nThe <b>wandering<\/b> albatross sleeps/);
   await hit.click();await page.waitForFunction(()=>/textbooks/.test(location.hash));
   const frame=page.frameLocator('#companionFrame');await frame.locator('.is-found',{hasText:'albatross'}).waitFor(); // the text, although a PDF is kept too
   await done(page);
  }),
  part('failure',async()=>{ // One list that does not arrive leaves the others, and can be asked for again.
   let broken=true;const page=await open(1440,900,{route:page=>page.route(/topic-parts\.json|practice-index\.json/,r=>broken?r.abort():r.continue())});
   await ask(page,'working memory');await page.locator('[data-find-again]').waitFor();
   assert.ok(await group(page,'Book topics').locator('.study-search-hit').count());assert.equal(await group(page,'Questions').count(),0);
   broken=false;await page.locator('[data-find-again]').click();await group(page,'Questions').waitFor();assert.equal(await page.locator('[data-find-again]').count(),0);
   await done(page);
  })
 ]);
 await browser.close();if(failed.length){console.error('Failed: '+failed.join(', '));process.exitCode=1;}
})().catch(e=>{console.error(e);process.exit(1);});

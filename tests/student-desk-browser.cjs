/* What a student does with the site, screen by screen. Needs the local server on port 8765 and playwright.
   Reading places, the dictionary under a tapped word, the timer across tabs and the review order are in
   student-part1-browser.cjs. Google is never contacted. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const BASE=process.env.BASE_URL||'http://127.0.0.1:8765/',SIZES={desktop:{width:1280,height:800},phone:{width:390,height:844}};
const old=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/before-student-desk.json'),'utf8'));
const KEY={bio:'psychdesk-reader:biological-psychology:kalat:14e:9780357798126',pinel:'psychdesk-reader:biopsychology-pinel-11e',dsm:'psychdesk-reader:dsm5:apa:2013:9780890425541:checkpoint'};
(async()=>{
 const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 async function desk(size,{seed,reduced=true}={}){
  const context=await browser.newContext({viewport:SIZES[size],serviceWorkers:'block',reducedMotion:reduced?'reduce':'no-preference',acceptDownloads:true}),outside=[],errors=[];
  await context.route(url=>!url.href.startsWith(BASE),route=>{outside.push(route.request().url());return route.abort();});
  await context.addInitScript(()=>localStorage.setItem('psychdesk-tour-v1','done'));
  if(seed)await context.addInitScript(seed=>{if(!sessionStorage.getItem('seeded')&&window===top){for(const [k,v] of Object.entries(seed))localStorage.setItem(k,v);sessionStorage.setItem('seeded','1');}},seed);
  const page=await context.newPage();page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));
  const t={page,context,outside,errors,
   go:async(address='')=>{await page.goto(BASE+address);await page.waitForFunction(()=>window.PsychDeskCore?.ready);},
   data:fn=>page.evaluate(fn),
   async book(id,part=0,topic){
    await page.evaluate(id=>{location.hash='#companion/'+id;},id);
    await page.waitForFunction(()=>document.querySelector('#companionWorkspace.has-reader-bar:not(.is-opening)'));
    const frame=page.frames().find(f=>new URL(f.url()).pathname.endsWith('/'+id+'.html'));
    await frame.waitForFunction(()=>window.PsychDeskPlace);
    if(part!==null){
     await frame.evaluate(([n,topic])=>{const list=PARTS.filter(p=>p.classroomNotes?.length),p=list[n];PsychDeskPlace.go(p.id,topic===undefined?'':p.classroomNotes[topic].headingId);},[part,topic]);
     await frame.waitForSelector('.reader-title,.reader>h1');await frame.waitForSelector('.pd-modes:not([hidden])');await page.waitForTimeout(500);
    }
    return frame;
   },
   async close(){assert.deepEqual(errors,[]);await context.close();}};
  return t;
 }
 const only=process.env.ONLY,section=async(name,run)=>{if(only&&!name.startsWith(only+' '))return;await run();console.log('ok  '+name);};
 try{
  await section('4 The phone Bookshelf has a button for the book on show',async()=>{
   for(const reduced of [false,true]){
    const t=await desk('phone',{reduced});await t.go();
    if(!reduced)await t.page.waitForFunction(()=>window.PsychDeskShelf3D&&!document.querySelector('.shelf3d-still'),null,{timeout:40000});
    const seen=await t.page.evaluate(()=>{
     const box=e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height};};
     const button=[...document.querySelectorAll('.shelf3d-go .shelf3d-open,.desk-book-read')].find(e=>e.getClientRects().length);
     return {button:box(button),text:button.textContent,nav:box(document.querySelector('.bottom-nav')).top,tools:document.querySelector('.shelf3d-tools')&&box(document.querySelector('.shelf3d-tools'))};
    });
    assert.match(seen.text,/Open study notes/);assert.ok(seen.button.bottom<=seen.nav&&seen.button.top>0,'visible without scrolling '+JSON.stringify(seen));assert.ok(seen.button.height>=44);
    if(seen.tools)assert.ok(seen.button.bottom<=seen.tools.top,'clear of Index, Wave and Shelf');
    await t.close();
   }
  });

  await section('5 Work in books is in the record, the backup and each account',async()=>{
   // A browser as the earlier release left it.
   let t=await desk('desktop',{seed:old.storage});await t.go();
   const state=await t.data(()=>{const d=PsychDeskCore.getData();return {notes:d.notes.length,card:d.cards.find(c=>c.id==='c1'),readers:d.readers,raw:Object.keys(localStorage).filter(k=>k.startsWith('psychdesk-reader:')).sort()};});
   assert.equal(state.notes,1);assert.equal(state.card.interval,5);
   for(const key of Object.values(KEY)){
    const before=JSON.parse(old.storage[key]),now=state.readers[key];
    for(const field of ['done','bookmarks','notes','highlights'])assert.deepEqual(now[field],before[field],key+' '+field);
    assert.equal(now.resume.partId,before.resume.partId);
   }
   assert.deepEqual(state.raw,Object.values(KEY).sort(),'the original records are still there');
   // A book opens where it was left, and new work goes into the record.
   let frame=await t.book('biopsychology-pinel-11e',null);await frame.evaluate(()=>{PsychDeskPlace.go(state.resume.partId,'');});await frame.waitForSelector('.reader-title');
   await frame.evaluate(()=>{state.notes[currentPart.id]+=' And more.';save();});
   assert.match(await t.data(()=>JSON.stringify(PsychDeskCore.getData().readers)),/And more\./);
   // Another account on the same browser sees none of it.
   await t.page.evaluate(()=>{PsychDeskCompanion.exit();PsychDeskCore.useStorageKey('psychdesk-user-someone');});
   assert.deepEqual(await t.data(()=>PsychDeskCore.getData().readers||{}),{});
   await t.page.evaluate(()=>PsychDeskCore.useStorageKey('psychdesk-v1'));
   // The backup holds the books, and opens in a clean browser.
   await t.page.evaluate(()=>PsychDeskCore.settings());
   const [file]=await Promise.all([t.page.waitForEvent('download'),t.page.locator('[data-action=export]').first().click()]);
   const backup=fs.readFileSync(await file.path(),'utf8');assert.match(backup,/And more\./);await t.close();
   t=await desk('desktop');await t.go();
   const restore=async text=>{t.page.once('dialog',d=>d.accept());await t.page.evaluate(()=>PsychDeskCore.settings());const [picker]=await Promise.all([t.page.waitForEvent('filechooser'),t.page.locator('[data-action=import]').first().click()]);await picker.setFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(text)});};
   await restore(backup);await t.page.waitForFunction(()=>/And more\./.test(JSON.stringify(PsychDeskCore.getData().readers||{})));
   // A backup made before books were part of it still opens, and does not take the books away.
   assert.equal(old.backup.readers,undefined);
   await restore(JSON.stringify({...old.backup,notes:[...old.backup.notes,{id:'n2',title:'Older file',body:'Still opens',tags:'',createdAt:'2026-12-02T10:00:00.000Z',updatedAt:'2026-12-02T10:00:00.000Z'}]}));
   await t.page.waitForFunction(()=>PsychDeskCore.getData().notes.some(n=>n.id==='n2'));
   assert.match(await t.data(()=>JSON.stringify(PsychDeskCore.getData().readers)),/And more\./);await t.close();
  });

  await section('7 Look-up searches this book, the dictionary, then the other books',async()=>{
   const t=await desk('desktop');await t.go();const frame=await t.book('biopsychology-pinel-11e',0);
   assert.equal(await t.data(()=>Boolean(window.PsychDeskTopicIndex)),false,'the index is not loaded before it is wanted');
   await t.page.evaluate(()=>PsychDeskCompanion.lookup('synapse'));
   const results=t.page.locator('#companionLookupResults');await results.locator('h3',{hasText:'This book'}).waitFor();
   const groups=(await results.locator('section>h3').allTextContents()).map(x=>x.split(' · ')[0]);
   assert.deepEqual(groups,['This book','Dictionary','Other books']);
   const link=results.locator('a').first(),title=await link.locator('strong').textContent();await link.click();
   await frame.waitForFunction(title=>[...document.querySelectorAll('.classroom-topic')].some(t=>{const r=t.getBoundingClientRect();return t.textContent.includes(title)&&r.top>-20&&r.top<innerHeight/2;}),title);
   assert.equal(t.context.pages().length,1,'it opens here, not in a new tab');await t.close();
  });

  await section('8 The same four choices for selected text, and a card that leads back',async()=>{
   for(const id of ['biological-psychology-14e','dsm5-2013']){
    const t=await desk('desktop');await t.go();const frame=await t.book(id,2);
    const select=()=>frame.evaluate(()=>{const p=[...document.querySelectorAll('p[data-para]')].find(e=>e.getClientRects().length&&e.textContent.length>80),walk=document.createTreeWalker(p,4),text=[];let n;while(n=walk.nextNode())text.push(n);const long=text.sort((a,b)=>b.length-a.length)[0],r=document.createRange();r.setStart(long,0);r.setEnd(long,Math.min(30,long.length));p.scrollIntoView({block:'center'});const s=getSelection();s.removeAllRanges();s.addRange(r);return s.toString().trim();});
    await select();const menu=frame.locator('#selectionMenu');await menu.waitFor();
    assert.deepEqual((await menu.locator('button').allTextContents()).map(x=>x.trim()),['Highlight','Quote to notes','Look up','Make a card'],id);
    const quote=await select();await menu.waitFor();await menu.locator('button',{hasText:'Make a card'}).click();
    const form=t.page.locator('#cardForm');await form.waitFor();assert.equal((await form.locator('[name=answer]').inputValue()).trim(),quote);
    await form.locator('[name=question]').fill('My question?');await form.locator('[name=answer]').fill('My edited answer');await form.locator('button.primary[type=submit]').click();
    const card=await t.data(()=>PsychDeskCore.getData().cards.at(-1));assert.equal(card.answer,'My edited answer');assert.match(card.source,new RegExp('^#companion/'+id+'/read%3D'));
    await t.page.evaluate(()=>{PsychDeskCompanion.exit();PsychDeskCore.setTab('cards');});await t.page.locator('[data-action=beginReview]').click();await t.page.locator('#reviewRoom a',{hasText:'Open in book'}).click();
    await t.page.waitForFunction(id=>location.hash.startsWith('#companion/'+id+'/read'),id);await t.close();
   }
  });

  await section('10 The chosen mode is marked on a phone, and Tools can be closed at every size',async()=>{
   const t=await desk('phone');await t.go();const frame=await t.book('biopsychology-pinel-11e',0);
   for(const mode of ['revise','recall','learn']){
    await frame.locator('[data-pd-mode='+mode+']').click();
    assert.deepEqual(await frame.evaluate(()=>[...document.querySelectorAll('.pd-modes button')].filter(b=>getComputedStyle(b).textDecorationLine==='underline').map(b=>b.dataset.pdMode)),[mode]);
   }
   const panel=t.page.locator('#companionTools'),open=async()=>{await frame.locator('.pd-more').click();await frame.locator('.pd-options button',{hasText:'Tools'}).click();await panel.waitFor();};
   await open();await panel.locator('.companion-tools-close').click();await panel.waitFor({state:'hidden'});assert.equal(await frame.evaluate(()=>document.activeElement.className.includes('pd-more')),true,'back to Menu');
   await open();await t.page.locator('#companionNote').focus();await t.page.keyboard.press('Escape');await panel.waitFor({state:'hidden'});await t.close();
   // At 1280 the open panel leaves a book's front page too narrow for the full bar: the word Tools must stay in it.
   const d=await desk('desktop');await d.go('#companion/biopsychology-pinel-11e');await d.page.waitForFunction(()=>document.querySelector('#companionWorkspace.has-reader-bar:not(.is-opening)'));
   const word=d.page.frameLocator('#companionFrame').locator('.pd-tools');await word.click();await d.page.locator('#companionTools').waitFor();await word.click();await d.page.locator('#companionTools').waitFor({state:'hidden'});await d.close();
  });

  await section('11 Chapters are called chapters',async()=>{
   const t=await desk('desktop');await t.go();
   for(const [id,modules] of [['biopsychology-pinel-11e',false],['counseling-psychotherapy-corey-9e',false],['singh-research-methods',false],['biological-psychology-14e',true]]){
    const frame=await t.book(id,1),words=await frame.evaluate(()=>document.body.innerText);
    assert.doesNotMatch(words,/Go to part|through part|companion-written|Notes \d+ ?\/ ?\d+/i,id);
    assert.equal(/\bmodule\b/i.test(words),modules,id+(modules?' has several modules to a chapter':' has none'));
   }
   await t.close();
  });

  await section('12 The front page of a book: below the cover on a phone, Start and then Continue',async()=>{
   for(const id of ['biopsychology-pinel-11e','dsm5-2013']){
    const t=await desk('phone');await t.go();let frame=await t.book(id,null);
    const look=()=>frame.evaluate(()=>{const b=document.querySelector('#continueBtn').getBoundingClientRect(),c=document.querySelector('.book-cover')?.getBoundingClientRect(),f=document.querySelector('.featured').getBoundingClientRect();return {label:document.querySelector('#continueBtn').textContent.trim(),below:!c||!c.width||b.top>=c.bottom,wide:b.width/f.width};});
    await frame.waitForFunction(()=>document.querySelector('#continueBtn')?.textContent.trim()==='Start');
    const first=await look();assert.ok(first.below&&first.wide>.8,id+' '+JSON.stringify(first));
    frame=await t.book(id,1);await t.page.mouse.move(190,500);await t.page.mouse.wheel(0,500);await t.page.waitForTimeout(500);
    await frame.evaluate(()=>document.querySelector('#homeBtn').click());await frame.waitForFunction(()=>document.querySelector('#continueBtn')?.textContent.trim()==='Continue');await t.close();
   }
  });

  await section('13 Each browser tab says what is in it',async()=>{
   const t=await desk('desktop');await t.go();const title=text=>t.page.waitForFunction(text=>document.title===text,text);
   await title('Bookshelf · PsychDesk');await t.page.evaluate(()=>PsychDeskCore.setTab('dictionary'));await title('Dictionary · PsychDesk');
   const frame=await t.book('biopsychology-pinel-11e',1),chapter=await frame.evaluate(()=>document.querySelector('.reader-title').textContent.trim());
   await title(chapter+' · Biopsychology · PsychDesk');await t.page.evaluate(()=>PsychDeskCompanion.exit());await t.page.waitForFunction(()=>!/Biopsychology/.test(document.title));await t.close();
  });

  await section('16 Questions in a book become cards once',async()=>{
   const t=await desk('desktop');await t.go();
   for(const id of ['biopsychology-pinel-11e','dsm5-2013','biological-psychology-14e']){
    const frame=await t.book(id,1);await frame.locator('.pd-modes [data-pd-mode=recall]').click();
    const before=await t.data(()=>PsychDeskCore.getData().cards.length),single=frame.locator('.pd-add:not(.pd-add-chapter)').first();
    await frame.evaluate(()=>{const d=document.querySelector('#viewport .self-check-item details,#viewport details.self-check-item,#viewport details.q');if(d)d.open=true;});
    await single.evaluate(b=>b.click());assert.equal(await t.data(()=>PsychDeskCore.getData().cards.length),before+1,id);
    const all=frame.locator('.pd-add-chapter').first();await all.click();const after=await t.data(()=>PsychDeskCore.getData().cards.length);assert.ok(after>=before+1);
    await all.click();await single.evaluate(b=>b.click());assert.equal(await t.data(()=>PsychDeskCore.getData().cards.length),after,id+' adds nothing twice');
    const cards=await t.data(()=>PsychDeskCore.getData().cards.slice(-3));for(const c of cards)assert.match(c.source,/^#companion\/[\w-]+\/read%3D/);
   }
   await t.close();
  });

  await section('17 Home shows what is waiting, then Notes, then Books',async()=>{
   const t=await desk('desktop');await t.go();
   assert.equal(await t.page.locator('.desk-today').count(),0,'a new visitor sees no row of zeros');
   assert.deepEqual((await t.page.locator('#main .desktop-bookshelf section>h2').allTextContents()).slice(0,2),['Notes','Books']);
   const frame=await t.book('biopsychology-pinel-11e',1);const chapter=await frame.evaluate(()=>document.querySelector('.reader-title').textContent.trim());
   await t.page.mouse.move(640,500);await t.page.mouse.wheel(0,700);await t.page.waitForTimeout(600);
   await t.page.evaluate(()=>PsychDeskCore.commitChange(d=>{d.sessions.push({id:'s',day:PsychDeskCore.today(),minutes:25,subjectId:'',completedAt:new Date().toISOString()});d.cards.push({id:'c',question:'Q',answer:'A',due:PsychDeskCore.today(),subjectId:'',interval:0,reps:0});}));
   await t.page.evaluate(()=>PsychDeskCompanion.exit());const strip=t.page.locator('.desk-today');await strip.waitFor();
   const text=await strip.innerText();assert.match(text,/Continue reading/);assert.ok(text.includes(chapter));assert.match(text,/1\s*Cards? due/);assert.match(text,/25 \/ 60 min/);await t.close();
  });

  await section('18 One search for everything, on this device',async()=>{
   const t=await desk('desktop');const asked=[];t.page.on('request',r=>asked.push(r.url()));await t.go();
   assert.ok(!asked.some(u=>/search-index|topic-index|concepts\/index/.test(u)),'the index waits until it is used');
   await t.page.evaluate(()=>PsychDeskCore.commitChange(d=>{d.notes.push({id:'n',title:'Working memory and me',body:'x',tags:'',createdAt:'2026-12-01',updatedAt:'2026-12-01'});d.cards.push({id:'c',question:'What is working memory?',answer:'A',due:PsychDeskCore.today(),subjectId:'',interval:0,reps:0});}));
   await t.page.keyboard.press('Control+k');const field=t.page.locator('#studySearchInput');await field.waitFor();await field.fill('working memory');
   const groups=t.page.locator('#searchResults section>h2');await groups.filter({hasText:'Book topics'}).waitFor();
   const names=await groups.allTextContents();for(const name of ['Book topics','Concept Lab','Notes','Flashcards','Dictionary'])assert.ok(names.includes(name),name+' in '+names);
   const sent=t.outside.length;const hit=t.page.locator('#searchResults a.study-search-hit').first(),title=await hit.locator('strong').textContent();
   assert.equal(title.trim().toLowerCase(),'working memory','the exact title comes first');await hit.click();
   await t.page.waitForFunction(()=>document.querySelector('#companionWorkspace.has-reader-bar:not(.is-opening)'));
   const frame=t.page.frames().find(f=>f!==t.page.mainFrame()&&/\.html/.test(f.url()));
   await frame.waitForFunction(title=>[...document.querySelectorAll('.classroom-topic,.reader-title')].some(e=>{const r=e.getBoundingClientRect();return e.textContent.includes(title)&&r.height&&r.top>-20&&r.top<innerHeight/2;}),title.trim());
   assert.equal(t.outside.slice(sent).length+t.outside.filter(u=>/memory/i.test(u)).length,0,'the words stay on the device');
   // Inside a book the keys search the book, and a button leads to everything.
   await frame.evaluate(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true,bubbles:true})));
   assert.equal(await t.page.locator('#companionWorkspace').isVisible(),true);
   await frame.evaluate(()=>document.querySelector('.pd-search-all').click());await t.page.locator('#studySearchInput').waitFor();await t.close();
  });
  await section('19 A practice test with a score, and wrong answers into My cards',async()=>{
   const t=await desk('desktop');await t.go('#pd-concepts');const quiz=t.page.locator('#clabQuiz');await quiz.locator('button',{hasText:'Set up practice test'}).click();
   const books=quiz.locator('details');await books.first().waitFor();assert.equal(await books.count(),12);
   const book=books.filter({hasText:'Biopsychology'});await book.locator('summary').click();await book.locator('[name=chapter]').first().check();
   await quiz.locator('[name=count]').fill('3');await quiz.locator('[name=timer]').fill('10');await quiz.locator('button[type=submit]').click();
   for(const grade of ['right','wrong','right']){await quiz.locator('[data-practice-time]').waitFor();await quiz.locator('[data-reveal]').click();await quiz.locator('[data-grade='+grade+']').click();}
   assert.match(await quiz.innerText(),/2 of 3 correct · 67%/);await quiz.locator('[data-save-wrong]').click();await quiz.locator('[data-practice-status]',{hasText:'1 card added'}).waitFor();
   const card=await t.data(()=>PsychDeskCore.getData().cards.at(-1));assert.equal(card.sourceInfo.bookId,'biopsychology-pinel-11e');
   await quiz.locator('[data-save-wrong]').click();await quiz.locator('[data-practice-status]',{hasText:'already'}).waitFor();await t.close();
  });

  await section('20 The syllabus appears when it is asked for, and remembers',async()=>{
   const t=await desk('desktop');await t.go();const link=t.page.locator('.rail-link[data-tab=syllabus]');assert.equal(await link.isVisible(),false);
   await t.page.evaluate(()=>PsychDeskCore.settings());await t.page.locator('#syllabusEnabled').check();await t.page.keyboard.press('Escape');await link.click();
   const courses=t.page.locator('.syllabus-course');await courses.first().waitFor();assert.equal(await courses.count(),5);
   const first=courses.first();await first.locator('summary').click();await first.locator('[data-syllabus-done]').first().check();await first.locator('[data-syllabus-date]').fill('2027-03-15');
   await t.page.reload();await t.page.waitForFunction(()=>document.querySelector('.syllabus-course'));await first.locator('summary').click();
   assert.equal(await first.locator('[data-syllabus-done]').first().isChecked(),true);assert.equal(await first.locator('[data-syllabus-date]').inputValue(),'2027-03-15');
   const topic=first.locator('.syllabus-links a').first(),name=(await topic.textContent()).trim();await topic.click();
   await t.page.waitForFunction(()=>document.querySelector('#companionWorkspace.has-reader-bar:not(.is-opening)'));const frame=t.page.frames().find(f=>f!==t.page.mainFrame()&&/\.html/.test(f.url()));
   await frame.waitForFunction(name=>[...document.querySelectorAll('.classroom-topic')].some(e=>{const r=e.getBoundingClientRect();return e.textContent.includes(name)&&r.top>-20&&r.top<innerHeight/2;}),name);await t.close();
  });

  await section('21 All twelve books are in Concept Lab',async()=>{
   const t=await desk('desktop');await t.go('#pd-concepts');await t.page.locator('.clab-find [data-book]').first().waitFor();assert.equal(await t.page.locator('.clab-find [data-book]').count(),12);
   const found=await t.data(async()=>{const list=await (await fetch('concepts/index.json?v=7')).json(),out=[];for(let b=0;b<list.length;b++){await PsychDeskConcepts.open(b,0);for(let i=0;i<60&&!document.querySelector('.clab-lesson');i++)await new Promise(r=>setTimeout(r,50));out.push([list[b].name,document.querySelector('.clab-lesson h1')?.textContent===list[b].concepts[0][0]]);}return out;});
   assert.equal(found.length,12);for(const [name,right] of found)assert.ok(right,name);await t.close();
  });
  console.log('STUDENT_DESK_OK');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});

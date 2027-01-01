'use strict';
// The shared look, mostly on a computer: one size for each control, names instead of file ids, nothing past the edge.
// Serve the repo on 127.0.0.1:8765 first.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const used=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/before-student-desk.json'),'utf8')).storage; // a desk with reading in it
const base=process.env.BASE_URL||'http://127.0.0.1:8765/',only=process.env.ONLY;
(async()=>{
 const browser=await chromium.launch({args:['--disable-3d-apis'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})}),failed=[];
 const open=async(width=1440,height=900,theme='dark',saved={})=>{
  const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block',reducedMotion:'reduce'});page.errors=[];page.setDefaultTimeout(12000);page.on('pageerror',e=>page.errors.push(e.message));
  await page.addInitScript(([theme,saved])=>{if(window===top&&!localStorage.getItem('psychdesk-tour-v1'))for(const [key,value] of Object.entries({...saved,'psychdesk-tour-v1':'done','psychdesk-theme':theme}))localStorage.setItem(key,value);},[theme,saved]);
  await page.route(u=>!u.href.startsWith(base),r=>r.abort());
  await page.goto(base);await page.waitForFunction(()=>window.PsychDeskCore?.ready&&document.querySelector('.desk-book-item'));return page;
 };
 const add=(page,part)=>page.evaluate(part=>PsychDeskCore.commitChange(d=>{const now=new Date().toISOString();
  if(part.card)d.cards.push({id:'c1',question:'What is reliability?',answer:'How steady a measure is.',subjectId:'cog',due:now.slice(0,10),interval:0,reps:0});
  if(part.source)d.research.push({id:'r1',title:'The magical number seven',authors:'Miller, G.',year:1956,journal:'Psychological Review',type:'article',subjectId:'cog',createdAt:now,updatedAt:now});
  if(part.note)d.notes.push({id:'n1',title:'First note',content:'Text',subjectId:'cog',createdAt:now,updatedAt:now});
  if(part.syllabus)d.preferences.syllabusEnabled=true;}),part);
 const show=(page,tab)=>page.evaluate(async tab=>{await PsychDeskCore.setTab(tab);},tab);
 const part=async(name,run)=>{if(only&&only!==name)return;try{await run();console.log('ok   '+name);}catch(e){failed.push(name);console.log('FAIL '+name+': '+e.message.split('\n').slice(0,6).join(' '));}};
 const done=async page=>{assert.deepEqual(page.errors,[]);await page.close();};
 await Promise.all([
  part('today',async()=>{ // The strip under the header uses the whole row, and the links of one row of books line up.
   for(const [width,height] of [[1440,900],[1024,768]]){
    const page=await open(width,height,'dark',used);await page.locator('#deskToday .desk-continue').waitFor();
    const r=await page.evaluate(()=>{const w=s=>document.querySelector(s)?.getBoundingClientRect();
     return {strip:w('#deskToday').width,row:w('.desktop-bookshelf').width,title:w('#deskToday .desk-continue strong').width,
      links:[...document.querySelectorAll('.desk-bookshelf-section .desk-book-item')].map(e=>[Math.round(e.getBoundingClientRect().top),Math.round(e.querySelector('.desk-book-read').getBoundingClientRect().top)])};});
    assert.ok(r.strip>r.row*.95,`Today is ${Math.round(r.strip)} of ${Math.round(r.row)} px wide at ${width}`);assert.ok(r.title>120,'The book has room for its name: '+r.title);
    const rows={};for(const [top,link] of r.links)(rows[top]||=new Set()).add(link);
    for(const links of Object.values(rows))assert.equal(links.size,1,'Links of one row of books share a line: '+[...links]);
    await done(page);
   }
  }),
  part('search',async()=>{ // Every filter can be reached, and a result says which book it is from.
   const page=await open();await page.keyboard.press('Control+k');await page.locator('#studySearchInput').waitFor();
   const past=await page.evaluate(()=>[...document.querySelectorAll('#main [data-extras=filterSearch]')].filter(e=>e.getBoundingClientRect().right>document.querySelector('#main').getBoundingClientRect().right).map(e=>e.textContent));
   assert.ok(await page.locator('#main [data-extras=filterSearch]').count()>8);assert.deepEqual(past,[],'Filters past the edge');
   await page.fill('#studySearchInput','memory');await page.waitForFunction(()=>/Biological Psychology|biological-psychology-14e/.test(document.querySelector('#searchResults').innerText));
   const text=await page.locator('#searchResults').innerText();
   assert.doesNotMatch(text,/undefined|[a-z]+-\d+e\b/,'Books have names');await done(page);
  }),
  part('references',async()=>{ // Filters come with the first source, and a draft ends each part with one full stop.
   const page=await open();await show(page,'research');await page.locator('.ref-quick-add').waitFor();
   assert.equal(await page.locator('.ref-controls').count(),0,'Nothing to filter yet');
   await add(page,{source:true});await show(page,'research');await page.locator('.ref-controls').waitFor();
   assert.equal(await page.evaluate(()=>/\.\.\s*\(/.test(document.querySelector('#main').innerText)),false,'One full stop after an initial');
   assert.match(await page.locator('#main').innerText(),/Miller, G\. \(1956\)/);await done(page);
  }),
  part('cards',async()=>{ // Numbers, labels and the question read as on every other screen.
   const page=await open();await add(page,{card:true});await show(page,'cards');await page.locator('.review-q').waitFor();
   const labels=await page.evaluate(()=>[...document.querySelectorAll('#main .stat-label,#main .eyebrow,#main .field label')].filter(e=>e.checkVisibility()).map(e=>e.innerText));
   assert.ok(labels.length>3);for(const label of labels)assert.ok(label!==label.toUpperCase(),'Not in capitals: '+label);
   const style=await page.evaluate(()=>({head:getComputedStyle(document.querySelector('#main .section-row h2')).color,ink:getComputedStyle(document.querySelector('.review-q')).color}));
   assert.equal(style.head,style.ink,'One ink for headings');await done(page);
  }),
  part('library',async()=>{
   const page=await open();await add(page,{note:true});await show(page,'files');await page.locator('.library-toolbar').waitFor();
   assert.doesNotMatch(await page.locator('#main').innerText(),/\b1 (notes|files|PDFs|links)\b/i);await done(page);
  }),
  part('focus',async()=>{ // Boxes to tick are 20 px with a 44 px row; folds all carry the same mark.
   const page=await open();await show(page,'focus');await page.locator('.focus-room-optional>summary').click();
   const ticks=await page.evaluate(()=>[...document.querySelectorAll('#main input[type=checkbox]')].filter(e=>e.checkVisibility()).map(e=>[Math.round(e.getBoundingClientRect().width),Math.round(e.closest('label').getBoundingClientRect().height)]));
   assert.ok(ticks.length>1);for(const [box,row] of ticks){assert.equal(box,20);assert.ok(row>=44,'Row '+row);}
   assert.doesNotMatch(await page.locator('#main').innerText(),/⌄/);await done(page);
  }),
  part('settings',async()=>{ // Settings can be closed from the end of the list as well as from the top.
   for(const theme of ['dark','light']){
    const page=await open(1280,720,theme);await page.click('#settingsBtn');await page.locator('#modalRoot .settings-section').first().waitFor();
    const r=await page.evaluate(()=>{const m=document.querySelector('#modalRoot .modal');const box=[m,...m.querySelectorAll('*'),m.parentElement].find(e=>e.scrollHeight>e.clientHeight+80&&/auto|scroll/.test(getComputedStyle(e).overflowY));box.scrollTo({top:box.scrollHeight,behavior:'instant'});
     const c=m.querySelector('.close'),q=c.getBoundingClientRect(),hit=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);return {moved:box.scrollTop,size:[q.width,q.height],hit:!!hit&&c.contains(hit),notes:Math.min(...[...m.querySelectorAll('.note')].map(e=>parseFloat(getComputedStyle(e).fontSize)))};});
    assert.ok(r.moved>80);assert.ok(r.hit,'Close is still there at the end of the list');assert.ok(Math.min(...r.size)>=44);assert.ok(r.notes>=14,'Explanations are '+r.notes+' px');
    await page.locator('#modalRoot .close').click();await page.waitForFunction(()=>!document.querySelector('#modalRoot .modal'));await done(page);
   }
  }),
  part('dictionary',async()=>{ // Importing is one fold away and stays as it was left; the chosen filter is announced.
   const page=await open();await show(page,'dictionary');await page.locator('#psyOwnGlossary').waitFor({timeout:8000});
   assert.equal(await page.locator('#psyPackImportBtn').isVisible(),false);await page.click('#psyOwnGlossary>summary');
   await page.click('[data-psy=category][data-value=Learning]');await page.locator('#psyPackImportBtn').waitFor();
   assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('[data-psy=category][aria-pressed=true]')].map(e=>e.dataset.value)),['Learning']);await done(page);
  }),
  part('touch',async()=>{ // On a phone every button of the frame and of a book's own bar is 44 px to touch, and words in the World can be read.
   const small=(page,selector)=>page.evaluate(selector=>[...document.querySelectorAll(selector)].filter(e=>e.checkVisibility()&&e.offsetWidth>2).map(e=>{const r=e.getBoundingClientRect();return [(e.ariaLabel||e.textContent).trim().slice(0,30),Math.round(r.width),Math.round(r.height)];}).filter(([,w,h])=>w<44||h<44),selector);
   const page=await open(390,844);assert.ok(await page.locator('.topbar button:visible').count()>3);assert.deepEqual(await small(page,'.topbar button'),[]);
   for(const width of [320,360,390]){await page.setViewportSize({width,height:740});
    const bar=await page.evaluate(()=>[...document.querySelectorAll('.topbar .brand-mark,.topbar .brand strong,.topbar button')].filter(e=>e.offsetWidth>2).map(e=>e.getBoundingClientRect()).map(r=>[r.left,r.right,r.top+r.height/2]));
    bar.reduce((a,b)=>{assert.ok(b[0]>=a[1]-1&&Math.abs(a[2]-b[2])<3,'One row, nothing over another at '+width);return b;});}
   await page.setViewportSize({width:390,height:844});
   await show(page,'dictionary');await page.locator('[data-psy=toggleSaved]').waitFor();assert.deepEqual(await small(page,'[data-psy=category],[data-psy=toggleSaved]'),[]);
   for(const book of ['icd-11-cddr','dsm5-2013']){await page.goto(base+book+'.html');await page.locator('#continueBtn').waitFor();assert.deepEqual(await small(page,'.topbar button,body>header button,.library button'),[],book);}
   // A long word stays inside its chapter card, also on the narrowest phone.
   for(const book of ['icd-11-cddr','short-textbook-psychiatry-ahuja-7e']){await page.goto(base+book+'.html');await page.locator('.chapter-card').first().waitFor();
    for(const width of [320,390]){await page.setViewportSize({width,height:740});
     assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('.chapter-card h3')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent)),[],book+' at '+width);
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),book+' moves sideways at '+width);}}
   await page.goto(base+'world/index.html');
   assert.ok(await page.evaluate(()=>Math.min(...[...document.querySelectorAll('.world-shell *')].filter(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())).map(e=>parseFloat(getComputedStyle(e).fontSize))))>=12,'World text is 12 px or more');
   await done(page);
  }),
  part('back',async()=>{ // Back returns to the place on the page before, a reload stays there, and a phone's Back closes only the dialog.
   const page=await open(390,844),at=y=>page.waitForFunction(y=>Math.abs(scrollY-y)<3,y,{timeout:5000});
   for(const tab of ['dictionary','timeline']){await show(page,tab);await page.waitForFunction(()=>document.documentElement.scrollHeight>1800);await page.evaluate(()=>scrollTo(0,700));await page.waitForTimeout(150);
    await show(page,'tools');await at(0);await page.goBack();await page.waitForFunction(tab=>location.hash==='#pd-'+tab,tab);await page.waitForTimeout(500);await at(700);}
   for(const tab of ['timeline','dictionary']){await show(page,'tools');await show(page,tab);await page.waitForFunction(()=>document.documentElement.scrollHeight>1800);await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>{scrollTo(0,900);done();}))));await page.waitForTimeout(700);await page.reload();await page.waitForFunction(()=>window.PsychDeskCore?.ready);await at(900);}
   // Another visit opens the page where it was left, and a reader who scrolls at once is not pulled back.
   for(const scrolls of [false,true]){await show(page,'today');await page.reload();await page.waitForFunction(()=>window.PsychDeskCore?.ready);await show(page,'dictionary');await at(900);
    if(scrolls){await page.mouse.move(195,400);await page.mouse.wheel(0,-400);await at(500);await page.waitForTimeout(400);await at(500);}}
   // The browser turns a phone's Back into a close request; here it is asked for directly.
   await page.evaluate(()=>{const Real=window.CloseWatcher;window.CloseWatcher=class extends Real{constructor(...a){super(...a);window.__watch=this;}};});
   await show(page,'cards');const entries=await page.evaluate(()=>history.length);
   for(let i=0;i<2;i++){await page.evaluate(()=>window.PsychDeskCore.cardForm());await page.locator('#modalRoot .modal').waitFor();await page.evaluate(()=>window.__watch.requestClose());await page.waitForFunction(()=>!document.querySelector('#modalRoot .modal'));}
   assert.deepEqual(await page.evaluate(()=>[location.hash,history.length]),['#pd-cards',entries]);
   await done(page);
  }),
  part('pictures',async()=>{ // Biological Psychology opens with its words; a chapter's pictures are fetched when one of them is near.
   const page=await open(1280,800),asked=[];page.on('request',r=>{if(/pictures-\d+/.test(r.url()))asked.push(r.url().match(/pictures-\d+/)[0]);});
   await page.goto(base+'biological-psychology-14e.html');await page.locator('.chapter-card').first().waitFor();assert.deepEqual(asked,[]);
   assert.ok(await page.evaluate(()=>document.documentElement.outerHTML.length)<8e6,'The pictures are not in the page');
   await page.evaluate(()=>location.hash='read=bp14-m1-1');await page.locator('.classroom-topic').first().waitFor();
   await page.evaluate(()=>{document.querySelectorAll('#viewport details').forEach(d=>d.open=true);document.querySelector('#viewport .book-figure img').scrollIntoView();});
   await page.waitForFunction(()=>{const img=document.querySelector('#viewport .book-figure img');return img.complete&&img.naturalWidth>100&&/^data:image\/webp/.test(img.src);});
   assert.deepEqual([...new Set(asked)],['pictures-01']);assert.equal(asked.length,1,'One request for the chapter');
   assert.equal(await page.evaluate(async()=>{let n=0;for(const p of PARTS)for(const f of p.classroomFigures||[]){const i=new Image();i.src=await loadPicture(f.image);await i.decode();n++;}return n;}),136);
   await done(page);
  }),
 ]);
 await browser.close();
 if(failed.length){console.error('Failed: '+failed.join(', '));process.exit(1);}console.log('The shared look holds on a computer.');
})().catch(e=>{console.error(e);process.exit(1);});

/* Study data is not lost or misused: two open tabs keep each other's work, a hostile
   backup stays plain text, and every book that was opened once also opens offline.
   Uses a throwaway browser profile; nothing is sent to an account. */
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.BASE_URL||'http://127.0.0.1:8765/';
const prepare=async context=>{
 await context.addInitScript(()=>localStorage.setItem('psychdesk-tour-v1','done'));
 await context.route(/gstatic|googleapis|google\.com|jsdelivr|cdnjs/,route=>route.abort());
};
const open=async context=>{const page=await context.newPage();await page.goto(base);await page.waitForFunction(()=>window.PsychDeskCore&&document.querySelector('#main')?.children.length);return page;};
const change=(page,code)=>page.evaluate(code=>PsychDeskCore.commitChange(data=>new Function('data',code)(data)),code);
// Browsers pass storage between tabs with a short delay.
const stored=async page=>{await page.waitForTimeout(250);return page.evaluate(()=>JSON.parse(localStorage.getItem('psychdesk-v1')));};

async function twoTabs(browser){
 const context=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'});await prepare(context);
 const one=await open(context),two=await open(context);
 const note=(id,body)=>`data.notes.push({id:'${id}',title:'${id}',body:'${body}',subjectId:'',updatedAt:new Date().toISOString()})`;
 await change(one,note('first','a'));await change(two,note('second','b'));
 assert.deepEqual((await stored(one)).notes.map(n=>n.id).sort(),['first','second'],'Both tabs keep their note');
 await one.waitForFunction(()=>PsychDeskCore.getData().notes.length===2,null,{timeout:5000});
 // Saved in the same moment, before either tab has heard from the other.
 await Promise.all([change(one,note('third','c')),change(two,note('fourth','d'))]);
 await one.waitForTimeout(300);
 assert.equal((await stored(one)).notes.length,4,'Simultaneous saves both survive');
 // Three tabs saving as fast as they can, each also deleting some of its own notes.
 const three=await open(context),before=(await stored(one)).notes.length;
 await Promise.all([one,two,three].map((page,index)=>page.evaluate(async index=>{
  for(let i=0;i<30;i++){
   const id='rush-'+index+'-'+i;
   PsychDeskCore.commitChange(data=>data.notes.push({id,title:id,body:''}));
   if(i%5===4)PsychDeskCore.commitChange(data=>{data.notes=data.notes.filter(note=>note.id!=='rush-'+index+'-'+(i-2))});
   await new Promise(done=>setTimeout(done,Math.random()*6));
  }
 },index)));
 await one.waitForTimeout(700);
 const rushed=(await stored(one)).notes.map(note=>note.id),expected=[0,1,2].flatMap(index=>Array.from({length:30},(_,i)=>i).filter(i=>i%5!==2).map(i=>'rush-'+index+'-'+i));
 assert.deepEqual(expected.filter(id=>!rushed.includes(id)),[],'No note is lost in a rush');
 assert.equal(rushed.length,before+expected.length,'Deleted notes stay deleted, and nothing is doubled');
 for(const page of [one,two,three])assert.equal(await page.evaluate(()=>PsychDeskCore.getData().notes.length),rushed.length,'Every tab ends with the same notes');
 await three.close();
 // Different fields of one note, and a deletion that must stay deleted.
 await change(one,"data.notes.find(n=>n.id==='first').title='New title'");
 await change(two,"data.notes.find(n=>n.id==='first').body='New body';data.notes=data.notes.filter(n=>n.id!=='second')");
 await change(one,"data.preferences.dailyGoal=45");
 const end=await stored(one),first=end.notes.find(n=>n.id==='first');
 assert.deepEqual([first.title,first.body,end.preferences.dailyGoal],['New title','New body',45]);
 assert.ok(!end.notes.some(n=>n.id==='second'),'A note deleted in one tab does not come back from the other');
 // Someone is typing in one tab: a save in the other must not redraw the page under them.
 await one.evaluate(()=>PsychDeskCore.setTab('dictionary'));
 await one.waitForSelector('#main input[type=search]');
 await one.fill('#main input[type=search]','mem');
 await one.evaluate(()=>{document.querySelector('#main input[type=search]').dataset.kept='yes'});
 await change(two,note('fifth','e'));await one.waitForFunction(()=>PsychDeskCore.getData().notes.some(n=>n.id==='fifth'));
 assert.equal(await one.locator('#main input[data-kept=yes]').inputValue(),'mem');
 await context.close();
}

async function hostileBackup(browser){
 const context=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block',reducedMotion:'reduce'});await prepare(context);
 const page=await open(context);
 const accepted=await page.evaluate(()=>{
  const bad='x"><img src=x onerror="window.__ran=1"><b class="injected">',now=new Date().toISOString();
  const row={};for(const key of ['title','name','body','text','question','answer','term','definition','example','color','subject','due','day','createdAt','updatedAt','url','link','source','doi','authors','year','journal','era','people','description','note','quote','type','kind','status','category','summary','label'])row[key]=bad;
  const data=structuredClone(PsychDeskCore.getData()),done=[];
  data.subjects[0].name=bad;data.subjects[0].color=bad;
  for(const key of ['notes','tasks','cards','sessions','reviews','materials','stickies','inkNotes','research','boardItems','pdfHighlights','dictionaryEntries','timelineEvents','timelineAnnotations']){
   data[key]=[...(data[key]||[]),{...row,id:'bad-'+key,subjectId:data.subjects[0].id,minutes:5,page:1,materialId:'m',eventId:'bad-timelineEvents'}];done.push(key);
  }
  data.mindMaps=[{...row,id:'bad-map',nodes:[{...row,id:'n1',x:10,y:10},{...row,id:'n2',x:90,y:90}],edges:[{...row,id:'e1',from:'n1',to:'n2'}]}];
  data.dictionaryBookmarks=[bad];data.timelineBookmarks=[bad];
  PsychDeskCore.replaceData(data);return done.length;
 });
 assert.equal(accepted,14);
 const tabs=['today','concepts','dictionary','timeline','files','materials','reader-fast','research','stickies','ink','notes','focus','tools','recall','planner','board','mindmap','connections','insights','subjects','psychology','university'];
 for(const tab of tabs){
  await page.evaluate(tab=>PsychDeskCore.setTab(tab),tab);await page.waitForTimeout(250);
  const found=await page.evaluate(()=>[window.__ran||0,document.querySelectorAll('.injected').length,document.querySelectorAll('a[href^="javascript:" i]').length]);
  assert.deepEqual(found,[0,0,0],'Backup text ran or became page markup on '+tab);
 }
 await page.evaluate(()=>{PsychDeskCore.setTab('timeline')});
 await page.evaluate(()=>document.querySelector('[data-psy=selectEvent][data-id="bad-timelineEvents"]')?.click());await page.waitForTimeout(200);
 assert.equal(await page.evaluate(()=>window.__ran||document.querySelectorAll('.injected').length),0);
 await context.close();
}

// Rows that hold nothing but an id, as in a damaged file or one from another program. Each screen still opens, and the
// other rows are there. What a backup lacks may be missing on the screen; it may not take the screen away.
async function bareRows(browser){
 const context=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block',reducedMotion:'reduce'});await prepare(context);
 const page=await open(context),errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.evaluate(()=>{
  const data=structuredClone(PsychDeskCore.getData());
  for(const key of ['notes','tasks','cards','sessions','reviews','materials','stickies','inkNotes','research','pdfHighlights','dictionaryEntries','timelineEvents','timelineAnnotations'])data[key]=[...(data[key]||[]),{id:'bare-'+key}];
  data.notes.push({id:'whole',title:'A whole note',body:'With its words',updatedAt:new Date().toISOString()});PsychDeskCore.replaceData(data);
 });
 const broken=[];
 for(const tab of ['today','search','dictionary','timeline','files','research','stickies','ink','focus','tools','recall','planner','connections','subjects','concepts']){
  const before=errors.length;
  await page.evaluate(async tab=>{try{await PsychDeskCore.setTab(tab);}catch(error){window.__tabError=String(error);}},tab);await page.waitForTimeout(150);
  const found=await page.evaluate(()=>{const error=window.__tabError||'';window.__tabError='';return {error,words:(document.querySelector('#main')?.innerText||'').trim().length};});
  if(found.error||found.words<40||errors.length>before)broken.push(tab+': '+(found.error||errors.slice(before).join()||found.words+' letters'));
 }
 await page.evaluate(()=>PsychDeskCore.setTab('search'));const field=page.locator('#main input[type=search]').first();await field.fill('whole');
 await page.locator('#main').getByText('A whole note').first().waitFor({timeout:5000}).catch(()=>broken.push('search does not find the whole note'));
 assert.deepEqual(broken,[]);await context.close();
}

// "Last backup" is a promise: it may not name a backup that was never made.
async function backupDate(browser){
 const context=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block',acceptDownloads:true});await prepare(context);
 const page=await open(context),noted=()=>page.evaluate(()=>localStorage.getItem('psychdesk-last-export:psychdesk-v1'));
 await page.evaluate(()=>{window.__make=URL.createObjectURL;URL.createObjectURL=()=>{throw Error('no room for the file');};PsychDeskCore.settings();});
 const button=page.locator('#modalRoot [data-action=export]');await button.click();assert.equal(await noted(),null,'no file, no date');
 await page.evaluate(()=>{URL.createObjectURL=window.__make;});
 const [file]=await Promise.all([page.waitForEvent('download'),button.click()]);assert.match(file.suggestedFilename(),/^psychdesk-backup-.*\.json$/);
 assert.ok(Date.now()-Number(await noted())<60000);assert.match(await page.locator('#lastExport').innerText(),/today|just|now/i);
 await context.close();
}

/* Background preparation keeps an extract of each note in the browser's database. It may hold text of notes that
   still exist, in their present wording, and nothing else: not of deleted notes, earlier wordings or other accounts' keys. */
async function preparedExtracts(browser){
 const context=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'});await prepare(context);
 const page=await open(context);
 const rows=()=>page.evaluate(async()=>{
  const db=await new Promise((done,fail)=>{const r=indexedDB.open('psychdesk-autopilot-v1');r.onsuccess=()=>done(r.result);r.onerror=()=>fail(r.error);});
  const all=name=>new Promise((done,fail)=>{const r=db.transaction(name).objectStore(name).getAll();r.onsuccess=()=>done(r.result);r.onerror=()=>fail(r.error);});
  const found={extracts:await all('artifacts'),jobs:await all('jobs')};db.close();return found;
 });
 const until=async(what,test)=>{for(let i=0;i<60;i++){const found=await rows();if(test(found))return found;await page.waitForTimeout(150);}const found=await rows();assert.fail(what+': '+JSON.stringify({extracts:found.extracts.map(x=>x.key),jobs:found.jobs.map(x=>x.key+' '+x.state)}));};
 const note=(id,word)=>`data.notes.push({id:'${id}',title:'${id}',body:'Memory: the ability to keep ${word} for later use.',subjectId:'',updatedAt:new Date().toISOString()})`;
 // A leftover of an earlier release, one of another account, and the notes of this one.
 await page.evaluate(async()=>{
  const db=await new Promise((done,fail)=>{const r=indexedDB.open('psychdesk-autopilot-v1',1);r.onupgradeneeded=()=>{for(const name of ['jobs','artifacts','activity'])r.result.createObjectStore(name,{keyPath:'key'});};r.onsuccess=()=>done(r.result);r.onerror=()=>fail(r.error);});
  const tx=db.transaction('artifacts','readwrite');for(const who of ['psychdesk-v1','psychdesk-user-other'])tx.objectStore('artifacts').put({key:who+':note:gone:old',scope:who,sourceId:'gone',revision:'old',result:{text:'leftover'}});
  await new Promise(done=>{tx.oncomplete=done;});db.close();
 });
 await change(page,note('kept','apples'));await change(page,note('removed','secrets'));
 await until('Both notes are prepared, and the leftover is gone',x=>x.extracts.filter(e=>/:(kept|removed):/.test(e.key)).length===2&&!x.extracts.some(e=>e.key==='psychdesk-v1:note:gone:old'));
 for(const word of ['pears','plums']){await change(page,`const n=data.notes.find(n=>n.id==='kept');n.body='Memory: the ability to keep ${word} for later use.';n.updatedAt=new Date().toISOString()`);
  await until('Only the present wording is kept',x=>{const mine=x.extracts.filter(e=>e.key.includes(':kept:'));return mine.length===1&&JSON.stringify(mine).includes(word);});}
 // Also when background preparation is switched off.
 await page.evaluate(()=>localStorage.setItem('psychdesk-studio:psychdesk-v1:mode','"calm"'));
 await change(page,"data.notes=data.notes.filter(n=>n.id!=='removed')");
 const left=await until('A deleted note leaves nothing behind',x=>!x.extracts.concat(x.jobs).some(e=>e.key.includes(':removed:')));
 assert.ok(!JSON.stringify(left).includes('secrets'));assert.equal(left.extracts.filter(e=>e.key.includes(':kept:')).length,1,'The other note keeps its extract');
 assert.ok(left.extracts.some(e=>e.key.startsWith('psychdesk-user-other:')),'Another account’s extracts wait for that account');
 await context.close();
}

async function offlineBooks(browser){
 const context=await browser.newContext({viewport:{width:1280,height:800}});await prepare(context);
 const page=await open(context);
 await page.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:30000});
 const books=['biological-psychology-14e','psychopathology-9e','dsm5-2013','counseling-psychotherapy-corey-9e','social-psychology-branscombe-baron-14e'];
 const read=book=>(async()=>{const tab=await context.newPage();await tab.goto(base+book+'.html');
  await tab.waitForFunction(()=>document.body&&document.body.innerText.length>1000,null,{timeout:20000}).catch(()=>{});
  const length=await tab.evaluate(()=>document.body.innerText.length);await tab.close();return length;})();
 for(const book of books)assert.ok(await read(book)>1000,book+' opens online');
 await page.waitForTimeout(500);await context.setOffline(true);
 for(const book of books)assert.ok(await read(book)>1000,book+' opens offline');
 await context.close();
}
(async()=>{
 const browser=await chromium.launch({args:['--disable-3d-apis']});
 try{await Promise.all([twoTabs(browser),hostileBackup(browser),offlineBooks(browser),preparedExtracts(browser),bareRows(browser),backupDate(browser)]);console.log('Data safety passed');}
 finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});

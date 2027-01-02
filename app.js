/* PsychDesk 1.0 — local-first, no analytics, no cloud dependencies. */
(()=>{'use strict';
let lastUid='';
try{lastUid=(localStorage.getItem('psychdesk-last-user-v3')||'').match(/^[A-Za-z0-9_-]+$/)?.[0]||'';}catch{}
let storageKey=lastUid?'psychdesk-user-'+lastUid:'psychdesk-v1';
const colors=['#47796f','#c9965d','#667da6','#9b75a1','#b86d6d','#6a9681'];
const initial=()=>({version:1,subjects:[
 {id:'cog',name:'Cognitive Psychology',color:colors[0]},
 {id:'bio',name:'Biological Psychology',color:colors[1]},
 {id:'dev',name:'Developmental Psychology',color:colors[2]},
 {id:'soc',name:'Social Psychology',color:colors[3]},
 {id:'res',name:'Research Methods',color:colors[4]}],tasks:[],cards:[],sessions:[],reviews:[],stickies:[],inkNotes:[],research:[],boardItems:[],mindMaps:[],pdfHighlights:[],pdfReading:[],dictionaryEntries:[],dictionaryBookmarks:[],timelineEvents:[],timelineBookmarks:[],timelineAnnotations:[],preferences:{dailyGoal:60}});
let blockedKey='',blockedRaw='',blockedReason='',recoveryDownloaded=false;
function markCorrupt(key,raw,reason){
 blockedKey=key;blockedRaw=String(raw||'');blockedReason=String(reason?.message||reason||'Cannot read study data').slice(0,170);
 recoveryDownloaded=false;
}
function validateSnapshot(value){
 checkReaders(value?.readers);
 const bookRecords=value?.bookReading;
 if(bookRecords!=null&&(!Array.isArray(bookRecords)||bookRecords.some(row=>
  !row||typeof row.bookId!=='string'||(row.visitedAt!=null&&typeof row.visitedAt!=='string')||
  (row.sectionId!=null&&typeof row.sectionId!=='string')||(row.blockId!=null&&typeof row.blockId!=='string')||
  ['bookmarks','completed','completedChapters','visitedParts'].some(key=>row[key]!=null&&(!Array.isArray(row[key])||row[key].some(id=>typeof id!=='string')))||
  (row.highlights!=null&&(!Array.isArray(row.highlights)||row.highlights.length>250||row.highlights.some(mark=>
   !mark||!['id','sectionId','blockId','quote'].every(key=>typeof mark[key]==='string')||mark.quote.length>1200||
   !Number.isInteger(mark.start)||!Number.isInteger(mark.end)||mark.start<0||mark.end<=mark.start)))
 )))throw Error('Invalid book reading records. Your original data is unchanged.');
 const pdfRecords=value?.pdfReading;
  if (pdfRecords!=null&&(!Array.isArray(pdfRecords)||pdfRecords.length>2000||pdfRecords.some(row=>
   !row||typeof row.materialId!=='string'||!row.materialId||!Number.isInteger(row.page)||row.page<1||row.page>100000||
   (row.visitedAt!=null&&typeof row.visitedAt!=='string'))))
   throw Error('Invalid PDF reading positions. Your original study data is unchanged.');
  const collections=['subjects','tasks','cards','sessions','notes','reviews','materials','stickies','inkNotes','research','boardItems','mindMaps','pdfHighlights','pdfReading','dictionaryEntries','timelineEvents','timelineAnnotations'];
 if(!value||![1,2].includes(value.version)||!['subjects','tasks','cards','sessions'].every(key=>Array.isArray(value[key])))throw Error('Invalid PsychDesk snapshot');
 for(const key of collections){
  const rows=value[key];if(rows==null)continue;
  if(!Array.isArray(rows)||rows.some(row=>!row||typeof row!=='object'||Array.isArray(row)))throw Error('Invalid PsychDesk records in '+key+'. Your original data is unchanged.');
  for(const row of rows){
   for(const field of ['id','subjectId','title','name','body','question','answer','due','day','tags']){
    if(row[field]!=null&&typeof row[field]!=='string')throw Error('Invalid '+key+' '+field+'. Your original data is unchanged.');
   }
   if(row.minutes!=null&&(!Number.isFinite(row.minutes)||row.minutes<0))throw Error('Invalid study minutes');
  }
 }
 if(value.subjects.some(row=>typeof row.name!=='string'||typeof row.id!=='string'))throw Error('Invalid subject record');
 for(const key of ['dictionaryBookmarks','timelineBookmarks'])if(value[key]!=null&&(!Array.isArray(value[key])||value[key].some(id=>typeof id!=='string')))throw Error('Invalid PsychDesk bookmarks');
 for(const map of value.mindMaps||[])if(!Array.isArray(map.nodes)||!Array.isArray(map.edges)||[...map.nodes,...map.edges].some(row=>!row||typeof row!=='object'))throw Error('Invalid mind map');
 return value;
}
let data;
// The study record as this tab last read or wrote it. Another open tab may have saved since.
let lastRaw=null;
/* Browsers pass saved data between tabs with a short delay, so one tab can overwrite another
   without having seen it. Each save therefore also stores the versions it was built on, and a
   tab keeps its last few versions: that finds the point where two tabs parted. */
let line=[],versions=new Map();
// Records seen at the last save, and when each deleted record was deleted (or, as a negative
// time, put back). The latest of these decides, so a merge cannot bring a deletion back.
let known=new Set(),gone=new Map();
const lineKey=()=>'psychdesk-line:'+storageKey;
function mark(text){
 let a=0xdeadbeef,b=0x41c6ce57;
 for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677);}
 return (a>>>0).toString(36)+(b>>>0).toString(36)+text.length.toString(36);
}
// What was stored beside this text: its line and the deleted records. Null when it belongs to other text.
function storedLine(raw){
 try{const value=JSON.parse(localStorage.getItem(lineKey())||'null');return Array.isArray(value?.line)&&value.gone&&typeof value.gone==='object'&&value.line.at(-1)===mark(raw)?value:null;}catch{return null}
}
const rowKey=row=>typeof row==='string'?row:row&&typeof row==='object'&&!Array.isArray(row)?row.id??row.bookId??row.materialId??null:null;
function recordIds(study){
 const ids=new Set();
 for(const [name,rows] of Object.entries(study))if(Array.isArray(rows))for(const row of rows){const key=rowKey(row);if(key!=null)ids.add(name+'/'+key);}
 return ids;
}
function noteDeletions(){
 const now=recordIds(data),time=id=>Math.max(Date.now(),Math.abs(gone.get(id)||0)+1);
 for(const id of known)if(!now.has(id))gone.set(id,time(id));
 for(const id of now)if(!known.has(id)&&gone.get(id)>0)gone.set(id,-time(id));
 known=now;
}
function joinDeletions(theirs){
 for(const [id,time] of Object.entries(theirs||{}))if(Number.isFinite(time)&&Math.abs(time)>Math.abs(gone.get(id)||0))gone.set(id,time);
}
function remember(raw,from){
 lastRaw=raw;if(!raw){line=[];versions=new Map();return;}
 const id=mark(raw);line=[...from.filter(item=>item!==id),id].slice(-60);
 versions.delete(id);versions.set(id,raw);
 while(versions.size>6)versions.delete(versions.keys().next().value);
}
try{
 const raw=localStorage.getItem(storageKey),saved=raw&&storedLine(raw);remember(raw,saved?.line||[]);gone=new Map(Object.entries(saved?.gone||{}));
 data=raw?JSON.parse(raw):initial();
 if(!data||![1,2].includes(data.version)||!['subjects','tasks','cards','sessions'].every(k=>Array.isArray(data[k]))||
   ['notes','stickies','inkNotes','research','boardItems','mindMaps','pdfHighlights'].some(k=>data[k]!=null&&!Array.isArray(data[k])))
  throw Error('Saved study data has an incompatible structure');
 validateSnapshot(data);
}catch(e){
 let raw='';try{raw=localStorage.getItem(storageKey)||''}catch{}
 markCorrupt(storageKey,raw,e);data=initial();
}
// Only public preferences belong in study sync or backups.
function normalizePreferences(raw={}){
 const prefs={dailyGoal:Math.max(5,Math.min(600,Number(raw?.dailyGoal)||60))};
 if(typeof raw?.driveClientId==='string' && (!raw.driveClientId || /^[0-9]+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(raw.driveClientId))) prefs.driveClientId=raw.driveClientId;
 for(const key of ["silentFocus","focusNotify"])if(typeof raw?.[key]==="boolean")prefs[key]=raw[key];
 if(raw?.subjectPackVersion===1)prefs.subjectPackVersion=1;
 if(typeof raw?.syllabusEnabled==='boolean')prefs.syllabusEnabled=raw.syllabusEnabled;
 for(const name of ['syllabusDone','syllabusDates'])if(raw?.[name]&&typeof raw[name]==='object'&&!Array.isArray(raw[name]))prefs[name]=Object.fromEntries(Object.entries(raw[name]).filter(([key,v])=>/^PSY-[A-Z]+-\d+(?:-\d+-\d+)?$/.test(key)&&(name==='syllabusDone'?typeof v==='boolean':typeof v==='string'&&(!v||/^\d{4}-\d{2}-\d{2}$/.test(v)))));
 return prefs;
}
data.materials=Array.isArray(data.materials)?data.materials:[];data.stickies=Array.isArray(data.stickies)?data.stickies:[];data.inkNotes=Array.isArray(data.inkNotes)?data.inkNotes:[];for(const key of ['inkNotes','research','boardItems','mindMaps','pdfHighlights','pdfReading','dictionaryEntries','dictionaryBookmarks','timelineEvents','timelineBookmarks','timelineAnnotations'])data[key]=Array.isArray(data[key])?data[key]:[];data.sessions ||= [];data.reviews ||= [];data.notes ||= [];data.preferences=normalizePreferences(data.preferences);data.version=2;
known=recordIds(data);
let tab='today',taskFilter='upcoming',subjectFilter='all',recallSubjectFilter='all',focusTopicId='',flip=false,selectedReviewId=null;
const timerKey=()=> 'psychdesk-timer-v2:'+storageKey;
const focusLengths=[15,25,40,50],focusLength=n=>Number.isInteger(n)&&n>=5&&n<=180;
const freshTimer=()=>({duration:25,remaining:25*60,endsAt:0,running:false,subjectId:data.subjects[0]?.id||'',startedTotal:25*60});
function loadTimer(migrateLegacy=false){
 const fallback=freshTimer();
 try{
  const current=localStorage.getItem(timerKey());
  const previous=JSON.parse(current||(migrateLegacy?localStorage.getItem('psychdesk-timer-v1'):null)||'null');
  if(!previous||!focusLength(previous.duration)||!Number.isFinite(previous.remaining)||previous.remaining<0||
   previous.startedTotal!==previous.duration*60||previous.remaining>previous.startedTotal||typeof previous.running!=='boolean'||
   !Number.isFinite(previous.endsAt)||typeof previous.subjectId!=='string')return fallback;
  if(previous.running)previous.remaining=Math.max(0,Math.min(previous.startedTotal,Math.ceil((previous.endsAt-Date.now())/1000)));
  
  if(!current&&migrateLegacy){localStorage.setItem(timerKey(),JSON.stringify(previous));localStorage.removeItem('psychdesk-timer-v1');}
  return {...fallback,...previous};
 }catch{return fallback;}
}
let timer=loadTimer(true);
const saveTimer=()=>{try{localStorage.setItem(timerKey(),JSON.stringify(timer));return true}catch{toast('Could not save the timer. Your previous saved timer is unchanged.');return false}};
const $=s=>document.querySelector(s),main=$('#main');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const id=()=>Math.random().toString(36).slice(2)+Date.now().toString(36);
const localDay=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const addDays=(date,n)=>{let [y,m,d]=date.split('-').map(Number),x=new Date(y,m-1,d);x.setDate(x.getDate()+n);return localDay(x)};
const niceDay=s=>{if(!s)return 'No due date';let [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString(undefined,{month:'short',day:'numeric'})};
const today=()=>localDay();
const same=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b);
const plain=v=>Boolean(v)&&typeof v==='object'&&!Array.isArray(v);
// Rows by their own id, or null when the list has none (pen strokes, for example).
function keyed(rows){
 const map=new Map();
 for(const row of rows){const key=rowKey(row);if(typeof key!=='string'||map.has(key))return null;map.set(key,row);}
 return map;
}
/* Three-way merge of what two tabs did to the same starting record. A change made in only
   one of them is kept; an edit beats a deletion; for one field edited in both, this tab wins. */
function mergeStudy(base,mine,theirs){
 if(same(mine,theirs))return mine;
 if(same(mine,base))return theirs;
 if(same(theirs,base)||theirs===undefined)return mine;
 if(mine===undefined)return theirs;
 if(plain(mine)&&plain(theirs)){
  const out={},from=plain(base)?base:{};
  for(const key of new Set([...Object.keys(mine),...Object.keys(theirs)])){
   const value=key==='readers'&&mine[key]&&theirs[key]&&!same(mine[key],from[key])&&!same(theirs[key],from[key])?
    combineReaders(mine[key],theirs[key]):mergeStudy(from[key],mine[key],theirs[key]);if(value!==undefined)out[key]=value;
  }
  return out;
 }
 if(Array.isArray(mine)&&Array.isArray(theirs)){
  const b=keyed(Array.isArray(base)?base:[]),m=keyed(mine),t=keyed(theirs);
  if(b&&m&&t){
   const out=[];
   for(const key of new Set([...m.keys(),...t.keys()])){
    const row=m.get(key),value=mergeStudy(b.get(key),row,t.get(key));if(value===undefined)continue;
    // Editors hold on to the record they opened, so change it rather than swap it.
    if(plain(row)&&plain(value)&&value!==row){const next={...value};for(const field of Object.keys(row))delete row[field];out.push(Object.assign(row,next));}
    else out.push(value);
   }
   return out;
  }
 }
 return mine;
}
// Take in what another tab saved. `changed`: this tab's copy is different now.
// `missing`: the stored copy lacks something this tab has, so it has to be saved again.
function takeOtherTab(){
 const nothing={changed:false,missing:false};
 let raw;try{raw=localStorage.getItem(storageKey)}catch{return nothing}
 if(!raw||raw===lastRaw||!lastRaw||blockedKey===storageKey)return nothing;
 const beside=storedLine(raw),theirLine=beside?.line||[],shared=theirLine.findLast(id=>versions.has(id));
 noteDeletions();joinDeletions(beside?.gone);
 const deleted=(name,row)=>gone.get(name+'/'+rowKey(row))>0;
 let theirs,merged;
 // Without a shared version nothing is treated as deleted: both copies are kept.
 try{theirs=validateSnapshot(JSON.parse(raw));merged=mergeStudy(shared?JSON.parse(versions.get(shared)):{},data,theirs);
  for(const [name,rows] of Object.entries(merged))if(Array.isArray(rows)&&rows.some(row=>deleted(name,row)))merged[name]=rows.filter(row=>!deleted(name,row));
  validateSnapshot(merged);}catch{return nothing}
 known=recordIds(merged);
 remember(raw,[...line.filter(id=>!theirLine.includes(id)),...theirLine]);
 const missing=!same(merged,theirs);
 if(same(merged,data))return {changed:false,missing};
 for(const key of Object.keys(data))if(!(key in merged))delete data[key];
 Object.assign(data,merged);
 return {changed:true,missing};
}
const save=(silent=false,replace=false)=>{
 if(blockedKey===storageKey){toast('Local data needs recovery. Download the original before saving.');return false;}
 const before={lastRaw,line,versions:new Map(versions),known,gone:new Map(gone)};
 if(!replace)takeOtherTab();
 try{
  noteDeletions();
  const raw=JSON.stringify(data),now=localStorage.getItem(storageKey);
  // A restore or a cloud copy replaces whatever is stored, and so follows on from it.
  const from=replace&&now?[...line,...(storedLine(now)?.line||[]),mark(now)]:line,next=[...from.filter(id=>id!==mark(raw)),mark(raw)].slice(-60);
  localStorage.setItem(lineKey(),JSON.stringify({line:next,gone:Object.fromEntries([...gone].sort((a,b)=>Math.abs(a[1])-Math.abs(b[1])).slice(-400))}));localStorage.setItem(storageKey,raw);remember(raw,from);
  if(!silent)window.dispatchEvent(new Event('psychdesk:changed'));
  return true;
 }catch(e){({lastRaw,line,versions,known,gone}=before);toast('Storage is unavailable. Export your data to avoid losing it.');return false;}
};
// A failed disk write must not change the visible workspace or dismiss an editor.
function commitChange(change){
 const previous=structuredClone(data);
 try{change(data);if(save())return true;}
 catch(error){toast(String(error?.message||'Could not save this change.'));}
 for(const key of Object.keys(data))delete data[key];
 Object.assign(data,previous);
 return false;
}
function recoveryBanner(){
 if(blockedKey!==storageKey)return '';
 return '<section class="account-callout recovery-warning" role="alert"><strong>Saved study data needs recovery</strong>'+
  '<p>PsychDesk could not safely load this browser\'s study record. The original has not been overwritten. '+esc(blockedReason)+
  '</p><div class="button-row"><button type="button" class="secondary" data-action="downloadRecovery">Download original data</button>'+
  '<button type="button" class="secondary" data-action="startRecovery">Start fresh after backup</button></div>'+
  '<p class="note">Saving is paused to protect the original. Download it before choosing to start fresh. If you have a valid backup, you can import it afterwards.</p></section>';
}
function downloadRecovery(){
 if(blockedKey!==storageKey)return;
 const blob=new Blob([blockedRaw],{type:'application/json'});
 const url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download='psychdesk-unreadable-study-recovery-'+new Date().toISOString().slice(0,10)+'.json';
 document.body.appendChild(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),5000);
 recoveryDownloaded=true;
 toast('Original recovery file downloaded. Keep this backup safe.');
}
function startRecovery(){
 if(blockedKey!==storageKey)return;
 if(!recoveryDownloaded){toast('Download the original data first.');return;}
 if(!confirm('The original local record has been downloaded. Create a fresh local workspace? Your downloaded recovery file will not be changed.'))return;
 const oldKey=blockedKey,oldRaw=blockedRaw;
 blockedKey='';blockedRaw='';blockedReason='';recoveryDownloaded=false;
 if(!save(true)){markCorrupt(oldKey,oldRaw,'Storage is unavailable');render();return;}
 render();toast('Fresh local workspace ready. Your recovery file is safe.');
}
const subj=i=>data.subjects.find(s=>s.id===i);
const subjName=i=>subj(i)?.name||'General';
const safeColor=value=>/^#[0-9a-f]{6}$/i.test(String(value||''))?String(value):'#888888';
const subjColor=i=>safeColor(subj(i)?.color);
const minutesDay=(day)=>data.sessions.filter(s=>s.day===day).reduce((a,s)=>a+s.minutes,0);
const dueCards=()=>data.cards.filter(c=>(c.due||today())<=today());
const dueTasks=()=>data.tasks.filter(t=>!t.done&&(!t.due||t.due<=today())).sort((a,b)=>String(a.due||today()).localeCompare(String(b.due||today())));
const weekDays=()=>Array.from({length:7},(_,i)=>addDays(today(),i-6));
const completedToday=()=>data.tasks.filter(t=>t.completedAt===today()).length;
const totalWeek=()=>weekDays().reduce((v,d)=>v+minutesDay(d),0);
function streak(){let day=today(),count=0;if(minutesDay(day)===0)day=addDays(day,-1);while(minutesDay(day)>0&&count<500){count++;day=addDays(day,-1)}return count;}
function toast(msg,undo){let el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(toast._t);
 if(undo){const button=document.createElement('button');button.type='button';button.textContent='Undo';button.onclick=()=>{el.classList.remove('show');undo();};el.append(button);}
 toast._t=setTimeout(()=>el.classList.remove('show'),undo?8000:Math.max(3000,String(msg).length*55))}
// Deletes at once and offers Undo, instead of asking first. `names` are the lists the change takes rows from.
function removeWithUndo(message,names,change,after=render){
 const before=names.map(name=>[name,[...(data[name]||[])]]),key=storageKey;
 if(!commitChange(change))return false;
 const taken=before.map(([name,rows])=>[name,rows.map((row,index)=>[index,row]).filter(([,row])=>!(data[name]||[]).includes(row))]);
 toast(message,()=>{
  if(key!==storageKey)return;
  if(!commitChange(()=>{for(const [name,rows] of taken){const list=data[name]=[...(data[name]||[])];for(const [index,row] of rows)if(!list.some(item=>rowKey(item)===rowKey(row)))list.splice(Math.min(index,list.length),0,row);}}))return;
  after();toast('Restored');
 });
 return true;
}
const retiredTabs=new Set(['psychology','notes','recall','planner','ink','voice','mindmap','board','connections','university','insights','psychopathology']);
// Notes are kept in Library, and saved flashcards in My cards.
const movedTabs={notes:'files',recall:'cards'};
let navSerial=0;
// index.html shows a waiting line when the address asks for another page. Nothing is drawn over it until the
// router (world/world-bridge.js or companion-workspace.js) has opened that page or settled on the Bookshelf.
let routing=Boolean(main.querySelector?.('.first-paint-wait'));
function routed(){if(!routing)return;routing=false;render();}
function setTab(t){reviewSession=null;const request=++navSerial;if(t==='syllabus'&&!data.preferences.syllabusEnabled)t='today';if(retiredTabs.has(t))t=movedTabs[t]||'tools';
 const lazy=window.PsychDeskFeatures;
 if(lazy?.needed(t)){
  return lazy.load(t).then(()=>{if(request===navSerial)setTab(t)}).catch(()=>{if(request===navSerial){toast('Study tools could not load. Try again when connected.');routed();}});
 }
 window.PsychDeskMotion?.navigate(tab,t);tab=t;routing=false;flip=false;selectedReviewId=null;if(!window.PsychDeskMotion)window.scrollTo(0,0);render();const heading=main.querySelector?.('h1');if(heading){heading.setAttribute('tabindex','-1');heading.focus({preventScroll:true});}const event=new Event('psychdesk:tab-changed');event.tab=t;window.dispatchEvent(event)}
function navActive(b,view){
 const parent=b.classList.contains('nav-item')?{reader:'tools','reader-fast':'tools',research:'tools',timeline:'tools',stickies:'tools',files:'tools',materials:'tools',books:'today',cards:'concepts'}:{reader:'reader-fast',materials:'files',books:'today',cards:'concepts'};
 if(b.dataset.tab===view)return true;
 if(!(b.classList.contains('rail-link')||b.classList.contains('nav-item'))||b.dataset.tab!==parent[view])return false;
 return !Array.from(b.closest('nav')?.querySelectorAll('[data-tab]')||[]).some(link=>link.dataset.tab===view);
}
function render(){if(routing)return;const stillShelf=main.querySelector?.('.shelf3d-wait');window.PsychDeskMotion?.beforeRender(main,tab);main.classList.remove('page-enter');const extra=window.PsychDeskExtras,boards=window.PsychDeskBoards;main.innerHTML=recoveryBanner()+(tab==='syllabus'?renderSyllabus():tab==='notes'?window.PsychDeskCloud?.renderNotes():tab==='ink'?window.PsychDeskInk?.render():tab==='stickies'?window.PsychDeskStickies?.render():tab==='materials'||tab==='files'?window.PsychDeskMaterials?.render():tab==='books'?window.PsychDeskBooks?.render():tab==='reader'?window.PsychDeskReader?.render():tab==='reader-fast'?window.PsychDeskFastPDF?.render():tab==='search'?extra?.renderSearch():tab==='research'?window.PsychDeskReferences?.render():tab==='dictionary'?window.PsychDeskKnowledge?.renderDictionary():tab==='timeline'?window.PsychDeskKnowledge?.renderTimeline():tab==='voice'?extra?.renderVoice():tab==='board'?boards?.renderBoard():tab==='mindmap'?boards?.renderMind():tab==='psychopathology'?window.PsychDeskPsychopathology?.render():tab==='connections'?window.PsychDeskPhase3?.render():tab==='university'||tab==='psychology'?renderPreparation(tab):tab==='tools'?renderTools():tab==='concepts'?window.PsychDeskConcepts?.render():tab==='cards'?renderRecall()+(extra?.recallPanel()||''):tab==='focus'?renderFocus(extra?.focusPanel()||''):tab==='insights'?renderInsights()+(extra?.insightsPanel()||''):({today:renderToday,planner:renderPlanner}[tab]||renderToday)())||'<div class="empty">Loading study tools…</div>'; if(stillShelf)main.querySelector('.shelf3d-wait')?.replaceWith(stillShelf);document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('active',navActive(b,tab));if(b.classList.contains('rail-link')||b.classList.contains('nav-item'))b.setAttribute('aria-current',b.classList.contains('active')?'page':'false');});main.classList.add('page-enter');document.querySelectorAll('[data-syllabus-nav]').forEach(b=>b.hidden=!data.preferences.syllabusEnabled);const crumb=document.querySelector('#railCurrentSection');const screenName=({university:'University exam prep',psychology:'Psychology preparation',today:'Bookshelf',planner:'Subjects & topics',notes:'Knowledge base',ink:'Ink Notes',stickies:'Sticky notes',cards:'My cards',focus:'Focus',materials:'Library',files:'Library',insights:'Study insights',reader:'Annotated PDF reader','reader-fast':'PDF reader',books:'Books',research:'References',dictionary:'Dictionary',timeline:'Timeline',search:'Universal search',syllabus:'Syllabus',voice:'Voice notes',board:'Study board',mindmap:'Mind maps',psychopathology:'Psychopathology',connections:'Connected learning',tools:'All tools',concepts:'Concept Lab'})[tab]||'Study desk';if(crumb)crumb.textContent=screenName;window.pdScreenName=screenName;showCountdown();window.PsychDeskStudio?.enhance(main,tab);if(['board','mindmap'].includes(tab))requestAnimationFrame(()=>window.PsychDeskBoards?.layout());if(tab==='ink')window.PsychDeskInk?.mount();if(tab==='psychopathology')window.PsychDeskPsychopathology?.mount();if(tab==='dictionary'){window.PsychDeskDictionaryPacks?.mount?.();window.PsychDeskOnDemand?.mount?.();}window.PsychDeskMotion?.render(main,tab);window.PsychDeskReader?.afterRender?.(tab);window.PsychDeskFastPDF?.afterRender?.(tab);window.PsychDeskBooks?.afterRender(tab);}

// What an exam date means today: how long is left, and the pace that finishes the topics in time.
function examDays(date){const days=Math.round((Date.parse(date)-Date.parse(today()))/864e5);return Number.isFinite(days)?days:null;}
function examWords(date,left){
 const days=examDays(date);if(days===null)return '';
 if(days<0)return 'Exam date has passed';
 const when=days===0?'Exam today':days===1?'Exam tomorrow':'Exam in '+days+' days',pace=days>0?Math.ceil(left/days):0;
 return when+(left===0?' · every topic done':days>0?' · '+(pace<=1?'a topic a day or less':pace+' topics a day')+' to finish':'');
}
// The nearest exam still ahead, for the Bookshelf.
function nextExam(){
 if(!data.preferences.syllabusEnabled)return null;
 const dates=data.preferences.syllabusDates||{};
 return Object.values(dates).map(examDays).filter(days=>days!==null&&days>=0).sort((a,b)=>a-b)[0]??null;
}
function renderSyllabus(){
 const courses=window.PsychDeskSyllabus||[],prefs=data.preferences,done=prefs.syllabusDone||{},dates=prefs.syllabusDates||{},links=window.PsychDeskSyllabusLinks||{};
 const checked=(key)=>done[key]??!!data.tasks.find(t=>t.id==='syllabus-'+key)?.done;
 return '<section class="hero page-head"><h1>M.A. Semester I syllabus</h1><p>Track your progress by course, unit and topic.</p></section><section class="prep-syllabus">'+courses.map(c=>{
  const keys=c.units.flatMap((u,i)=>u.topics.map((_,j)=>c.code+'-'+i+'-'+j)),count=keys.filter(checked).length;
  return '<details class="card prep-support syllabus-course"><summary><strong>'+esc(c.name)+'</strong><span data-syllabus-count="'+esc(c.code)+'">'+count+' / '+keys.length+' topics</span></summary><p class="note" data-syllabus-exam="'+esc(c.code)+'" role="status">'+esc(examWords(dates[c.code],keys.length-count))+'</p><label>Exam date <input type="date" data-syllabus-date="'+esc(c.code)+'" value="'+esc(dates[c.code]||'')+'"></label><progress max="'+keys.length+'" value="'+count+'" data-syllabus-progress="'+esc(c.code)+'" aria-label="'+esc(c.name)+' completion"></progress>'+c.units.map((u,i)=>'<section class="prep-unit"><h3>Unit '+(i+1)+' · '+esc(u.name)+'</h3><ul class="prep-topic-list">'+u.topics.map((title,j)=>{const key=c.code+'-'+i+'-'+j;return '<li><div><label><input type="checkbox" data-syllabus-done="'+esc(key)+'" '+(checked(key)?'checked':'')+'> '+esc(title)+'</label>'+((links[key]||[]).length?'<ul class="syllabus-links">'+links[key].map(([book,part,topic,name])=>'<li><a href="./'+esc(book)+'.html#read='+encodeURIComponent(part)+'&topic='+encodeURIComponent(topic)+'">'+esc(name)+'</a></li>').join('')+'</ul>':'')+'</div></li>'}).join('')+'</ul></section>').join('')+'</details>';
 }).join('')+'</section>';
}
document.addEventListener('change',e=>{
 const key=e.target.dataset?.syllabusDone,course=e.target.dataset?.syllabusDate;
 if(!key&&!course)return;
 const value=key?e.target.checked:e.target.value,field=key?'syllabusDone':'syllabusDates',id=key||course;
 if(!commitChange(()=>{data.preferences[field]={...(data.preferences[field]||{}),[id]:value}})){render();return;}
 const card=e.target.closest('.syllabus-course'),exam=card?.querySelector('[data-syllabus-exam]');
 if(exam)exam.textContent=examWords(card.querySelector('[data-syllabus-date]').value,card.querySelectorAll('[data-syllabus-done]:not(:checked)').length);
 if(key){const parent=card,items=[...parent.querySelectorAll('[data-syllabus-done]')],count=items.filter(x=>x.checked).length;parent.querySelector('progress').value=count;parent.querySelector('[data-syllabus-count]').textContent=count+' / '+items.length+' topics';}
});
function addSyllabusTopic(el){
 const course=window.PsychDeskSyllabus?.[Number(el.dataset.course)],ui=Number(el.dataset.unit),ti=Number(el.dataset.topic),title=course?.units[ui]?.topics[ti];
 if(!title)return;
 const key='syllabus-'+course.code+'-'+ui+'-'+ti;
 if(data.tasks.some(t=>t.id===key)){toast('This topic is already in your planner');return;}
 if(!commitChange(()=>{
  let subject=data.subjects.find(s=>s.name.toLowerCase()===course.name.toLowerCase());
  if(!subject){subject={id:id(),name:course.name,color:colors[Number(el.dataset.course)%colors.length],resources:[]};data.subjects.push(subject);}
  data.tasks.push({id:key,title:`${ui+1}.${ti+1} ${title}`,subjectId:subject.id,due:'',minutes:25,done:false,completedAt:''});
 }))return;
 render();toast('Topic added. Use Planned · Edit to set a study date.');
}
function renderPreparation(mode){
 const exam=mode==='university', pending=data.tasks.filter(t=>!t.done).sort((a,b)=>String(a.due||'9999').localeCompare(String(b.due||'9999'))), reviews=dueCards().length;
 const steps=exam?[
 ['1 · Map your syllabus','Add each examinable topic in the planner. Set its next study date; use your actual exam date and marking scheme to decide priority.','planner','Plan syllabus'],
 ['2 · Write from memory','Choose a past-paper question. Close your notes and draft an answer in Ink Notes or your notebook before checking the source.','ink','Practice an answer'],
 ['3 · Check and revisit','Compare against your course rubric. Correct missing points against your source. Make questions from mistakes and schedule another attempt on a later day.','recall','Review flashcards']
 ]:[
 ['1 · Build foundations','Work across biological, cognitive, social and developmental psychology, then methods, measurement and psychopathology. Use your own learning goals to set the order.','planner','Explore subjects'],
 ['2 · Connect and distinguish','Compare two theories: their claims, evidence, limitations and where their predictions differ. Draw the relationship from memory first, then check your sources.','mindmap','Connect theories'],
 ['3 · Apply and evaluate','Explain a concept using a new example. Check the original evidence and separate a study finding from your interpretation.','research','Examine sources']
 ];
 return `<section class="hero"><div class="eyebrow">Your study workspace</div><h1>${exam?'University exam prep.':'Overall psychology prep.'}</h1><p>${exam?'Turn your syllabus into focused revision and answer practice.':'Build understanding across psychology, one connection at a time.'}</p></section>
 <nav class="prep-actions prep-switch" aria-label="Preparation layouts"><button class="secondary" data-tab="university" aria-current="${exam?'page':'false'}">University exams</button><button class="secondary" data-tab="psychology" aria-current="${!exam?'page':'false'}">Overall psychology</button></nav>
 ${!exam?`<section class="psychology-subjects" aria-labelledby="psychologySubjectsTitle"><div class="section-row"><h2 id="psychologySubjectsTitle">Psychology subjects</h2></div><button type="button" class="psychology-subject-card" data-tab="psychopathology" aria-label="Open Psychopathology subject, 16 textbook chapters"><span class="psychology-subject-mark" aria-hidden="true">ψ</span><span class="psychology-subject-info"><strong>Psychopathology</strong><small>Barlow, Durand &amp; Hofmann · Ninth edition · 16 chapters</small><span>6 Chapter 1 lessons available · 15 chapter outlines · optional concept map</span></span><span class="psychology-subject-arrow" aria-hidden="true">→</span></button></section>`:''}
 <div class="prep-grid"><section><div class="section-row"><h2>${exam?'Revision queue':'Your next learning topics'}</h2><button class="link-btn" data-action="newTask">+ Add topic</button></div><p class="note">${exam?'Unfinished topics, earliest study date first. These dates are study deadlines, not exam dates.':'Your shared planner topics. Start with a foundation, then connect it to another area.'}</p>${pending.length?pending.slice(0,6).map(taskRow).join(''):'<div class="empty">Add a syllabus or learning topic to build your study queue.</div>'}
 ${pending.length>6?'<button class="link-btn prep-support" data-tab="planner">View all '+pending.length+' unfinished topics →</button>':''}<div class="section-row"><h2>Study sequence</h2></div><div class="prep-steps">${steps.map(([title,copy,target,label])=>`<article class="card"><h3>${title}</h3><p class="note">${copy}</p><button class="link-btn" data-tab="${target}">${label} →</button></article>`).join('')}</div></section>
 <aside aria-label="Study support"><div class="banner"><div class="eyebrow">Retrieve before rereading</div><h2>${reviews?reviews+' cards due':'Start with a question.'}</h2><p>Try to recall the answer before revealing it. Check mistakes and use the existing review schedule to space future practice.</p><button class="pill-btn" data-tab="recall">Open flashcards →</button></div>
 <div class="card prep-support"><h2>Try this next</h2><p class="note">${exam?'Cognitive Processes: explain Piaget and Vygotsky from memory, then check the differences. Statistics: compare when an independent or paired t-test is appropriate; solve a syllabus-permitted example and interpret the result.':'Compare two explanations of attention from memory. Give a new everyday example, then check which evidence supports each explanation.'}</p><p class="note">Work through one idea before switching to a related one. Compare them deliberately; avoid rapid switching between unrelated tasks.</p><button class="link-btn" data-tab="notes">Open your notebook →</button></div>
 <div class="card prep-support"><h2>One focused session</h2><p class="note">Choose one concrete outcome: explain a concept or answer a question. Study, check your answer, then use a topic’s target date to plan another attempt on a later day. Spread practice across days rather than saving it all for the night before an exam.</p><button class="secondary" data-tab="focus">Open focus room →</button></div>
 <details class="card prep-support"><summary>Why this study sequence?</summary><p class="note">Retrieval practice and distributing practice over time support lasting learning. After learning the basics, compare related ideas to practice telling them apart. No single screen layout guarantees better results.</p><p class="note">Practical guides from the Learning Scientists: <a href="https://www.learningscientists.org/blog/2016/6/23-1" target="_blank" rel="noopener noreferrer">retrieval practice</a>, <a href="https://www.learningscientists.org/blog/2016/7/21-1" target="_blank" rel="noopener noreferrer">spaced practice</a>, and <a href="https://www.learningscientists.org/blog/2016/8/11-1" target="_blank" rel="noopener noreferrer">interleaving</a>.</p><p class="note">Research review: <a href="https://doi.org/10.1177/1529100612453266" target="_blank" rel="noopener noreferrer">Dunlosky et al. (2013), Improving Students’ Learning With Effective Learning Techniques</a>. Adapt practice to your course and check answers against reliable sources.</p></details>
 <p class="note prep-support">These layouts share your existing study data. Switching layouts does not move or reset your work.</p></aside></div>${exam?renderSyllabus():''}`;
}

function pdIcon(name){return '<svg class="pd-icon" aria-hidden="true" focusable="false"><use href="#i-'+name+'"/></svg>';}
function renderTools(){
 const due=dueCards().length;
 const groups=[
  ['Study',[['today','shelf','Bookshelf','Twelve textbooks as study notes, and the books by chapter.'],['concepts','lab','Concept Lab','See and work through every concept.'],['cards','bulb','My cards',due?due+(due===1?' card is':' cards are')+' ready to review.':'Review the flashcards you saved.'],['dictionary','dictionary','Dictionary','Look up a term.'],['search','dictionary','Search','Search every book and your study desk.'],...(data.preferences.syllabusEnabled?[['syllabus','shelf','Syllabus','Track your M.A. Semester I progress.']]:[]),['timeline','timeline','Timeline','How psychology developed.']]],
  ['Your desk',[['files','library','Library','Your own PDFs, documents and links.'],['reader-fast','pdf','PDF reader','Open a PDF from this device or Drive.'],['research','references','References','Save sources and copy citations.'],['stickies','sticky','Sticky notes','Keep short thoughts.'],['focus','focus','Focus','A quiet study timer.']]]
 ];
 return '<section class="desktop-tool-home"><header class="page-head"><h1>All tools</h1><p>Everything in PsychDesk, in one place.</p></header>'+groups.map(([title,tools])=>'<section class="tool-group"><h2>'+title+'</h2><div class="study-tools-grid">'+tools.map(t=>'<button type="button" data-tab="'+t[0]+'" class="study-tool-launcher">'+pdIcon(t[1])+'<span><strong>'+t[2]+'</strong><small>'+t[3]+'</small></span></button>').join('')+'</div></section>').join('')+'</section>';
}
function taskRow(t){let isOverdue=t.due&&t.due<today()&&!t.done;return `<div class="task-row"><button class="check-btn ${t.done?'done':''}" data-action="toggleTask" data-id="${esc(t.id)}" aria-label="${t.done?'Mark incomplete':'Mark complete'}">${t.done?'✓':''}</button><div class="task-main"><div class="task-name ${t.done?'completed':''}">${esc(t.title)}</div><div class="task-sub"><span class="dot" style="background:${esc(subjColor(t.subjectId))}"></span>${esc(subjName(t.subjectId))}<span>·</span>${t.due?`<span class="${isOverdue?'tag overdue':''}">${isOverdue?'Overdue · ':''}${niceDay(t.due)}</span>`:'Flexible'}<span>·</span>${t.minutes||25} min</div></div><div class="task-actions">${t.due?`<button class="mini-btn" data-action="calendar" data-id="${esc(t.id)}" title="Add to calendar">▣</button>`:''}<button class="mini-btn" data-action="editTask" data-id="${esc(t.id)}" title="Edit topic">✎</button></div></div>`}
function renderToday(){
 if(window.PsychDeskAutopilot?.renderHome)return window.PsychDeskAutopilot.renderHome();
 const pending=data.tasks.filter(t=>!t.done).slice().sort((a,b)=>String(a.due||'9999').localeCompare(String(b.due||'9999'))),next=pending[0],rev=dueCards().length,goal=data.preferences.dailyGoal||60,minutes=minutesDay(today()),recent=data.notes.slice().sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')))[0];
 return `<div class="dashboard-page study-home"><section class="hero"><div class="eyebrow">${new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})} · PSYCHOLOGY</div><h1>Study overview.</h1><p>Notes, subjects and study tasks in one place.</p><button type="button" class="secondary desk-write" data-cloud="newNote">✎ New note</button></section>
 <div class="study-home-layout"><div>
 <section class="study-desk-sheet" aria-labelledby="deskTopic"><div class="eyebrow">${next?'NEXT IN YOUR PLAN':'START WITH YOUR COURSE'}</div><h2 id="deskTopic">${next?esc(next.title):'What will you understand today?'}</h2><p class="note">${next?esc(subjName(next.subjectId))+' · '+(next.minutes||25)+' min'+(next.due?' · Planned '+niceDay(next.due):' · Flexible study date'):'Your M.A. Semester I syllabus is ready: five courses, broken down into units and topics.'}</p><div class="desk-rule"></div><p class="desk-instruction">${next?'Before opening your notes, write what you already know. Study what is missing, then explain it again in your own words.':'Begin with Cognitive Processes, Psychometrics, Statistics, Research Methods or Sports Psychology. Choose one topic, rather than opening every tool.'}</p><div class="prep-actions">${next?`<button class="primary" data-action="studyTopic" data-id="${esc(next.id)}">Study this topic →</button><button class="link-btn" data-action="editTask" data-id="${esc(next.id)}">Change study date</button>`:'<button class="primary" data-tab="university">Open your syllabus →</button>'}</div></section>
 <section class="desk-paths" aria-labelledby="prepPaths"><div class="section-row"><h2 id="prepPaths">What are you preparing for?</h2></div><div class="desk-path-grid prep-entry"><button class="card desk-path" data-tab="university"><span class="eyebrow">Your semester</span><strong>University exams</strong><span class="note">Your syllabus, revision plan and answer practice.</span><span class="desk-path-link">Continue exam preparation →</span></button><button class="card desk-path" data-tab="psychology"><span class="eyebrow">Beyond the exam</span><strong>Overall psychology</strong><span class="note">Understand theories, connect evidence and apply ideas.</span><span class="desk-path-link">Explore psychology →</span></button></div></section>
 ${pending.length?`<section><div class="section-row"><h2>On your study list</h2><button class="link-btn" data-tab="planner">View plan →</button></div>${pending.slice(0,3).map(taskRow).join('')}</section>`:''}
 </div><aside aria-label="Keep learning"><section class="card desk-question"><div class="eyebrow">A question to think through</div><h2>How would you tell whether a psychological test is reliable, valid, or both?</h2><p class="note">A starter prompt from your Psychometrics course. Define each term, give an example, then check your course material.</p><button class="link-btn" data-cloud="newNote">Write your answer →</button></section>
 <section class="desk-recall"><div class="section-row"><h2>Bring it back to mind</h2></div><p class="note">${rev?rev+' flashcard'+(rev===1?' is':'s are')+' ready. Try the answer before revealing it.':'Turn a difficult idea into a question you can revisit later.'}</p><button class="secondary" data-tab="recall">${rev?'Review your cards':'Open flashcards'} →</button></section>
 ${recent?`<section class="desk-recent"><div class="section-row"><h2>Back to your notebook</h2></div><button class="card desk-note" data-cloud="editNote" data-id="${esc(recent.id)}"><strong>${esc(recent.title||'Untitled note')}</strong><span class="note">${esc((recent.body||'').slice(0,120))}</span><span class="desk-path-link">Continue writing →</span></button></section>`:''}
 <details class="desk-progress"><summary>Today’s progress · ${minutes} min studied</summary><p class="note">${completedToday()} topics completed · ${minutes} / ${goal} minute goal</p><button class="link-btn" data-tab="insights">See your study history →</button></details></aside></div></div>`;
}

const MIT_STUDY='https://ocw.mit.edu/courses/9-00sc-introduction-to-psychology-fall-2011/resources/lecture-videos/';
const BOOK_STUDY='https://openstax.org/books/psychology-2e/pages/';
const STUDY_LIBRARY=[
{match:/cognit|memory|thinking|intelligence|attention|perception/i,ch:'8-introduction',name:'Memory and cognition',vid:'Lecture 10: Memory I',slug:'lecture-10-memory-i/'},
{match:/biolog|neuro|brain|physio/i,ch:'3-introduction',name:'Biopsychology',vid:'Lecture 3: Brain I',slug:'lecture-3-brain-i/'},
{match:/develop|child|lifespan/i,ch:'9-introduction',name:'Lifespan development',vid:'Lecture 17: Child Development',slug:'lecture-17-child-development/'},
{match:/social|group|personality/i,ch:'12-introduction',name:'Social psychology',vid:'Lecture 22: Social Psychology I',slug:'lecture-22-social-psychology-i/'},
{match:/research|statistics|method|experiment/i,ch:'2-introduction',name:'Psychological research',vid:'Lecture 2: Science and Research',slug:'lecture-2-science-and-research/'}];
function resourceDialog(subject){if(!subject)return;const found=STUDY_LIBRARY.find(a=>a.match.test(subject.name)),links=[
{title:found?.name||'Psychology 2e · free textbook',type:'Read',provider:'OpenStax',url:BOOK_STUDY+(found?.ch||'preface')},
{title:found?.vid||'Introduction to Psychology · video lectures',type:'Watch',provider:'MIT OpenCourseWare',url:MIT_STUDY+(found?.slug||'')},
...(Array.isArray(subject.resources)?subject.resources.filter(a=>a&&/^https?:\/\//.test(a.url||'')).slice(0,12).map(a=>({...a,type:'Link',provider:'Your link'})):[])];
openModal('Study resources',`<div class="resource-modal-head"><span class="eyebrow">Free study materials</span><h3>${esc(subject.name)}</h3><p class="note">Read from OpenStax or watch MIT lectures. Your own saved links appear here too.</p></div><div class="resource-list">${links.map(a=>`<a class="resource-item" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer"><span class="resource-icon">${a.type==='Watch'?'▷':'↗'}</span><span class="resource-copy"><span class="resource-kicker">${esc(a.provider)} · ${esc(a.type)}</span><strong>${esc(a.title)}</strong></span><span class="resource-arrow">↗</span></a>`).join('')}</div>`);}

function renderPlanner(){let tasks=data.tasks.filter(t=>subjectFilter==='all'||t.subjectId===subjectFilter);
if(taskFilter==='upcoming')tasks=tasks.filter(t=>!t.done);
if(taskFilter==='done')tasks=tasks.filter(t=>t.done);
tasks.sort((a,b)=>(a.done===b.done?0:a.done?1:-1)||String(a.due||'9999').localeCompare(String(b.due||'9999')));
return `<section class="hero"><div class="eyebrow">YOUR SYLLABUS, YOUR PACE</div><h1>Study planner.</h1><p>Break subjects down into manageable topics.</p></section>
<div class="section-row"><h2>Study topics</h2><button class="link-btn" data-action="newTask">+ New topic</button></div><div class="filter-row"><button class="filter ${taskFilter==='upcoming'?'active':''}" data-action="filterTask" data-value="upcoming" aria-pressed="${taskFilter==='upcoming'}">To do</button><button class="filter ${taskFilter==='done'?'active':''}" data-action="filterTask" data-value="done" aria-pressed="${taskFilter==='done'}">Completed</button><button class="filter ${taskFilter==='all'?'active':''}" data-action="filterTask" data-value="all" aria-pressed="${taskFilter==='all'}">All</button></div>
<div class="field"><select aria-label="Filter by subject" id="subjectFilter"><option value="all">All subjects</option>${data.subjects.map(s=>`<option value="${esc(s.id)}" ${subjectFilter===s.id?'selected':''}>${esc(s.name)}</option>`).join('')}</select></div>
${tasks.length?tasks.map(taskRow).join(''):`<div class="empty">Nothing here yet. Add a topic or change the filter.</div>`}
<div class="section-row" style="margin-top:0"><h2>Subjects</h2><button class="link-btn" data-action="newSubject">+ Add subject</button></div><div class="subject-grid">${data.subjects.map(s=>{let ts=data.tasks.filter(t=>t.subjectId===s.id),done=ts.filter(t=>t.done).length,pct=ts.length?Math.round(done/ts.length*100):0;return `<article class="subject-card"><div class="colorbar" style="background:${safeColor(s.color)}"></div><strong>${esc(s.name)}</strong><p>${done}/${ts.length} topics completed</p><div class="progress"><div style="width:${pct}%;background:${safeColor(s.color)}"></div></div><div class="subject-links"><button class="subject-resource-btn" data-action="subjectMaterials" data-id="${esc(s.id)}">Study materials <span>↗</span></button><button class="subject-edit-btn" data-action="editSubject" data-id="${esc(s.id)}" title="Edit subject" aria-label="Edit subject">✎</button></div></article>`}).join('')||`<div class="empty" style="grid-column:1/-1">Add your first subject.</div>`}</div>
<div class="resource-hint">✦ Each subject has its own books, PDFs, notes and study links.</div><div class="spacer"></div><p class="note">Starter subjects are examples. Tap any subject to rename or delete it to match your actual syllabus.</p>`}
let reviewSession=null;
function undoRating(){
 takeOtherTab();
 const last=reviewSession?.last;
 if(!last)return;
 const card=data.cards.find(c=>c.id===last.before.id);
 const i=data.reviews.findIndex(r=>r.id===last.review);
 if(i<0||!same(card,last.after)){toast('Card changed elsewhere. Undo unavailable.');return;}
 if(!commitChange(()=>{data.cards[data.cards.indexOf(card)]=last.before;data.reviews.splice(i,1);}))return;
 reviewSession.last=null;reviewSession.count--;reviewSession.queue=last.queue;reviewSession.completed=last.completed;reviewSession.repeated=last.repeated;selectedReviewId=card.id;flip=true;render();
}
function cardOrigin(c){
 return typeof c.source==='string'&&/^#companion\/[a-z0-9-]+\/read%3D[\w.~-]+(?:%26topic%3D[\w.~-]+)?$/.test(c.source)?
  '<a href="'+esc(c.source)+'">Open in book</a>':window.PsychDeskBooks?.sourceLink(c.sourceInfo)||'';
}
function reviewDialog(c,remaining){
 queueMicrotask(()=>{
  const d=$('#reviewRoom');if(!d||d.open)return;
  d.showModal();showCountdown();
  (d.querySelector(flip?'[data-rating=again]':'[data-action=flip]')||d.querySelector('h1'))?.focus();
  d.addEventListener('click',e=>{if(e.target.closest('a[href^="#companion/"]')){d.close();reviewSession=null;flip=false;selectedReviewId=null;queueMicrotask(()=>{if(tab==='cards')render();});}});
  d.oncancel=e=>{e.preventDefault();setTab('cards');};
  d.onkeydown=e=>{
   if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
   const button=e.code==='Space'&&!flip?d.querySelector('[data-action=flip]'):
    flip&&/^[1-4]$/.test(e.key)?d.querySelectorAll('[data-rating]')[Number(e.key)-1]:null;
   if(button){e.preventDefault();button.click();}
  };
  let start;
  d.ontouchstart=e=>{start=e.target.closest('button,a,input,textarea')?null:e.touches[0];};
  d.ontouchend=e=>{
   if(!start||getSelection()?.toString())return;
   const end=e.changedTouches[0],dx=end.clientX-start.clientX;
   if(Math.abs(dx)>70&&Math.abs(dx)>2*Math.abs(end.clientY-start.clientY)){
    d.querySelector(flip?(dx<0?'[data-rating=again]':'[data-rating=good]'):'[data-action=flip]')?.click();
   }
  };
 });
 return `<dialog id="reviewRoom" aria-label="Card review"><div>
 <header><button data-tab="cards">Exit review</button><span>${remaining} due</span><button data-action="undoRating" ${reviewSession.last?'':'disabled'}>Undo</button></header>
 ${c?`<h1>${esc(c.question)}</h1>${cardOrigin(c)}${flip?`<p class="review-text">${esc(c.answer)}</p>
 <div class="review-btns">${ratings.map((r,i)=>`<button data-action="rate" data-id="${esc(c.id)}" data-rating="${r}">${i+1} · ${r[0].toUpperCase()+r.slice(1)}<small>${whenDue(c,r)}</small></button>`).join('')}</div>
 <p class="review-hint review-swipe">Swipe left for Again or right for Good.</p><p class="review-hint review-keys">Keys 1 to 4 rate the card.</p>`:'<button class="primary" data-action="flip">Reveal answer · Space</button>'}`:
 `<h1 tabindex="-1">Session complete</h1><p>${reviewSession.completed} card${reviewSession.completed===1?'':'s'} reviewed${reviewSession.repeated?`, ${reviewSession.repeated} needed another try`:''}.</p><button data-tab="cards">Back to My cards</button>`}
 </div></dialog>`;
}
function renderRecall(){if(recallSubjectFilter!=='all'&&!data.subjects.some(s=>s.id===recallSubjectFilter))recallSubjectFilter='all';const deck=data.cards.filter(c=>recallSubjectFilter==='all'||c.subjectId===recallSubjectFilter),revs=dueCards().filter(c=>recallSubjectFilter==='all'||c.subjectId===recallSubjectFilter);if(selectedReviewId&&!revs.find(c=>c.id===selectedReviewId))selectedReviewId=null;let c=revs.find(c=>c.id===selectedReviewId)||revs[0];
if(reviewSession){reviewSession.queue=reviewSession.queue.filter(id=>revs.some(c=>c.id===id));return reviewDialog(revs.find(c=>c.id===reviewSession.queue[0]),reviewSession.queue.length);}
return `<section class="hero page-head"><h1>My cards</h1>${c?'<button class="primary" data-action="beginReview">Start review</button>':''}<p>Answer first, then look. Each card comes back when it is time to see it again.</p></section>
${data.cards.length?'':'<div class="card cards-first"><h2>Make your first card</h2><p>Write a question on one side and the answer in your own words on the other. You can also make a card from any dictionary term, book passage or note.</p><button class="primary" data-action="newCard">Make a card</button><button class="secondary" data-tab="dictionary">Open the dictionary</button></div><div class="spacer"></div>'}
${data.cards.length?`<div class="summary-grid"><div class="stat"><span class="number">${data.cards.length}</span><span class="stat-label">In total</span></div><div class="stat"><span class="number">${revs.length}</span><span class="stat-label">Due now</span></div><div class="stat"><span class="number">${data.reviews.filter(r=>r.day===today()).length}</span><span class="stat-label">Done today</span></div></div>
<div class="field"><label for="recallSubjectFilter">Review subject</label><select id="recallSubjectFilter"><option value="all">All subjects</option>${data.subjects.map(s=>`<option value="${esc(s.id)}" ${recallSubjectFilter===s.id?'selected':''}>${esc(s.name)}</option>`).join('')}</select></div><div class="section-row"><h2>Review queue</h2><button class="link-btn" data-action="newCard">+ New card</button></div>
${c?`<div class="card"><div class="kpi-header"><span class="tag">${esc(subjName(c.subjectId))}</span><span class="tiny">${revs.length} due</span></div><div class="review-front"><div class="eyebrow">Question</div><div class="review-q">${esc(c.question)}</div></div>${flip?`<div class="answer"><div class="eyebrow">Answer</div>${esc(c.answer)}</div><div class="review-btns"><button data-action="rate" data-id="${esc(c.id)}" data-rating="again">Again<small>${whenDue(c,"again")}</small></button><button data-action="rate" data-id="${esc(c.id)}" data-rating="hard">Hard<small>${whenDue(c,"hard")}</small></button><button data-action="rate" data-id="${esc(c.id)}" data-rating="good">Good<small>${whenDue(c,"good")}</small></button><button data-action="rate" data-id="${esc(c.id)}" data-rating="easy">Easy<small>${whenDue(c,"easy")}</small></button></div>`:`<button class="primary review-reveal" data-action="flip">Reveal answer</button>`}</div>`:`<div class="empty">${deck.length?'Nothing is due here. Cards come back on their own day.':'No flashcards in this selection. Add a question and answer or choose another subject.'}</div>`}
<div class="section-row"><h2>Your deck</h2><span class="tiny">${deck.length} card${deck.length===1?'':'s'}</span></div>
${deck.length>8?'<div class="field"><input id="deckSearch" type="search" autocomplete="off" aria-label="Search your cards" placeholder="Search your cards"></div><p class="note" id="deckNone" role="status" hidden>No card has these words.</p>':''}${deck.length?deck.slice().sort((a,b)=>String(a.due||today()).localeCompare(String(b.due||today()))).map(c=>`<div class="task-row" data-deck-row="${esc(c.id)}"><div class="task-main"><div class="task-name">${esc(c.question)}</div><div class="task-sub">${esc(subjName(c.subjectId))} · Next ${niceDay(c.due)}</div>${cardOrigin(c)}</div><button class="mini-btn" data-action="editCard" data-id="${esc(c.id)}" aria-label="Edit flashcard: ${esc(c.question)}">Edit</button></div>`).join(''):`<div class="note">No cards for this subject yet.</div>`}
<div class="spacer"></div><p class="note">Review intervals are simple estimates based on your self-rating, not a guarantee of long-term retention.</p>`:''}`}
function renderFocus(extrasMarkup=''){
 const subjects=data.subjects;
 const remaining=timer.running?Math.max(0,Math.ceil((timer.endsAt-Date.now())/1000)):timer.remaining;
 const total=Math.max(1,timer.startedTotal||timer.duration*60);
 const progress=Math.max(0,Math.min(100,(total-remaining)/total*100));
 const todaysSessions=data.sessions.filter(s=>s.day===today());
 const loggedMinutes=minutesDay(today());
 const topic=data.tasks.find(t=>t.id===focusTopicId);
 return `<div class="focus-room">
 <header class="focus-room-intro page-head"><h1>Focus</h1><p>Choose a duration, select a subject and begin.</p></header>
 <section class="focus-room-panel" aria-label="Focus session timer">
  <div class="focus-room-panel-top"><span>Session</span><span class="focus-room-status">${timer.running?'Session in progress':remaining<total?'Paused':'Ready'}</span></div>
  <div class="focus-room-layout">
   <div class="focus-room-clock-column"><div class="timer-ring focus-room-ring" style="--focus-progress:${progress.toFixed(2)}%" aria-label="Remaining focus time ${clock(remaining)}"><div class="focus-room-clock-inner"><div class="focus-clock" id="clock" role="timer" aria-live="off">${clock(remaining)}</div><span>remaining</span></div></div></div>
   <div class="focus-room-settings">
    <div class="focus-room-field"><span class="focus-room-field-label">Length</span>
     <div class="select-strip" role="group" aria-label="Session length">${focusLengths.map(n=>`<button type="button" data-action="timerLength" data-min="${n}" aria-pressed="${timer.duration===n}" class="${timer.duration===n?'active':''}" ${timer.running?'disabled':''}>${n} min</button>`).join('')}</div>
     <label class="focus-other">Your own <input id="focusOther" type="number" inputmode="numeric" min="5" max="180" step="1" placeholder="5 to 180" value="${focusLengths.includes(timer.duration)?'':timer.duration}" ${timer.running?'disabled':''}> min</label>
    </div>
    <div class="focus-room-field"><label for="focusSubject" class="focus-room-field-label">Subject</label><select id="focusSubject" ${timer.running?'disabled':''}><option value="">General study</option>${subjects.map(sub=>`<option value="${esc(sub.id)}" ${sub.id===timer.subjectId?'selected':''}>${esc(sub.name)}</option>`).join('')}</select></div>
    <div class="focus-room-actions">
     ${timer.running?`<button type="button" class="primary focus-room-primary" data-action="pause">Pause</button>`:
      `<button type="button" class="primary focus-room-primary" data-action="startTimer">${remaining===0?'Start again':remaining<timer.duration*60?'Resume':'Start focus'}</button>`}
     <button type="button" class="secondary focus-room-finish" data-action="completeTimer" ${timer.startedTotal-remaining<60?'disabled':''}>Finish &amp; log</button>
     <button type="button" class="focus-room-reset" data-action="resetTimer">Reset</button>
    </div>
   </div>
  </div>
  <p class="focus-room-timer-help">Finish &amp; log records completed study time. Pausing or resetting does not create a session.</p>
 </section>
 ${window.PsychDeskPhase4?.render?.()||''}
 ${topic?`<section class="focus-room-topic"><div><span class="focus-room-field-label">Current topic</span><h2>${esc(topic.title)}</h2></div><button type="button" data-tab="today">Open bookshelf</button></section>`:''}
 ${extrasMarkup?`<details class="focus-room-optional"><summary>Session options <span>Intention &amp; ambient audio</span></summary>${extrasMarkup}</details>`:''}
 <div class="check-rows"><label class="check-row"><input type="checkbox" id="focusSound" ${data.preferences?.silentFocus?'':'checked'}> End sound</label>
 <label class="check-row"><input type="checkbox" id="focusNotify" ${data.preferences?.focusNotify?'checked':''} ${window.Notification?'':'disabled'}> Browser notifications</label></div>
 <section class="focus-room-summary"  aria-label="Today's logged study sessions">
 <div class="focus-room-summary-title"><div><h2>Today</h2></div><div class="focus-room-tally"><strong>${loggedMinutes}</strong><span>minutes logged</span></div></div>
 ${todaysSessions.length?`<div class="focus-room-session-list">${todaysSessions.slice(-4).reverse().map(v=>`<div class="focus-room-session"><span>${esc(subjName(v.subjectId))}</span><strong>${Math.round(v.minutes)} min</strong></div>`).join('')}</div>`:`<p class="focus-room-empty">No focus sessions logged today.</p>`}
 </section>
 </div>`;
}
function renderInsights(){const days=weekDays(),max=Math.max(60,...days.map(minutesDay)),todayMinutes=minutesDay(today());const minutesBySub=data.subjects.map(s=>({s,min:data.sessions.filter(v=>v.subjectId===s.id).reduce((a,v)=>a+v.minutes,0)})).filter(x=>x.min>0).sort((a,b)=>b.min-a.min);
return `<section class="hero"><div class="eyebrow">Review the process</div><h1>Study activity.</h1><p>Review your completed study sessions and flashcard practice.</p></section><div class="summary-grid"><div class="stat"><span class="number">${totalWeek()}</span><span class="stat-label">MIN THIS WEEK</span></div><div class="stat"><span class="number">${streak()}</span><span class="stat-label">DAY STREAK</span></div><div class="stat"><span class="number">${data.tasks.filter(t=>t.done).length}</span><span class="stat-label">TOPICS FINISHED</span></div></div>
<div class="section-row"><h2>Last 7 days</h2><span class="tiny">Minutes studied</span></div><div class="card"><div class="chart">${days.map((d,i)=>{const min=minutesDay(d);return `<div class="chart-item"><span class="chart-value">${min||''}</span><div class="chart-bar ${i===6?'current':''}" style="height:${Math.max(3,Math.round(min/max*110))}px"></div><span class="chart-label">${new Date(d+'T12:00').toLocaleDateString(undefined,{weekday:'short'}).slice(0,2)}</span></div>`}).join('')}</div><div class="note" style="margin-top:14px">${todayMinutes?'You have logged '+todayMinutes+' minutes today.':'Start a focus session to record your first study minutes.'}</div></div>
<div class="section-row"><h2>Time by subject</h2></div>${minutesBySub.length?minutesBySub.map(x=>`<div class="card" style="margin-bottom:9px"><div class="kpi-header"><strong>${esc(x.s.name)}</strong><span class="tiny">${x.min} min</span></div><div class="progress" style="margin-top:11px"><div style="width:${Math.round(x.min/Math.max(1,minutesBySub[0].min)*100)}%;background:${safeColor(x.s.color)}"></div></div></div>`).join(''):`<div class="empty">No sessions logged yet. Your subject breakdown will appear here.</div>`}
<div class="section-row"><h2>Next improvement</h2></div><div class="subtle">Try planning just 1–3 realistic topics each day. Add a few recall questions after each session, then review them regularly.</div>`}
function clock(s){s=Math.max(0,s);return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`}
let modalOpener=null;
// Editors set aside, fields and all, because another dialog opened before their writing could be stored.
const parked=[];
function openModal(title,content){
 // Opening another dialog must flush an existing note editor before its fields disappear.
 if($('#modalRoot')?.innerHTML){
  const event=new Event('psychdesk:before-modal-close',{cancelable:true});event.replacing=true;
  window.dispatchEvent(event);
  const editor=event.defaultPrevented&&$('#modalRoot .modal-overlay');
  if(editor){editor.remove();parked.push(editor);}
 }else modalOpener=document.activeElement;
 $('#modalRoot').innerHTML=`<div class="modal-overlay"><div class="modal" tabindex="-1" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="modal-header"><h2>${esc(title)}</h2><button class="close" data-action="closeModal" aria-label="Close">×</button></div>${content}</div></div>`;
 document.querySelector('.app-shell')?.setAttribute('inert','');
 document.body.classList.add('modal-open');
 // Associate the existing field labels, including extension-generated forms.
 document.querySelectorAll('.modal .field label').forEach((label,index)=>{
  const field=label.parentElement?.querySelector('input:not([type="hidden"]),textarea,select');
  if(field&&!label.htmlFor){if(!field.id)field.id='dialog-field-'+index;label.htmlFor=field.id;}
 });
 window.PsychDeskMotion?.opened($('#modalRoot .modal'));
 const x=$('.modal input:not([type="hidden"],[type="file"],[data-quiet]),.modal textarea,.modal select')||$('.modal');x?.focus();
 watchBack(true);
}
// Put away by the reader. A form with new writing in it is kept for a moment and comes back with Undo;
// notes look after themselves.
const plainForms='#cardForm,#taskForm,#subjectForm,#materialForm,#psyTermForm,#psyEventForm,#refEditorForm';
function dismissModal(){
 const overlay=$('#modalRoot .modal-overlay'),form=overlay?.querySelector?.(plainForms);
 if(!form||![...form.elements].some(field=>field.type!=='hidden'&&typeof field.defaultValue==='string'&&field.value!==field.defaultValue))return closeModal();
 const opener=modalOpener,key=storageKey;
 overlay.remove();closeModal();if(opener?.isConnected)opener.focus();
 toast('Closed without saving.',()=>{
  if(key!==storageKey||$('#modalRoot .modal'))return;
  modalOpener=document.activeElement;$('#modalRoot').append(overlay);
  document.querySelector('.app-shell')?.setAttribute('inert','');document.body.classList.add('modal-open');
  window.PsychDeskMotion?.opened(overlay.querySelector('.modal'));form.querySelector('textarea,input:not([type="hidden"])')?.focus();watchBack(true);
 });
 return true;
}
// Escape is handled by the page and kept from the watcher below: one press must not close twice.
// On a phone, Back closes the open dialog and leaves the page behind it alone. It needs no entry
// in the history; a browser without CloseWatcher keeps its own Back.
let backWatch=null;
function watchBack(on){
 backWatch?.destroy();backWatch=null;
 if(!on||!window.CloseWatcher)return;
 const watch=backWatch=new window.CloseWatcher();
 watch.onclose=()=>{if(backWatch!==watch)return;backWatch=null;dismissModal();if(!backWatch&&$('#modalRoot .modal'))watchBack(true);};
}
// Returns false when an editor stays open because its writing could not be stored.
// `force` is for account changes, where the editor must not outlive its workspace.
function closeModal(options={}){
 const wasOpen=Boolean($('#modalRoot').innerHTML);
 const event=new Event('psychdesk:before-modal-close',{cancelable:true});event.discardNoteId=options?.discardNoteId;event.force=options?.force===true;
 window.dispatchEvent(event);
 if(event.defaultPrevented&&!event.force)return false;
 window.PsychDeskMotion?.closed();window.PsychDeskMotion?.dismiss?.($('#modalRoot .modal-overlay'));$('#modalRoot').innerHTML='';
 if(event.force)parked.length=0;
 const editor=parked.pop();
 if(editor){
  $('#modalRoot').append(editor);window.PsychDeskMotion?.opened(editor.querySelector('.modal'));
  editor.querySelector('textarea')?.focus();watchBack(true);return true;
 }
 watchBack(false);
 document.querySelector('.app-shell')?.removeAttribute?.('inert');document.body.classList.remove('modal-open');
 if(wasOpen){if(modalOpener?.isConnected)modalOpener.focus();else main.focus();}modalOpener=null;
 return true;
}
document.addEventListener('keydown',event=>{
 if(event.key!=='Tab')return;
 const dialog=$('#modalRoot .modal');if(!dialog)return;
 const controls=[...dialog.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"],summary')].filter(el=>el.getClientRects().length);
 const first=controls[0],last=controls.at(-1);
 if(!first){event.preventDefault();dialog.focus();return;}
 if(event.shiftKey&&(document.activeElement===first||!controls.includes(document.activeElement))){event.preventDefault();last.focus();}
 else if(!event.shiftKey&&(document.activeElement===last||!controls.includes(document.activeElement))){event.preventDefault();first.focus();}
});
function subjectOptions(sel){return `<option value="">General / unassigned</option>${data.subjects.map(s=>`<option value="${esc(s.id)}" ${s.id===sel?'selected':''}>${esc(s.name)}</option>`).join('')}`}
function taskForm(t){t||={title:'',subjectId:data.subjects[0]?.id||'',due:today(),minutes:25,id:''};openModal(t.id?'Edit study topic':'New study topic',`<form id="taskForm"><input type="hidden" name="id" value="${esc(t.id)}"><div class="field"><label>Topic / task *</label><input name="title" maxlength="140" required placeholder="e.g. Classical conditioning" value="${esc(t.title)}"></div><div class="field"><label>Subject</label><select name="subjectId">${subjectOptions(t.subjectId)}</select></div><div class="field"><label>Target date</label><input name="due" type="date" value="${esc(t.due||'')}"></div><div class="field"><label>Estimated study minutes</label><input name="minutes" type="number" min="5" max="480" value="${t.minutes||25}"></div><div class="modal-footer"><button type="submit" class="primary">Save topic</button>${t.id?`<button type="button" class="secondary" data-action="deleteTask" data-id="${esc(t.id)}">Delete</button>`:''}</div></form>`);$('#taskForm').addEventListener('submit',e=>{e.preventDefault();let f=new FormData(e.target),title=String(f.get('title')||'').trim();if(!title)return;let existing=data.tasks.find(x=>x.id===f.get('id'));let obj={id:existing?.id||id(),title,subjectId:String(f.get('subjectId')||''),due:String(f.get('due')||''),minutes:Math.max(5,Math.min(480,Number(f.get('minutes'))||25)),done:existing?.done||false,completedAt:existing?.completedAt||''};if(!commitChange(()=>{if(existing)Object.assign(existing,obj);else data.tasks.push(obj)}))return;closeModal();render();toast('Study topic saved')});}
function subjectForm(s){s||={id:'',name:'',color:colors[data.subjects.length%colors.length]};openModal(s.id?'Edit subject':'New subject',`<form id="subjectForm"><input type="hidden" name="id" value="${esc(s.id)}"><div class="field"><label>Subject name *</label><input name="name" maxlength="65" required placeholder="e.g. Abnormal Psychology" value="${esc(s.name)}"></div><div class="field"><label>Subject color</label><select name="color">${colors.map(c=>`<option value="${c}" ${s.color===c?'selected':''}>${{'#47796f':'Forest','#c9965d':'Ochre','#667da6':'Slate blue','#9b75a1':'Lilac','#b86d6d':'Rose','#6a9681':'Sage'}[c]}</option>`).join('')}</select></div><div class="field"><label>Personal study links (optional)</label><textarea name="resources" rows="3" placeholder="Video title | https://example.com/video">${esc((s.resources||[]).map(r=>r.title+' | '+r.url).join('\n'))}</textarea><div class="field-hint">One resource per line: Title | URL. Links sync with your subject.</div></div><div class="modal-footer"><button class="primary" type="submit">Save subject</button>${s.id?`<button class="secondary" type="button" data-action="deleteSubject" data-id="${esc(s.id)}">Delete</button>`:''}</div></form>`);$('#subjectForm').addEventListener('submit',e=>{e.preventDefault();let f=new FormData(e.target),nm=String(f.get('name')||'').trim();if(!nm)return;let existing=data.subjects.find(x=>x.id===f.get('id'));const resources=String(f.get('resources')||'').split('\n').map(x=>x.split('|')).filter(x=>x.length>=2).map(x=>({title:String(x[0]).trim().slice(0,95),url:String(x.slice(1).join('|')).trim()})).filter(x=>x.title&&/^https?:\/\//i.test(x.url)&&x.url.length<1200).slice(0,12);if(!commitChange(()=>{if(existing){existing.name=nm;existing.color=String(f.get('color'));existing.resources=resources}else data.subjects.push({id:id(),name:nm,color:String(f.get('color')),resources})}))return;closeModal();render();toast('Subject saved')});}
function cardForm(c){c||={id:'',question:'',answer:'',subjectId:data.cards.at(-1)?.subjectId??data.subjects[0]?.id??''};openModal(c.id?'Edit flashcard':'Create flashcard',`<form id="cardForm"><input type="hidden" name="id" value="${esc(c.id)}"><div class="field"><label>Question *</label><textarea name="question" maxlength="500" required placeholder="What is operant conditioning?">${esc(c.question)}</textarea></div><div class="field"><label>Answer *</label><textarea name="answer" maxlength="1500" required placeholder="Your explanation in your own words">${esc(c.answer)}</textarea></div><div class="field"><label>Subject</label><select name="subjectId">${subjectOptions(c.subjectId)}</select></div><div class="modal-footer"><button class="primary" type="submit">Save card</button>${c.id?'':'<button class="secondary" type="submit" name="another">Save and add another</button>'}${c.id?`<button class="secondary" type="button" data-action="deleteCard" data-id="${esc(c.id)}">Delete</button>`:''}</div></form>`);$('#cardForm').addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();e.currentTarget.requestSubmit();}});$('#cardForm').addEventListener('submit',e=>{e.preventDefault();let f=new FormData(e.target),q=String(f.get('question')||'').trim(),a=String(f.get('answer')||'').trim();if(!q||!a)return;let existing=data.cards.find(c=>c.id===f.get('id'));if(!commitChange(()=>{if(existing){existing.question=q;existing.answer=a;existing.subjectId=String(f.get('subjectId'))}else data.cards.push({id:id(),question:q,answer:a,subjectId:String(f.get('subjectId')),due:today(),interval:0,reps:0,...(c.source?{source:c.source}:{})})}))return;if(e.submitter?.name==='another'){const form=e.target;c={};form.elements.question.value=form.elements.answer.value='';render();form.elements.question.focus();toast('Saved. Write the next one.');return;}closeModal();render();toast('Flashcard saved')});}
const ratings=['again','hard','good','easy'];
function reviewDays(card,rating){
 const prev=card.interval||0;
 const hard=Math.min(363,Math.max(1,Math.round(prev*1.2)));
 const good=Math.min(364,Math.max(hard+1,Math.round(prev*2.2)));
 return {again:0,hard,good,easy:Math.min(365,Math.max(4,good+1,Math.round(prev*3)))}[rating];
}
function whenDue(card,rating){
 const days=reviewDays(card,rating);
 return days===0?'This session':days===1?'Tomorrow':days+' days';
}
function updateReview(card,rating){
 if(!ratings.includes(rating))return;
 const requested=structuredClone(card);takeOtherTab();card=data.cards.find(c=>c.id===requested.id);
 if(!same(requested,card)){toast('This card changed in another tab. Review the current card again.');flip=false;render();return;}
 const before=structuredClone(card),review=id();
 const nextDue=dueCards().find(c=>c.id!==card.id&&(recallSubjectFilter==='all'||c.subjectId===recallSubjectFilter));
 if(!commitChange(()=>{card.interval=reviewDays(card,rating);card.reps=(card.reps||0)+1;card.due=addDays(today(),card.interval);data.reviews.push({id:review,day:today(),cardId:card.id,rating})}))return;
 if(reviewSession){reviewSession.last={before,review,after:structuredClone(card),queue:[...reviewSession.queue],completed:reviewSession.completed,repeated:reviewSession.repeated};reviewSession.count++;reviewSession.queue=reviewSession.queue.filter(id=>id!==card.id);if(rating==='again'){reviewSession.queue.push(card.id);reviewSession.repeated++;}else reviewSession.completed++;}
 selectedReviewId=nextDue?.id||null;flip=false;render();const next=document.querySelector('[data-action="flip"]')||main.querySelector('h1');if(next){next.setAttribute('tabindex','-1');next.focus({preventScroll:true});}toast(!card.interval?"Again this session":`Next review in ${card.interval} day${card.interval===1?'':'s'}`);}
function settings(){openModal('Your study settings',`<div class="settings-section"><h3>Daily goal</h3><form id="goalForm" class="settings-goal"><div class="field"><label for="goalMinutes">Minutes to study per day</label><input id="goalMinutes" name="goal" data-quiet type="number" min="5" max="600" value="${data.preferences.dailyGoal||60}"></div><button class="primary" type="submit">Save goal</button></form></div><div class="settings-section settings-rail"><h3>Sidebar</h3><div class="rail-choice" role="group" aria-label="Sidebar">${[['open','Full'],['closed','Icons only'],['hidden','Hidden']].map(([v,l])=>`<button type="button" data-rail="${v}" aria-pressed="${v===(document.querySelector('.rail-hidden')?'hidden':document.querySelector('.academic-rail-collapsed')?'closed':'open')}">${l}</button>`).join('')}</div></div><div class="settings-section"><h3>Syllabus</h3><label class="check-row"><input type="checkbox" id="syllabusEnabled" data-quiet ${data.preferences.syllabusEnabled?'checked':''}> Show M.A. Semester I syllabus</label></div><div class="settings-section settings-line"><div><h3>Google account</h3><p class="note">Sign in to keep notes, cards, reading places and progress the same on every device.</p></div><button class="secondary" data-action="accountSettings">Manage account</button></div><div class="settings-section settings-line"><div><h3>Google Drive and files</h3><p class="note">Keep your books and PDFs in Drive, and back up your study work there.</p></div><button class="secondary" data-action="cloudSettings">Manage Drive</button></div><div class="settings-section"><h3>Backup file</h3><p class="note">Your topics, notes, flashcards and study logs are kept locally, and synced when signed in. Export a backup file now and then. Import replaces your current data.</p><p class="note" id="lastExport" role="status">${lastExport()}</p><div class="button-row"><button class="secondary" data-action="export">Export backup</button><button class="secondary" data-action="import">Import backup</button></div><input id="backupFile" type="file" accept="application/json,.json" hidden></div><div class="settings-section settings-line"><div><h3>Introduction</h3><p class="note">A quick look at the Bookshelf, Focus room, study tools and account sync.</p></div><button type="button" class="secondary" data-action="replayTour">Replay introduction</button></div><div class="settings-section"><h3>Privacy and limitations</h3><ul class="mini-list"><li>No advertising or tracking. Google Drive communicates with Google when you connect or use file and backup actions.</li><li>Cloud Firestore sync is automatic after Google login; Google Drive backup is optional and manual.</li><li>Clearing app/browser storage can erase progress unless you have a backup.</li><li>Focus notifications are optional. Turn them on in Focus.</li></ul></div><p class="tiny">PsychDesk v3.0 · Google login + cloud sync</p>`);$('#syllabusEnabled').addEventListener('change',e=>{if(!commitChange(()=>{data.preferences.syllabusEnabled=e.target.checked})){e.target.checked=!e.target.checked;return}if(tab==='syllabus'&&!data.preferences.syllabusEnabled)setTab('today');else render()});$('#goalForm').addEventListener('submit',e=>{e.preventDefault();if(!commitChange(()=>{data.preferences.dailyGoal=Math.max(5,Math.min(600,Number(new FormData(e.target).get('goal'))||60))}))return;closeModal();render();toast('Daily goal updated')});$('#backupFile').addEventListener('change',e=>{let file=e.target.files?.[0];if(file)file.text().then(importBackup).catch(()=>toast('Could not read file'))});}
// When this browser last saved a backup file of this account, in words.
const exportKey=()=>'psychdesk-last-export:'+storageKey;
function lastExport(){
 let at=0;try{at=Number(localStorage.getItem(exportKey()))||0;}catch{}
 if(!at)return 'No backup file saved from this browser yet.';
 const day=ms=>new Date(ms).setHours(0,0,0,0),days=Math.round((day(Date.now())-day(at))/864e5);
 return 'Last backup file: '+(days<1?'today':days===1?'yesterday':days+' days ago')+'.';
}
// The date is noted only when the file has really been made.
function noteExport(){try{localStorage.setItem(exportKey(),String(Date.now()));}catch{}const said=$('#lastExport');if(said)said.textContent=lastExport();}
function exportBackup(){let json=JSON.stringify({...data,exportedAt:new Date().toISOString()},null,2);if(window.PsychDeskAndroid?.exportBackup){window.PsychDeskAndroid.exportBackup(json);noteExport();return}let blob=new Blob([json],{type:'application/json'}),u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='psychdesk-backup-'+today()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),3000);noteExport();toast('Backup file prepared')}
function importBackup(raw){
 try{
  const d=JSON.parse(raw);
  if(!d||![1,2].includes(d.version)||!['subjects','tasks','cards','sessions'].every(k=>Array.isArray(d[k]))||
    ['notes','stickies','inkNotes','materials','research','boardItems','mindMaps','pdfHighlights','dictionaryEntries','dictionaryBookmarks','timelineEvents','timelineBookmarks','timelineAnnotations'].some(k=>d[k]!=null&&!Array.isArray(d[k])))
   throw Error('Invalid or unsupported backup file.');
  if(!confirm('Replace all current PsychDesk data with this backup? Export a safety copy first if you may want to go back.'))return;
  const previous=structuredClone(data),key=storageKey;
  replaceData(d);
  if(!save())throw Error('The backup was restored locally, but synchronization could not start. Export a copy before leaving this device.');
  closeModal();render();toast('Backup restored successfully',()=>{if(key!==storageKey)return;try{replaceData(previous);if(save()){render();toast('Your earlier data is back');}}catch(error){toast(String(error?.message||'Could not go back.').slice(0,180));}});
 }catch(e){toast(String(e?.message||'Could not restore the backup').slice(0,180));}
}
window.receiveBackup=importBackup;
function importAction(){if(window.PsychDeskAndroid?.importBackup)window.PsychDeskAndroid.importBackup();else $('#backupFile')?.click()}
function calendar(t){if(!t?.due){toast('Set a date on the study topic first');return}if(window.PsychDeskAndroid?.addToCalendar){window.PsychDeskAndroid.addToCalendar(t.title,t.due);return}let start=t.due.replace(/-/g,''),end=addDays(t.due,1).replace(/-/g,'');let ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//PsychDesk//Study Planner//EN','BEGIN:VEVENT','UID:'+id()+'@psychdesk.local','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\..*/,'Z'),'DTSTART;VALUE=DATE:'+start,'DTEND;VALUE=DATE:'+end,'SUMMARY:'+t.title.replace(/[,;\\\n]/g,' '),'DESCRIPTION:Study topic from PsychDesk','END:VEVENT','END:VCALENDAR'].join('\r\n');let blob=new Blob([ics],{type:'text/calendar'}),u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='study-'+start+'.ics';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2500);toast('Calendar event file prepared')}
let focusAudio,finishing=false;
function prepareBell(){
 if(data.preferences?.silentFocus||!window.AudioContext)return;
 try{focusAudio??=new AudioContext();focusAudio.resume().catch(()=>{});}catch{}
}
for(const event of ['keydown','pointerdown'])document.addEventListener(event,()=>{
 if(timer.running&&(!focusAudio||focusAudio.state==='suspended'))prepareBell();
},{capture:true});
function focusNotice(session){
 toast('Focus complete. Logged '+session.minutes+' minutes.');
 if(!data.preferences?.silentFocus&&focusAudio?.state==='running')try{
  const ctx=focusAudio,o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;
  o.frequency.value=660;g.gain.value=.0001;g.gain.exponentialRampToValueAtTime(.065,t+.05);g.gain.exponentialRampToValueAtTime(.0001,t+1.2);
  o.connect(g).connect(ctx.destination);o.start();o.stop(t+1.25);
 }catch{}
 if(data.preferences?.focusNotify&&window.Notification?.permission==='granted'){
  const title='Focus complete · '+session.minutes+' minutes logged';
  try{new Notification(title,{tag:session.id})}catch{navigator.serviceWorker?.ready.then(r=>r.showNotification(title,{tag:session.id})).catch(()=>{});}
 }
}
// One timer record per account. All commands re-read it inside the same lock;
// an old tab cannot overwrite a paused/reset timer or log the same run twice.
async function withTimerLock(action,owner=storageKey){
 const key='psychdesk-timer-v2:'+owner;
 const run=()=>{if(storageKey!==owner)return;timer=loadTimer();return action();};
 if(navigator.locks)return navigator.locks.request(key,run);
 // Compatibility fallback for insecure origins/older browsers. The deterministic
 // run id also protects the session merge if a tab is suspended during a lease.
 const leaseKey=key+':lease',token=id();
 for(let attempt=0;attempt<40;attempt++){
  if(storageKey!==owner)return;
  let owned=false;
  try{
   const lease=JSON.parse(localStorage.getItem(leaseKey)||'null');
   if(!lease||lease.expires<Date.now()){
    localStorage.setItem(leaseKey,JSON.stringify({token,expires:Date.now()+2000}));
    // Yield so a competing writer can be detected before entering the section.
    await new Promise(resolve=>setTimeout(resolve,15));
    owned=JSON.parse(localStorage.getItem(leaseKey)||'null')?.token===token;
   }
  }catch{toast('Timer storage is unavailable. No session was changed.');return;}
  if(owned)try{return run();}finally{
   try{if(JSON.parse(localStorage.getItem(leaseKey)||'null')?.token===token)localStorage.removeItem(leaseKey);}catch{}
  }
  await new Promise(resolve=>setTimeout(resolve,30+Math.random()*30));
 }
 toast('The timer is busy in another tab. Try again.');
}
function runId(t){return t.runId||'focus-'+t.endsAt;}
function logTimer(automatic=false){
 if(automatic&&(!timer.running||timer.remaining>0))return;
 const seconds=timer.startedTotal-timer.remaining;
 if(seconds<60){if(!automatic)toast('Study for at least one minute to log a session.');return;}
 const finishedAt=automatic?timer.endsAt:Date.now();
 const sid=runId(timer),session={id:sid,day:localDay(new Date(finishedAt)),minutes:Math.round(seconds/60),subjectId:timer.subjectId,completedAt:new Date(finishedAt).toISOString()};
 takeOtherTab();
 if(gone.get('sessions/'+sid)>0){ // Undo already committed before a tab closed.
  timer={...timer,remaining:timer.startedTotal,running:false,endsAt:0,runId:null,lastLogged:null};saveTimer();return;
 }
 let added=false;
 if(!data.sessions.some(s=>s.id===sid)){
  if(!commitChange(()=>{if(!data.sessions.some(s=>s.id===sid)){data.sessions.push(session);added=true;}}))return;
 }
 timer={...timer,remaining:timer.startedTotal,running:false,endsAt:0,runId:null,lastLogged:sid};
 saveTimer();
 if(added)focusNotice(session);
 if(tab==='focus')render();showCountdown();
}
function autoFinish(){
 if(finishing)return;
 finishing=true;
 withTimerLock(()=>logTimer(true)).catch(e=>toast('Could not log focus session: '+e.message)).finally(()=>finishing=false);
}
function timerCommand(action,value){
 if(action==='start')prepareBell();
 return withTimerLock(()=>{
  if(timer.running&&timer.remaining===0){logTimer(true);if(action!=='start')return;}
  if(action==='start'){
   if(timer.running)return;
   if(!timer.remaining)timer.remaining=timer.startedTotal;
   timer.runId=timer.runId||('focus-'+id());timer.running=true;timer.endsAt=Date.now()+timer.remaining*1000;
  }else if(action==='pause'){timer.running=false;}
  else if(action==='reset'){timer={...timer,running:false,remaining:timer.startedTotal,endsAt:0,runId:null};}
  else if(action==='length'&&!timer.running&&focusLength(value))timer={...timer,duration:value,remaining:value*60,startedTotal:value*60,runId:null,endsAt:0};
  else if(action==='subject')timer.subjectId=value;
  else if(action==='finish'){logTimer();return;}
  else if(action==='undo'){
   const sid=timer.lastLogged;if(!sid)return;
   takeOtherTab();
   if(!commitChange(()=>{data.sessions=data.sessions.filter(s=>s.id!==sid);} ))return;
   timer.lastLogged=null;
  }else if(action==='dismiss')timer.lastLogged=null;
  saveTimer();if(tab==='focus')render();showCountdown();
 }).catch(error=>toast('Could not update the focus timer: '+error.message));
}
function showCountdown(){
 const host=($('dialog#reviewRoom[open]')||document.body);
 let badge=$('#focusCountdown');
 if(!badge&&timer.running){
  badge=document.createElement('span');badge.id='focusCountdown';badge.className='focus-badge';badge.setAttribute('role','timer');host.append(badge);
 }
 if(badge&&badge.parentNode!==host)host.append(badge);
 if(badge){badge.hidden=!timer.running||Boolean($('#clock')&&!main.hidden); // Focus shows the large clock.
 badge.textContent=clock(timer.remaining);}
 let undo=$('#focusUndo');
 const session=timer.lastLogged&&data.sessions.find(s=>s.id===timer.lastLogged);
 if(session&&!undo){
  undo=document.createElement('div');undo.id='focusUndo';undo.className='focus-badge';
  const text=document.createElement('span'),button=document.createElement('button'),close=document.createElement('button');
  text.className='focus-undo-text';text.setAttribute('role','status');
  button.textContent='Undo';button.onclick=()=>timerCommand('undo');
  close.textContent='Dismiss';close.onclick=()=>timerCommand('dismiss');
  undo.append(text,button,close);host.append(undo);
 }
 if(undo&&undo.parentNode!==host)host.append(undo);
 if(undo&&undo.querySelector('.focus-undo-text')){undo.hidden=!session;if(session)undo.querySelector('.focus-undo-text').textContent='Logged '+session.minutes+' min';}
 const base=(window.pdBookName||window.pdScreenName||'Bookshelf')+' · PsychDesk';
 const title=(timer.running?clock(timer.remaining)+' · ':'')+base;
 if(document.title!==title)document.title=title;
}
document.addEventListener('change',async event=>{
 const el=event.target;
 if(!['focusSound','focusNotify'].includes(el.id))return;
 const owner=storageKey;
 if(el.id==='focusNotify'&&el.checked)try{el.checked=await Notification.requestPermission()==='granted';}catch{el.checked=false;toast('Notifications are unavailable in this browser.');}
 if(owner===storageKey)commitChange(()=>{(data.preferences??={})[el.id==='focusSound'?'silentFocus':'focusNotify']=el.id==='focusSound'?!el.checked:el.checked;});
});
document.addEventListener('change',event=>{
 if(event.target.id!=='focusOther'||!event.target.value)return;
 const minutes=Number(event.target.value);
 if(focusLength(minutes))timerCommand('length',minutes);else toast('Choose a whole number from 5 to 180 minutes.');
});
function tick(){if(timer.running){timer.remaining=Math.max(0,Math.ceil((timer.endsAt-Date.now())/1000));if(timer.remaining===0){autoFinish()}let el=$('#clock');if(el)el.textContent=clock(timer.remaining);const ring=document.querySelector('.focus-room-ring');if(ring){const total=Math.max(1,timer.startedTotal||timer.duration*60);if(typeof ring.style?.setProperty==='function')ring.style.setProperty('--focus-progress',Math.max(0,Math.min(100,(total-timer.remaining)/total*100)).toFixed(2)+'%');if(typeof ring.setAttribute==='function')ring.setAttribute('aria-label','Remaining focus time '+clock(timer.remaining));}const finish=$('[data-action="completeTimer"]');if(finish)finish.disabled=timer.startedTotal-timer.remaining<60}}
setInterval(()=>{if(timer.running)tick();showCountdown();},700);
function completeTimer(){return timerCommand("finish");}
function openStudyTopic(taskId){const topic=data.tasks.find(t=>t.id===taskId&&!t.done);if(!topic)return false;if(!timer.running){focusTopicId=topic.id;timerCommand('subject',topic.subjectId||'');}else toast('Your current focus timer is still running.');setTab('focus');return true;}
function invoke(a,el){let i=el.dataset.id;switch(a){case 'studyTopic':openStudyTopic(i);break;case 'addSyllabusTopic':addSyllabusTopic(el);break;case 'accountSettings':account();break;case 'cloudSettings':window.PsychDeskCloud?.openSettings();break;case 'goNotes':setTab('notes');break;case 'goInsights':setTab('insights');break;case 'goFocus':setTab('focus');break;case 'goRecall':setTab('recall');break;case 'newTask':taskForm();break;case 'editTask':taskForm(data.tasks.find(t=>t.id===i));break;case 'newSubject':subjectForm();break;case 'editSubject':subjectForm(subj(i));break;case 'subjectResources':resourceDialog(subj(i));break;case 'subjectMaterials':window.PsychDeskMaterials?.open(i);break;case 'reviewCards':setTab('cards');main.querySelector('[data-action="flip"]')?.focus();break;case 'newCard':cardForm(tab==='cards'&&recallSubjectFilter!=='all'?{id:'',question:'',answer:'',subjectId:recallSubjectFilter}:null);break;case 'editCard':cardForm(data.cards.find(t=>t.id===i));break;case 'toggleTask':{let t=data.tasks.find(x=>x.id===i);if(t){if(commitChange(()=>{t.done=!t.done;t.completedAt=t.done?today():''})){render();}}break}case 'deleteTask':if(removeWithUndo('Topic deleted',['tasks'],()=>{data.tasks=data.tasks.filter(t=>t.id!==i)})){closeModal();render()}break;
case 'deleteSubject':{const held=[['tasks','study topic'],['cards','flashcard'],['sessions','logged session'],['notes','note'],['inkNotes','ink page'],['materials','Library item'],['stickies','sticky note'],['research','reference']].map(([name,word])=>[(data[name]||[]).filter(row=>row.subjectId===i).length,word]).filter(([n])=>n);if(held.length){toast('This subject still holds '+held.map(([n,word])=>n+' '+word+(n===1?'':'s')).join(', ')+'. Move or delete these first.');break}if(removeWithUndo('Subject deleted',['subjects'],()=>{data.subjects=data.subjects.filter(t=>t.id!==i)})){if(timer.subjectId===i){timer.subjectId='';saveTimer()}if(subjectFilter===i)subjectFilter='all';closeModal();render()};break}
case 'deleteCard':if(removeWithUndo('Flashcard deleted',['cards'],()=>{data.cards=data.cards.filter(c=>c.id!==i)})){closeModal();render()}break;
case 'filterTask':taskFilter=el.dataset.value;render();document.querySelector('[data-action="filterTask"][data-value="'+taskFilter+'"]')?.focus();break;case 'flip':if(!reviewSession&&tab==='cards'){const queue=dueCards().filter(c=>recallSubjectFilter==='all'||c.subjectId===recallSubjectFilter).map(c=>c.id);if(selectedReviewId&&queue.includes(selectedReviewId)){queue.splice(queue.indexOf(selectedReviewId),1);queue.unshift(selectedReviewId);}reviewSession={count:0,completed:0,repeated:0,queue};}flip=true;render();document.querySelector('[data-action="rate"]')?.focus();break;
case 'beginReview':reviewSession={count:0,completed:0,repeated:0,queue:dueCards().filter(c=>recallSubjectFilter==='all'||c.subjectId===recallSubjectFilter).map(c=>c.id)};flip=false;render();break;case 'undoRating':undoRating();break;case 'rate':{let c=data.cards.find(c=>c.id===i);if(c)updateReview(c,el.dataset.rating);break}
case 'closeModal':dismissModal();break;case 'timerLength':timerCommand('length',Number(el.dataset.min));break;
case 'startTimer':timerCommand('start');break;
case 'pause':timerCommand('pause');break;
case 'resetTimer':if(confirm('Reset the timer without logging?'))timerCommand('reset');break;
case 'completeTimer':completeTimer();break;case 'calendar':calendar(data.tasks.find(t=>t.id===i));break;case 'export':exportBackup();break;case 'import':importAction();break;case 'downloadRecovery':downloadRecovery();break;case 'startRecovery':startRecovery();break;
}}
document.addEventListener('click',e=>{let nav=e.target.closest('[data-tab]');if(nav){setTab(nav.dataset.tab);return}let btn=e.target.closest('[data-action]');if(btn){invoke(btn.dataset.action,btn);return}if(e.target.classList.contains('modal-overlay'))dismissModal()});
document.addEventListener('input',e=>{
 if(e.target.id!=='deckSearch')return;
 const words=e.target.value.toLowerCase().split(/\s+/).filter(Boolean);let shown=0;
 for(const row of main.querySelectorAll('[data-deck-row]')){const card=data.cards.find(c=>c.id===row.dataset.deckRow),text=card?(card.question+' '+card.answer+' '+subjName(card.subjectId)).toLowerCase():'';row.hidden=!words.every(word=>text.includes(word));if(!row.hidden)shown++;}
 $('#deckNone').hidden=shown>0;
});
document.addEventListener('change',e=>{if(e.target.id==='recallSubjectFilter'){recallSubjectFilter=e.target.value;selectedReviewId=null;flip=false;render();document.querySelector('#recallSubjectFilter')?.focus()}if(e.target.id==='subjectFilter'){subjectFilter=e.target.value;render()}if(e.target.id==='focusSubject')timerCommand('subject',e.target.value)});
// The same study data, whatever order its fields were written in.
const sameData=(a,b)=>a===b||Boolean(a&&b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&sameData(a[k],b[k])));
// local: the record comes from this browser, not from a file or the cloud. redraw: draw even if nothing differs.
function replaceData(imported,local=false,redraw=false){
 validateSnapshot(imported);
 if(!local)takeOtherTab();
 if(!local&&data.readers)imported={...imported,readers:combineReaders(data.readers,imported.readers),readersMigrated:data.readersMigrated};
 if(!imported||![1,2].includes(imported.version)||!['subjects','tasks','cards','sessions'].every(k=>Array.isArray(imported[k]))||
 (imported.notes&&!Array.isArray(imported.notes))|| (imported.stickies&&!Array.isArray(imported.stickies))|| ['inkNotes','research','boardItems','mindMaps','pdfHighlights','dictionaryEntries','dictionaryBookmarks','timelineEvents','timelineBookmarks','timelineAnnotations'].some(key=>imported[key]&&!Array.isArray(imported[key]))|| (imported.reviews&&!Array.isArray(imported.reviews))) throw Error('Invalid PsychDesk snapshot');
 const previous=data;data={...imported,materials:Array.isArray(imported.materials)?imported.materials:[],stickies:Array.isArray(imported.stickies)?imported.stickies:[],inkNotes:Array.isArray(imported.inkNotes)?imported.inkNotes:[],research:Array.isArray(imported.research)?imported.research:[],boardItems:Array.isArray(imported.boardItems)?imported.boardItems:[],mindMaps:Array.isArray(imported.mindMaps)?imported.mindMaps:[],pdfHighlights:Array.isArray(imported.pdfHighlights)?imported.pdfHighlights:[],pdfReading:Array.isArray(imported.pdfReading)?imported.pdfReading:[],dictionaryEntries:Array.isArray(imported.dictionaryEntries)?imported.dictionaryEntries:[],dictionaryBookmarks:Array.isArray(imported.dictionaryBookmarks)?imported.dictionaryBookmarks:[],timelineEvents:Array.isArray(imported.timelineEvents)?imported.timelineEvents:[],timelineBookmarks:Array.isArray(imported.timelineBookmarks)?imported.timelineBookmarks:[],timelineAnnotations:Array.isArray(imported.timelineAnnotations)?imported.timelineAnnotations:[],version:2,notes:imported.notes||[],reviews:imported.reviews||[],preferences:normalizePreferences(imported.preferences)};
 delete data.exportedAt;
 if(!save(true,true)){data=previous;throw Error('Could not safely save the replacement. Your original study data is unchanged.');}
 // An account that restores what is already on screen must not redraw the page under the reader.
 window.dispatchEvent(new Event('psychdesk:data-replaced'));if(redraw||!sameData(previous,data))render();
}
function ensureSubjectDepartments(){
 if(data.preferences.subjectPackVersion===1)return false;
 const departments=[["bio","Biological Psychology & Biopsychology"],["cog","Cognitive Psychology"],["soc","Social Psychology"],["counsel","Counseling & Psychotherapy"],["res","Tests, Measurement & Research Methods"],["abnormal","Abnormal Psychology & Psychopathology"],["psychiatry","Psychiatry"],["classification","DSM & ICD Classification"],["general","General Psychology"]];
 for(const [key,name] of departments){
  const existing=data.subjects.find(s=>s.id===key || s.name.toLowerCase()===name.toLowerCase());
  if(!existing)data.subjects.push({id:key,name,color:colors[data.subjects.length%colors.length]});
  else if(['Biological Psychology','Research Methods'].includes(existing.name))existing.name=name;
 }
 data.preferences.subjectPackVersion=1;return true;
}
function useStorageKey(key){
 if(!/^psychdesk-(?:v1|user-[A-Za-z0-9_-]+)$/.test(key))throw Error('Invalid local account');
 const accountSwitch=storageKey!==key;
 if(accountSwitch&&timer.running&&timer.remaining===0)autoFinish();
 storageKey=key;
 if(accountSwitch){reviewSession=null;timer=loadTimer();subjectFilter='all';recallSubjectFilter='all';selectedReviewId=null;focusTopicId='';}
 let raw;
 try{
  raw=localStorage.getItem(key);versions=new Map();const saved=raw&&storedLine(raw);remember(raw,saved?.line||[]);gone=new Map(Object.entries(saved?.gone||{}));known=new Set();
  if(raw){
   const d=JSON.parse(raw);
   // Treat this as a local read, not a replacement that immediately rewrites the file.
   if(!d||![1,2].includes(d.version)||!['subjects','tasks','cards','sessions'].every(k=>Array.isArray(d[k]))||
       ['notes','stickies','inkNotes','research','mindMaps'].some(k=>d[k]!=null&&!Array.isArray(d[k])))
    throw Error('Saved study data has an incompatible structure');
   if(blockedKey===key){blockedKey='';blockedRaw='';blockedReason='';}
   replaceData(d,true,accountSwitch);
  }else{
   if(blockedKey===key){blockedKey='';blockedRaw='';blockedReason='';}
   data=initial();data.version=2;data.notes=[];data.materials=[];data.stickies=[];data.inkNotes=[];save(true);render();
  }
 }catch(e){
  // Crucial: never overwrite an unreadable account record with blank starter data.
  data=initial();data.version=2;data.notes=[];data.materials=[];data.stickies=[];data.inkNotes=[];
  markCorrupt(key,raw,e);render();
 }
 migrateReaders();
 window.dispatchEvent(new Event("psychdesk:reader-account"));
 // A fresh account timer can be created before that account's subjects load.
 // Never retain a selected subject that belongs only to the previous account.
 // The empty subject is an intentional General study selection.
 if(timer.subjectId&&!data.subjects.some(s=>s.id===timer.subjectId)){
  timer.subjectId=data.subjects[0]?.id||'';
  if(tab==='focus')render();
 }
 // Only initialize an absent timer; an existing timer may have been updated by another tab.
 try{if(localStorage.getItem(timerKey())===null)saveTimer();}catch{}
 showCountdown();
}
// Another tab saved or changed the timer: follow it, but never redraw over something being written.
window.addEventListener('storage',event=>{
 if(event.key===timerKey()){timer=loadTimer();if(tab==='focus')render();showCountdown();return;}
 if(event.key!==storageKey)return;
 const {changed,missing}=takeOtherTab();
 if(missing)save();
 if(!changed)return;
 window.dispatchEvent(new Event('psychdesk:other-tab'));
 if(document.querySelector('#modalRoot .modal')||['reader-fast','ink'].includes(tab))return;
 if([...main.querySelectorAll('input:not([type=checkbox]):not([type=radio]),textarea')].some(field=>field.value!==field.defaultValue))return;
 render();
});
function readerFields(){return ['done','bookmarks','highlights'];}
function readerItemKey(value){
 return typeof value==='string'?'s:'+value:typeof value?.id==='string'?'id:'+value.id:'value:'+JSON.stringify(value);
}
function readerObject(value){return !!value&&typeof value==='object'&&!Array.isArray(value);}
function readerSame(a,b){return JSON.stringify(a)===JSON.stringify(b);}
function readerHash(text){
 let a=0xdeadbeef,b=0x41c6ce57;
 for(let i=0;i<text.length;i++){a=Math.imul(a^text.charCodeAt(i),2654435761);b=Math.imul(b^text.charCodeAt(i),1597334677);}
 return (a>>>0).toString(36)+'-'+(b>>>0).toString(36)+'-'+text.length;
}
function noteVector(r,key){
 const text=r.notes?.[key];
 return r.noteVersions?.[key]||(text?{['legacy-'+readerHash(text)]:1}:{});
}
function joinVectors(a,b){
 return Object.fromEntries([...new Set([...Object.keys(a),...Object.keys(b)])].sort().map(k=>[k,Math.max(a[k]||0,b[k]||0)]));
}
function dominates(a,b){return Object.keys(b).every(k=>(a[k]||0)>=b[k]);}
function fieldMap(r,field){return new Map((r[field]||[]).map(v=>[readerItemKey(v),v]));}
function checkReaders(records={}){
 if(!readerObject(records)||Object.entries(records).some(([key,r])=>!/^psychdesk-reader:[\w.:-]+$/.test(key)||!readerObject(r)||
  readerFields().some(k=>r[k]!=null&&(!Array.isArray(r[k])||r[k].some(v=>k==='highlights'?!readerObject(v):typeof v!=='string')))||
  ['positions','places','anchors','notes','resume','itemChanges','noteVersions'].some(k=>r[k]!=null&&!readerObject(r[k]))||
  Object.values(r.notes||{}).some(v=>typeof v!=='string')||
  Object.values(r.positions||{}).some(v=>!Number.isFinite(v)||v<0)||
  Object.values(r.places||{}).some(v=>!readerObject(v)||typeof v.topic!=='string'||!Number.isFinite(v.into))||
  Object.values(r.anchors||{}).some(v=>!readerObject(v)||!Number.isFinite(v.at)||!Number.isFinite(v.offset)||!Number.isFinite(v.y)||(v.topic!=null&&typeof v.topic!=='string'))||
  Object.entries(r.itemChanges||{}).some(([k,v])=>!readerFields().includes(k)||!readerObject(v)||Object.values(v).some(n=>!Number.isSafeInteger(n)||n===0))||
  Object.values(r.noteVersions||{}).some(v=>!readerObject(v)||Object.values(v).some(n=>!Number.isSafeInteger(n)||n<1))))
  throw Error('Invalid book records. The original data is unchanged.');
}
// Record only changes relative to the copy that this reader actually displayed.
// Signed timestamps describe addition/removal; a note vector describes the
// versions it has seen, so simultaneous edits are retained but stale ones aren't.
function recordReaderChanges(before={},next={},writer,now=Date.now()){
 const result=structuredClone(next);
 result.itemChanges=structuredClone(before.itemChanges||{});
 result.noteVersions=structuredClone(before.noteVersions||{});
 for(const field of readerFields()){
  const a=fieldMap(before,field),b=fieldMap(next,field),changes=result.itemChanges[field]??={};
  for(const k of new Set([...a.keys(),...b.keys()])){
   if(readerSame(a.get(k),b.get(k)))continue;
   const t=Math.max(now,Math.abs(changes[k]||0)+1);
   changes[k]=b.has(k)?t:-t;
  }
 }
 for(const k of new Set([...Object.keys(before.notes||{}),...Object.keys(next.notes||{})])){
  if((before.notes?.[k]||'')===(next.notes?.[k]||''))continue;
  const vector=noteVector(before,k);
  result.noteVersions[k]={...vector,[writer]:Math.max(now,(vector[writer]||0)+1)};
 }
 return result;
}
function mergeReaderRecord(a,b){
 const aTime=a.readAt||0,bTime=b.readAt||0;
 const [older,newer]=aTime>bTime?[b,a]:[a,b];
 const out={...older,...newer,notes:{},positions:{...older.positions,...newer.positions},places:{},anchors:{},itemChanges:{},noteVersions:{}};
 for(const k of [...new Set([...Object.keys(a.places||{}),...Object.keys(b.places||{})])].sort()){
  const x=a.places?.[k],y=b.places?.[k];out.places[k]=!y||x&&(x.at||0)>(y.at||0)?x:y;
 }
 if(!Object.keys(out.places).length)delete out.places;
 if(a.resume&&b.resume&&(a.resume.at||0)!==(b.resume.at||0))out.resume=(a.resume.at||0)>(b.resume.at||0)?a.resume:b.resume;
 for(const k of [...new Set([...Object.keys(a.anchors||{}),...Object.keys(b.anchors||{})])].sort()){
  const x=a.anchors?.[k],y=b.anchors?.[k],useA=!y||!!x&&x.at>y.at;
  out.anchors[k]=useA?x:y;
  const pos=(useA?a:b).positions?.[k];
  if(pos!=null)out.positions[k]=pos;
 }
 for(const field of readerFields()){
  const x=fieldMap(a,field),y=fieldMap(b,field);
  const ac=a.itemChanges?.[field]||{},bc=b.itemChanges?.[field]||{},changes={};
  out[field]=[];
  for(const k of [...new Set([...x.keys(),...y.keys(),...Object.keys(ac),...Object.keys(bc)])].sort()){
   const u=ac[k]||0,v=bc[k]||0;
   // A removal wins a tie. Preserve explicit removals in backups and on the cloud.
   const clock=Math.abs(u)>Math.abs(v)?u:Math.abs(v)>Math.abs(u)?v:Math.min(u,v);
   if(clock)changes[k]=clock;
   if(clock<0)continue;
   const item=Math.abs(u)>Math.abs(v)?x.get(k)??y.get(k):y.get(k)??x.get(k);
   if(item!==undefined)out[field].push(item);
  }
  out.itemChanges[field]=changes;
 }
 for(const k of [...new Set([...Object.keys(a.notes||{}),...Object.keys(b.notes||{}),...Object.keys(a.noteVersions||{}),...Object.keys(b.noteVersions||{})])].sort()){
  const x=a.notes?.[k]||'',y=b.notes?.[k]||'',u=noteVector(a,k),v=noteVector(b,k);
  const aNew=dominates(u,v),bNew=dominates(v,u);
  out.notes[k]=aNew&&!bNew?x:bNew&&!aNew?y:x===y?x:x.includes(y)?x:y.includes(x)?y:[x,y].filter(Boolean).sort().join('\n\n');
  const joined=joinVectors(u,v);
  if(Object.keys(joined).length)out.noteVersions[k]=joined;
 }
 return out;
}
function combineReaders(local={},incoming={}){
 const out={};
 for(const key of [...new Set([...Object.keys(local||{}),...Object.keys(incoming||{})])].sort()){
  const x=local?.[key],y=incoming?.[key];
  out[key]=!x?structuredClone(y):!y||readerSame(x,y)?structuredClone(x):mergeReaderRecord(x,y);
 }
 return out;
}
function migrateReaders(){
 if(storageKey!=='psychdesk-v1'||data.readersMigrated)return;
 const records={};let failed=0;
 try{
  for(const k of (typeof localStorage.key==='function'?Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)):Object.keys(localStorage))){
   if(!k?.startsWith('psychdesk-reader:'))continue;
   try{const value=JSON.parse(localStorage.getItem(k));checkReaders({[k]:value});records[k]=value;}catch{failed++;}
  }
 }catch{failed++;}
 // Each valid record is copied even if another legacy record is damaged.
 if(Object.keys(records).length||!failed)commitChange(()=>{data.readers=combineReaders(records,data.readers);data.readersMigrated=!failed;});
 if(failed)toast('Some original reading records need recovery; valid records were copied and all originals retained.');
}
// A book page opened on its own keeps its record under the bare key, as it always did. A guest gets it back here.
function takeStandalone(key){
 if(storageKey!=='psychdesk-v1')return;
 try{
  const own=JSON.parse(localStorage.getItem(key)||'null'),kept=data.readers?.[key];
  if(!own?.readAt||own.readAt<=(kept?.readAt||0))return;
  checkReaders({[key]:own});commitChange(()=>{(data.readers??={})[key]=kept?mergeReaderRecord(kept,own):own;});
 }catch{/* The bare record stays where it is. */}
}
window.PsychDeskReading={
 open(key){
  takeStandalone(key);
  const owner=storageKey,writer=id();
  let base=structuredClone(data.readers?.[key]);
  return {raw:JSON.stringify(base||{}),read(){return owner===storageKey?structuredClone(data.readers?.[key]||{}):null;},adopt(value){if(owner===storageKey)base=structuredClone(value);},write(value){
   if(storageKey!==owner)return false;
   takeOtherTab();
   const current=data.readers?.[key];
   let next=recordReaderChanges(base||{},value,writer);
   if(current&&!same(current,base))next=combineReaders({[key]:current},{[key]:next})[key];
   if(!commitChange(()=>{(data.readers??={})[key]=next;}))return false;
   Object.assign(value,structuredClone(next));
   base=structuredClone(next);
   if(new TextEncoder().encode(JSON.stringify(data)).length>750000)toast('Saved on this device. Cloud sync exceeds 750,000 bytes. Export a backup.');
   return true;
  }};
 }
};
migrateReaders();
window.PsychDeskCore={nextExam,removeWithUndo,showCountdown,cardForm,combineReaders,getData:()=>data,takeOtherTab,openStudyTopic,getStorageKey:()=>storageKey,save,commitChange,validateSnapshot,render,setTab,toast,openModal,closeModal,subjectOptions,esc,id,today,settings,replaceData,routed,useStorageKey,ensureSubjectDepartments,resourceDialog,dueCards};$('#settingsBtn').addEventListener('click',settings);document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if($('#modalRoot .modal'))e.preventDefault?.();dismissModal()});if(ensureSubjectDepartments())save(true);
// The studio home initializes at the end of the deferred scripts. Avoid
// drawing the legacy homepage first (it visibly flashes before the new UI).
const expectsStudio=Array.from(document.scripts||[]).some(s=>s.getAttribute?.('src')?.startsWith('autopilot/studio.js'));
if(!expectsStudio)render();
else window.addEventListener('DOMContentLoaded',()=>{if(routing&&navSerial)return;routing=false;main.querySelector?.('[data-first-paint]')?.remove();if(!main.firstElementChild)render();},{once:true});
// Every deferred script has run by now; page-ready.js looks for this.
window.addEventListener('DOMContentLoaded',()=>{window.PsychDeskCore.ready=true;},{once:true});
// Accounts load on their own. Until then, or without Google, the button still answers.
function account(){
 if(window.PsychDeskFirebase)return window.PsychDeskFirebase.openAccount();
 openModal('Google account & study sync','<div class="settings-section"><p class="note">Google sign-in has not loaded. It may still be on its way, or this network may block it.</p><p class="note">Everything works without an account, and your study data stays on this device. To sync, check your connection and reload this page.</p></div>');
}
$('#accountBtn')?.addEventListener('click',()=>{if(!window.PsychDeskFirebase)account();});
// The offline copy is a large download, so it waits until the first page has settled.
const keepOffline=()=>navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(async reg=>{
 await reg.update().catch(()=>{});const ready=await navigator.serviceWorker.ready;ready.active?.postMessage({type:'psychdesk:cache-secondary'});
}).catch(()=>{});
if('serviceWorker' in navigator&&location.protocol.startsWith('http')){
 navigator.serviceWorker.addEventListener?.('controllerchange',()=>navigator.serviceWorker.controller?.postMessage({type:'psychdesk:cache-secondary'}));
 const later=()=>window.requestIdleCallback?requestIdleCallback(keepOffline,{timeout:4000}):setTimeout(keepOffline,1500);
 if(document.readyState==='complete')later();else window.addEventListener('load',later,{once:true});
}
})();

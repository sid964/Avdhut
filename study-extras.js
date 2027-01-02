/* PsychDesk Study Tools: search, flashcard generation, session options and quick capture. */
(()=>{'use strict';
const core=window.PsychDeskCore;
if(!core)return;
const h=core.esc,$=s=>document.querySelector(s),data=()=>core.getData();
const items=(key)=>Array.isArray(data()[key])?data()[key]:[];
const safeUrl=core.webLink;
const dateToday=()=>core.today();
const timestamp=()=>new Date().toISOString();
const clip=(s,n)=>String(s||'').slice(0,n);
let query='',searchType='all',lastCards=[],ambient=null,ambientMode='off';
const categories=[['bookTopics','Book topics'],['concepts','Concept Lab'],['notes','Notes'],['stickies','Sticky notes'],['cards','Flashcards'],['tasks','Study plan'],['materials','Books & PDFs'],['pdfHighlights','PDF highlights'],['research','References'],['dictionary','Dictionary'],['timeline','Timeline']];
let bookTopics=[],conceptRows=[],indexPending=null,indexStatus='';
function loadSearchIndex(){
 if(indexPending)return indexPending;
 indexStatus='Loading book and concept titles…';
 const json=async p=>{const r=await fetch(p);if(!r.ok)throw Error(p);return r.json()};
 // Key notes first, then the earlier topics. Without the first list Search still works.
 indexPending=Promise.all([json('study-notes/search-index.json'),json('concepts/index.json?v=7'),json('key-notes/topics.json').catch(()=>[])]).then(([earlier,books,key])=>{
  const topics=[...key,...earlier];
  // The concept index names only the seven newer books; the Bookshelf names all twelve.
  const names=Object.fromEntries(books.map(b=>[b.id,window.PsychDeskBooks?.cover?.(b.id)?.name||b.name||b.id]));
  bookTopics=topics.map(([book,part,key,title,chapter])=>({book,part,key,title,chapter,where:chapter+' · '+(names[book]||book)}));
  conceptRows=books.flatMap((b,i)=>b.concepts.map(([title,c],n)=>({id:i+':'+n,title,chapter:b.chapters[c],where:b.chapters[c]+' · '+names[b.id]})));
  indexStatus='';
 }).catch(()=>{indexPending=null;indexStatus='Book and concept titles could not load. Open search again to retry.'}).finally(()=>{const el=$('#searchResults');if(el)el.innerHTML=searchResults()});
 return indexPending;
}
function searchItems(q=query,type=searchType){
 const term=String(q).toLocaleLowerCase().trim(),words=term.split(/\s+/); // in any order
 const sources=[
  ['bookTopics',bookTopics,v=>v.title+' '+v.chapter+' '+v.book.replaceAll('-',' '),v=>v.title,v=>'bookTopics'],
  ['concepts',conceptRows,v=>v.title+' '+v.chapter,v=>v.title,v=>'concepts'],
  ['notes',items('notes'),v=>v.title+' '+v.body+' '+(v.tags||''),v=>v.title||'Untitled note',v=>'notes'],
  ['stickies',items('stickies'),v=>v.title+' '+(v.lines||[]).join(' '),v=>v.title,v=>'stickies'],
  ['cards',items('cards'),v=>v.question+' '+v.answer,v=>v.question,v=>'recall'],
  ['tasks',items('tasks'),v=>v.title,v=>v.title,v=>'planner'],
  ['materials',items('materials'),v=>v.title+' '+(v.fileName||''),v=>v.title,v=>'materials'],
  ['pdfHighlights',items('pdfHighlights'),v=>v.text+' '+(v.note||''),v=>clip(v.text,85),v=>'materials'],
  ['research',items('research'),v=>v.title+' '+(v.authors||'')+' '+(v.doi||'')+' '+(v.notes||''),v=>v.title,v=>'research'],
  ['dictionary',window.PsychDeskKnowledge?.glossary?.()||[],v=>v.term+' '+v.definition+' '+(v.example||''),v=>v.term,v=>'dictionary'],
  ['timeline',window.PsychDeskKnowledge?.history?.()||[],v=>v.year+' '+v.title+' '+v.description+' '+(v.people||''),v=>v.year+' · '+v.title,v=>'timeline']
 ];
 return sources.filter(a=>type==='all'||type===a[0]).flatMap(([kind,arr,content,label,tab])=>
  arr.filter(x=>{if(!term)return false;const text=String(content(x)).toLocaleLowerCase();return words.every(word=>text.includes(word));}).sort((x,y)=>closeness(label(x),term)-closeness(label(y),term)).map(x=>({kind,title:label(x),excerpt:x.where||clip(String(content(x)),185),id:x.id||'',tab:tab(x),book:x.book,part:x.part,key:x.key})).slice(0,40));
}
// An exact title first, then titles that begin with the words, then titles that hold them.
function closeness(title,term){const t=String(title||'').toLocaleLowerCase();return t===term?0:t.startsWith(term)?1:term.split(/\s+/).every(word=>t.includes(word))?2:3;}
function renderSearch(){
 loadSearchIndex();
 const list=searchItems();
 return '<section class="hero page-head"><h1>Search your desk</h1><p>Your twelve books, Concept Lab, the dictionary, and your own notes and cards. Searches stay on this device.</p></section>'+
 '<div class="study-search-bar"><svg class="pd-icon" aria-hidden="true"><use href="#i-search"/></svg><input id="studySearchInput" type="search" autocomplete="off" placeholder="Search theories, researchers, concepts…" value="'+h(query)+'" aria-label="Search PsychDesk" autofocus><span class="study-key-hint">Ctrl K</span></div>'+
 '<div class="study-filter-row" role="group" aria-label="What to search">'+[['all','Everything'],...categories].map(([id,label])=>'<button type="button" data-extras="filterSearch" data-value="'+id+'" aria-pressed="'+(searchType===id)+'" class="'+(searchType===id?'active':'')+'">'+label+'</button>').join('')+'</div>'+
 '<div id="searchResults" class="study-search-results">'+searchResults(list)+'</div>';
}
function searchResults(list=searchItems()){
 if(!query.trim())return '<div class="study-empty">Start typing to search your entire PsychDesk workspace.</div>';
 return (indexStatus?'<p role="status">'+h(indexStatus)+'</p>':'')+(!list.length?'<div class="study-empty">Nothing found'+(searchType==='all'?'. Check the spelling or try fewer words.':' here. <button type="button" class="link-btn" data-extras="filterSearch" data-value="all">Search everything</button>')+'</div>':
 categories.map(([kind,label])=>{const rows=list.filter(x=>x.kind===kind);return rows.length?'<section><h2>'+h(label)+'</h2>'+rows.map(x=>
 x.kind==='bookTopics'?'<a class="study-search-hit" href="./'+h(x.book)+'.html#read='+encodeURIComponent(x.part)+'&topic='+encodeURIComponent(x.key)+'"><strong>'+h(x.title)+'</strong><small>'+h(x.excerpt)+'</small></a>':
 '<button class="study-search-hit" data-extras="openSearch" data-tab="'+h(x.tab)+'" data-kind="'+h(x.kind)+'" data-id="'+h(x.id)+'"><strong>'+h(x.title)+'</strong><small>'+h(x.excerpt)+'</small></button>').join('')+'</section>':''}).join(''));

}
function generateCards(text,subjectId,limit=12){
 const lines=String(text||'').replace(/\r/g,'').split(/\n+/).map(s=>s.trim().replace(/^[•*−-]\s+/,'')).filter(Boolean);
 const cards=[],seen=new Set();
 for(const line of lines){
  let match=line.match(/^(.{3,85}?)(?::\s+|\s+[–—]\s+)(.{10,750})$/);
  if(!match)match=line.match(/^(.{3,85}?)\s+(?:is|refers to|means)\s+(.{10,750})[.]?$/i);
  if(!match)continue;
  const term=match[1].trim().replace(/[.]+$/,''),definition=match[2].trim(),key=term.toLowerCase();
  if(seen.has(key)||definition.length<10)continue;
  seen.add(key);
  cards.push({question:'What is '+term+'?',answer:definition,subjectId:subjectId||'',due:dateToday(),interval:0,reps:0,id:core.id(),source:'text'});
  if(cards.length>=limit)break;
 }
 return cards;
}
function recallPanel(){
 const notes=items('notes'),stickies=items('stickies');
 return '<section class="study-panel study-recall-panel"><div class="study-panel-heading"><h2>Make cards from notes</h2><span>Exact definitions · no AI</span></div>'+
 '<p>Choose a notebook entry, sticky note, or paste definitions formatted as “Term: explanation”. Review the generated cards before adding them.</p>'+
 '<select id="cardSource" aria-label="Flashcard source"><option value="">Paste my own text</option>'+notes.map(n=>'<option value="note:'+h(n.id)+'">'+h(clip(n.title,70))+'</option>').join('')+stickies.map(n=>'<option value="sticky:'+h(n.id)+'">Sticky: '+h(clip(n.title,65))+'</option>').join('')+'</select>'+
 '<textarea aria-label="Text to turn into flashcards" id="cardSourceText" rows="4" maxlength="12000" placeholder="Classical conditioning: Learning through association of stimuli.&#10;Operant conditioning: Learning through consequences."></textarea>'+
 '<div class="study-form-actions"><button data-extras="previewCards" class="primary">Preview flashcards</button><span id="generatedCardCount"></span></div><div id="generatedCardPreview"></div></section>';
}
function previewCards(){
 const selected=$('#cardSource')?.value||'';
 let text=$('#cardSourceText')?.value||'',subjectId='';
 if(selected.startsWith('note:')){
  const n=items('notes').find(x=>x.id===selected.slice(5));if(n){text=n.body||'';subjectId=n.subjectId;}
 }else if(selected.startsWith('sticky:')){
  const n=items('stickies').find(x=>x.id===selected.slice(7));if(n){text=(n.lines||[]).join('\n');subjectId=n.subjectId;}
 }
 lastCards=generateCards(text,subjectId,12);
 const target=$('#generatedCardPreview');
 if(target)target.innerHTML=lastCards.length?lastCards.map((x,i)=>'<div class="study-generated-card"><strong>'+h(x.question)+'</strong><p>'+h(x.answer)+'</p><button data-extras="discardCard" data-index="'+i+'">Remove</button></div>').join('')+'<button class="primary" data-extras="saveCards">Add '+lastCards.length+' cards to my deck</button>':'<div class="study-empty">No definitions detected. Use one per line: Term: explanation. This generator does not invent academic facts.</div>';
 const count=$('#generatedCardCount');if(count)count.textContent=String(lastCards.length)+' found';
}
function saveCards(){
 if(!lastCards.length)return;
 const present=new Set(items('cards').map(c=>c.question.toLowerCase()));
 const unique=lastCards.filter(c=>!present.has(c.question.toLowerCase()));
 if(!unique.length){core.toast('These questions are already in your deck.');return;}
 const d=data();d.cards.push(...unique);
 if(core.save()===false){const created=new Set(unique);d.cards=d.cards.filter(c=>!created.has(c));core.toast('Flashcards could not be saved. Your preview remains available.');return;}
 lastCards=[];core.setTab('recall');core.toast(unique.length+' flashcards saved for review');
}
function focusPanel(){
 const goal=String(data().focusGoal||'');
 return '<div class="study-panel study-focus-extras"><div class="study-panel-heading"><h2>Session options</h2><span>Optional goal and background audio</span></div>'+
 '<label class="study-voice-label">Session goal (optional)<input id="focusIntention" maxlength="145" value="'+h(goal)+'" placeholder="e.g. Read chapter 3 and write a summary"></label>'+
 '<div class="study-sound-controls"><button data-extras="sound" data-mode="off" class="'+(ambientMode==='off'?'active':'')+'">Off</button><button data-extras="sound" data-mode="rain" class="'+(ambientMode==='rain'?'active':'')+'">Rain</button><button data-extras="sound" data-mode="brown" class="'+(ambientMode==='brown'?'active':'')+'">Brown noise</button><button data-extras="fullscreen" class="secondary">⛶ Fullscreen focus</button></div><p>Sounds are generated in your browser. They stop when you switch modes or leave the page.</p></div>';
}
function stopAmbient(){try{ambient?.source?.stop();ambient?.context?.close()}catch{}ambient=null;ambientMode='off';}
function sound(mode){
 stopAmbient();
 if(mode==='off'){core.render();return;}
 const Ctx=window.AudioContext||window.webkitAudioContext;
 if(!Ctx){core.toast('Web Audio is unavailable in this browser.');return;}
 try{
  const ctx=new Ctx(),rate=ctx.sampleRate,len=rate*3,buf=ctx.createBuffer(1,len,rate),arr=buf.getChannelData(0);
  let prev=0;for(let i=0;i<len;i++){
   const white=Math.random()*2-1;
   if(mode==='brown'){prev=(prev+.02*white)/1.02;arr[i]=prev*3.1;}else arr[i]=white*.37;
  }
  const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buf;source.loop=true;gain.gain.value=.07;
  source.connect(gain);gain.connect(ctx.destination);source.start();
  ambient={context:ctx,source};ambientMode=mode;core.render();
 }catch(e){ambientMode='off';core.toast('Unable to start ambient audio.');}
}
function fullscreen(){
 const target=$('#main');if(!target)return;
 if(document.fullscreenElement){document.exitFullscreen?.().catch(()=>{});return;}
 target.requestFullscreen?.().catch(()=>core.toast('Fullscreen is not available here.'));
}
function focusChanged(e){
 const target=e.target;if(target?.id!=='focusIntention')return;
 const before=data().focusGoal;data().focusGoal=clip(target.value,145);if(core.save()===false)data().focusGoal=before;
}
function applySearchTab(tab){core.setTab(tab);}
let captureShown=false;
function showQuickCapture(){
 if(captureShown)return false;
 const params=new URLSearchParams(location.search);
 const title=clip(params.get('shareTitle')||'',140),body=clip(params.get('shareText')||'',3500),url=safeUrl(params.get('shareUrl')||'');
 if(!title&&!body&&!url)return false;
 captureShown=true;
 // Wait for the account state to settle. Confirm before writing to the user's data.
 const open=()=>{
  const markup='<div class="study-share-intro"><p>Review this shared content before saving it to your current PsychDesk account. No changes have been made yet.</p>'+
  '<label>Title<input id="captureTitle" value="'+h(title||'Shared from Android')+'" maxlength="140"></label>'+
  '<label>Content<textarea id="captureText" rows="5" maxlength="4000">'+h([body,url].filter(Boolean).join('\n'))+'</textarea></label>'+
  '<div class="study-form-actions"><button data-extras="saveCaptureNote" class="primary">Save as note</button><button data-extras="saveCaptureSticky" class="secondary">Save as sticky</button><button data-extras="cancelCapture" class="secondary">Cancel</button></div></div>';
  core.openModal('Android quick capture',markup);
 };
 try{history.replaceState(null,'',location.pathname+(location.hash||''));}catch{}
 setTimeout(open,1200);return true;
}
function saveCapture(sticky){
 const title=clip($('#captureTitle')?.value?.trim()||'Shared thought',140);
 const body=clip($('#captureText')?.value?.trim()||'',4000);
 if(!body){core.toast('There is no content to save.');return;}
 const beforeNotes=data().notes.slice(),beforeStickies=data().stickies.slice();
 if(sticky){
  const result=window.PsychDeskStickies?.generate?.(body,title,'','butter',core.id(),[]);
  if(!result?.length){core.toast('Could not create sticky note.');return;}
  data().stickies.push(...result);
 }else{
  data().notes.unshift({id:core.id(),title,body,subjectId:'',tags:'quick-capture',createdAt:timestamp(),updatedAt:timestamp()});
 }
 if(core.save()===false){data().notes=beforeNotes;data().stickies=beforeStickies;core.toast('Could not save. Your shared content is still here.');return;}core.closeModal();core.setTab(sticky?'stickies':'notes');core.toast('Shared content saved');
}
document.addEventListener('input',e=>{
 if(e.target?.id==='studySearchInput'){query=e.target.value;const el=$('#searchResults');if(el)el.innerHTML=searchResults();}
});
document.addEventListener('change',e=>{
 if(e.target?.id==='cardSource'){$('#cardSourceText').value='';}
 if(e.target?.id==='focusIntention')focusChanged(e);
});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-extras]');if(!b)return;e.preventDefault();
 switch(b.dataset.extras){
 case 'filterSearch':searchType=b.dataset.value;core.render();$('#studySearchInput')?.focus();break;
 case 'openSearch':{
  const kind=b.dataset.kind,id=b.dataset.id;
  if(kind==='concepts'){Promise.resolve(core.setTab('concepts')).then(()=>window.PsychDeskConcepts?.open(...id.split(':').map(Number)));break;}
  if(kind==='cards'){core.setTab('cards');document.querySelector('[data-action=editCard][data-id='+CSS.escape(id)+']')?.click();break;}
  if(kind==='notes'){const n=items('notes').find(v=>v.id===id);if(n){core.setTab('notes');window.PsychDeskCloud?.noteEditor?.(n);break;}}
  if(kind==='stickies'){const n=items('stickies').find(v=>v.id===id);if(n){window.PsychDeskStickies?.edit?.(n.groupId||n.id);break;}}
  if(kind==='materials'){const n=items('materials').find(v=>v.id===id);if(n&&n.kind!=='link'){window.PsychDeskReader?.open?.(n.id);break;}}
  if(kind==='dictionary'){window.PsychDeskKnowledge?.openTerm?.(id);break;}
  if(kind==='timeline'){window.PsychDeskKnowledge?.openEvent?.(id);break;}
  applySearchTab(b.dataset.tab);break;}
 case 'previewCards':previewCards();break;
 case 'discardCard':lastCards.splice(Number(b.dataset.index),1);{const target=$('#generatedCardPreview');if(target){target.innerHTML=lastCards.map(x=>'<div class="study-generated-card"><strong>'+h(x.question)+'</strong><p>'+h(x.answer)+'</p></div>').join('')+'<button class="primary" data-extras="saveCards">Add '+lastCards.length+' cards</button>';}}break;
 case 'saveCards':saveCards();break;
 case 'sound':sound(b.dataset.mode);break;
 case 'fullscreen':fullscreen();break;
 case 'saveCaptureNote':saveCapture(false);break;
 case 'saveCaptureSticky':saveCapture(true);break;
 case 'cancelCapture':core.closeModal();break;
 }
});
document.addEventListener('keydown',e=>{
 const typing=/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||'')||document.activeElement?.isContentEditable;
 if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==='k'){e.preventDefault();Promise.resolve(core.setTab('search')).then(()=>$('#studySearchInput')?.focus());}
 if((e.ctrlKey||e.metaKey)&&e.altKey&&e.key.toLowerCase()==='n'){e.preventDefault();window.PsychDeskCloud?.noteEditor?.();}
 if(!typing&&e.altKey&&!e.ctrlKey&&!e.metaKey&&/^[1-9]$/.test(e.key)){
  const tabs=['today','concepts','dictionary','timeline','files','reader-fast','research','stickies','focus'];e.preventDefault();core.setTab(tabs[Number(e.key)-1]);
 }
});
document.addEventListener('click',e=>{if(e.target.closest('[data-tab]')){if(ambient)stopAmbient();}});
window.addEventListener('pagehide',stopAmbient);
window.addEventListener('psychdesk:tab-changed',e=>{if(e.tab!=='focus'&&ambient)stopAmbient();});
window.addEventListener('psychdesk:session-reset',stopAmbient);
window.addEventListener('psychdesk:account-ready',()=>showQuickCapture());
setTimeout(()=>showQuickCapture(),3500);
document.addEventListener('keydown',e=>{if(!['ArrowDown','ArrowUp'].includes(e.key)||!e.target.closest('#studySearchInput,#searchResults'))return;const list=[...document.querySelectorAll('#searchResults .study-search-hit')];if(!list.length)return;e.preventDefault();const i=list.indexOf(document.activeElement);list[Math.max(0,Math.min(list.length-1,i+(e.key==='ArrowDown'?1:-1)))].focus()});
window.PsychDeskExtras={openSearch:()=>{Promise.resolve(core.setTab('search')).then(()=>$('#studySearchInput')?.focus())},renderSearch,recallPanel,focusPanel,generateCards,searchItems,showQuickCapture};
})();
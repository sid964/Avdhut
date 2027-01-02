/* PsychDesk Psychology Dictionary + Historical Timeline.
   Static textbook-based summaries; personal additions and bookmarks sync with account study data. */
(()=>{'use strict';
const core=window.PsychDeskCore;if(!core)return;
const $=s=>document.querySelector(s),h=core.esc;
const corpus=window.PSYCHDESK_PSYCHOLOGY_REFERENCE||{definitions:[],timeline:[]};
const data=()=>core.getData();
const list=key=>Array.isArray(data()[key])?data()[key]:[];
const validUrl=value=>{try{const v=new URL(String(value||''));return /^(https?):$/.test(v.protocol)?v.href:''}catch{return''}};
const glossary=()=>[...corpus.definitions,...list('dictionaryEntries')];
 const index=()=>Array.isArray(window.PsychDeskBiologicalIndex)?window.PsychDeskBiologicalIndex:[];
 function textbookMatches(q=dictQuery){
  const term=String(q||'').trim().toLocaleLowerCase();
  if(term.length<2)return [];
  return index().filter(item=>[item.term,item.chapter,item.module,item.summary].join(' ').toLocaleLowerCase().includes(term)).slice(0,18);
 }
 function textbookResults(){
  const matches=textbookMatches();
  if(!dictQuery.trim())return '';
  return '<section class="desk-index-results" aria-label="Indexed textbook results"><h2>From your bookshelf <small>'+matches.length+' matches'+(matches.length===18?' shown':'')+'</small></h2>'+
   (matches.length?matches.map(item=>'<a href="./biological-psychology-14e.html" class="desk-index-match" title="Open Biological Psychology study companion"><strong>'+h(item.term)+'</strong><span>'+h(item.chapter)+' · '+h(item.module)+(item.page?' · p. '+h(item.page):'')+'</span>'+(item.summary?'<p>'+h(item.summary)+'</p>':'')+'</a>').join(''):'<p class="note">No indexed book headings matched this search.</p>')+'</section>';
 }
// A row from a damaged or foreign backup may lack its name or year. It may not stop the others from being shown.
const byName=(a,b)=>String(a??'').localeCompare(String(b??''));
const history=()=>[...corpus.timeline,...list('timelineEvents')].sort((a,b)=>(Number(a.year)||0)-(Number(b.year)||0)||byName(a.title,b.title));
const categories=['All','Learning','Cognition','Biological','Emotion and motivation','Personality','Development','Social','Work','Research','Clinical'];
const eras=[['all','All eras'],['foundations','Foundations'],['learning','Learning'],['cognition','Cognition'],['social','Social'],['clinical','Clinical'],['research','Research'],['development','Development']];
let dictQuery='',dictCategory='All',dictSavedOnly=false,dictSelected='',timelineQuery='',timelineEra='all',timelineSelected='',timelineSavedOnly=false,ownOpen=false;
function isMarked(key,id){return list(key).includes(id);}
// Up to 1100px wide there is one column: a meaning opens right under the word that was tapped,
// and that word stays where it is on the screen. Wider, it opens beside the list.
const narrowQuery=window.matchMedia?.('(max-width:1100px)'),narrow=()=>Boolean(narrowQuery?.matches);
const detailBox=(id,html,under)=>'<div class="psy-detail-box'+(under?' is-under':'')+'" id="'+id+'"'+(html?'':' hidden')+'>'+html+'</div>';
function openUnder(row,boxId='psyDefinitionDetail'){
 const box=$('#'+boxId),scope=row.closest('.psy-layout,.psy-timeline-layout');if(!box||!scope)return null;
 // A meaning that the search opened by itself is not closed by the first tap on its word: that tap asks for it.
 const top=row.getBoundingClientRect().top,again=box.previousElementSibling===row&&!box.hidden&&!('auto' in box.dataset);delete box.dataset.auto;
 for(const el of scope.querySelectorAll('.psy-entry.active,.psy-timeline-card.active')){el.classList.remove('active');if(narrow())el.setAttribute('aria-expanded','false');}
 if(narrow()&&again){box.hidden=true;return null;} // A second tap closes it.
 row.classList.add('active');box.hidden=false;
 box.classList.toggle('is-under',narrow());
 if(narrow()){
  row.setAttribute('aria-expanded','true');box.innerHTML='';row.after(box);
  const moved=row.getBoundingClientRect().top-top;if(Math.abs(moved)>1)window.scrollBy({top:moved,behavior:'instant'});
 }
 return box;
}
// Before a list is drawn again, the open meaning waits in its own column.
function parkDetail(){const box=$('#psyDefinitionDetail'),slot=$('.psy-layout .psy-detail-slot');if(box&&slot&&box.parentElement!==slot){box.hidden=narrow();slot.prepend(box);}}
// The word or milestone that another screen asked for.
function reveal(selector){requestAnimationFrame(()=>requestAnimationFrame(()=>$(selector)?.scrollIntoView({block:narrow()?'start':'nearest',behavior:'instant'})));}
function toggleMark(key,id){
 const d=data(),set=new Set(list(key));if(set.has(id))set.delete(id);else set.add(id);
 const before=d[key];d[key]=[...set];if(core.save()===false)d[key]=before;
}
function termById(id){return glossary().find(t=>t.id===id);}
function eventById(id){return history().find(x=>x.id===id);}
function findTerms(q=dictQuery,category=dictCategory,bookmarked=dictSavedOnly){
 const term=q.toLocaleLowerCase().trim();
 return glossary().filter(entry=>
  (!bookmarked||isMarked('dictionaryBookmarks',entry.id))&&
  (category==='All'||entry.category===category)&&
  (!term||hasWords([entry.term,entry.definition,entry.example,entry.category].join(' '),term))
 ).map(entry=>[term?closeness(entry.term,term):0,entry]).sort((a,b)=>a[0]-b[0]||byName(a[1].term,b[1].term)).map(row=>row[1]);
}
// The words may come in any order. The term itself is first, then terms that begin with the words, then
// terms that hold them, and last the definitions that only mention them.
function hasWords(text,term){const low=text.toLocaleLowerCase();return term.split(/\s+/).every(word=>low.includes(word));}
function closeness(name,term){const t=String(name).toLocaleLowerCase();return t===term?0:t.startsWith(term)?1:hasWords(t,term)?2:3;}
function renderDictionary(){
 const entries=findTerms();
 if(!entries.some(x=>x.id===dictSelected))dictSelected=narrow()?'':entries[0]?.id||'';
 return '<section class="hero psy-hero page-head"><h1>Dictionary</h1><p>'+(corpus.definitions.length+list('dictionaryEntries').length)+' psychology terms in plain language.</p></section>'+
 '<div class="psy-top-tools"><label class="psy-input-label"><span>Search the dictionary</span><input type="search" id="psyDictionaryQuery" aria-label="Search psychology dictionary" value="'+h(dictQuery)+'" placeholder="Try: negative reinforcement, validity, memory…" aria-describedby="psySearchPrivacy"></label>'+
 '<button type="button" data-psy="addTerm" class="primary">Add a term</button><button type="button" data-tab="cards" class="secondary">My cards</button></div>'+
 '<div class="psy-online-ask"><p id="psySearchPrivacy">Your search stays on this device. <strong>Search Wikipedia</strong> sends the words you typed to wikipedia.org, and nothing else.</p><button type="button" id="psyOnlineSearch" class="secondary">Search Wikipedia</button></div>'+
 // psychology-imports.js puts the glossary import here.
 '<details class="psy-own" id="psyOwnGlossary"'+(ownOpen?' open':'')+'><summary>Import your own glossary</summary><div id="psyDictionaryTools"></div></details>'+
 '<div class="psy-tabs" role="group" aria-label="Filter dictionary by topic">'+categories.map(cat=>'<button type="button" data-psy="category" data-value="'+h(cat)+'" aria-pressed="'+(cat===dictCategory)+'" class="'+(cat===dictCategory?'active':'')+'">'+h(cat)+'</button>').join('')+'</div>'+
 '<div class="psy-layout"><div><div class="psy-list-heading"><span id="psyDictionaryCount">'+entries.length+' definitions</span><button type="button" data-psy="toggleSaved" class="'+(dictSavedOnly?'selected':'')+'"><svg class="pd-icon" aria-hidden="true"><use href="#i-bookmark"/></svg> '+(dictSavedOnly?'Show all':'Bookmarked only')+'</button></div>'+
 '<div class="psy-entry-list" id="psyDictionaryResults">'+dictionaryResults(entries)+'</div></div>'+
 '<div class="psy-detail-slot">'+(narrow()&&dictSelected?'':detailBox('psyDefinitionDetail',narrow()?'':dictionaryDetail(termById(dictSelected))))+'<div id="psyShelfResults">'+textbookResults()+'</div></div></div>'+
 '<p class="psy-disclaimer">This is a concise study glossary, not a diagnostic resource. Definitions may simplify complex research; check original textbooks and primary sources for academic work.</p>';
}
function dictionaryResults(entries=findTerms()){
 if(!entries.length){
  const wider=dictSavedOnly?'<button type="button" class="secondary" data-psy="toggleSaved">Show all terms</button>':dictCategory!=='All'?'<button type="button" class="secondary" data-psy="category" data-value="All">Search all topics</button>':'';
  return '<div class="psy-empty"><p>'+(dictSavedOnly&&!dictQuery.trim()?'No bookmarked terms yet. Open a term and bookmark it to find it here.':'No matching terms'+(dictCategory!=='All'?' in '+h(dictCategory):'')+'. Check the spelling, try fewer words, or add your own term.')+'</p>'+wider+'</div>';
 }
 const one=narrow();
 return entries.map(entry=>'<button type="button" class="psy-entry'+(dictSelected===entry.id?' active':'')+'" data-psy="selectTerm" data-id="'+h(entry.id)+'"'+(one?' aria-expanded="'+(dictSelected===entry.id)+'"':'')+'>'+
 '<span><strong>'+h(entry.term)+'</strong><small>'+h(entry.category)+(entry.personal?' · My entry':'')+'</small></span><span class="psy-chevron">'+'<svg class="pd-icon" aria-hidden="true"><use href="#i-'+(isMarked('dictionaryBookmarks',entry.id)?'bookmark':'next')+'"/></svg>'+'</span></button>'+(one&&dictSelected===entry.id?detailBox('psyDefinitionDetail',dictionaryDetail(entry),true):'')).join('');
}
function dictionaryDetail(entry){
 if(!entry)return '<div class="psy-empty">Choose a concept to explore its definition and related ideas.</div>';
 const related=(entry.related||[]).map(id=>termById(id)).filter(Boolean);
 return '<article class="psy-detail"><div class="psy-detail-overline">'+h(entry.category)+' / '+(entry.personal?'Your entry':'Study reference')+'</div>'+
 '<h2>'+h(entry.term)+'</h2><h3>What it means</h3><p class="psy-definition">'+h(entry.definition)+'</p>'+
 (entry.example?'<h3>Example in practice</h3><p>'+h(entry.example)+'</p>':'')+
 (related.length?'<h3>Related concepts</h3><div class="psy-related">'+related.map(r=>'<button type="button" data-psy="related" data-id="'+h(r.id)+'"'+(narrow()?' aria-expanded="false"':'')+'>'+h(r.term)+'</button>').join('')+'</div>':'')+
 (validUrl(entry.source)?'<a class="psy-source" href="'+h(validUrl(entry.source))+'" target="_blank" rel="noopener noreferrer">Open reading source ↗</a>':'')+
 '<div class="psy-detail-actions"><button type="button" data-psy="bookmark" data-id="'+h(entry.id)+'">'+(isMarked('dictionaryBookmarks',entry.id)?'Bookmarked':'Bookmark')+'</button>'+
 '<button type="button" data-psy="noteTerm" data-id="'+h(entry.id)+'">Save to Library</button>'+
 '<button type="button" data-psy="stickyTerm" data-id="'+h(entry.id)+'">Make sticky</button>'+
 '<button type="button" data-psy="cardTerm" data-id="'+h(entry.id)+'">Add to My cards</button>'+
 (entry.personal?'<button type="button" data-psy="editTerm" data-id="'+h(entry.id)+'">Edit</button><button type="button" data-psy="deleteTerm" data-id="'+h(entry.id)+'">Delete</button>':'')+
 '</div></article>';
}
function refreshDictionary(){
 const entries=findTerms(),container=$('#psyDictionaryResults'),one=narrow();if(!container)return;
 if(!entries.some(x=>x.id===dictSelected))dictSelected=one?'':entries[0]?.id||'';
 $('#psyDefinitionDetail')?.remove();
 container.innerHTML=dictionaryResults(entries);
 if(!one||!dictSelected)$('.psy-layout .psy-detail-slot')?.insertAdjacentHTML('afterbegin',detailBox('psyDefinitionDetail',one?'':dictionaryDetail(termById(dictSelected))));
 if($('#psyDictionaryCount'))$('#psyDictionaryCount').textContent=entries.length+' definitions';
 if($('#psyShelfResults'))$('#psyShelfResults').innerHTML=textbookResults();
}
function selectTerm(row,id){
 const box=openUnder(row);dictSelected=box?id:'';
 if(box)box.innerHTML=dictionaryDetail(termById(id));
}
function selectRelated(chip,id){
 const entry=termById(id);if(!entry)return;
 if(!narrow()){
  // The side panel shows the word even when a filter leaves it out of the list.
  dictSelected=id;const row=$('#psyDictionaryResults [data-id="'+CSS.escape(id)+'"]'),box=$('#psyDefinitionDetail');
  for(const el of document.querySelectorAll('.psy-layout .psy-entry.active'))el.classList.remove('active');
  row?.classList.add('active');row?.scrollIntoView({block:'nearest',behavior:'instant'});
  if(box){box.innerHTML=dictionaryDetail(entry);box.closest('.psy-detail-slot')?.scrollIntoView({block:'nearest',behavior:'instant'});}
  return;
 }
 const inner=chip.closest('.psy-related-open');
 if(inner){ // A word related to a related word takes its place.
  inner.innerHTML=dictionaryDetail(entry);
  const top=inner.getBoundingClientRect().top;if(top<80||top>window.innerHeight*.6)inner.scrollIntoView({block:'start',behavior:'instant'});
  const title=inner.querySelector('h2');title?.setAttribute('tabindex','-1');title?.focus({preventScroll:true});
  return;
 }
 const chips=chip.closest('.psy-related'),was=chip.getAttribute('aria-expanded')==='true';
 let box=chips.nextElementSibling?.classList.contains('psy-related-open')?chips.nextElementSibling:null;
 for(const other of chips.querySelectorAll('button'))other.setAttribute('aria-expanded','false');
 if(was){box?.remove();return;}
 if(!box){box=document.createElement('div');box.className='psy-related-open';chips.after(box);}
 box.innerHTML=dictionaryDetail(entry);chip.setAttribute('aria-expanded','true');
}
// A bookmark changes one button and one row; nothing else moves.
function markTerm(button,id){
 toggleMark('dictionaryBookmarks',id);
 if(dictSavedOnly){refreshDictionary();return;}
 const on=isMarked('dictionaryBookmarks',id);
 for(const b of document.querySelectorAll('.psy-layout [data-psy="bookmark"][data-id="'+CSS.escape(id)+'"]'))b.textContent=on?'Bookmarked':'Bookmark';
 $('#psyDictionaryResults .psy-entry[data-id="'+CSS.escape(id)+'"] use')?.setAttribute('href','#i-'+(on?'bookmark':'next'));
}
function addNotebook(title,body,tag){
 const d=data();
 d.notes=Array.isArray(d.notes)?d.notes:[];
 const before=d.notes.slice(),stamp=new Date().toISOString();
 d.notes.unshift({id:core.id(),title:title.slice(0,140),body:body.slice(0,10000),tags:tag,subjectId:'',createdAt:stamp,updatedAt:stamp});
 if(core.save()===false){d.notes=before;return;}core.toast('Saved to your Library, under Notes without a subject.');
}
function addSticky(title,body){
 const d=data();if(!Array.isArray(d.stickies))d.stickies=[];
 const id=core.id(),cards=window.PsychDeskStickies?.generate?.(body,title,'','cream',id,[])||[];
 if(!cards.length){core.toast('Sticky note creator unavailable.');return;}
 const before=d.stickies.slice();d.stickies.push(...cards);if(core.save()===false){d.stickies=before;return;}core.toast('Handwritten sticky created.');
}
function addFlashcard(question,answer){
 const d=data();d.cards=Array.isArray(d.cards)?d.cards:[];
 if(d.cards.some(c=>c.question?.toLocaleLowerCase()===question.toLocaleLowerCase())){core.toast('Already in My cards.');return;}
 const before=d.cards.slice();d.cards.push({id:core.id(),question:question.slice(0,500),answer:answer.slice(0,1500),subjectId:'',due:core.today(),interval:0,reps:0});
 if(core.save()===false){d.cards=before;return;}core.toast('Added to My cards, ready to review.');
}
function termEditor(entry){
 const existing=Boolean(entry?.personal);
 const title=existing?'Edit glossary entry':'Add personal glossary entry';
 core.openModal(title,'<form id="psyTermForm"><input type="hidden" name="entryId" value="'+h(entry?.id||'')+'">'+
 '<div class="field"><label>Concept *</label><input name="term" required maxlength="110" value="'+h(entry?.term||'')+'" placeholder="e.g. Signal detection theory"></div>'+
 '<div class="field"><label>Category</label><select name="category">'+categories.slice(1).map(cat=>'<option value="'+h(cat)+'"'+((entry?.category||'Cognition')===cat?' selected':'')+'>'+h(cat)+'</option>').join('')+'</select></div>'+
 '<div class="field"><label>Definition *</label><textarea name="definition" required maxlength="1300" rows="4">'+h(entry?.definition||'')+'</textarea></div>'+
 '<div class="field"><label>Example</label><textarea name="example" maxlength="700" rows="3">'+h(entry?.example||'')+'</textarea></div>'+
 '<div class="field"><label>Source (optional URL)</label><input name="source" maxlength="600" value="'+h(entry?.source||'')+'" placeholder="https://…"></div>'+
 '<div class="modal-footer"><button type="submit" class="primary">Save definition</button></div></form>');
}
function saveTerm(event){
 event.preventDefault();const f=event.target;
 const id=f.elements.entryId.value,term=f.elements.term.value.trim().slice(0,110),definition=f.elements.definition.value.trim().slice(0,1300);
 if(!term||!definition){core.toast('Concept and definition are required.');return;}
 if(!id&&list('dictionaryEntries').length>=120){core.toast('Personal dictionary limit: 120 entries.');return;}
 const newEntry={id:id||core.id(),term,category:f.elements.category.value,definition,example:f.elements.example.value.trim().slice(0,700),source:validUrl(f.elements.source.value),related:[],personal:true};
 const d=data(),before=list('dictionaryEntries'),arr=before.slice(),index=arr.findIndex(x=>x.id===id);
 if(index>=0)arr[index]=newEntry;else arr.push(newEntry);
 d.dictionaryEntries=arr;if(core.save()===false){d.dictionaryEntries=before;return;}dictSelected=newEntry.id;
 core.closeModal();core.render();core.toast('Definition saved');
}
function timelineEntries(q=timelineQuery,era=timelineEra,savedOnly=timelineSavedOnly){
 const needle=q.toLocaleLowerCase().trim();
 return history().filter(event=>(!savedOnly||isMarked('timelineBookmarks',event.id))&&(era==='all'||event.era===era)&&
 (!needle||hasWords([event.title,event.description,event.people,event.year].join(' '),needle)));
}
function renderTimeline(){
 const events=timelineEntries();
 if(!events.some(x=>x.id===timelineSelected))timelineSelected=narrow()?'':events[0]?.id||'';
 const first=history()[0]?.year||1859,last=history().slice(-1)[0]?.year||1988;
 return '<section class="hero psy-hero page-head"><h1>Timeline</h1><p>'+(corpus.timeline.length+list('timelineEvents').length)+' milestones in psychology, '+h(first)+' to '+h(last)+'.</p></section>'+
 '<div class="psy-top-tools"><label class="psy-input-label"><span>Search the timeline</span><input id="psyTimelineQuery" type="search" value="'+h(timelineQuery)+'" placeholder="Search year, researcher, school of thought…" aria-label="Search history timeline"></label>'+
 '<button type="button" data-psy="addEvent" class="primary">Add a milestone</button></div>'+
 '<div class="psy-tabs" role="group" aria-label="Filter timeline by theme">'+eras.map(([id,label])=>'<button type="button" data-psy="era" data-value="'+id+'" aria-pressed="'+(id===timelineEra)+'" class="'+(id===timelineEra?'active':'')+'">'+label+'</button>').join('')+'</div>'+
 '<div class="psy-list-heading"><span id="psyEventCount">'+events.length+(events.length===1?' event':' events')+'</span><button type="button" data-psy="toggleTimelineSaved" class="'+(timelineSavedOnly?'selected':'')+'"><svg class="pd-icon" aria-hidden="true"><use href="#i-bookmark"/></svg> '+(timelineSavedOnly?'Show all':'Bookmarked only')+'</button></div>'+
 '<div class="psy-timeline-layout"><div id="psyTimelineEvents" class="psy-timeline-events">'+timelineCards(events)+'</div><div class="psy-detail-slot">'+(narrow()&&timelineSelected?'':detailBox('psyEventDetail',narrow()?'':eventDetail(eventById(timelineSelected))))+'</div></div>'+
 '<p class="psy-disclaimer">This is a selected timeline, not an exhaustive account of global psychology. Movements do not have single start dates, and historical interpretations can vary. Follow the linked source for context.</p>';
}
function timelineCards(events=timelineEntries()){
 if(!events.length)return '<div class="psy-empty"><p>'+(timelineSavedOnly&&!timelineQuery.trim()?'No bookmarked milestones yet. Open one and bookmark it to find it here.':'No milestones match. Try a name, a year or fewer words.')+'</p>'+(timelineSavedOnly?'<button type="button" class="secondary" data-psy="toggleTimelineSaved">Show all milestones</button>':timelineEra!=='all'?'<button type="button" class="secondary" data-psy="era" data-value="all">Search all themes</button>':'')+'</div>';
 let previous=-1;const one=narrow();
 return events.map(event=>{
  const decade=Math.floor(event.year/10)*10;const head=decade!==previous?'<div class="psy-decade-label">'+decade+'s</div>':'';
  previous=decade;
  return head+'<button type="button" data-psy="selectEvent" data-id="'+h(event.id)+'" class="psy-timeline-card'+(timelineSelected===event.id?' active':'')+'"'+(one?' aria-expanded="'+(timelineSelected===event.id)+'"':'')+'><span class="psy-date">'+h(event.year)+'</span><div><strong>'+h(event.title)+'</strong><small>'+h(eras.find(x=>x[0]===event.era)?.[1]||'Milestone')+(event.personal?' · My event':'')+'</small></div><span>'+'<svg class="pd-icon" aria-hidden="true"><use href="#i-'+(isMarked('timelineBookmarks',event.id)?'bookmark':'next')+'"/></svg>'+'</span></button>'+(one&&timelineSelected===event.id?detailBox('psyEventDetail',eventDetail(event),true):'');
 }).join('');
}
function eventDetail(event){
 if(!event)return '<div class="psy-empty">Choose a milestone to view its significance and related people.</div>';
 const annotation=list('timelineAnnotations').find(n=>n.eventId===event.id);
 return '<article class="psy-detail"><div class="psy-detail-overline">'+h(event.year)+' / '+h(eras.find(e=>e[0]===event.era)?.[1]||event.era)+'</div>'+
 '<h2>'+h(event.title)+'</h2><h3>Why it matters</h3><p>'+h(event.description)+'</p>'+
 '<h3>Key people and organizations</h3><p>'+h(event.people||'Not specified')+'</p>'+
 (validUrl(event.source)?'<a class="psy-source" href="'+h(validUrl(event.source))+'" target="_blank" rel="noopener noreferrer">Read historical source ↗</a>':'')+
 '<h3>My notes on this milestone</h3><textarea class="psy-event-notes" id="psyTimelineNotes" maxlength="1700" rows="4" placeholder="Why is this milestone important for your course?">'+h(annotation?.text||'')+'</textarea>'+
 '<div class="psy-detail-actions"><button type="button" data-psy="saveEventNote" data-id="'+h(event.id)+'">Save reflection</button>'+
 '<button type="button" data-psy="bookmarkEvent" data-id="'+h(event.id)+'">'+(isMarked('timelineBookmarks',event.id)?'Bookmarked':'Bookmark')+'</button>'+
 '<button type="button" data-psy="noteEvent" data-id="'+h(event.id)+'">Save to Library</button>'+

 (event.personal?'<button type="button" data-psy="editEvent" data-id="'+h(event.id)+'">Edit</button><button type="button" data-psy="deleteEvent" data-id="'+h(event.id)+'">Delete</button>':'')+'</div></article>';
}
function refreshTimeline(){
 const events=timelineEntries(),container=$('#psyTimelineEvents'),one=narrow();if(!container)return;
 if(!events.some(x=>x.id===timelineSelected))timelineSelected=one?'':events[0]?.id||'';
 $('#psyEventDetail')?.remove();
 container.innerHTML=timelineCards(events);
 if(!one||!timelineSelected)$('.psy-timeline-layout .psy-detail-slot')?.insertAdjacentHTML('afterbegin',detailBox('psyEventDetail',one?'':eventDetail(eventById(timelineSelected))));
 if($('#psyEventCount'))$('#psyEventCount').textContent=events.length+(events.length===1?' event':' events');
}
function selectEvent(row,id){
 const box=openUnder(row,'psyEventDetail');timelineSelected=box?id:'';
 if(box)box.innerHTML=eventDetail(eventById(id));
}
function markEvent(id){
 toggleMark('timelineBookmarks',id);
 if(timelineSavedOnly){refreshTimeline();return;}
 const on=isMarked('timelineBookmarks',id);
 for(const b of document.querySelectorAll('.psy-timeline-layout [data-psy="bookmarkEvent"][data-id="'+CSS.escape(id)+'"]'))b.textContent=on?'Bookmarked':'Bookmark';
 $('#psyTimelineEvents .psy-timeline-card[data-id="'+CSS.escape(id)+'"] use')?.setAttribute('href','#i-'+(on?'bookmark':'next'));
}
narrowQuery?.addEventListener?.('change',()=>{refreshDictionary();refreshTimeline();});
function eventEditor(event){
 core.openModal(event?'Edit personal milestone':'Add personal milestone','<form id="psyEventForm">'+
 '<input type="hidden" name="id" value="'+h(event?.id||'')+'">'+
 '<div class="field"><label>Year *</label><input name="year" type="number" required min="1500" max="2100" value="'+h(event?.year||'')+'"></div>'+
 '<div class="field"><label>Milestone title *</label><input name="title" required maxlength="140" value="'+h(event?.title||'')+'"></div>'+
 '<div class="field"><label>Theme</label><select name="era">'+eras.slice(1).map(([id,label])=>'<option value="'+id+'"'+((event?.era||'foundations')===id?' selected':'')+'>'+label+'</option>').join('')+'</select></div>'+
 '<div class="field"><label>Description *</label><textarea name="description" required maxlength="1400" rows="4">'+h(event?.description||'')+'</textarea></div>'+
 '<div class="field"><label>People / organizations</label><input name="people" maxlength="220" value="'+h(event?.people||'')+'"></div>'+
 '<div class="field"><label>Source URL</label><input name="source" maxlength="600" value="'+h(event?.source||'')+'" placeholder="https://…"></div>'+
 '<div class="modal-footer"><button class="primary" type="submit">Save milestone</button></div></form>');
}
function saveEvent(e){
 e.preventDefault();const f=e.target;
 const year=Number(f.elements.year.value),title=f.elements.title.value.trim(),description=f.elements.description.value.trim(),id=f.elements.id.value;
 if(!Number.isInteger(year)||year<1500||year>2100||!title||!description){core.toast('Enter a year, title, and description.');return;}
 if(!id&&list('timelineEvents').length>=100){core.toast('Personal timeline limit: 100 milestones.');return;}
 const row={id:id||core.id(),year,era:f.elements.era.value,title:title.slice(0,140),description:description.slice(0,1400),
  people:f.elements.people.value.trim().slice(0,220),source:validUrl(f.elements.source.value),personal:true};
 const d=data(),before=list('timelineEvents'),arr=before.slice(),index=arr.findIndex(x=>x.id===id);
 if(index>=0)arr[index]=row;else arr.push(row);
 d.timelineEvents=arr;if(core.save()===false){d.timelineEvents=before;return;}timelineSelected=row.id;
 core.closeModal();core.render();core.toast('Timeline milestone saved');
}
function saveEventNote(id){
 const text=($('#psyTimelineNotes')?.value||'').trim().slice(0,1700);
 const d=data(),notes=list('timelineAnnotations').filter(n=>n.eventId!==id);
 if(text)notes.push({eventId:id,text,updatedAt:new Date().toISOString()});
 const before=d.timelineAnnotations;d.timelineAnnotations=notes;if(core.save()===false){d.timelineAnnotations=before;return;}core.toast('Reflection saved');
}
document.addEventListener('input',e=>{
 if(e.target?.id==='psyDictionaryQuery'){
  dictQuery=e.target.value;
  const filtered=findTerms(),q=dictQuery.trim().toLocaleLowerCase();
  // In one column a meaning opens by itself only when the words point to a single entry.
  if(narrow())dictSelected=q&&(filtered.length===1?filtered[0]:filtered.find(t=>t.term.toLocaleLowerCase()===q))?.id||'';
  else if(!filtered.some(t=>t.id===dictSelected))dictSelected=filtered[0]?.id||'';
  refreshDictionary();
  if(narrow()&&dictSelected){const box=$('#psyDefinitionDetail');if(box)box.dataset.auto='';}
 }
 if(e.target?.id==='psyTimelineQuery'){
  timelineQuery=e.target.value;const filtered=timelineEntries();
  if(!filtered.some(x=>x.id===timelineSelected))timelineSelected=narrow()?'':filtered[0]?.id||'';
  refreshTimeline();
 }
});
document.addEventListener('toggle',e=>{if(e.target.id==='psyOwnGlossary'&&e.target.isConnected)ownOpen=e.target.open;},true);
document.addEventListener('submit',e=>{
 if(e.target?.id==='psyTermForm')saveTerm(e);
 if(e.target?.id==='psyEventForm')saveEvent(e);
});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-psy]');if(!b)return;
 e.preventDefault();const action=b.dataset.psy,id=b.dataset.id;
 switch(action){
  case 'category':dictCategory=b.dataset.value;core.render();break;
  case 'toggleSaved':dictSavedOnly=!dictSavedOnly;core.render();break;
  case 'selectTerm':selectTerm(b,id);break;
  case 'related':selectRelated(b,id);break;
  case 'bookmark':markTerm(b,id);break;
  case 'addTerm':termEditor(null);break;
  case 'editTerm':{const entry=termById(id);if(entry?.personal)termEditor(entry);break;}
  case 'deleteTerm':{if(!core.removeWithUndo('Term deleted',['dictionaryEntries','dictionaryBookmarks'],()=>{data().dictionaryEntries=list('dictionaryEntries').filter(x=>x.id!==id);data().dictionaryBookmarks=list('dictionaryBookmarks').filter(x=>x!==id)}))break;dictSelected='';core.render();}break;
  case 'noteTerm':{const t=termById(id);if(t)addNotebook(t.term,t.definition+(t.example?'\n\nExample: '+t.example:''),'psychology-dictionary');break;}
  case 'stickyTerm':{const t=termById(id);if(t)addSticky(t.term,t.definition+(t.example?'\nExample: '+t.example:''));break;}
  case 'cardTerm':{const t=termById(id);if(t)addFlashcard('Define '+t.term+'.',t.definition);break;}
  case 'era':timelineEra=b.dataset.value;core.render();break;
  case 'toggleTimelineSaved':timelineSavedOnly=!timelineSavedOnly;core.render();break;
  case 'selectEvent':selectEvent(b,id);break;
  case 'bookmarkEvent':markEvent(id);break;
  case 'saveEventNote':saveEventNote(id);break;
  case 'noteEvent':{const event=eventById(id);if(event)addNotebook(event.year+' · '+event.title,event.description+'\n\nPeople: '+event.people,'psychology-history');break;}
  case 'cardEvent':{const event=eventById(id);if(event)addFlashcard('What happened in psychology in '+event.year+' involving '+event.title+'?',event.description);break;}
  case 'addEvent':eventEditor(null);break;
  case 'editEvent':{const event=eventById(id);if(event?.personal)eventEditor(event);break;}
  case 'deleteEvent':{if(!core.removeWithUndo('Milestone deleted',['timelineEvents','timelineBookmarks','timelineAnnotations'],()=>{data().timelineEvents=list('timelineEvents').filter(x=>x.id!==id);data().timelineBookmarks=list('timelineBookmarks').filter(x=>x!==id);data().timelineAnnotations=list('timelineAnnotations').filter(x=>x.eventId!==id)}))break;timelineSelected='';core.render();}break;
 }
});
window.addEventListener('psychdesk:session-reset',()=>{dictQuery='';dictCategory='All';dictSavedOnly=false;dictSelected='';timelineQuery='';timelineEra='all';timelineSelected='';timelineSavedOnly=false;});
function openTerm(id){if(!termById(id))return;dictSelected=id;dictQuery='';dictCategory='All';dictSavedOnly=false;core.setTab('dictionary');reveal('#psyDictionaryResults .psy-entry.active');}
function openEvent(id){if(!eventById(id))return;timelineSelected=id;timelineQuery='';timelineEra='all';timelineSavedOnly=false;core.setTab('timeline');reveal('#psyTimelineEvents .psy-timeline-card.active');}
window.PsychDeskKnowledge={renderDictionary,renderTimeline,findTerms,timelineEntries,termById,eventById,glossary,history,openTerm,openEvent,openUnder,parkDetail};
})();
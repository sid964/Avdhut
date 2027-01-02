/* Where the reader is in a book. Every study-notes page loads this file, before reader-frame.js.
   A place is a topic and how far into it, not a share of the page's height, so it holds when the
   window, the text size or the layout changes. It is put back while the page settles, and saved
   only after the reader scrolls, never while the book is hidden behind another screen.
   Links: #read=<chapter> opens a chapter where it was left, #read=<chapter>&topic=<topic> opens
   that topic. Topic ids are the headingId of the notes. In DSM-5 every topic is a page of its own. */
(()=>{
 'use strict';
 const root=document.documentElement,view=document.getElementById('viewport');
 if(!view||window.PsychDeskPlace)return;
 const dsm=typeof currentPart==='undefined'; // DSM-5 has a reader of its own, with its own names.
 const part=()=>dsm?(screen==='reader'?current:null):currentPart;
 const LINE=140; // The topic that crosses this line is the one being read. reader-frame.js uses it too.
 const MARKS={
  learn:'.kn-mark[id],.classroom-topic[id],.deep-topic[id],.study-section-title[id],:is(#guide-copy,.kn-earlier>article)>:is(h2,.point,.figure,.takeaway)',
  revise:'#coreyRevision>h3,.revision-panel>h3,.pd-revision li,.reader article>.point',
  recall:'.self-check-item,.q'
 };
 const PREFIX=/^(?:classroom-topic|deep-topic)-/;
 const native=()=>[...document.querySelectorAll('#coreyModes [data-corey-mode],#learningModes [data-mode],.modebar [data-mode]')];
 const nameOf=b=>b.dataset.coreyMode||b.dataset.mode;
 const mode=()=>{const b=native().find(b=>b.getAttribute('aria-pressed')==='true');return b?nameOf(b):root.dataset.pdMode||'learn';};
 function setMode(next){
  if(!next||next===mode())return true;
  const b=native().find(b=>nameOf(b)===next);
  if(b){b.click();return true;}
  return !!window.PsychDeskReaderFrame?.mode(next);
 }
 // Behind another screen the frame has no boxes, so nothing in it can be measured.
 const hidden=()=>{try{return !innerHeight||!!window.frameElement&&!window.frameElement.getClientRects().length;}catch{return !innerHeight;}};
 function marks(){
  const m=mode();
  return [...view.querySelectorAll(MARKS[m]||MARKS.learn)].map((el,i)=>({el,key:el.id.replace(PREFIX,'')||m+'-'+i}))
   .filter(x=>!x.el.parentElement.closest('details:not([open])')&&x.el.getClientRects().length);
 }
 // The stretch of the page that belongs to one mark: from its top to the next one, or to the end.
 function stretch(list,i){
  const top=x=>x.el.getBoundingClientRect().top+scrollY;
  const from=i<0?LINE:top(list[i]);
  return [from,Math.max(from+1,i+1<list.length?top(list[i+1]):root.scrollHeight)];
 }
 function where(){
  const p=part();if(!p||hidden())return null;
  const list=marks(),line=scrollY+LINE;let i=-1;
  while(i+1<list.length&&list[i+1].el.getBoundingClientRect().top<=LINE)i++;
  const [from,to]=stretch(list,i);
  return {id:p.id,topic:i<0?'':list[i].key,into:Math.max(0,Math.min(1,(line-from)/(to-from))),mode:mode(),earlier:!!list[i]?.el.closest('.kn-earlier')};
 }
 // What this browser kept for a chapter, in today's form or in an older one.
 function saved(p){
  const place=state.places?.[p.id];
  if(place&&typeof place==='object')return {id:p.id,topic:String(place.topic||''),into:Math.max(0,Math.min(1,+place.into||0)),mode:MARKS[place.mode]?place.mode:'',earlier:place.earlier===true};
  // Earlier versions kept a percentage of the page (pixels in DSM-5). Leaving a book used to write
  // 100 over it, so 100 does not say where the reader was.
  const old=+(state.positions?.[p.id]??(!dsm&&state.resume?.partId===p.id?state.resume.percent:0))||0;
  return dsm?{id:p.id,pixels:old,mode:''}:{id:p.id,percent:old<100?old:0,mode:''};
 }
 const find=topic=>['classroom-topic-','deep-topic-','topic-',''].map(x=>document.getElementById(x+topic)).find(el=>el&&view.contains(el));

 let held=null;     // the place being put back
 let here=null;     // the last place known
 let moved=true;    // the reader has scrolled since then
 let touched=false; // the reader has pressed, scrolled or typed since then
 let away=false,width=innerWidth,lastY=0,since=0,due=0,timer=0,unsaved=false;

 function put(){
  if(!held||hidden()||part()?.id!==held.id)return;
  // The earlier notes are closed until the reader was last in them. A place from before the key notes came does not
  // say so; there the chapter opens at its key notes.
  if(held.earlier){const old=view.querySelector('.kn-earlier');if(old)old.open=true;}
  if(held.start){
   const el=find(held.topic);
   if(el){for(let d=el.closest('details');d;d=d.parentElement.closest('details'))d.open=true;el.scrollIntoView({block:'start',behavior:'instant'});}
  }else{
   const most=Math.max(0,root.scrollHeight-innerHeight);let y=0;
   if(held.pixels!=null)y=held.pixels;
   else if(held.percent!=null)y=most*held.percent/100;
   else{
    const list=marks(),i=held.topic?list.findIndex(x=>x.key===held.topic):-1;
    if(i>=0||!held.topic){const [from,to]=stretch(list,i);y=from+held.into*(to-from)-LINE;}
   }
   y=Math.max(0,Math.min(most,y));
   if(Math.abs(scrollY-y)>1)scrollTo({top:y,behavior:'instant'});
  }
  lastY=scrollY;
  if(held.start||held.percent!=null||held.pixels!=null)here=where()||here;
 }
 const settle=()=>{if(!moved&&!touched)put();};
 function hold(place){
  held=place;moved=false;touched=false;away=false;width=innerWidth;since=performance.now();
  if(!place.start&&place.percent==null&&place.pixels==null)here={id:place.id,topic:place.topic,into:place.into,mode:place.mode,earlier:place.earlier};
  cancelAnimationFrame(due);due=0;
  held.waiting=!state.studyMode&&!setMode(place.mode); // Research Methods keeps its mode for the whole book.
  put();
 }
 // The book, chapter and moment of the last reading, for "Continue reading" and for choosing between two devices.
 const BOOK=location.pathname.split('/').pop().replace('.html','');
 function mark(at){state.readAt=at;state.bookId=BOOK;state.lastTitle=part()?.title||state.lastTitle;}
 const begun=()=>!!(state.readAt||state.done?.length||state.resume?.percent||Object.keys(state.places||{}).length||Object.values(state.positions||{}).some(v=>v>0));
 function flush(){
  clearTimeout(timer);if(!unsaved||!here)return;unsaved=false;
  const at=Date.now();
  if(!state.places||typeof state.places!=='object')state.places={};
  state.places[here.id]={topic:here.topic,into:+here.into.toFixed(5),mode:here.mode,...here.earlier&&{earlier:true},at};
  state.resume={...state.resume,partId:here.id,percent:0,at};
  mark(at);save();
 }
 function note(){
  const now=where();if(!now)return;
  here=now;unsaved=true;clearTimeout(timer);timer=setTimeout(flush,250);
 }
 // The reader calls this each time it draws a chapter. `fresh` is false for a redraw.
 let wanted='';
 function open(fresh=true){
  const p=part();if(!p)return;
  flush();
  if(state.resume?.partId!==p.id||!state.readAt){const at=Date.now();state.resume={...state.resume,partId:p.id,percent:0,at};mark(at);save();}
  const link=/^#read=[^&]+&topic=(.+)$/.exec(location.hash);
  if(link){
   try{wanted=decodeURIComponent(link[1]);}catch{wanted='';}
   // The address goes back to the chapter alone, so that a reload returns to the reader's place.
   history.replaceState(history.state,'',location.href.replace(/&topic=.*$/,''));
  }
  const topic=wanted,again=here?.id===p.id;wanted='';
  if(/^question-\d+$/.test(topic))return hold({id:p.id,topic,start:true,mode:'recall'}); // reader-frame.js numbers the questions.
  if(topic&&!dsm&&find(topic))return jump(topic);
  if(dsm&&again){
   if(here.mode!==mode()){moved=true;note();} // Revise or Recall was just chosen.
   else hold(fresh?{id:p.id,topic:'',into:0,mode:'learn'}:{...here});
   return;
  }
  hold(again?{...here}:saved(p));
 }
 function jump(topic){
  hold({id:part().id,topic,start:true,mode:'learn'});
  const el=find(topic),to=el?.querySelector('summary,button')||el;
  if(to){if(to===el&&!to.hasAttribute('tabindex'))to.setAttribute('tabindex','-1');to.focus({preventScroll:true});}
  note();
 }
 // To a topic of any chapter. The chapter that is already open is not drawn again.
 function go(id,topic){
  if(topic&&!dsm&&part()?.id===id&&find(topic))return jump(topic);
  const route='read='+encodeURIComponent(id)+(topic&&(!dsm||/^question-/.test(topic))?'&topic='+encodeURIComponent(topic):'');
  if(location.hash.slice(1)===route)renderRoute();else location.hash=route;
 }
 // The window changed its width, or the book is on the screen again.
 function again(){
  if(hidden()){away=true;return;}
  away=false;width=innerWidth;cancelAnimationFrame(due);due=0;
  if(!here||part()?.id!==here.id)return;
  if(here.mode!==mode()){here=where()||here;return;}
  held={...here};moved=false;touched=false;since=performance.now();put();
 }
 function step(){
  if(!part())return;
  if(hidden()){away=true;return;}
  if(away||innerWidth!==width)return again();
  if(!moved){
   if(Math.abs(scrollY-lastY)<2)return;
   if(!touched&&performance.now()-since<1500)return; // The page is still settling.
   moved=true;
  }
  note();
 }
 addEventListener('scroll',()=>{if(hidden()){away=true;return;}due||=requestAnimationFrame(()=>{due=0;step();});},{passive:true});
 addEventListener('resize',()=>{if(hidden())away=true;else if(away||innerWidth!==width)again();});
 for(const type of ['wheel','touchmove','pointerdown','keydown'])addEventListener(type,()=>{touched=true;},{passive:true,capture:true});
 new ResizeObserver(settle).observe(view);
 addEventListener('load',settle);document.fonts?.ready.then(settle);
 addEventListener('psychdesk:page',()=>{if(held?.waiting&&!moved){held.waiting=false;setMode(held.mode);}settle();});
 // PsychDesk says when it hides the book and when it shows it again.
 addEventListener('psychdesk:reader-leaving',()=>{flush();away=true;});
 addEventListener('psychdesk:reader-shown',()=>{again();requestAnimationFrame(settle);});
 addEventListener('pagehide',flush);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();});
 document.addEventListener('click',event=>{
  if(event.target.closest?.('[data-corey-mode],[data-mode],[data-pd-mode]'))requestAnimationFrame(()=>{if(here&&here.mode!==mode()){moved=true;note();}});
  const link=event.target.closest?.('a[href^="#classroom-topic-"]');
  if(link){event.preventDefault();jump(decodeURIComponent(link.getAttribute('href').slice(17)));}
 },true);
 // Another tab or device changed this book's marks: show them, without moving someone who is reading or writing.
 const marked=s=>JSON.stringify([s.done,s.bookmarks,s.highlights,s.notes].map(x=>x||[]));
 function refresh(){
  const fresh=typeof readerStore==='undefined'?null:readerStore?.read?.();
  if(!fresh||!Object.keys(fresh).length||marked(fresh)===marked(state))return;
  if(document.activeElement?.closest('input,textarea,[contenteditable],dialog,#drawer'))return; // Their next save merges the other copy.
  Object.assign(state,fresh);readerStore.adopt?.(fresh);
  if(!part())dsm?library():renderLibrary();
  else if(!hidden())dsm?reader(current,true):renderReader(currentPart,false);
 }
 window.PsychDeskPlace={open,go,flush,find,mode,setMode,begun,refresh,current:()=>where()||here};
 if(part())open();
})();

// The page can change height after the reader script has rendered the chapter.
(()=>{
 history.scrollRestoration='manual';
 const dsm=typeof currentPart==='undefined';
 const part=()=>dsm?current:currentPart;
 const visible=()=>!document.hidden&&innerHeight&&(!frameElement||frameElement.getClientRects().length);
 const topics=()=>{
  const headings=Array.from(document.querySelectorAll('.classroom-topic,.deep-topic')).filter(t=>t.getClientRects().length);
  return headings.length?headings:Array.from(document.querySelectorAll('p[data-para]')).filter(t=>t.getClientRects().length);
 };
 const key=t=>t.id||'para-'+t.dataset.para;
 const topOf=t=>t.getBoundingClientRect().top+scrollY;
 let generation=0,armed=false,lastY=0;
 for(const type of ['wheel','touchmove','pointerdown','keydown'])addEventListener(type,event=>{
  if(!event.isTrusted||!visible())return;
  generation++;armed=true;
 },{passive:true,capture:true});
 window.saveReading=()=>{
  const id=part()?.id,max=document.documentElement.scrollHeight-innerHeight;
  if(document.documentElement.classList.contains("pd-reading")&&!document.documentElement.classList.contains("pd-learn"))return;
  if(!armed||!id||!visible()||max<=0||lastY===scrollY)return;
  lastY=scrollY;
  if(location.hash.includes('~'))history.replaceState(history.state,'',location.hash.split('~')[0]);
  const t=topics().filter(t=>topOf(t)<=scrollY+100).at(-1)?.closest('.classroom-topic,.deep-topic,p[data-para]');
  const percent=Math.round(100*scrollY/max);
  state.positions[id]=dsm?scrollY:percent;
  state.resume={partId:id,percent};
  (state.anchors??={})[id]={topic:t&&key(t),offset:t?scrollY+100-topOf(t):0,y:scrollY,at:Date.now()};
  state.readAt=Date.now();
  save();
 };
 addEventListener('scroll',window.saveReading,{passive:true});
 window.restoreReading=async id=>{
  const token=++generation;
  armed=false;
  await document.fonts.ready;
  let height=-1,stable=0;
  function settle(){
   if(token!==generation||part()?.id!==id)return;
   const h=document.documentElement.scrollHeight;
   stable=h===height?stable+1:0;height=h;
   if(!visible()||stable<5)return requestAnimationFrame(settle);
   const topic=location.hash.split('~')[1];
   const target=topic&&(/^question-\d+$/.test(topic)&&document.getElementById(topic)||document.getElementById('classroom-topic-'+topic)||document.getElementById('deep-topic-'+topic)||document.getElementById('topic-'+topic)||(dsm&&document.getElementById('guide-copy')));
   if(target){
    target.open=true;
    scrollTo({top:topOf(target)-95,behavior:'instant'});
    lastY=scrollY;
    return;
   }
   const a=state.anchors?.[id],t=a?.topic&&(topics().find(n=>key(n)===a.topic)||Array.from(document.querySelectorAll('p[data-para]')).find(n=>key(n)===a.topic));
   const legacy=state.positions[id]??(state.resume?.partId===id?state.resume.percent:0);
   const y=t?topOf(t)+a.offset-100:a?.y??(dsm?legacy:(h-innerHeight)*legacy/100);
   window.scrollTo({top:y,behavior:'instant'});
   lastY=scrollY;
  }
  requestAnimationFrame(settle);
 };
 if(dsm&&innerWidth<900&&part()&&!state.sidebarCollapsed){
  state.sidebarCollapsed=true;settings();
 }
 if(part())window.restoreReading(part().id);
})();
/* Joins an open study book to the PsychDesk window around it: one header instead of two,
   and the book follows PsychDesk's light or dark theme until the reader picks a paper. */
(()=>{
 'use strict';
 const root=document.documentElement,PICKED='psychdesk-reader-paper-picked';
 const read=key=>{try{return localStorage.getItem(key);}catch{return null;}};
 root.dataset.book=location.pathname.split('/').pop().replace('.html','');
 // --- Theme ---------------------------------------------------------------
 const dark=()=>read('psychdesk-theme')!=='light';
 function follow(){if(read(PICKED)||!document.body)return;const want=dark()?'dark':'sepia';if(document.body.dataset.theme!==want)document.body.dataset.theme=want;}
 follow();new MutationObserver(follow).observe(document.body,{attributes:true,attributeFilter:['data-theme']});
 addEventListener('storage',event=>{if(event.key==='psychdesk-theme')follow();});
 const picked=event=>{if(event.isTrusted&&event.target.closest('[data-theme-choice],#themeChoice'))try{localStorage.setItem(PICKED,'1');}catch{}};
 document.addEventListener('click',event=>{if(event.target.closest('[data-theme-choice]'))picked(event);},true);
 document.addEventListener('change',picked,true);
 // --- Header --------------------------------------------------------------
 let desk=null;try{desk=parent!==window&&parent.PsychDeskCompanion||null;}catch{}
 if(!desk)return;
 root.classList.add('is-embedded');
 const icon=d=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>';
 const ICON={search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',rail:'<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="m14 9 3 3-3 3"/>',back:'<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',tools:'<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/>',focus:'<path d="M15 3h6v6"/><path d="m21 3-7 7"/><path d="m3 21 7-7"/><path d="M9 21H3v-6"/>',leave:'<path d="m14 10 7-7"/><path d="M20 10h-6V4"/><path d="m3 21 7-7"/><path d="M4 14h6v6"/>'};
 const make=(name,label,html,run)=>{const b=document.createElement('button');b.type='button';b.className='pd-bar '+name;b.setAttribute('aria-label',label);b.title=label;b.innerHTML=html;b.addEventListener('click',run);return b;};
 const bar=()=>document.getElementById('topbar')||document.querySelector('body>header');
 function sync(){const s=desk.state();root.classList.toggle('pd-focused',s.focus);const r=document.querySelector('.pd-rail');if(r)r.hidden=s.rail!=='hidden'||s.focus;const t=document.querySelector('.pd-tools'),f=document.querySelector('.pd-focus');if(t)t.setAttribute('aria-pressed',String(s.tools));if(f&&f.getAttribute('aria-pressed')!==String(s.focus)){const label=s.focus?'Leave focus mode':'Focus mode';f.setAttribute('aria-pressed',String(s.focus));f.setAttribute('aria-label',label);f.title=label;f.innerHTML=icon(s.focus?ICON.leave:ICON.focus);}}
 function join(){
  const head=bar();if(!head||head.querySelector('.pd-back'))return;
  const start=head.querySelector('.top-start')||head.firstElementChild,end=head.querySelector('.top-end')||head.lastElementChild;if(!start||!end)return;
  const caption=head.querySelector('.top-caption'),home=document.getElementById('homeBtn'),contents=head.querySelector('[data-open=contents]');
  start.prepend(make('pd-rail','Show sidebar',icon(ICON.rail),()=>desk.rail()),make('pd-back','Back to Bookshelf',icon(ICON.back)+'<span>Bookshelf</span>',()=>desk.exit()));
  // Contents and the book's name sit with Bookshelf, so the middle is free for Learn, Revise and Recall.
  if(contents)start.append(contents);
  if(caption){start.append(caption);book=caption.querySelector('strong')?.textContent||'';place=caption.querySelector('small')?.textContent||'';}
  const modes=document.createElement('div');modes.className='pd-modes';modes.setAttribute('role','group');modes.setAttribute('aria-label','Learning mode');
  for(const name of MODES){const b=document.createElement('button');b.type='button';b.dataset.pdMode=name.toLowerCase();b.textContent=name;b.addEventListener('click',()=>setMode(b.dataset.pdMode));modes.append(b);}
  start.after(modes);
  if(!head.querySelector('[data-open=search]')&&$('#searchInput'))end.prepend(make('pd-search','Search this book (Ctrl+K)',icon(ICON.search),()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true}))));
  const split=document.createElement('span');split.className='pd-split';
  end.append(split,make('pd-tools','Dictionary and sticky notes',icon(ICON.tools),()=>{desk.tools();sync();}),make('pd-focus','Focus mode',icon(ICON.focus),()=>{desk.focus();sync();}));
  const more=make('pd-more','Reader menu','Menu',()=>{
   const modal=document.createElement('dialog');modal.className='pd-options';modal.setAttribute('aria-label','Reader menu');
   function option(text,go){
    const b=document.createElement('button');b.textContent=text;
    b.onclick=()=>{modal.close();go();};modal.append(b);
   }
   for(const [selector,label] of WORDS.slice(2)){
    const b=head.querySelector(selector);
    if(b&&!b.disabled)option(label==='Save'?'Bookmark':label,()=>b.click());
   }
   option('Close',()=>more.focus());
   document.body.append(modal);modal.onclose=()=>modal.remove();modal.showModal();
  });
  end.append(more);
  for(const b of head.querySelectorAll('button:not([title])'))if(b.id!=='bookmarkBtn'&&b.id!=='toggleContents')b.title=b.textContent.trim();
  if(caption&&home){caption.title='Book overview';caption.addEventListener('click',()=>document.getElementById('homeBtn')?.click());}
  sync();
 }
 // --- Reading page ---------------------------------------------------------
 // One layout for every book. Nothing here rewrites the notes or what the reader saved:
 // each new control presses the book's own, and those keep doing the work.
 const $=q=>document.querySelector(q),$$=q=>[...document.querySelectorAll(q)],MODES=['Learn','Revise','Recall'];
 const view=$('#viewport'),wide=matchMedia('(min-width:900px)');
 let book='',place='',part='',own='learn',spots={},spied=null,passed=null;
 const native=()=>$$('#coreyModes button,#learningModes button,.modebar [data-mode]');
 const nameOf=b=>b.dataset.coreyMode||b.dataset.mode;
 const reading=()=>!!$('.reader-title,.reader>.modebar');
 // Two books have notes, key points and questions but no modes; there the page is filtered here.
 const filtered=()=>!native().length&&!!$('.classroom-topic')&&!!$('.self-check-item');
 const mode=()=>native().length?nameOf(native().find(b=>b.getAttribute('aria-pressed')==='true')||native()[0]):own;
 // The page of notes labels its controls in words, like the edge of a proof sheet.
 const WORDS=[['[data-open=contents],#toggleContents','Contents'],['[data-open=search],.pd-search','Search'],['#bookmarkBtn','Save'],['[data-open=notes],#notesBtn','Notes'],['#settingsBtn','Text'],['#pdfBtn','PDF'],['.pd-tools','Tools'],['.pd-focus','Focus']];
 function words(){const head=bar();if(head)for(const [q,word] of WORDS)for(const b of head.querySelectorAll(q)){const say=b.dataset.says||word;if(b.dataset.word!==say)b.dataset.word=say;}}
 function setMode(next){
  const now=mode();if(next===now)return;
  spots[now]=scrollY;
  if(filtered()){own=next;const recap=$('.pd-revision');if(recap)recap.open=next==='revise';}else native().find(b=>nameOf(b)===next)?.click();
  dress();scrollTo({top:spots[next]||0,behavior:'instant'});
 }
 function cardActions(){
  const items=$$('#viewport .self-check-item,#viewport details.q');
  if(!items.length||items[0].querySelector('.pd-add'))return;
  const part=typeof currentPart==='undefined'?current:currentPart;
  if(!part)return;
  const book=root.dataset.book;
  function cards(p){
   const checks=p.selfCheck||p.recall||[],notes=p.classroomNotes||[];
   return checks.map((q,i)=>{
    const linked=notes.find(t=>t.headingId===q.topicId||t.recall?.question===q.question);
    const note=linked||(notes.length===checks.length?notes[i]:notes.length===1?notes[0]:null);
    // A module-wide question has no single heading. Link to that exact question.
    const topic=note?.headingId||'question-'+i;
    const source=parent.PsychDeskTopics.href(book,p.id,topic);
    return {question:q.question,answer:q.answer,source,questionKey:book+'/'+p.id+'/'+i};
   });
  }
  const rows=cards(part);
  function add(button,records){
   const core=parent.PsychDeskCore;
   let count=0;
   if(!core.commitChange(data=>{
    const known=new Set(data.cards.map(c=>c.questionKey));
    const pairs=new Set(data.cards.map(c=>JSON.stringify([c.question,c.answer])));
    for(const row of records){
     const pair=JSON.stringify([row.question,row.answer]);
     if(!row.question||!row.answer||known.has(row.questionKey)||pairs.has(pair))continue;
     data.cards.push({...row,id:core.id(),subjectId:'',due:core.today(),interval:0,reps:0});
     known.add(row.questionKey);pairs.add(pair);count++;
    }
   }))return;
   button.textContent=count?'Added '+count+' to My cards':'Already in My cards';
  }
  function control(label,records){
   const b=document.createElement('button');b.type='button';b.className='pd-add';b.textContent=label;
   b.onclick=()=>add(b,records);return b;
  }
  items.forEach((item,i)=>{
   item.id='question-'+i;
   if(rows[i])item.append(control('Add to My cards',[rows[i]]));
  });
  items.at(-1).after(control("Add this chapter’s questions",PARTS.filter(p=>p.chapterId===part.chapterId).flatMap(cards)));
 }
 function dress(){
  join();words();
  const start=$("#continueBtn");
  if(start){
   const begun=!!(state.readAt||state.done.length||state.resume?.percent||Object.values(state.positions).some(v=>v>0));
   start.textContent=begun?"Continue":"Start";
   const hint=$(".featured .note-hint");if(hint)hint.hidden=!begun;
  }
  const on=reading(),key=location.hash,has=on&&(native().length>0||filtered());
  desk.reading?.(on&&wide.matches);
  if(key!==part){part=key;own='learn';spots={};shelf(false);}
  root.classList.toggle('pd-reading',on);root.classList.toggle('pd-learn',!has||mode()==='learn');
  if(on&&filtered())root.dataset.pdMode=own;else delete root.dataset.pdMode;
  for(const b of $$('.pd-modes button')){b.disabled=!has;b.setAttribute('aria-pressed',String(has&&b.dataset.pdMode===mode()));}
  const bar=$('.pd-modes');if(bar)bar.hidden=!has;
  if(on){page();cardActions();}
  contents();footer();passed=null;spied=null;track();
  dispatchEvent(new Event('psychdesk:page'));
 }
 function page(){
  const row=$('.reader-meta-row,.reader>.meta'),title=$('.reader-title,.reader>h1');
  if(!row||row.classList.contains('pd-dressed'))return;row.classList.add('pd-dressed');
  const chapter=$('.reader-subtitle');
  if(chapter)chapter.hidden=chapter.textContent.trim()===title.textContent.trim();
  const pages=$('.source-pill');if(pages)pages.textContent=pages.textContent.replace(/ · Study notes$/,'');
  const source=$('.reader>h1+.meta');if(source){row.append(...source.childNodes);source.remove();}
  // The small note at the foot of the opening. In DSM-5 it is the caution that closes the page.
  const caution=$$('.reader>.notice').pop();if(caution&&$('.reader article')){caution.classList.add('pd-note');row.parentElement.querySelector('h1').after(caution);}
  for(const p of $$('.classroom-topic-body>p,.reader-opening>p,.reader article>p:not(.subtle)')){const n=p.textContent.length;p.dataset.size=n>700?'s':n>380?'m':'l';}
  const gallery=$('.module-diagrams'),notes=$('.classroom-module');
  if(!notes)return;
  if(gallery){
   notes.after(gallery); // Each diagram is already beside its topic; the set follows the notes.
   const n=gallery.querySelectorAll('figure').length,b=make('pd-act','Go to all '+n+' diagrams','Diagrams · '+n,()=>{gallery.open=true;gallery.scrollIntoView({block:'start',behavior:'instant'});});row.append(b);
  }
  const topics=()=>$$('.classroom-topic'),fold=make('pd-act pd-fold','Collapse all topics','Collapse all',()=>{const open=topics().some(t=>t.open);$(open?'#collapseClassroom':'#expandClassroom')?.click();const label=open?'Expand all':'Collapse all';fold.textContent=label;fold.title=label+' topics';fold.setAttribute('aria-label',label+' topics');});
  row.append(fold);
  // Psychopathology keeps its revision list at the end of the page. Revise opens it on its own.
  const recap=$$('.module-recap').find(d=>/^\s*REVISE/.test(d.textContent));if(recap){recap.classList.add('pd-revision');recap.closest('.reader-copy')?.classList.add('has-revision');}
 }
 function contents(){
  for(const chapter of $$('.study-chapter')){
   const only=chapter.querySelectorAll('.study-module');if(only.length!==1||chapter.classList.contains('pd-single'))continue;
   chapter.classList.add('pd-single');only[0].open=true; // One module per chapter needs no level of its own.
   const open=chapter.querySelector('.study-module-open');if(open)open.textContent='Start of chapter';
  }
  const toggle=opener();
  if(toggle){toggle.title='Contents';toggle.setAttribute('aria-label','Contents');toggle.setAttribute('aria-expanded',String(root.classList.contains('pd-contents')));}
 }
 // Contents lies over the page and leaves with a choice, Escape or a press beside it.
 const opener=()=>$('.top-start [data-open=contents],#toggleContents'),list=()=>$('#studySidebar,#sidebar');
 function shelf(open,back){
  if(root.classList.contains('pd-contents')===open)return;
  root.classList.toggle('pd-contents',open);contents();
  if(open){spied=null;track();(list().querySelector('[aria-current=true]')||list().querySelector('summary'))?.focus({preventScroll:true});}
  else if(back)opener()?.focus({preventScroll:true});
 }
 function footer(){
  const controls=$('#footerbar .foot-controls'),done=$('#markReadBtn');
  if(controls&&done&&!controls.querySelector('.pd-mark')){
   const yes=done.getAttribute('aria-pressed')==='true',b=document.createElement('button');b.type='button';b.className='pd-mark';b.disabled=done.disabled;b.setAttribute('aria-pressed',String(yes));b.textContent=yes?'✓ Studied':'Mark as studied';b.addEventListener('click',()=>$('#markReadBtn')?.click());
   controls.insertBefore(b,$('#nextBtn'));
  }
  const foot=$('#footer');if(!foot)return;
  if(!foot.querySelector('.pd-spot')){const spot=document.createElement('span');spot.className='pd-spot';foot.prepend(spot);const line=document.createElement('div');line.className='progress-track';line.innerHTML='<span></span>';foot.prepend(line);}
  const search=$('#searchInput'),list=$$('#toc .topic');
  if(search&&!search.value&&list.length){const at=list.findIndex(b=>b.getAttribute('aria-current')==='true');foot.querySelector('.pd-spot').textContent=at<0?'':'Chapter '+(at+1)+'/'+list.length;}
 }
 // The title moves into the header once it has scrolled away, and the contents follow the reader.
 function track(){
  const caption=$('.top-caption'),strong=caption?.querySelector('strong'),small=caption?.querySelector('small');if(!strong||!small)return;
  const title=$('.reader-title,.reader>h1'),on=reading(),gone=on&&title.getBoundingClientRect().bottom<64;
  if(gone!==passed){passed=gone;root.classList.toggle('pd-passed',gone);
   const chapter=$('.reader-subtitle'),section=$('.reader>.meta .kicker');
   strong.textContent=gone?title.textContent.trim():book;
   small.textContent=gone&&chapter&&!chapter.hidden?chapter.textContent.trim():on&&section?section.textContent.trim():place;
  }
  const line=$('#footer .progress-track span');if(line){const max=root.scrollHeight-innerHeight;line.style.width=(max>0?Math.min(100,scrollY/max*100):100)+'%';}
  const topics=$$('.classroom-topic');if(!topics.length)return;
  let now=null;if(topics[0].offsetParent)for(const t of topics){if(t.getBoundingClientRect().top>140)break;now=t;}
  const id=now?now.id.replace('classroom-topic-',''):'';if(id===spied)return;spied=id;
  for(const b of $$('.study-topic[aria-current]'))b.removeAttribute('aria-current');
  // Before the first topic, and in Revise and Recall, no single topic is current.
  const row=id&&$('.study-topic[data-study-topic="'+CSS.escape(id)+'"]');if(!row)return;
  row.setAttribute('aria-current','true');
  const side=$('.study-chapter-list'),r=row.getBoundingClientRect(),l=side.getBoundingClientRect();
  if(l.height&&(r.top<l.top+40||r.bottom>l.bottom-40))side.scrollTop+=r.top-l.top-l.height/3;
 }
 let due=0;const soon=()=>{due||=requestAnimationFrame(()=>{due=0;track();});};
 addEventListener('scroll',soon,{passive:true});addEventListener('resize',soon);
 const shade=document.createElement('div');shade.className='pd-shade';shade.addEventListener('click',()=>shelf(false,true));document.body.append(shade);
 document.addEventListener('click',event=>{
  if(!wide.matches||!reading())return;
  if(event.target.closest?.('.top-start [data-open=contents],#toggleContents')){event.stopPropagation();shelf(!root.classList.contains('pd-contents'),true);}
  else if(event.target.closest?.('.study-topic,.study-module-open,#toc .topic'))setTimeout(()=>shelf(false));
 },true);
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&root.classList.contains('pd-contents')&&!$('dialog[open]')){event.preventDefault();shelf(false,true);}
  // DSM-5 searches inside its contents, so the two open together.
  else if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'&&$('#sidebar')&&wide.matches&&reading())shelf(true);
 },true);
 wide.addEventListener('change',()=>{shelf(false);dress();});
 // The page has a typeface of its own, so the reader's first font choice is named after it.
 new MutationObserver(()=>{const o=$('dialog[open] #fontChoice option[value=Georgia]');if(o&&o.textContent!=='Instrument Sans'&&reading()&&wide.matches)o.textContent='Instrument Sans';}).observe(document.body,{subtree:true,childList:true});
 // DSM-5 highlights from a button; it appears when there is something to highlight.
 if($('#footer'))document.addEventListener('selectionchange',()=>{const s=getSelection(),node=s.rangeCount&&!s.isCollapsed&&s.toString().trim()?s.anchorNode?.parentElement:null;root.classList.toggle('pd-selecting',!!node?.closest('p[data-para]'));});
 dress();
 function selectionActions(){
  let menu=$('#selectionMenu'),draft='';
  const dsm=!menu;
  if(dsm){
   menu=document.createElement('div');menu.className='selection-menu';menu.id='selectionMenu';menu.hidden=true;document.body.append(menu);
  }
  function action(label,run){
   const b=document.createElement('button');b.type='button';b.textContent=label;
   b.onmousedown=e=>e.preventDefault();
   b.onclick=()=>{
    const quote=dsm?draft:selectionDraft?.quote;
    if(!quote)return;
    run(quote);menu.hidden=true;getSelection().removeAllRanges();
   };
   menu.append(b);
  }
  if(dsm){
   action('Highlight',()=>highlight());
   action('Quote to notes',quote=>{
    const id=current.id;
    state.notes[id]=[state.notes[id],'“'+quote+'”'].filter(Boolean).join('\n\n');
    save();notes();
   });
  }
  action('Look up',quote=>desk.lookup(quote));
  action('Make a card',quote=>parent.PsychDeskCore.cardForm({id:'',question:'',answer:quote,subjectId:''}));
  document.addEventListener('selectionchange',()=>{
   const s=getSelection();
   if(menu.contains(document.activeElement)&&s.isCollapsed)return;
   if(!dsm){inspectSelection();return;}
   const para=s.anchorNode?.parentElement?.closest('p[data-para]');
   draft=para&&para.contains(s.focusNode)?s.toString().trim():'';
   menu.hidden=!draft;
  });
  menu.addEventListener('mousedown',e=>e.preventDefault());
 }
 selectionActions();
 const watch=new MutationObserver(dress);for(const node of [bar(),view,$('#footerbar'),$('#studySidebar'),$('#toc')])if(node)watch.observe(node,{childList:true});
 addEventListener('psychdesk:reader-sync',sync);
 addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&!event.altKey&&!event.shiftKey&&event.key==='\\'){event.preventDefault();desk.rail();}});
 desk.ready();
})();

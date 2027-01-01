/* PsychDesk interaction motion adapter. Playback is owned by motion-runtime.js. */
(()=>{
 'use strict';
 const preference=matchMedia('(prefers-reduced-motion: reduce)');
 const engine=window.PsychDeskMotionEngine;
 const fallbackTiming={navigation:365,dialog:340,exit:185,reveal:310,feedback:170};
 // CSS tokens are the single source of truth; a fallback also supports old cached stylesheets.
 function duration(name){
  const raw=getComputedStyle(document.documentElement).getPropertyValue('--motion-'+name).trim();
  const match=/^(\d+(?:\.\d+)?)(ms|s)$/.exec(raw);
  return match?Math.round(Number(match[1])*(match[2]==='s'?1000:1)):fallbackTiming[name];
 }
 const active=engine?.animations||new Map(),positions=new Map(),seen=new Map(),completed=new Map(),exits=new Set();
 const order=['today','concepts','university','psychology','planner','connections','notes','ink','stickies','cards','focus','materials','research','dictionary','timeline','tools','insights','search','reader','voice','board','mindmap'];
 const direct='input,textarea,select,[contenteditable],.ink-paper,.ink-editor,.ink-toolbar,.board-card,.mind-node,.reader-pages,canvas';
 let lastTab=null,pending=null,observer=null,dialog=null,drag=null,homeActive=false;
 // Sample a critically damped spring once. Browser animation scheduling follows the display.
 const spring=Array.from({length:33},(_,i)=>{
  const t=i/32,x=8*t,end=1-9*Math.exp(-8);
  return {offset:t,progress:(1-(1+x)*Math.exp(-x))/end};
 });
 function stop(el){engine?.stop(el);}
 function cancel(scope){engine?.cancel(scope);}
 function play(el,frames,ms){return engine?.play(el,frames,{duration:ms})||null;}
 function settle(el,axis,start,ms){
  const a=play(el,spring.map(({offset,progress})=>({offset,transform:`translate${axis}(${start*(1-progress)}px)`})),ms);
  if(a)try{a.effect?.updateTiming({easing:'linear'});}catch{}return a;
 }
 // A page enters from the side it lives on, but arrives already fading in: no bare gap
 // beside it and nothing sliding out from under the sidebar.
 function enter(el,axis,start,ms){
  const full=el.querySelector('.clab');
  const a=play(el,spring.map(({offset,progress})=>({offset,opacity:Math.min(1,offset*2.2),transform:full?'none':`translate${axis}(${start*(1-progress)}px)`})),ms);
  if(a)try{a.effect?.updateTiming({easing:'linear'});}catch{}return a;
 }
 function offset(el,axis){try{return new DOMMatrixReadOnly(getComputedStyle(el).transform)[axis==='X'?'m41':'m42'];}catch{return 0;}}
 function disconnect(){observer?.disconnect();observer=null;}
 let painted=false; // index.html already shows this page: it is not hidden in order to be revealed again.
 function beforeRender(root){
  if(root.querySelector?.('[data-first-paint] h1'))painted=true;
  releaseScene?.();disconnect();for(const el of [...active.keys()])if(el!==root&&root.contains(el))stop(el);}
 function navigate(from,to){if(from===to)return;positions.set(from,scrollY);const source=order.indexOf(from),destination=order.indexOf(to);pending={direction:source>=0&&destination>=0&&destination<source?-1:1};}
 function observeSections(root,tab){
  disconnect();if(presentation.has(tab)&&cinematic())return; // These pages follow the scroll instead.
  if(!engine?.isEnabled()||['ink','board','mindmap','reader'].includes(tab)||!window.IntersectionObserver)return;
  if(!seen.has(tab))seen.set(tab,new Set());const visited=seen.get(tab);
  // Observe top-level sections only: never stack child entrances or hide unread content.
  observer=new IntersectionObserver(entries=>{
   for(const entry of entries){if(!entry.isIntersecting)continue;observer?.unobserve(entry.target);
    const key=entry.target.dataset.motionKey;if(visited.has(key))continue;visited.add(key);
    if(!active.has(root))settle(entry.target,'Y',20,duration('reveal'));
   }
  },{threshold:.06});
  // The home page is wrapped in a single container: observe its actual study
  // cards instead of silently skipping them as the old top-level selector did.
  const surfaces=tab==='today'&&root.querySelector('.garden-home')
   ?[...root.querySelectorAll('.garden-notebook,.studio-discovery,.garden-bloom-line,.garden-tool-drawer')]
   :[...root.children];
  surfaces.forEach((el,i)=>{
   if(!el.matches('section,.card,.subject-grid,.summary-grid,.study-panel,.psy-layout,.ref-library,.study-tools-grid,.garden-bloom-line,.garden-tool-drawer'))return;
   const key=tab+':'+i+':'+el.className;el.dataset.motionKey=key;
   if(el.getBoundingClientRect().top<innerHeight)visited.add(key);
   else if(!visited.has(key))observer.observe(el);
  });
 }
 function greetHome(root){
  if(engine?.getMode()!=='gentle'||document.body.classList.contains('psychdesk-quiet'))return;
  // One-time choreography when Home actually enters, never on every save.
  // These are decorative surfaces, not editors or buttons taking input.
  const heading=root.querySelector('.garden-heading');
  const artwork=root.querySelector('.garden-art-wrap');
  const caption=root.querySelector('.garden-scene-footer');
  if(heading)play(heading,[
   {opacity:.62,transform:'translateY(13px)'},
   {opacity:1,transform:'translateY(0)'}
  ],470);
  if(artwork)play(artwork,[
   {opacity:.68,transform:'translateY(16px) scale(.965)'},
   {opacity:1,transform:'translateY(0) scale(1)'}
  ],640);
  if(caption)play(caption,[{opacity:.5},{opacity:1}],620);
 }
 // Bookshelf, Library and notes are the presentation surfaces. Reading, forms,
 // dialogs, the timer and account screens never subscribe to any of this.
 const presentation=new Set(['today','materials','books','files','stickies','notes']);
 const cinematic=()=>Boolean(engine?.isEnabled())&&engine.getMode()==='gentle'&&
  !document.body.classList.contains('psychdesk-quiet')&&!document.body.classList.contains('psychworld-open');
 const clamp=value=>Math.max(0,Math.min(1,value));

 // Headline reveal: letters, then the sentence, then the button and first books.
 // The text is complete before this runs, so nothing depends on it. The original
 // nodes return when the letters land, which restores native kerning and selection.
 const introduced=new Map(),INTRO=1200;
 // A neutral element name keeps existing "h1 span" styling off the letters.
 function splitTitle(title){
  const original=[...title.childNodes],label=title.textContent.trim(),range=document.createRange();
  const natural=[],letters=[];
  for(const node of original){
   if(node.nodeType!==3)continue;
   for(let i=0;i<node.data.length;i++){range.setStart(node,i);range.setEnd(node,i+1);natural.push(range.getBoundingClientRect().left);}
  }
  const visual=document.createElement('reveal-text');visual.setAttribute('aria-hidden','true');
  const all=[];
  for(const node of original){
   if(node.nodeType!==3){const copy=node.cloneNode(true);copy.classList.add('reveal-letter');letters.push(copy);visual.append(copy);continue;}
   for(const part of node.data.split(/(\s+)/)){
    if(!part)continue;
    if(!part.trim()){visual.append(part);for(const _ of part)all.push(null);continue;}
    const word=document.createElement('reveal-text');word.className='reveal-word';
    for(const char of part){const letter=document.createElement('reveal-text');letter.className='reveal-letter';letter.textContent=char;word.append(letter);letters.push(letter);all.push(letter);}
    visual.append(word);
   }
  }
  title.replaceChildren(visual);title.setAttribute('aria-label',label);
  // Inline-block letters lose kerning. Read every position once, then correct them.
  const drawn=all.map(letter=>letter?.getBoundingClientRect().left);
  all.forEach((letter,i)=>{
   if(!letter||!all[i+1])return;
   const gap=(natural[i+1]-natural[i])-(drawn[i+1]-drawn[i]);
   if(Math.abs(gap)>.01&&Math.abs(gap)<12)letter.style.marginRight=gap+'px';
  });
  return {letters,restore(){
   if(!title.contains(visual))return;
   title.replaceChildren(...original);title.removeAttribute('aria-label');
  }};
 }
 function introduce(root,tab){
  if(!presentation.has(tab)||!cinematic()||root.querySelector('.bk-reader'))return false;
  const key=tab==='books'?'materials':tab,title=root.querySelector('h1');
  if(!title)return false;
  if(!introduced.has(key))introduced.set(key,painted&&key==='today'?-INTRO:performance.now());
  // A data refresh can replace the page mid-reveal. Continue from the same moment.
  const elapsed=performance.now()-introduced.get(key);
  if(elapsed>=INTRO)return false;
  const rise=(el,delay,ms,distance)=>el&&engine.play(el,[
   {opacity:0,translate:'0 '+distance+'px'},{opacity:1,translate:'0 0'}
  ],{duration:ms,delay,elapsed});
  const {letters,restore}=splitTitle(title);
  const step=Math.min(30,360/letters.length);
  const running=letters.map((letter,i)=>engine.play(letter,[
   {opacity:0,translate:'0 .45em',filter:'blur(4px)'},{opacity:1,translate:'0 0',filter:'blur(0)'}
  ],{duration:420,delay:i*step,elapsed})).filter(Boolean);
  if(running.length)Promise.allSettled(running.map(item=>item.finished)).then(restore);else restore();
  const after=letters.length*step+90,head=title.parentElement;
  rise(head.querySelector('.eyebrow'),0,420,8);
  rise(head.querySelector('p:not(.desk-kicker)'),after,420,12);
  rise(root.querySelector('.desk-bookshelf-header .desk-add-book'),after+120,420,12);
  const first=[...root.querySelectorAll('.desk-book-item,.sticky-compose,.sticky-live,.library-toolbar')]
   .filter(el=>el.getBoundingClientRect().top<innerHeight);
  first.slice(0,8).forEach((el,i)=>rise(el,240+i*60,480,24));
  return true;
 }

 // One scroll scene per page. Positions are cached; frames only write.
 // The page is never hijacked: scrolling back runs every value in reverse.
 let releaseScene=null;
 function scrollScene(root,tab){
  if(!presentation.has(tab)||!engine||!window.ResizeObserver||root.querySelector('.bk-reader'))return;
  let enabled=false,jobs=[];
  const documentTop=el=>{let top=0;for(;el;el=el.offsetParent)top+=el.offsetTop;return top;};
  const clear=()=>{for(const job of jobs)job.clear();jobs=[];};
  function draw(){
   if(!enabled||document.hidden)return;
   const y=scrollY;
   for(const job of jobs){
    const progress=clamp((y-job.start)/job.distance);
    if(progress!==job.last){job.last=progress;job.paint(progress);}
   }
  }
  const queue=()=>{if(enabled&&!document.hidden)engine.queueScroll(draw);};
  function add(start,distance,paint,clearJob){jobs.push({start,distance:Math.max(1,distance),paint,clear:clearJob,last:-1});}
  function measure(){
   if(!enabled)return;
   const view=innerHeight,limit=Math.max(0,document.documentElement.scrollHeight-view);
   clear();
   // Everything finishes by the end of the page, however short it is.
   const span=(start,wanted)=>Math.min(wanted,Math.max(1,limit-start));
   const slide=(el,start,distance,from,to)=>add(start,span(start,distance),
    p=>{el.style.translate='0 '+(from+(to-from)*p).toFixed(2)+'px';},()=>{el.style.translate='';});

   // Far layer: the page heading leaves slower than the page.
   const header=root.querySelector('.desk-bookshelf-header,:scope>.hero');
   if(header&&limit)slide(header,0,view*.45,0,32);
   // Near layer: covers travel slightly faster than their titles.
   for(const cover of root.querySelectorAll('.desk-book-cover'))
    slide(cover,Math.max(0,documentTop(cover)-view*.6),view*.8,0,-12);

   // Content below the first screen arrives with the scroll, and is already
   // complete once its top is about 150px inside the window.
   // Movement only: a visitor may stop anywhere, so text is never left dimmed.
   const arrive=el=>{
    const start=documentTop(el)-view;
    if(start<0)return;
    if(start>=limit)return;
    add(start,span(start,view*.17),p=>{
     el.style.translate=p<1?'0 '+(24*(1-p)).toFixed(2)+'px':'';
    },()=>{el.style.translate='';});
   };
   for(const el of root.querySelectorAll('.desk-book-item,.sticky-live,.sticky-gallery-head,.sticky-wall>*,.material-card,.library-title,.library-summary,.note-card,.desk-explore-entry'))arrive(el);

   const section=root.querySelector('.desk-explore');
   if(section){
    const light=section.querySelector('.desk-explore-light'),title=section.querySelector('h2');
    const start=Math.max(0,documentTop(section)-view*.85);
    // Ink changes once, where black and white text both pass 4.5:1.
    const crossover=document.documentElement.dataset.theme==='dark'?.492:.447;
    add(start,span(start,view*.6),p=>{
     light.style.opacity=String(p);title.style.setProperty('--day',String(p));
     section.dataset.ink=p>=crossover?'day':'night';
     section.toggleAttribute('data-settled',p<.02||p>.98);
    },()=>{light.style.opacity='';title.style.removeProperty('--day');delete section.dataset.ink;section.removeAttribute('data-settled');});
   }
   draw(); // Same frame as the measurement, so a resize never flashes.
  }
  const observer=new ResizeObserver(measure);
  function refresh(){
   const next=cinematic();
   if(next===enabled){queue();return;}
   enabled=next;
   root.classList.toggle('scroll-scene',enabled);
   if(enabled){
    window.addEventListener('scroll',queue,{passive:true});
    window.addEventListener('resize',measure,{passive:true});
    observer.observe(root);measure();
   }else detach();
  }
  function detach(){
   window.removeEventListener('scroll',queue);window.removeEventListener('resize',measure);
   observer.disconnect();engine.cancelScroll(draw);clear();
  }
  document.addEventListener('psychdesk:motion-changed',refresh);
  const theme=new MutationObserver(measure);
  theme.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  releaseScene=()=>{
   document.removeEventListener('psychdesk:motion-changed',refresh);theme.disconnect();
   enabled=false;detach();root.classList.remove('scroll-scene');releaseScene=null;
  };
  refresh();
 }

 // Show where a saved sticky landed. Existing notes never replay.
 let wall=null;
 function landNotes(root,tab){
  if(tab!=='stickies'){wall=null;return;}
  const cards=[...root.querySelectorAll('.sticky-wall [data-sticky=pin][data-id]')],before=wall;
  wall=new Set(cards.map(button=>button.dataset.id));
  if(!before||!cinematic())return;
  for(const button of cards)if(!before.has(button.dataset.id))
   engine.play(button.closest('.sticky-paper'),[{opacity:0,translate:'0 -16px'},{opacity:1,translate:'0 0'}],{duration:duration('reveal')});
 }
 function render(root,tab){
  for(const el of [...active.keys()])if(!el.isConnected)stop(el);
  if(pending){
   // On Back the browser then puts its own place, which is out of date for a page left right after
   // scrolling. So the place is set again before the next frame is drawn.
   const top=positions.get(tab)||0,place=()=>window.scrollTo({top,behavior:'instant'});
   place();if(lastTab!==null)requestAnimationFrame(()=>{if(lastTab===tab)place();});
  }
  const initial=lastTab===null;
  const changed=lastTab!==tab;
  if(changed){
   const start=active.has(root)?offset(root,'X'):(pending?.direction||1)*(innerWidth<650?16:24);
   stop(root);
   // Drawing and canvas workspaces are immediately stable on entry.
   if(!(initial&&painted)&&!introduce(root,tab)&&!['ink','board','mindmap','reader'].includes(tab))enter(root,initial?'Y':'X',initial?24:start,duration('navigation'));
  }else introduce(root,tab);
  root.dataset.motionDirection=pending?.direction===-1?'backward':'forward';pending=null;
  const homeNow=tab==='today'&&Boolean(root.querySelector('.garden-home'));
  if(homeNow&&(changed||!homeActive))greetHome(root);
  homeActive=homeNow;
  for(const el of root.querySelectorAll('.check-btn[data-id]')){
   const key=el.dataset.id,done=el.classList.contains('done');
   if(lastTab===tab&&completed.has(key)&&completed.get(key)!==done)play(el,[{opacity:.6},{opacity:1}],duration('feedback'));
   completed.set(key,done);
  }
  lastTab=tab;observeSections(root,tab);scrollScene(root,tab);landNotes(root,tab);
 }
 function resetDrag(){
  if(!drag)return;const d=drag;drag=null;d.el.style.removeProperty('transform');
  try{d.handle.releasePointerCapture(d.id);}catch{}
 }
 function closed(){
  resetDrag();
  if(dialog){const current=getComputedStyle(dialog).transform;cancel(dialog);if(current!=='none')dialog.style.transform=current;}
  dialog=null;
 }
 function opened(el){
  closed();for(const overlay of [...exits]){cancel(overlay);overlay.remove();exits.delete(overlay);}dialog=el;if(!el)return;
  const header=el.querySelector('.modal-header');
  if(header&&!header.querySelector('.motion-sheet-handle')){
   const handle=document.createElement('span');handle.className='motion-sheet-handle';handle.setAttribute('aria-hidden','true');header.prepend(handle);
  }
  settle(el,'Y',innerWidth<650?64:44,duration('dialog'));
 }
 function dismiss(overlay){
  if(!overlay||!engine?.isEnabled())return;
  const surface=overlay.querySelector('.modal');if(!surface)return;
  const y=Math.max(0,new DOMMatrixReadOnly(getComputedStyle(surface).transform).m42);
  // Move the actual outgoing DOM only after the existing editor has flushed its draft.
  // It is inert, has no IDs, and cannot trap focus or intercept input during its short exit.
  overlay.classList.add('motion-dismiss-layer');overlay.setAttribute('inert','');overlay.setAttribute('aria-hidden','true');
  overlay.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
  // The wrapper stands in for #modalRoot, so the dialog keeps its styling to the last frame.
  const shell=document.createElement('div');shell.className='modal-exit';shell.append(overlay);
  document.body.append(shell);exits.add(shell);
  const remove=()=>{cancel(shell);shell.remove();exits.delete(shell);};
  const slide=play(surface,[{transform:'translateY('+y+'px)'},{transform:'translateY('+(y+24)+'px)'}],duration('exit'));
  play(overlay,[{opacity:1},{opacity:0}],duration('exit'));
  if(slide){slide.addEventListener('finish',remove,{once:true});slide.addEventListener('cancel',remove,{once:true});}else remove();
 }
 document.addEventListener('pointerdown',e=>{
  const handle=e.target.closest?.('.motion-sheet-handle');
  if(!handle){
   // Direct manipulation begins on a settled surface, including a stylus used during navigation.
   if(e.pointerType==='pen'||e.target.closest?.('input,textarea,select,[contenteditable=true],'+direct)){
    stop(document.querySelector('#main'));if(dialog)stop(dialog);
   }
   return;
  }
  if(e.pointerType==='pen'||!e.isPrimary||e.button!==0||!engine?.isEnabled()||innerWidth>649)return;
  const el=handle.closest('.modal');if(!el)return;
  const offset=Math.max(0,new DOMMatrixReadOnly(getComputedStyle(el).transform).m42);stop(el);e.preventDefault();
  drag={el,handle,id:e.pointerId,startY:e.clientY,offset,dy:offset,lastY:e.clientY,time:performance.now(),velocity:0};
  el.style.transform='translateY('+offset+'px)';handle.setPointerCapture(e.pointerId);
 });
 document.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;const now=performance.now();
  drag.velocity=(e.clientY-drag.lastY)/Math.max(1,now-drag.time);drag.time=now;drag.lastY=e.clientY;
  drag.dy=Math.max(0,drag.offset+e.clientY-drag.startY);drag.el.style.transform='translateY('+drag.dy+'px)';
 });
 function endDrag(e){
  if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;
  try{d.handle.releasePointerCapture(d.id);}catch{}
  const travel=d.dy-d.offset,velocity=performance.now()-d.time<100?d.velocity:0;
  const shouldDismiss=e.type==='pointerup'&&travel>20&&(d.dy>100||(d.dy>40&&velocity>.7));
  if(shouldDismiss){window.PsychDeskCore.closeModal();d.el.style.removeProperty('transform');}
  else{settle(d.el,'Y',d.dy,duration('dialog'));d.el.style.removeProperty('transform');}
 }
 document.addEventListener('pointerup',endDrag);document.addEventListener('pointercancel',endDrag);
 document.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId)endDrag({pointerId:e.pointerId,type:'pointercancel'});});
 function quiet(){
  disconnect();resetDrag();for(const overlay of [...exits]){cancel(overlay);overlay.remove();exits.delete(overlay);}cancel();
 }
 document.addEventListener('psychdesk:motion-changed',()=>{if(!engine?.isEnabled())quiet();else{const root=document.querySelector('#main');if(root)observeSections(root,lastTab);}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)quiet();});
 window.addEventListener('pagehide',quiet);
 window.addEventListener('pageshow',()=>{const root=document.querySelector('#main');if(root)observeSections(root,lastTab);});
 // Keyboard editing settles movement as soon as input begins.
 document.addEventListener('keydown',e=>{if(e.target.closest?.(direct)){stop(document.querySelector('#main'));if(dialog)stop(dialog);}});
 window.PsychDeskMotion={beforeRender,navigate,render,opened,closed,dismiss,cancel};
})();

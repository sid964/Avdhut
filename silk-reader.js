/* Silk Editorial Motion for the PsychDesk study-notes companions.
   GSAP and SplitText draw the type; IntersectionObserver decides when. Observers
   are used instead of ScrollTrigger because its refresh rewrites the scroll
   position, which would cancel touch momentum and the readers' topic jumps.

   Rules: text is complete before any effect, each passage plays once, original
   markup returns when it lands, and any sign of reading, selecting, searching or
   fast scrolling finishes everything at once. */
(() => {
 'use strict';
 const root=document.documentElement,viewport=document.getElementById('viewport');
 if(!viewport||window.PsychDeskSilk)return;
 const media=matchMedia('(prefers-reduced-motion: reduce)');
 // The app's existing motion setting applies here too: Gentle, Only interactions, Off.
 const mode=()=>{try{return localStorage.getItem('psychdesk-motion-mode-v1')||'gentle';}catch{return 'gentle';}};
 const allowed=()=>!media.matches&&mode()==='gentle'&&!document.hidden;
 const raw=name=>getComputedStyle(root).getPropertyValue('--'+name).trim();
 const token=name=>parseFloat(raw(name));
 const base=new URL('./',document.currentScript?.src||location.href);
 let ready=null,kit=false,ease='power3.out'; // kit: gsap is there before SplitText, so its presence alone proves nothing.
 function engine(){
  const load=src=>new Promise((done,fail)=>{const node=document.createElement('script');node.src=new URL(src,base);node.onload=done;node.onerror=fail;document.head.append(node);});
  return ready||=load('vendor/gsap/gsap.min.js?v=3.15.1')
   .then(()=>Promise.all([load('vendor/gsap/SplitText.min.js?v=3.15.1'),load('vendor/gsap/CustomEase.min.js?v=3.15.1')]))
   .then(()=>{gsap.registerPlugin(SplitText,CustomEase);ease=CustomEase.create('silk',raw('silk-ease').replace(/"/g,''));kit=true;});
 }

 const TITLES='.reader-title,.reader>h1,.library-heading h1,.library>h1';
 const HEADINGS='.classroom-topic>summary>span:nth-child(2),.reader-copy h2,.reader-copy h3,.reader article h2,.reader article h3,.self-check h2,.deep-topic>summary>.topic-label';
 const INTROS='.reader-subtitle,.reader-opening>p';
 // Key notes (.kn) are left out: they are there to be looked up, so they stand still.
 const TEXT='.reader-copy p,.reader article p,.classroom-topic-body li,.self-check>p,.glossary-entries>div';
 const RULES='.classroom-topic,.self-check,.reader-outro';
 const TERMS='.classroom-topic-body strong,.glossary-entries strong';
 const INLINE=/^(STRONG|B|EM|I|SUP|SUB|BR)$/;

 const running=new Set(),done=new WeakSet();
 const near=new IntersectionObserver(prepare,{rootMargin:'0px 0px 140px 0px'});
 const seen=new IntersectionObserver(arrive,{rootMargin:'0px 0px -8% 0px'});
 const armed=new Map();

 // A piece of type in motion. finish() is always safe and always complete.
 function piece(el,build){
  let timeline,split,ended=false;
  const item={el,play(delay=0){item.live=true;running.add(item);timeline?.delay(delay).restart(true);},
   finish(){
    if(ended)return;ended=true;
    timeline?.kill();split?.revert();
    gsap.set(el,{clearProps:'opacity,transform,filter,willChange'});
    el.style.removeProperty('--rule');
    running.delete(item);armed.delete(el);done.add(el);
   }};
  const made=build(()=>item.finish(),value=>{split=value;});
  timeline=made;timeline?.pause(0);
  return item;
 }
 function soft(el){ // Focus gently: headings, and anything that must not be split.
  const heading=el.matches(HEADINGS);
  return piece(el,end=>gsap.fromTo(el,
   {opacity:0,y:token('silk-heading-rise'),filter:heading?'blur('+token('silk-heading-blur')+'px)':'none'},
   {opacity:1,y:0,filter:heading?'blur(0px)':'none',duration:token('silk-heading-duration'),ease,immediateRender:true,onComplete:end}));
 }
 function title(el){ // Words rise out of an invisible fold.
  return piece(el,(end,own)=>{
   const split=SplitText.create(el,{type:'words',mask:'words',wordsClass:'silk-word',aria:'auto'});own(split);
   const count=split.words.length,length=token('silk-title-duration');
   const each=Math.min(token('silk-title-stagger'),Math.max(.02,(token('silk-title-cap')-length)/Math.max(1,count-1)));
   return gsap.fromTo(split.words,{yPercent:118,opacity:0},{yPercent:0,opacity:1,duration:length,stagger:each,ease,onComplete:end});
  });
 }
 function cascade(el){ // Short openings only.
  if(!simple(el)||el.textContent.trim().split(/\s+/).length>70)return lines(el);
  return piece(el,(end,own)=>{
   const split=SplitText.create(el,{type:'words',wordsClass:'silk-cascade',aria:'none'});own(split);
   const each=Math.min(token('silk-word-stagger'),token('silk-word-cap')/split.words.length);
   return gsap.fromTo(split.words,{opacity:0,y:token('silk-word-rise')},{opacity:1,y:0,duration:token('silk-word-duration'),stagger:each,ease,onComplete:end});
  });
 }
 // Links, buttons, marks, figures and formulae are never cut into lines.
 const simple=el=>[...el.querySelectorAll('*')].every(node=>INLINE.test(node.tagName));
 function lines(el){
  if(!simple(el)||el.textContent.trim().length<60)return soft(el);
  const height=el.offsetHeight;let fits=true;
  const item=piece(el,(end,own)=>{
   let motion;
   const split=SplitText.create(el,{type:'lines',mask:'lines',linesClass:'silk-line',aria:'none',autoSplit:true,
    onSplit(self){
     // A width or font change re-splits; SplitText carries the progress across.
     const count=self.lines.length,each=Math.min(token('silk-line-stagger'),token('silk-line-cap')/count);
     motion=gsap.fromTo(self.lines,{y:token('silk-line-rise'),opacity:0},{y:0,opacity:1,duration:token('silk-line-duration'),stagger:each,ease,onComplete:end});
     return motion;
    }});
   own(split);fits=Math.abs(el.offsetHeight-height)<=1;
   return motion;
  });
  if(fits)return item;
  item.finish();done.delete(el); // Wrapping would shift: use the block reveal.
  return soft(el);
 }
 function rule(el){
  el.classList.add('silk-rule');
  return piece(el,end=>gsap.fromTo(el,{'--rule':0},{'--rule':1,duration:token('silk-rule-duration'),ease,onComplete:end}));
 }
 const make=el=>el.matches(TITLES)?title(el):el.matches(INTROS)?cascade(el):el.matches(HEADINGS)?soft(el):el.matches(RULES)?rule(el):lines(el);

 function bloom(el,delay=0){
  if(el.dataset.ink)return;el.dataset.ink='1';el.classList.add('silk-ink');
  const clear=()=>{if(el.tagName==='MARK'){el.classList.remove('silk-ink');el.style.removeProperty('--ink-at');}};
  gsap.fromTo(el,{'--ink-at':'0%'},{'--ink-at':'114%',duration:token('silk-ink-duration'),delay,ease:'power2.inOut',onComplete:clear,onInterrupt:clear});
 }
 const ink=(scope,delay)=>{for(const el of scope.querySelectorAll('mark,strong'))if(el.matches('mark')||el.matches(TERMS))bloom(el,delay);};

 // --- When ------------------------------------------------------------------
 let speed=0,lastY=scrollY,lastAt=performance.now();
 addEventListener('scroll',()=>{
  const now=performance.now(),gap=now-lastAt;
  if(gap>8){speed=Math.abs(scrollY-lastY)/gap;lastY=scrollY;lastAt=now;}
  if(speed>4)settle(); // Rapid scrolling reads plain text.
 },{passive:true});
 function settle(){for(const item of [...running])item.finish();for(const item of [...armed.values()])item.finish();}
 function drop(el){near.unobserve(el);seen.unobserve(el);}
 function prepare(entries){
  for(const {target:el,isIntersecting,boundingClientRect:box} of entries){
   if(done.has(el)){drop(el);continue;}
   if(!isIntersecting){
    // Turned back before arriving: put it back exactly as it was.
    const item=armed.get(el);if(item&&!item.live){item.finish();done.delete(el);}
    continue;
   }
   if(armed.has(el)||box.top<innerHeight-1||!allowed()||speed>4)continue;
   armed.set(el,make(el));
  }
 }
 function arrive(entries){
  let turn=0;
  for(const {target:el,isIntersecting,boundingClientRect:box} of entries){
   if(!isIntersecting||done.has(el))continue;
   drop(el);
   // Already part of the page the visitor is looking at, or reached from below.
   if(!armed.has(el)||!allowed()||speed>4){armed.get(el)?.finish();done.add(el);continue;}
   armed.get(el).play(Math.min(.24,turn++*.05));
   ink(el,.35);
  }
 }

 // --- Chapters --------------------------------------------------------------
 let route=null,first=true,snapshot=null,order=null;
 const article=()=>viewport.querySelector('.reader-shell,.reader,.library')||viewport.firstElementChild;
 const partOf=hash=>decodeURIComponent((/^#read=([^&]+)/.exec(hash)||[])[1]||'');
 function direction(from,to){
  order=[...new Set([...document.querySelectorAll('[data-study-part],[data-read]')].map(el=>el.dataset.studyPart||el.dataset.read))];
  const a=order.indexOf(partOf(from)),b=order.indexOf(partOf(to));
  return a>=0&&b>=0&&b<a?-1:1;
 }
 // popstate precedes hashchange for links, scripted routes and Back/Forward, so
 // the old page still exists here. Without it the new page simply enters.
 addEventListener('popstate',()=>{
  snapshot=null;
  if(!kit||!allowed()||location.hash===route)return;
  const old=article();if(!old)return;
  settle();
  const box=viewport.getBoundingClientRect(),inner=old.getBoundingClientRect(),top=Math.max(0,box.top);
  // The reader is about to discard this page. The real nodes become the outgoing
  // layer, so nothing is copied and nothing re-wraps.
  let paper='';for(let el=viewport;el&&!paper;el=el.parentElement){const tone=getComputedStyle(el).backgroundColor;if(!/, 0\)$|transparent/.test(tone))paper=tone;}
  const ghost=document.createElement('main');ghost.className='silk-ghost '+viewport.className;ghost.inert=true;ghost.setAttribute('aria-hidden','true');
  Object.assign(ghost.style,{left:box.left+'px',top:top+'px',width:box.width+'px',height:Math.max(0,innerHeight-top)+'px',background:paper});
  snapshot={ghost,old,place:{left:inner.left-box.left+'px',top:inner.top-top+'px',width:inner.width+'px'}};
 });
 function changed(){
  const same=location.hash===route,from=route;route=location.hash;
  const page=article();if(!page)return;
  if(!kit||!allowed()){snapshot=null;return;}
  for(const item of [...armed.values(),...running])if(!item.el.isConnected)item.finish();
  if(same){
   // The reader redraws itself after a highlight or bookmark. Only new ink moves.
   snapshot=null;watch(page,true);
   const count=page.querySelectorAll('mark').length;
   if(count>marks)for(const el of page.querySelectorAll('mark'))if(!known.has(el.textContent))bloom(el);
   remember(page);return;
  }
  remember(page);
  const way=first?1:direction(from,route);
  if(snapshot&&!snapshot.old.isConnected){
   const {ghost,old,place}=snapshot,length=token('silk-chapter-duration'),shift=token('silk-chapter-shift');snapshot=null;
   for(const el of old.querySelectorAll('#coreyModes,#learningModes,.modebar'))el.remove();
   for(const el of [old,...old.querySelectorAll('[id],[name]')]){el.removeAttribute('id');el.removeAttribute('name');}
   Object.assign(old.style,place);ghost.append(old);document.body.append(ghost);
   // One page at a time: the old one is gone before the new one shows, so two texts never cross.
   const out=length*.36;
   gsap.to(old,{x:-way*shift*.6,opacity:0,duration:out,ease:'power1.in',onComplete:()=>ghost.remove()});
   gsap.fromTo(page,{x:way*shift,opacity:0},{x:0,opacity:1,duration:length*1.2,delay:out,ease,clearProps:'transform,opacity'});
  }
  // The reader restores a saved position on the next frame; judge the view after that.
  requestAnimationFrame(()=>requestAnimationFrame(()=>{if(page.isConnected)enter(page);}));
  first=false;
 }
 let marks=0,known=new Set();
 function remember(page){const all=[...page.querySelectorAll('mark')];marks=all.length;known=new Set(all.map(el=>el.textContent));}
 // The notes page inside PsychDesk brings its own text into focus: reader-type.js.
 const elsewhere=()=>root.classList.contains('pd-type');
 const targets=page=>elsewhere()?[]:[...page.querySelectorAll([TITLES,INTROS,HEADINGS,TEXT,RULES].join(','))].filter(el=>!el.closest('.kn'))
  .filter(el=>!(el.matches('p')&&el.closest('li,.glossary-entries>div,summary,figure')));
 function watch(page,quiet){
  for(const el of targets(page)){
   if(done.has(el))continue;
   const top=el.getBoundingClientRect().top;
   if(quiet&&top<innerHeight){done.add(el);continue;}
   near.observe(el);seen.observe(el);
  }
 }
 function enter(page){
  root.classList.remove('silk-wait');
  if(!allowed())return;
  let turn=0;
  for(const el of targets(page)){
   if(done.has(el))continue;
   const box=el.getBoundingClientRect();
   if(!box.height&&!box.width)continue;
   if(box.bottom<0){done.add(el);continue;}
   if(box.top<innerHeight*.96){
    const item=make(el);armed.set(el,item);
    item.play(el.matches(TITLES)?.05:.16+Math.min(.5,turn++*.07));ink(el,.6);
   }
  }
  watch(page,false);
 }

 // --- Leave the reader alone ------------------------------------------------
 document.addEventListener('selectstart',settle);
 document.addEventListener('copy',settle,true);
 addEventListener('beforeprint',settle);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)settle();});
 media.addEventListener('change',()=>{if(media.matches)settle();});
 document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&/^[afcp]$/i.test(event.key))settle();},true);
 // A section the visitor opens comes into focus as one, without waiting on scroll.
 let pressed=0;
 document.addEventListener('click',event=>{if(event.isTrusted&&event.target.closest('summary'))pressed=performance.now();},true);
 document.addEventListener('toggle',event=>{
  const box=event.target;
  if(box.tagName!=='DETAILS'||!box.open||!viewport.contains(box)||performance.now()-pressed>400||!kit||!allowed())return;
  const body=[...box.children].filter(el=>el.tagName!=='SUMMARY');
  for(const el of targets(box))if(!el.closest('summary')){drop(el);armed.get(el)?.finish();done.add(el);}
  gsap.fromTo(body,{opacity:0,y:8},{opacity:1,y:0,duration:.36,stagger:.05,ease,clearProps:'opacity,transform'});
 },true);

 new MutationObserver(changed).observe(viewport,{childList:true});
 function begin(){
  root.classList.add('silk');route=null;
  // Never hold the title back for long if the type engine is slow to arrive.
  if(!elsewhere())root.classList.add('silk-wait');
  const late=setTimeout(()=>{root.classList.remove('silk-wait');first='late';},400);
  engine().then(()=>{
   clearTimeout(late);
   if(first==='late'){first=false;route=location.hash;const page=article();if(page){remember(page);watch(page,true);}}
   else changed();
  }).catch(()=>{clearTimeout(late);root.classList.remove('silk-wait');});
 }
 if(allowed())begin();
 window.PsychDeskSilk={settle,active:()=>running.size,armed:()=>armed.size};
})();

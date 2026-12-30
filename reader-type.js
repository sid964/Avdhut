/* Text that comes into focus as it is read, after "On-Scroll Blur Reveal Animations"
   by Codrops (MIT), https://github.com/codrops/ScrollBlurTypography.
   The original wraps every letter in an element and blurs each one. Here the letters are only
   painted that way, with the CSS Custom Highlight API: the notes are never cut up, so they can be
   selected, highlighted, searched and read aloud at any moment, and nothing shifts. */
(()=>{
 'use strict';
 const root=document.documentElement,view=document.getElementById('viewport');
 if(!view||!root.classList.contains('is-embedded')||!window.Highlight||!CSS.highlights)return;
 const media=matchMedia('(prefers-reduced-motion: reduce)'),wide=matchMedia('(min-width:900px)');
 const mode=()=>{try{return localStorage.getItem('psychdesk-motion-mode-v1')||'gentle';}catch{return 'gentle';}};
 const allowed=()=>!media.matches&&wide.matches&&mode()==='gentle';
 const claim=()=>root.classList.toggle('pd-type',allowed());claim();
 const LARGE='.reader-title,.reader>h1,.classroom-topic>summary>span:nth-child(2),.classroom-topic-body>p,.reader-opening>p,.reader article>:is(h2,p),.takeaway p,.self-check h2,.self-check-item>summary,.q>summary';
 const SMALL='.classroom-bullets>li,.topic-study-figures>figure,.topic-study-points>.classroom-followup,.reader article>:is(.point,figure),#coreyRevision>*,.revision-panel>*,.pd-revision li';
 // Letters wait as a faint blur (0) and sharpen through seven steps.
 const STEPS=8,SPREAD=28,paint=Array.from({length:STEPS},(_,i)=>{const h=new Highlight();CSS.highlights.set('pd-blur-'+i,h);return h;});
 let passages=[],frame=0,last=0,speed=0,lastY=scrollY,lastAt=0,part=null;

 function passage(el){
  const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),nodes=[];let n=0;
  for(let t;t=walk.nextNode();)if(t.data.length){nodes.push([t,n]);n+=t.data.length;}
  return n?{el,nodes,n,head:0,goal:0,done:false}:null;
 }
 function range(p,from,to){
  const at=x=>{let i=p.nodes.length-1;while(i&&p.nodes[i][1]>x)i--;const [node,start]=p.nodes[i];return [node,Math.min(node.data.length,x-start)];};
  const r=new StaticRange({startContainer:at(from)[0],startOffset:at(from)[1],endContainer:at(to)[0],endOffset:at(to)[1]});return r;
 }
 function draw(){
  for(const h of paint)h.clear();
  for(const p of passages){
   if(p.done||!p.el.isConnected)continue;
   const box=p.el.getBoundingClientRect();if(!box.height||box.top>innerHeight*1.4||box.bottom<-200)continue;
   const head=Math.floor(p.head);
   if(head<p.n)paint[0].add(range(p,Math.max(0,head),p.n));
   for(let i=1;i<STEPS;i++){const b=head-(i-1)*SPREAD/(STEPS-1),a=b-SPREAD/(STEPS-1),from=Math.max(0,Math.round(a)),to=Math.min(p.n,Math.round(b));if(to>from)paint[i].add(range(p,from,to));}
  }
 }
 // A line is sharp by the time it is two thirds of the way down the window, where it is read.
 function aim(){
  const h=innerHeight,end=root.scrollHeight-h-scrollY<140;
  for(const p of passages){
   if(p.done)continue;
   const box=p.el.getBoundingClientRect();if(!box.height)continue;
   const ratio=box.bottom<h*.12||(end&&box.top<h)?1:(h*.92-box.top)/(h*.2+box.height);
   p.goal=Math.max(p.goal,Math.min(1,ratio)*(p.n+SPREAD));
   if(box.bottom<0){p.done=true;}
  }
 }
 function step(now){
  frame=0;const dt=Math.min(3,(now-last)/16.7||1);last=now;let moving=false;
  aim();
  for(const p of passages){
   if(p.done)continue;
   const gap=p.goal-p.head;if(gap>.4){p.head+=Math.min(gap,Math.max(.5,Math.min(gap*.2,Math.max(2.2,p.n/38)))*dt);moving=true;}
   if(p.head>=p.n+SPREAD-.5)p.done=true;
  }
  draw();
  if(moving)wake();
 }
 const wake=()=>{frame||=requestAnimationFrame(step);};
 // Everything on the page, or what is on the screen, at once and complete.
 function finish(all){for(const p of passages)if(all||p.el.getBoundingClientRect().top<innerHeight)p.done=true;draw();}

 const rise=new IntersectionObserver(entries=>{
  let turn=0;
  for(const {target,isIntersecting,boundingClientRect:box} of entries){
   if(!isIntersecting)continue;rise.unobserve(target);
   if(box.top<innerHeight*.5||speed>4||!allowed())continue;
   target.animate([{opacity:0,filter:'blur(8px)'},{opacity:1,filter:'blur(0)'}],{duration:620,delay:Math.min(240,turn++*70),easing:'cubic-bezier(.23,1,.32,1)',fill:'backwards'});
  }
 });
 function compose(){
  claim();rise.disconnect();
  if(!allowed()||!root.classList.contains('pd-reading')){passages=[];draw();part=location.hash;return;}
  // Drawing the same page again, after a highlight or a tick, must not hide what is being read.
  const again=location.hash+modeNow()===part;part=location.hash+modeNow();
  passages=[...view.querySelectorAll(LARGE)].map(passage).filter(Boolean);
  if(again)finish(false);else draw();
  for(const el of view.querySelectorAll(SMALL))if(!again||el.getBoundingClientRect().top>innerHeight)rise.observe(el);
  // The book puts the reader back in place on the next frame. Judge the view after that.
  requestAnimationFrame(()=>requestAnimationFrame(()=>{if(again)finish(false);wake();}));
 }
 const modeNow=()=>'/'+(document.querySelector('.pd-modes [aria-pressed=true]')?.dataset.pdMode||'');
 addEventListener('psychdesk:page',compose);
 addEventListener('scroll',()=>{
  const now=performance.now(),gap=now-lastAt;if(gap>8){speed=Math.abs(scrollY-lastY)/gap;lastY=scrollY;lastAt=now;}
  if(speed>6&&gap<200)finish(false);else wake();
 },{passive:true});
 addEventListener('resize',wake);
 document.addEventListener('selectstart',()=>finish(false));
 document.addEventListener('copy',()=>finish(true),true);
 addEventListener('beforeprint',()=>finish(true));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)finish(false);});
 document.addEventListener('toggle',()=>wake(),true);
 for(const query of [media,wide])query.addEventListener('change',compose);
 addEventListener('storage',event=>{if(event.key==='psychdesk-motion-mode-v1')compose();});
 document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&/^[afp]$/i.test(event.key))finish(true);},true);
 window.PsychDeskType={finish,pending:()=>passages.filter(p=>!p.done).length,lit:el=>{const p=passages.find(p=>p.el===el);return !p||p.done||p.head>=p.n+SPREAD-.5;}};
 compose();
})();

/* PsychDesk book motion. Motion supplies the springs, GSAP Flip the shared element.
   Everything here is an enhancement: links, routes and focus work without it. */
(() => {
 'use strict';
 const engine=window.PsychDeskMotionEngine,main=document.getElementById('main');
 if(!engine||!main)return;
 const token=name=>parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--'+name));
 const scripts=new Map();
 function load(src){
  if(!scripts.has(src))scripts.set(src,new Promise((done,fail)=>{
   const node=document.createElement('script');node.src=src;node.onload=done;
   node.onerror=()=>{scripts.delete(src);node.remove();fail(Error('Motion library unavailable: '+src));};
   document.head.append(node);
  }));
  return scripts.get(src);
 }
 const loadSprings=()=>load('vendor/motion/spring.min.js?v=15.0.3');
 const loadFlight=()=>load('vendor/gsap/gsap.min.js?v=3.15.1').then(()=>Promise.all([
  load('vendor/gsap/Flip.min.js?v=3.15.1'),load('vendor/gsap/CustomEase.min.js?v=3.15.1')
 ])).then(()=>{gsap.registerPlugin(Flip,CustomEase);});
 let ready=false,shelf=null,trying=false;
 // The full 3D shelf replaces the CSS cascade where the device can draw it.
 async function raise(){
  if(shelf){shelf.attach();return;}
  if(trying)return;trying=true;
  try{
   if(engine.canDraw3D()){const [{mountShelf}]=await Promise.all([import('./shelf-3d.js?v=touch-laptop-1'),import('./vendor/three/three.subset.min.js?v=0.160.0-3')]);if(engine.isEnabled())shelf=window.PsychDeskShelf3D=await mountShelf({main,engine});}
  }catch(error){engine.no3D();console.warn('3D shelf unavailable; using the standard shelf.',error);}
  if(!shelf){const room=main.querySelector('.desktop-bookshelf.has-shelf3d');room?.classList.remove('has-shelf3d');room?.querySelector('.shelf3d-wait')?.remove();}
  trying=false;
 }
 function warm(){
  if(shelf&&engine.isEnabled())shelf.attach();
  // Nothing loads at startup, on other pages, or when motion is reduced.
  if(ready||!engine.isEnabled()||!main.querySelector('.book3d'))return;
  ready=true;
  const start=()=>raise().then(()=>Promise.all([loadFlight(),shelf||loadSprings()])).catch(()=>{ready=false;});
  window.requestIdleCallback?requestIdleCallback(start,{timeout:1500}):setTimeout(start,300);
 }

 // --- Springs -------------------------------------------------------------
 const poses=new WeakMap();let held=null;
 function pose(link){
  if(poses.has(link))return poses.get(link);
  const {motionValue,springValue,styleEffect}=window.PsychDeskSpring;
  const book=link.querySelector('.book3d'),sheen=link.querySelector('.book3d-sheen');
  const spring={stiffness:token('book-stiffness'),damping:token('book-damping')};
  const rest={rotateX:token('book-rest-x'),rotateY:token('book-rest-y')},target={},live={};
  for(const [key,value] of Object.entries({...rest,x:0,y:0,scale:1,lightX:0,lightY:0,light:0})){
   target[key]=motionValue(value);live[key]=springValue(target[key],spring);
  }
  const stops=[
   styleEffect(book,{x:live.x,y:live.y,scale:live.scale,rotateX:live.rotateX,rotateY:live.rotateY}),
   styleEffect(sheen,{x:live.lightX,y:live.lightY,opacity:live.light})
  ];
  const item={target,rest,release(){stops.forEach(stop=>stop());Object.values(live).forEach(value=>value.destroy?.());poses.delete(link);for(const el of [book,sheen])el.removeAttribute('style');}};
  poses.set(link,item);
  return item;
 }
 function aim(link,x,y,lift=true){
  const {target,rest}=pose(link),width=link.offsetWidth,height=link.offsetHeight;
  target.rotateY.set(lift?token('book-face-y')+x*token('book-tilt-y'):rest.rotateY);
  target.rotateX.set(lift?token('book-face-x')-y*token('book-tilt-x'):rest.rotateX);
  target.y.set(lift?-token('book-lift'):0);
  target.scale.set(lift?token('book-scale'):1);
  target.lightX.set(x*width*.4);target.lightY.set(y*height*.4);target.light.set(lift?1:0);
  if(lift!==link.lifted){link.lifted=lift;part(link,lift);}
 }
 // The neighbours make room for the book being chosen.
 function part(link,lift){
  const line=[...main.querySelectorAll('.desk-book-cover')],at=line.indexOf(link);
  line.forEach((other,i)=>pose(other).target.x.set(lift?Math.sign(i-at)*token('book-part'):0));
 }
 const cover=event=>event.target.closest?.('.desk-book-cover');
 const springy=()=>engine.isEnabled()&&window.PsychDeskSpring;
 function rest(link){if(held===link)held=null;if(poses.has(link)&&link.isConnected)aim(link,0,0,false);}
 main.addEventListener('pointermove',event=>{
  // Touch keeps its native scroll and the shared press feedback only.
  if(event.pointerType==='touch'||!springy())return;
  const link=cover(event);
  if(held&&held!==link)rest(held);
  if(!link)return;
  held=link;
  const box=link.getBoundingClientRect();
  aim(link,Math.max(-1,Math.min(1,(event.clientX-box.left)/box.width*2-1)),Math.max(-1,Math.min(1,(event.clientY-box.top)/box.height*2-1)));
 },{passive:true});
 main.addEventListener('pointerleave',()=>held&&rest(held));
 main.addEventListener('focusin',event=>{const link=cover(event);if(link?.matches(':focus-visible')&&springy()){aim(link,-.1,0);}});
 main.addEventListener('focusout',event=>{const link=cover(event);if(link&&springy())rest(link);});

 // --- Shelf to reader and back -------------------------------------------
 let flight=null;
 function cancel(){
  if(!flight)return;
  const {timeline,layer,hidden,done}=flight;flight=null;
  timeline?.kill();layer.remove();hidden?.style.removeProperty('visibility');done?.();
 }
 const gentle=()=>engine.isEnabled()&&engine.getMode()==='gentle';
 const able=()=>gentle()&&window.gsap&&window.Flip&&window.CustomEase;
 const onScreen=el=>{const box=el?.getBoundingClientRect();return box&&box.width>0&&box.bottom>40&&box.top<innerHeight-40;};
 const linkFor=id=>[...main.querySelectorAll('.desk-book-cover')].find(link=>link.getAttribute('href')==='./'+id+'.html');
 function capture(id){
  const link=linkFor(id),live=able()&&!main.hidden&&shelf?.active?shelf.rect(id):null;
  if(live){ // Start from where the 3D book is actually drawn.
   const from=document.createElement('div');from.dataset.flipId='book-'+id;
   Object.assign(from.style,{position:'fixed',left:live.left+'px',top:live.top+'px',width:live.width+'px',height:live.height+'px'});
   document.body.append(from);const state=Flip.getState(from);from.remove();
   return {id,link,state,ratio:live.width/live.height};
  }
  if(!able()||main.hidden||!onScreen(link))return null;
  link.dataset.flipId='book-'+id;
  return {id,link,state:Flip.getState(link),ratio:link.offsetWidth/link.offsetHeight};
 }
 // A temporary copy of the book at `at`, kept inside the reading column.
 function stage(source,at,column){
  const layer=document.createElement('div');layer.className='book-flight';layer.setAttribute('aria-hidden','true');
  layer.style.clipPath='inset(0 '+Math.max(0,innerWidth-column.right)+'px 0 '+Math.max(0,column.left)+'px)';
  layer.style.perspectiveOrigin=(at.left+at.width/2)+'px '+(at.top+at.height/2)+'px';
  const book=document.createElement('div');book.dataset.flipId='book-'+source.id;
  book.className='book-flight-book '+[...source.link.classList].filter(name=>name==='desk-file-cover'||name==='desk-original-cover').join(' ');
  Object.assign(book.style,{left:at.left+'px',top:at.top+'px',width:at.width+'px',height:at.height+'px'});
  book.style.cssText+=source.link.getAttribute('style')?.match(/--[^;]+/g)?.join(';')||'';
  const model=source.link.querySelector('.book3d').cloneNode(true);model.removeAttribute('style');
  for(const img of model.querySelectorAll('img')){img.loading='eager';img.decoding='sync';} // Never a blank cover in the air.
  book.append(model);layer.append(book);document.body.append(layer);
  return {layer,book,model,front:model.querySelector('.book3d-front')};
 }
 // --- Kinetic type --------------------------------------------------------
 // Rows of the book's own words stand behind it, then turn, come forward and
 // sweep away to show the page. After "Kinetic Typography Page Transition" by
 // Codrops (MIT, github.com/codrops/KineticTypePageTransition), rebuilt on the
 // browser's own animations so it stays smooth while the book starts up.
 const ROWS=11,DIM=.07,LIT=.2,FRONT='rotate(-90deg) scale(2.7)',REST='rotate(0deg) scale(1)';
 const QUAD_IN_OUT='cubic-bezier(.45,0,.55,1)',SINE_IN_OUT='cubic-bezier(.37,0,.63,1)',SWEEP='cubic-bezier(.5,0,.75,0)';
 function compose(el,words){
  el.replaceChildren();
  if(!words?.length||!gentle())return false;
  for(let i=0;i<ROWS;i++){
   const row=document.createElement('span'),word=words[i%words.length];
   row.textContent=Array(Math.max(3,Math.ceil(26/word.length))).fill(word).join(' ');el.append(row);
  }
  return true;
 }
 // Resting rows to the foreground and away. Returns the turn, which lasts the whole time.
 function sweepOut(el,total){
  const gap=total*.016,run=total-gap*(ROWS-1);
  [...el.children].forEach((row,i)=>{const from=row.classList.contains('is-lit')?LIT:DIM;
   engine.play(row,[{transform:'translateX(0)',opacity:from,easing:SINE_IN_OUT},{transform:'translateX(12%)',opacity:1,offset:.38,easing:SWEEP},{transform:'translateX(-160%)',opacity:0}],{duration:run,delay:i*gap,easing:'linear'});});
  return engine.play(el,[{transform:REST,easing:QUAD_IN_OUT},{transform:FRONT,offset:.56},{transform:FRONT}],{duration:total,easing:'linear'});
 }
 // The same words come back the way they left and settle.
 function sweepIn(el,total){
  const gap=total*.016,run=total-gap*(ROWS-1);
  [...el.children].forEach((row,i)=>engine.play(row,[{transform:'translateX(-45%)',opacity:.35,easing:EASE_OUT},{opacity:.95,offset:.2},{opacity:.8,offset:.5},{transform:'translateX(0)',opacity:DIM}],{duration:run,delay:(ROWS-1-i)*gap,easing:'linear'}));
  engine.play(el,[{transform:FRONT},{transform:REST}],{duration:total,easing:EASE_IN_OUT});
 }
 // The page that closes back down to the book: the reader's colour, and its words.
 function sheet(layer,box,id){
  const paper=document.createElement('div');paper.className='book-flight-paper';
  Object.assign(paper.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'});
  const type=document.createElement('div');type.className='companion-type';
  if(compose(type,window.PsychDeskBooks?.cover?.(id)?.words))paper.append(type);
  layer.prepend(paper);return {paper,type};
 }
 const FULL='inset(0px 0px 0px 0px round 0px)';
 const within=(box,at)=>'inset('+[at.top-box.top,box.right-at.left-at.width,box.bottom-at.top-at.height,at.left-box.left].map(n=>Math.max(0,n)+'px').join(' ')+' round 3px)';
 const seat=box=>{const height=Math.min(box.height*.56,460,box.width*.79),width=height*506/648;return {left:box.left+(box.width-width)/2,top:box.top+(box.height-height)/2,width,height};};
 const EASE_OUT='cubic-bezier(.23,1,.32,1)',EASE_IN_OUT='cubic-bezier(.77,0,.175,1)',EASE_DRAWER='cubic-bezier(.32,.72,0,1)';
 function fade(el){engine.play(el,[{opacity:0},{opacity:1}],{duration:240});}
 // Shelf to desk. Returns false when there is nothing to fly; `done` runs once on landing.
 function open(source,seatBook,host,done){
  cancel();
  if(!source||!able())return false;
  const at=seatBook.getBoundingClientRect();
  if(!at.width||!at.height)return false;
  const {layer,book,model}=stage(source,at,host.getBoundingClientRect()),total=token('flight-duration');
  const ease=CustomEase.create('silk',getComputedStyle(document.documentElement).getPropertyValue('--silk-ease').trim().slice(1,-1));
  const timeline=gsap.timeline({onComplete:cancel});
  flight={timeline,layer,book,done};
  timeline.add(Flip.from(source.state,{targets:book,duration:total,ease,scale:true}),0)
   .fromTo(model,{'--rx':token('book-rest-x')+'deg','--ry':token('book-rest-y')+'deg'},{'--rx':'0deg','--ry':'0deg',duration:total,ease:'power3.out'},0);
  return true;
 }
 // While pages load, the cover lifts a little with each one that arrives.
 const lift=ratio=>-(3+ratio*15);
 let lifted=0;
 function ajar(desk,ratio){
  const front=desk.querySelector('.book3d-front');
  if(!front||!gentle())return;
  lifted=lift(ratio);front.style.transform='translateZ(calc(var(--book-depth) / 2)) rotateY('+lifted+'deg)';
 }
 // The cover swings open on the live reader, seen through a window the size of
 // the page. The window then widens until the reader fills the workspace.
 function unfold(frame,desk,cover,type,done){
  const start=desk.querySelector('.companion-desk-book').getBoundingClientRect(),box=frame.getBoundingClientRect();
  const front=cover.querySelector('.book3d-front'),angle=desk.querySelector('.book3d-front')?.style.transform?lifted:0;lifted=0;
  if(!engine.isEnabled()||!start.width||!box.width)return false;
  const duration=token('unfold-duration')*1000,delay=type.hidden?0:token('type-duration')*180;
  let lead;
  if(!gentle()||!front)lead=engine.play(frame,[{opacity:0},{opacity:1}],{duration:220});
  else{
   const edge=[start.top-box.top+3,box.right-start.right+4,box.bottom-start.bottom+3,start.left-box.left+4].map(n=>Math.max(0,n)+'px').join(' ');
   const turn=deg=>'translateZ(calc(var(--book-depth) / 2)) rotateY('+deg+'deg)';
   lead=engine.play(frame,[{clipPath:'inset('+edge+' round 3px)'},{clipPath:'inset('+edge+' round 3px)',offset:.14,easing:EASE_IN_OUT},{clipPath:'inset(0px 0px 0px 0px round 0px)'}],{duration,delay,easing:'linear'});
   engine.play(front,[{transform:turn(angle)},{transform:turn(-158)}],{duration:duration*.86,delay,easing:EASE_IN_OUT});
   engine.play(cover,[{opacity:1},{opacity:1,offset:.5},{opacity:0,offset:.8},{opacity:0}],{duration,delay,easing:'linear'});
   if(!type.hidden)lead=sweepOut(type,token('type-duration')*1000)||lead;
  }
  if(!lead)return false;
  lead.addEventListener('finish',done,{once:true});lead.addEventListener('cancel',done,{once:true});
  return true;
 }
 // Where the closed book is drawn at this moment, in flight or on the desk.
 function whereabouts(desk){
  const box=(flight?.book||desk.querySelector('.companion-desk-book'))?.getBoundingClientRect();
  return box?.width?box:null;
 }
 // Reader to shelf: the way it came, in less time. `closed` is a book that never opened.
 function close(id,box,closed){
  cancel();
  if(!engine.isEnabled())return;
  const total=token('return-duration');
  if(shelf?.active&&shelf.arrive(id)){
   const spot=gentle()&&!closed&&box?.width&&shelf.rect(id);
   if(!spot){fade(main);return;}
   // The 3D book is already closing underneath; the page folds down into it.
   const layer=document.createElement('div');layer.className='book-flight';layer.setAttribute('aria-hidden','true');document.body.append(layer);
   const {paper,type}=sheet(layer,box,id);
   sweepIn(type,total*900);
   const fold=engine.play(paper,[{clipPath:FULL,opacity:1},{clipPath:FULL,opacity:1,offset:.22,easing:EASE_IN_OUT},{opacity:1,offset:.6},{clipPath:within(box,spot),opacity:0}],{duration:total*900,easing:'linear'});
   if(!fold){layer.remove();return;}
   flight={timeline:{kill:()=>engine.stop(paper)},layer};
   fold.addEventListener('finish',()=>{if(flight?.layer===layer)cancel();},{once:true});
   return;
  }
  const link=linkFor(id);
  if(!able()||!box?.width||!onScreen(link)){fade(main);return;}
  const {layer,book,model,front}=stage({id,link},closed||seat(box),box),timeline=gsap.timeline({onComplete:cancel});
  flight={timeline,layer,book,hidden:link};
  link.style.visibility='hidden';
  gsap.set(model,{'--rx':'0deg','--ry':'0deg'});
  const home=closed?0:total*.48;
  if(!closed){
   const {paper,type}=sheet(layer,box,id);
   sweepIn(type,total*620);
   gsap.set(front,{rotationY:-120});gsap.set(book,{opacity:0});
   timeline.fromTo(paper,{clipPath:FULL},{clipPath:within(box,seat(box)),duration:total*.4,ease:'power3.inOut'},total*.12)
    .to(book,{opacity:1,duration:total*.12,ease:'none'},total*.24)
    .to(front,{rotationY:0,duration:total*.36,ease:'power2.inOut'},total*.2)
    .to(paper,{opacity:0,duration:total*.08,ease:'none'},total*.5);
  }
  timeline.add(Flip.fit(book,link,{scale:true,duration:closed?total*.7:total-home,ease:closed?'power3.out':'power3.inOut'}),home)
   .to(model,{'--rx':token('book-rest-x')+'deg','--ry':token('book-rest-y')+'deg',duration:closed?total*.7:total-home,ease:'power2.inOut'},home);
 }
 // Study tools: slides from its own edge, and turns back from wherever it is.
 function panel(el,show,wasShown,done){
  if(!engine.isEnabled()||show===wasShown)return false;
  const away=matchMedia('(max-width:899px)').matches?'translateY(100%)':'translateX(100%)';
  const now=el.hidden?away:getComputedStyle(el).transform;
  engine.stop(el);
  el.hidden=false;el.inert=!show;
  const slide=engine.play(el,[{transform:now==='none'?'translate(0,0)':now},{transform:show?'translate(0,0)':away}],{duration:show?280:200,easing:show?EASE_DRAWER:EASE_OUT});
  if(!slide)return false;
  slide.addEventListener('finish',done,{once:true});slide.addEventListener('cancel',done,{once:true});
  return true;
 }
 window.addEventListener('resize',cancel,{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
 document.addEventListener('psychdesk:motion-changed',()=>{
  if(engine.isEnabled()){warm();return;}
  if(!document.hidden){cancel();shelf?.unmount();shelf=window.PsychDeskShelf3D=null;ready=false;for(const link of main.querySelectorAll('.desk-book-cover'))poses.get(link)?.release();}
 });
 new MutationObserver(warm).observe(main,{childList:true});
 warm();
 window.PsychDeskBookMotion={capture,compose,open,ajar,unfold,whereabouts,close,cancel,fade,panel,still:el=>engine.stop(el)};
})();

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
 const canDraw=()=>{try{const gl=document.createElement('canvas').getContext('webgl2');gl?.getExtension('WEBGL_lose_context')?.loseContext();return Boolean(gl);}catch{return false;}};
 let drawable=null;
 // The full 3D shelf replaces the CSS cascade where the device can draw it.
 async function raise(){
  if(shelf){shelf.attach();return;}
  if(trying)return;trying=true;
  try{
   drawable??=canDraw();
   if(drawable){const {mountShelf}=await import('./shelf-3d.js?v=1');if(engine.isEnabled())shelf=window.PsychDeskShelf3D=await mountShelf({main,engine});}
  }catch(error){drawable=false;console.warn('3D shelf unavailable; using the standard shelf.',error);}
  trying=false;
 }
 function warm(){
  if(shelf&&engine.isEnabled())shelf.attach();
  // Nothing loads at startup, on other pages, or when motion is reduced.
  if(ready||!engine.isEnabled()||!main.querySelector('.book3d'))return;
  ready=true;
  const start=()=>Promise.all([loadFlight(),raise().then(()=>shelf||loadSprings())]).catch(()=>{ready=false;});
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
  const {timeline,layer,hidden}=flight;flight=null;
  timeline?.kill();layer.remove();hidden?.style.removeProperty('visibility');
 }
 const able=()=>engine.isEnabled()&&engine.getMode()==='gentle'&&window.gsap&&window.Flip&&window.CustomEase;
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
 function stage(source,box){
  const layer=document.createElement('div');layer.className='book-flight';layer.setAttribute('aria-hidden','true');
  const height=Math.min(box.height*.74,620),width=height*source.ratio;
  const left=box.left+(box.width-width)/2,top=box.top+(box.height-height)/2;
  const paper=document.createElement('div');paper.className='book-flight-paper';
  Object.assign(paper.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'});
  const book=document.createElement('div');book.dataset.flipId='book-'+source.id;
  book.className='book-flight-book '+[...source.link.classList].filter(name=>name==='desk-file-cover'||name==='desk-original-cover').join(' ');
  Object.assign(book.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
  book.style.cssText+=source.link.getAttribute('style')?.match(/--[^;]+/g)?.join(';')||'';
  const model=source.link.querySelector('.book3d').cloneNode(true);model.removeAttribute('style');
  book.append(model);layer.append(paper,book);document.body.append(layer);
  const page={x:left-box.left,y:top-box.top,scaleX:width/box.width,scaleY:height/box.height};
  return {layer,paper,book,model,front:model.querySelector('.book3d-front'),page};
 }
 function fade(el){engine.play(el,[{opacity:0},{opacity:1}],{duration:240});}
 function open(source,slot){
  cancel();
  if(!source){if(engine.isEnabled())fade(slot);return;}
  const box=slot.getBoundingClientRect();
  if(!box.width||!box.height)return;
  const {layer,paper,book,model,front,page}=stage(source,box),total=token('flight-duration');
  const ease=CustomEase.create('silk',getComputedStyle(document.documentElement).getPropertyValue('--silk-ease').trim().slice(1,-1));
  const timeline=gsap.timeline({onComplete:cancel});
  flight={timeline,layer};
  gsap.set(paper,{...page,opacity:0});
  timeline.add(Flip.from(source.state,{targets:book,duration:total*.62,ease,scale:true}),0)
   .fromTo(model,{'--rx':token('book-rest-x')+'deg','--ry':token('book-rest-y')+'deg'},{'--rx':'0deg','--ry':'0deg',duration:total*.5,ease:'power2.inOut'},0)
   .to(front,{rotationY:-168,duration:total*.52,ease:'power2.inOut'},total*.26)
   .set(paper,{opacity:1},total*.5)
   .to(paper,{x:0,y:0,scaleX:1,scaleY:1,duration:total*.36,ease:'power3.inOut'},total*.5)
   .to(book,{opacity:0,duration:total*.2,ease:'none'},total*.64)
   .to(layer,{opacity:0,duration:total*.16,ease:'none'},total*.84);
 }
 function close(id,box){
  cancel();
  if(engine.isEnabled()&&shelf?.active&&shelf.arrive(id)){fade(main);return;}
  const link=linkFor(id);
  if(!able()||!box?.width||!onScreen(link)){if(engine.isEnabled())fade(main);return;}
  const source={id,link,ratio:link.offsetWidth/link.offsetHeight};
  const {layer,paper,book,model,front,page}=stage(source,box),total=token('flight-duration');
  const timeline=gsap.timeline({onComplete:cancel});
  flight={timeline,layer,hidden:link};
  link.style.visibility='hidden';
  gsap.set(front,{rotationY:-168});gsap.set(book,{opacity:0});gsap.set(model,{'--rx':'0deg','--ry':'0deg'});
  timeline.to(paper,{...page,duration:total*.36,ease:'power3.inOut'},0)
   .to(book,{opacity:1,duration:total*.16,ease:'none'},total*.18)
   .to(paper,{opacity:0,duration:total*.12,ease:'none'},total*.34)
   .to(front,{rotationY:0,duration:total*.44,ease:'power2.inOut'},total*.24)
   .add(Flip.fit(book,link,{scale:true,duration:total*.56,ease:'power3.inOut'}),total*.44)
   .to(model,{'--rx':token('book-rest-x')+'deg','--ry':token('book-rest-y')+'deg',duration:total*.4,ease:'power2.out'},total*.6);
 }
 window.addEventListener('resize',cancel,{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
 document.addEventListener('psychdesk:motion-changed',()=>{
  if(engine.isEnabled()){warm();return;}
  if(!document.hidden){cancel();shelf?.unmount();shelf=window.PsychDeskShelf3D=null;ready=false;for(const link of main.querySelectorAll('.desk-book-cover'))poses.get(link)?.release();}
 });
 new MutationObserver(warm).observe(main,{childList:true});
 warm();
 window.PsychDeskBookMotion={capture,open,close,cancel};
})();

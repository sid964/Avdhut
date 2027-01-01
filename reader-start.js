/* Runs in the <head> of every book page, before anything is drawn, so the page opens on the paper it will keep.
   Each book's own script starts it as "sepia"; the correction here lands in the same frame, never after a paint.
   reader-frame.js applies the same rule for book pages saved before this file existed. */
(()=>{
 'use strict';
 const root=document.documentElement,PICKED='psychdesk-reader-paper-picked',LAST='psychdesk-reader-paper';
 const read=key=>{try{return localStorage.getItem(key);}catch{return null;}};
 const home=()=>read('psychdesk-theme')==='light'?'sepia':'dark';
 const show=paper=>{root.dataset.paper=paper;root.style.colorScheme=paper==='dark'?'dark':'light';};
 show(read(PICKED)&&read(LAST)||home());
 function follow(){
  const body=document.body;if(!body.dataset.theme)return; // The "Opening…" page has no paper of its own.
  if(!read(PICKED)){if(body.dataset.theme!==home())body.dataset.theme=home();}
  else try{localStorage.setItem(LAST,body.dataset.theme);}catch{}
  show(body.dataset.theme);
 }
 function begin(){
  if(!document.body)return false;
  follow();new MutationObserver(follow).observe(document.body,{attributes:true,attributeFilter:['data-theme']});return true;
 }
 if(!begin())new MutationObserver((_,watch)=>{if(begin())watch.disconnect();}).observe(root,{childList:true});
})();

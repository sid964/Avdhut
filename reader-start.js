/* Runs in the <head> of every book page, before anything is drawn, so the page opens on the paper it will keep.
   Each book's own script starts it as "sepia"; the correction here lands in the same frame, never after a paint.
   reader-frame.js applies the same rule for book pages saved before this file existed. */
(()=>{
 'use strict';
 const root=document.documentElement,PICKED='psychdesk-reader-paper-picked',LAST='psychdesk-reader-paper';
 const read=key=>{try{return localStorage.getItem(key);}catch{return null;}};
 // An address with a "%" cut off, by a messenger say, stops every reader before it draws. Without it the book opens at
 // the place it would open at anyway. First in line, so the book's own listeners never see a damaged address.
 const whole=()=>{try{decodeURIComponent(location.hash);}catch{history.replaceState(history.state,'',location.pathname+location.search);}};
 whole();addEventListener('hashchange',whole);
 const home=()=>read('psychdesk-theme')==='light'?'sepia':'dark';
 const show=paper=>{root.dataset.paper=paper;root.style.colorScheme=paper==='dark'?'dark':'light';};
 show(read(PICKED)&&read(LAST)||home());
 function follow(){
  const body=document.body;if(!body.dataset.theme)return; // The "Opening…" page has no paper of its own.
  if(!read(PICKED)){if(body.dataset.theme!==home())body.dataset.theme=home();}
  else try{localStorage.setItem(LAST,body.dataset.theme);}catch{}
  show(body.dataset.theme);
 }
 // A book page opened on its own starts from the copy that was used last: its own, or the one PsychDesk keeps for a
 // guest. A signed-in reader's record is never shown outside PsychDesk.
 window.psychdeskReaderRaw=key=>{
  const own=read(key);if(read('psychdesk-last-user-v3'))return own;
  try{const kept=JSON.parse(read('psychdesk-v1')||'{}').readers?.[key];if(kept&&(kept.readAt||0)>(JSON.parse(own||'{}').readAt||0))return JSON.stringify(kept);}catch{}
  return own;
 };
 function begin(){
  if(!document.body)return false;
  follow();new MutationObserver(follow).observe(document.body,{attributes:true,attributeFilter:['data-theme']});return true;
 }
 if(!begin())new MutationObserver((_,watch)=>{if(begin())watch.disconnect();}).observe(root,{childList:true});
})();

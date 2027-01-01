/* Lazy scripts execute in their original dependency order. Failed loads can be retried. */
(()=>{
 'use strict';
 const groups={
  dictionary:['psychology-data.js?v=right-1','psychology-expanded-data.js?v=right-1','psychology-knowledge.js?v=student-3','psychology-imports.js?v=087b84a8','psychology-online.js?v=9dca322f'],
  concepts:['concept-icons.js?v=light-2','concept-experiments.js?v=light-2','practice-test.js?v=student-5','concept-search.js?v=1','concepts.js?v=start-1'],
  syllabus:['syllabus-links.js?v=1','syllabus-data.js?v=semester1-1'],
  research:['reference-manager.js?v=desk-20261230'],
  board:['study-boards.js?v=calm-20261102-1'],
  lookup:['topic-index.js?v=student-1']
 };
 const alias={search:'dictionary',timeline:'dictionary',mindmap:'board'};
 const group=tab=>alias[tab]||tab,ready=new Set(),pending=new Map(),scripts=new Map();
 function file(url){
  if(!scripts.has(url))scripts.set(url,new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src=url;script.async=false;script.onload=resolve;script.onerror=()=>{script.remove();reject(Error('Unable to load '+url));};document.head.append(script);
  }).catch(e=>{scripts.delete(url);throw e;}));
  return scripts.get(url);
 }
 // The files of a group are fetched side by side and still run one after another, in order.
 const hinted=new Set();
 function hint(tab){for(const url of groups[group(tab)]||[]){if(hinted.has(url)||scripts.has(url))continue;hinted.add(url);const link=document.createElement('link');link.rel='preload';link.as='script';link.href=url;document.head.append(link);}}
 function needed(tab){const id=group(tab);return !!groups[id]&&!ready.has(id);}
 function load(tab){
  const id=group(tab);if(!needed(tab))return Promise.resolve();
  if(!pending.has(id))pending.set(id,(async()=>{hint(id);for(const src of groups[id])await file(src);ready.add(id)})().finally(()=>pending.delete(id)));
  return pending.get(id);
 }
 // An address that names a page starts fetching that page's tools at once.
 const asked=/^#pd-([a-z-]+)$/.exec(window.location?.hash||'')?.[1];if(asked)hint(asked);
 window.PsychDeskFeatures={needed,load};
})();

/* Device-local crash drafts and bounded note revision history. No cloud schema changes. */
(()=>{'use strict';
const core=window.PsychDeskCore;if(!core)return;
const prefix='psychdesk-note-history-v1:',maxVersions=8,versionInterval=90*1000;
const esc=core.esc;
const owner=()=>{try{return window.PsychDeskFirebase?.getUserId?.()||localStorage.getItem('psychdesk-last-user-v3')||'guest'}catch{return 'guest'}};
const key=(kind,id,who=owner())=>prefix+who+':'+kind+':'+(id||'new');
// Writing this browser could not store. It lives only as long as the page, so leaving asks first.
const held=new Map(),atRisk=new Set();
const askBeforeLeaving=event=>{event.preventDefault();event.returnValue='';};
function setRisk(token,on){
 const before=atRisk.size;
 if(on)atRisk.add(token);else atRisk.delete(token);
 if(!before&&atRisk.size)window.addEventListener('beforeunload',askBeforeLeaving);
 if(before&&!atRisk.size)window.removeEventListener('beforeunload',askBeforeLeaving);
}
const safeRead=(k,defaultValue)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??defaultValue}catch{return defaultValue}};
function isValue(v){return v&&typeof v==='object'&&typeof v.title==='string'&&typeof v.body==='string'}
function restoreDraft(note){
 const k=key('draft',note?.id),stored=safeRead(k,null),kept=held.get(k);
 const saved=kept&&!(Date.parse(stored?.savedAt)>Date.parse(kept.savedAt))?kept:stored;
 if(!isValue(saved)||!saved.savedAt)return note;
 // Never restore an older draft over a newer Firestore-synced note.
 if(note?.updatedAt&&Date.parse(note.updatedAt)>=Date.parse(saved.savedAt))return note;
 return {...note,title:saved.title,body:saved.body,tags:saved.tags||'',subjectId:saved.subjectId||'',draftRestored:true};
}
function draftOf(form){
 const data=new FormData(form);
 return {id:String(data.get('id')||''),draft:{
  title:String(data.get('title')||'').slice(0,140),
  body:String(data.get('body')||'').slice(0,100000),
  tags:String(data.get('tags')||'').slice(0,150),
  subjectId:String(data.get('subjectId')||''),
  savedAt:new Date().toISOString()
 }};
}
// True only when the draft really is on this device.
function saveDraft(form,who){
 if(!form)return false;
 const {id,draft}=draftOf(form),k=key('draft',id,who);
 try{localStorage.setItem(k,JSON.stringify(draft));}catch{return false}
 held.delete(k);setRisk(k,false);return true;
}
// Last resort for an editor that has to close: store the draft, or keep it in memory for this visit.
function holdDraft(form,who){
 if(saveDraft(form,who))return 'stored';
 const {id,draft}=draftOf(form),k=key('draft',id,who);
 held.set(k,draft);setRisk(k,true);return 'memory';
}
function clearDraft(id){const k=key('draft',id);held.delete(k);setRisk(k,false);try{localStorage.removeItem(k)}catch{}}
// Copy and download work without storage, for any editor marked with data-rescue-form.
function rescueActions(retryLabel){
 return '<button type="button" class="primary" data-rescue="retry">'+esc(retryLabel)+'</button>'+
  '<button type="button" class="secondary" data-rescue="copy">Copy text</button>'+
  '<button type="button" class="secondary" data-rescue="download">Download .txt</button>';
}
function writingIn(root){
 const title=root?.querySelector('[data-rescue-title],[name=title]')?.value.trim()||'',body=root?.querySelector('[data-rescue-body],[name=body]')?.value||'';
 return {title,text:(title&&!body.trimStart().startsWith(title)?title+'\n\n':'')+body};
}
async function rescue(button){
 const root=button.closest('[data-rescue-form]'),{title,text}=writingIn(root);
 if(button.dataset.rescue==='copy'){
  let copied=false;
  try{await navigator.clipboard.writeText(text);copied=true;}
  catch{const field=root.querySelector('[data-rescue-body],[name=body]');field?.focus();field?.select();try{copied=document.execCommand('copy');}catch{}}
  core.toast(copied?'Copied. Paste it somewhere safe before closing.':'The text is selected. Press Ctrl+C or ⌘C to copy it.');
 }else if(button.dataset.rescue==='download'){
  const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})),link=document.createElement('a');
  link.href=url;link.download=(title||'psychdesk-note').replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,60).toLowerCase()+'.txt';
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
  core.toast('Download started. Check the file before closing.');
 }
}
function recordVersion(note){
 if(!isValue(note)||!note.id)return false;
 const k=key('versions',note.id),raw=safeRead(k,[]),items=Array.isArray(raw)?raw.filter(isValue):[];
 const last=items[0];
 if(last&&Date.now()-Date.parse(last.savedAt)<versionInterval)return true;
 const snapshot={title:note.title,body:note.body,tags:note.tags||'',subjectId:note.subjectId||'',savedAt:new Date().toISOString()};
 if(last&&last.title===snapshot.title&&last.body===snapshot.body&&last.tags===snapshot.tags&&last.subjectId===snapshot.subjectId)return true;
 // Full body is kept; do not silently truncate snapshots or modify cloud study data.
 const next=[snapshot,...items].slice(0,maxVersions);
 try{localStorage.setItem(k,JSON.stringify(next));return true}catch{return false}
}
function versions(id){const list=safeRead(key('versions',id),[]);return Array.isArray(list)?list.filter(isValue):[]}
function historyHTML(id){
 if(!id)return '<p class="note">History begins after the first edit to a saved note.</p>';
 const items=versions(id);
 if(!items.length)return '<p class="note">No earlier versions yet. Previous content is kept when this note changes.</p>';
 return '<div class="note-history-list">'+items.map((v,i)=>
  '<button type="button" data-note-restore="'+i+'"><strong>'+esc(new Date(v.savedAt).toLocaleString())+'</strong><span>'+esc(v.title||'Untitled')+' · '+v.body.length.toLocaleString()+' characters</span></button>'
 ).join('')+'</div><p class="note">Restoring loads an earlier version into the editor. Autosave then saves it like any other edit. History is stored on this device.</p>';
}
function restoreVersion(id,index){
 const entry=versions(id)[index];if(!entry)return false;
 const f=document.getElementById('noteForm');if(!f||f.elements.id.value!==id)return false;
 for(const field of ['title','body','tags','subjectId'])if(f.elements[field])f.elements[field].value=entry[field]||'';
 f.elements.body.dispatchEvent(new Event('input',{bubbles:true}));
 return true;
}
document.addEventListener('click',event=>{
 const help=event.target.closest('[data-rescue=copy],[data-rescue=download]');
 if(help){event.preventDefault();void rescue(help);return;}
 const btn=event.target.closest('[data-note-restore]');
 if(!btn)return;
 event.preventDefault();
 const form=document.getElementById('noteForm'),id=form?.elements.id?.value;
 if(id&&restoreVersion(id,Number(btn.dataset.noteRestore))){
  core.toast('Earlier version loaded. Autosave will keep this restoration.');
 }
});
window.PsychDeskNoteHistory={owner,saveDraft,holdDraft,setRisk,rescueActions,clearDraft,recordVersion,versions,historyHTML,restoreDraft,restoreVersion};
})();

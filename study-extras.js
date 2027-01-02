/* PsychDesk Study Tools: the way to Search, flashcard generation, session options and quick capture. */
(()=>{'use strict';
const core=window.PsychDeskCore;
if(!core)return;
const h=core.esc,$=s=>document.querySelector(s),data=()=>core.getData();
const items=(key)=>Array.isArray(data()[key])?data()[key]:[];
const safeUrl=core.webLink;
const dateToday=()=>core.today();
const timestamp=()=>new Date().toISOString();
const clip=(s,n)=>String(s||'').slice(0,n);
let lastCards=[],ambient=null,ambientMode='off';
function generateCards(text,subjectId,limit=12){
 const lines=String(text||'').replace(/\r/g,'').split(/\n+/).map(s=>s.trim().replace(/^[•*−-]\s+/,'')).filter(Boolean);
 const cards=[],seen=new Set();
 for(const line of lines){
  let match=line.match(/^(.{3,85}?)(?::\s+|\s+[–—]\s+)(.{10,750})$/);
  if(!match)match=line.match(/^(.{3,85}?)\s+(?:is|refers to|means)\s+(.{10,750})[.]?$/i);
  if(!match)continue;
  const term=match[1].trim().replace(/[.]+$/,''),definition=match[2].trim(),key=term.toLowerCase();
  if(seen.has(key)||definition.length<10)continue;
  seen.add(key);
  cards.push({question:'What is '+term+'?',answer:definition,subjectId:subjectId||'',due:dateToday(),interval:0,reps:0,id:core.id(),source:'text'});
  if(cards.length>=limit)break;
 }
 return cards;
}
function recallPanel(){
 const notes=items('notes'),stickies=items('stickies');
 return '<section class="study-panel study-recall-panel"><div class="study-panel-heading"><h2>Make cards from notes</h2><span>Exact definitions · no AI</span></div>'+
 '<p>Choose a notebook entry, sticky note, or paste definitions formatted as “Term: explanation”. Review the generated cards before adding them.</p>'+
 '<select id="cardSource" aria-label="Flashcard source"><option value="">Paste my own text</option>'+notes.map(n=>'<option value="note:'+h(n.id)+'">'+h(clip(n.title,70))+'</option>').join('')+stickies.map(n=>'<option value="sticky:'+h(n.id)+'">Sticky: '+h(clip(n.title,65))+'</option>').join('')+'</select>'+
 '<textarea aria-label="Text to turn into flashcards" id="cardSourceText" rows="4" maxlength="12000" placeholder="Classical conditioning: Learning through association of stimuli.&#10;Operant conditioning: Learning through consequences."></textarea>'+
 '<div class="study-form-actions"><button data-extras="previewCards" class="primary">Preview flashcards</button><span id="generatedCardCount"></span></div><div id="generatedCardPreview"></div></section>';
}
function previewCards(){
 const selected=$('#cardSource')?.value||'';
 let text=$('#cardSourceText')?.value||'',subjectId='';
 if(selected.startsWith('note:')){
  const n=items('notes').find(x=>x.id===selected.slice(5));if(n){text=n.body||'';subjectId=n.subjectId;}
 }else if(selected.startsWith('sticky:')){
  const n=items('stickies').find(x=>x.id===selected.slice(7));if(n){text=(n.lines||[]).join('\n');subjectId=n.subjectId;}
 }
 lastCards=generateCards(text,subjectId,12);
 const target=$('#generatedCardPreview');
 if(target)target.innerHTML=lastCards.length?lastCards.map((x,i)=>'<div class="study-generated-card"><strong>'+h(x.question)+'</strong><p>'+h(x.answer)+'</p><button data-extras="discardCard" data-index="'+i+'">Remove</button></div>').join('')+'<button class="primary" data-extras="saveCards">Add '+lastCards.length+' cards to my deck</button>':'<div class="study-empty">No definitions detected. Use one per line: Term: explanation. This generator does not invent academic facts.</div>';
 const count=$('#generatedCardCount');if(count)count.textContent=String(lastCards.length)+' found';
}
function saveCards(){
 if(!lastCards.length)return;
 const present=new Set(items('cards').map(c=>c.question.toLowerCase()));
 const unique=lastCards.filter(c=>!present.has(c.question.toLowerCase()));
 if(!unique.length){core.toast('These questions are already in your deck.');return;}
 const d=data();d.cards.push(...unique);
 if(core.save()===false){const created=new Set(unique);d.cards=d.cards.filter(c=>!created.has(c));core.toast('Flashcards could not be saved. Your preview remains available.');return;}
 lastCards=[];core.setTab('recall');core.toast(unique.length+' flashcards saved for review');
}
function focusPanel(){
 const goal=String(data().focusGoal||'');
 return '<div class="study-panel study-focus-extras"><div class="study-panel-heading"><h2>Session options</h2><span>Optional goal and background audio</span></div>'+
 '<label class="study-voice-label">Session goal (optional)<input id="focusIntention" maxlength="145" value="'+h(goal)+'" placeholder="e.g. Read chapter 3 and write a summary"></label>'+
 '<div class="study-sound-controls"><button data-extras="sound" data-mode="off" class="'+(ambientMode==='off'?'active':'')+'">Off</button><button data-extras="sound" data-mode="rain" class="'+(ambientMode==='rain'?'active':'')+'">Rain</button><button data-extras="sound" data-mode="brown" class="'+(ambientMode==='brown'?'active':'')+'">Brown noise</button><button data-extras="fullscreen" class="secondary">⛶ Fullscreen focus</button></div><p>Sounds are generated in your browser. They stop when you switch modes or leave the page.</p></div>';
}
function stopAmbient(){try{ambient?.source?.stop();ambient?.context?.close()}catch{}ambient=null;ambientMode='off';}
function sound(mode){
 stopAmbient();
 if(mode==='off'){core.render();return;}
 const Ctx=window.AudioContext||window.webkitAudioContext;
 if(!Ctx){core.toast('Web Audio is unavailable in this browser.');return;}
 try{
  const ctx=new Ctx(),rate=ctx.sampleRate,len=rate*3,buf=ctx.createBuffer(1,len,rate),arr=buf.getChannelData(0);
  let prev=0;for(let i=0;i<len;i++){
   const white=Math.random()*2-1;
   if(mode==='brown'){prev=(prev+.02*white)/1.02;arr[i]=prev*3.1;}else arr[i]=white*.37;
  }
  const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buf;source.loop=true;gain.gain.value=.07;
  source.connect(gain);gain.connect(ctx.destination);source.start();
  ambient={context:ctx,source};ambientMode=mode;core.render();
 }catch(e){ambientMode='off';core.toast('Unable to start ambient audio.');}
}
function fullscreen(){
 const target=$('#main');if(!target)return;
 if(document.fullscreenElement){document.exitFullscreen?.().catch(()=>{});return;}
 target.requestFullscreen?.().catch(()=>core.toast('Fullscreen is not available here.'));
}
function focusChanged(e){
 const target=e.target;if(target?.id!=='focusIntention')return;
 const before=data().focusGoal;data().focusGoal=clip(target.value,145);if(core.save()===false)data().focusGoal=before;
}
let captureShown=false;
function showQuickCapture(){
 if(captureShown)return false;
 const params=new URLSearchParams(location.search);
 const title=clip(params.get('shareTitle')||'',140),body=clip(params.get('shareText')||'',3500),url=safeUrl(params.get('shareUrl')||'');
 if(!title&&!body&&!url)return false;
 captureShown=true;
 // Wait for the account state to settle. Confirm before writing to the user's data.
 const open=()=>{
  const markup='<div class="study-share-intro"><p>Review this shared content before saving it to your current PsychDesk account. No changes have been made yet.</p>'+
  '<label>Title<input id="captureTitle" value="'+h(title||'Shared from Android')+'" maxlength="140"></label>'+
  '<label>Content<textarea id="captureText" rows="5" maxlength="4000">'+h([body,url].filter(Boolean).join('\n'))+'</textarea></label>'+
  '<div class="study-form-actions"><button data-extras="saveCaptureNote" class="primary">Save as note</button><button data-extras="saveCaptureSticky" class="secondary">Save as sticky</button><button data-extras="cancelCapture" class="secondary">Cancel</button></div></div>';
  core.openModal('Android quick capture',markup);
 };
 try{history.replaceState(null,'',location.pathname+(location.hash||''));}catch{}
 setTimeout(open,1200);return true;
}
function saveCapture(sticky){
 const title=clip($('#captureTitle')?.value?.trim()||'Shared thought',140);
 const body=clip($('#captureText')?.value?.trim()||'',4000);
 if(!body){core.toast('There is no content to save.');return;}
 const beforeNotes=data().notes.slice(),beforeStickies=data().stickies.slice();
 if(sticky){
  const result=window.PsychDeskStickies?.generate?.(body,title,'','butter',core.id(),[]);
  if(!result?.length){core.toast('Could not create sticky note.');return;}
  data().stickies.push(...result);
 }else{
  data().notes.unshift({id:core.id(),title,body,subjectId:'',tags:'quick-capture',createdAt:timestamp(),updatedAt:timestamp()});
 }
 if(core.save()===false){data().notes=beforeNotes;data().stickies=beforeStickies;core.toast('Could not save. Your shared content is still here.');return;}core.closeModal();core.setTab(sticky?'stickies':'notes');core.toast('Shared content saved');
}
document.addEventListener('change',e=>{
 if(e.target?.id==='cardSource'){$('#cardSourceText').value='';}
 if(e.target?.id==='focusIntention')focusChanged(e);
});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-extras]');if(!b)return;e.preventDefault();
 switch(b.dataset.extras){
 case 'previewCards':previewCards();break;
 case 'discardCard':lastCards.splice(Number(b.dataset.index),1);{const target=$('#generatedCardPreview');if(target){target.innerHTML=lastCards.map(x=>'<div class="study-generated-card"><strong>'+h(x.question)+'</strong><p>'+h(x.answer)+'</p></div>').join('')+'<button class="primary" data-extras="saveCards">Add '+lastCards.length+' cards</button>';}}break;
 case 'saveCards':saveCards();break;
 case 'sound':sound(b.dataset.mode);break;
 case 'fullscreen':fullscreen();break;
 case 'saveCaptureNote':saveCapture(false);break;
 case 'saveCaptureSticky':saveCapture(true);break;
 case 'cancelCapture':core.closeModal();break;
 }
});
document.addEventListener('keydown',e=>{
 const typing=/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||'')||document.activeElement?.isContentEditable;
 if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==='k'){e.preventDefault();openSearch();}
 if((e.ctrlKey||e.metaKey)&&e.altKey&&e.key.toLowerCase()==='n'){e.preventDefault();window.PsychDeskCloud?.noteEditor?.();}
 if(!typing&&e.altKey&&!e.ctrlKey&&!e.metaKey&&/^[1-9]$/.test(e.key)){
  const tabs=['today','concepts','dictionary','timeline','files','reader-fast','research','stickies','focus'];e.preventDefault();core.setTab(tabs[Number(e.key)-1]);
 }
});
document.addEventListener('click',e=>{if(e.target.closest('[data-tab]')){if(ambient)stopAmbient();}});
window.addEventListener('pagehide',stopAmbient);
window.addEventListener('psychdesk:tab-changed',e=>{if(e.tab!=='focus'&&ambient)stopAmbient();});
window.addEventListener('psychdesk:session-reset',stopAmbient);
window.addEventListener('psychdesk:account-ready',()=>showQuickCapture());
setTimeout(()=>showQuickCapture(),3500);
// site-search.js draws the page and puts the cursor in the field.
function openSearch(){return Promise.resolve(core.setTab('search')).then(()=>$('#studySearchInput')?.focus({preventScroll:true}));}
// The key on this computer, on the button that is always there.
const keys=$('.rail-search kbd');if(keys&&/Mac|iPhone|iPad/.test(navigator.platform||''))keys.textContent='⌘ K';
window.PsychDeskExtras={openSearch,recallPanel,focusPanel,generateCards,showQuickCapture};
})();
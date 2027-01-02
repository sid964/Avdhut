/* PsychDesk v3: per-Google-account sync. Uses the public Firebase Web SDK. */
import './page-ready.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup,
  signOut
} from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js';
import {
  getFirestore, doc, getDocFromServer, runTransaction, onSnapshot, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js';

const core = window.PsychDeskCore;
const accountBtn = document.querySelector('#accountBtn');
const config = window.PSYCHDESK_FIREBASE_CONFIG || {};
const configured = Boolean(config.apiKey && config.projectId && config.authDomain && config.appId);
const limitBytes = 750000; // Keep comfortably below Firestore's 1 MiB document limit.
let auth = null, db = null, user = null, unsubscribe = null;
let revision = 0, signedInReady = false, busy = false, dirty = false, conflict = false;
let syncTimer = null, changes = 0, localGuest = null, lastError = '', accountEpoch = 0;
const status = (text, state='idle') => { if (accountBtn) { accountBtn.textContent = text; accountBtn.dataset.state=state; accountBtn.title=text; accountBtn.setAttribute('aria-label',text+': Google account and sync status'); }};
const uidKey = (part) => `psychdesk-${part}-${user?.uid || 'guest'}`;
const valid = (d) => Boolean(d && (d.readers==null||typeof d.readers==='object'&&!Array.isArray(d.readers)) && [1,2].includes(d.version) && ['subjects','tasks','cards','sessions'].every(k=>Array.isArray(d[k])) && (!d.notes || Array.isArray(d.notes)) && (!d.stickies || Array.isArray(d.stickies)) && ['inkNotes','research','boardItems','mindMaps','pdfHighlights','pdfReading','dictionaryEntries','dictionaryBookmarks','timelineEvents','timelineBookmarks','timelineAnnotations'].every(k=>!d[k]||Array.isArray(d[k])));
const isCustomized = (d) => Boolean(Object.keys(d.readers||{}).length || d.bookReading?.length || d.pdfReading?.length || d.tasks?.length || d.cards?.length || d.notes?.length || d.stickies?.length || d.inkNotes?.length || d.research?.length || d.boardItems?.length || d.mindMaps?.length || d.pdfHighlights?.length || d.dictionaryEntries?.length || d.dictionaryBookmarks?.length || d.timelineEvents?.length || d.timelineBookmarks?.length || d.timelineAnnotations?.length || d.sessions?.length || d.reviews?.length || Number(d.preferences?.dailyGoal||60)!==60 || d.subjects?.length!==5 || d.subjects?.some((s,i)=>s.name!==['Cognitive Psychology','Biological Psychology','Developmental Psychology','Social Psychology','Research Methods'][i]));
const sanitize = (raw) => {if(!valid(raw))throw Error('Cloud data is not a valid PsychDesk backup'); core.validateSnapshot(raw);return JSON.parse(JSON.stringify(raw));};
// Firestore rejects arrays directly containing arrays, e.g. ink strokes.p =
// [[x, y, pressure], ...]. Store the complete account snapshot as JSON text so
// handwriting, mind maps and any future nested data survive losslessly.
// Also read historical map-shaped records, without deleting or rewriting them.
const CLOUD_DATA_FORMAT='psychdesk-json-v1';
function encodeCloudData(raw){
 const clean=sanitize(raw);
 safeSize(clean);
 return {dataFormat:CLOUD_DATA_FORMAT,dataJson:JSON.stringify(clean)};
}
function decodeCloudData(record){
 if(!record||typeof record!=='object')throw Error('Cloud record is missing study data.');
 if(Object.prototype.hasOwnProperty.call(record,'dataJson')){
  if(record.dataFormat!==CLOUD_DATA_FORMAT||typeof record.dataJson!=='string')
   throw Error('Unsupported cloud study format. Local data was not changed.');
  if(new TextEncoder().encode(record.dataJson).length>limitBytes)
   throw Error('Cloud study data exceeds the safe sync size. Local data was not changed.');
  let parsed;
  try{parsed=JSON.parse(record.dataJson)}
  catch{throw Error('Could not decode cloud study data. Local data was not changed.');}
  return sanitize(parsed);
 }
 // Original per-account Firestore documents stored the snapshot as a map.
 return sanitize(record.data);
}
const safeSize = (d) => { const bytes = new TextEncoder().encode(JSON.stringify(d)).length; if(bytes > limitBytes) throw Error(`Study data is ${Math.round(bytes/1024)} KB; this version's cloud sync supports up to ${Math.floor(limitBytes/1024)} KB. Export a JSON backup before continuing.`); };
const refFor = () => doc(db,'users',user.uid,'psychdesk','state');
const notePending = v => {
 dirty=v;
 if(user)try{localStorage.setItem(uidKey('pending'),v?'1':'0');}
 catch{lastError='Browser storage is unavailable. Export a safety backup before closing PsychDesk.';}
};
function rememberRevision(value){
 revision=value;
 if(user)try{localStorage.setItem(uidKey('revision'),String(value));}
 catch{lastError='Cloud revision saved, but browser storage is unavailable. Export a backup.';}
}
// Tabs of one browser share the stored record, so a cloud copy written by any of them is not "another device".
const browserId=(()=>{
 try{let value=localStorage.getItem('psychdesk-browser-id');if(!value){value=crypto.randomUUID();localStorage.setItem('psychdesk-browser-id',value);}return value;}
 catch{return '';}
})();
// A save can arrive although its answer is lost: a tunnel, a closed lid. What is sent is noted before it goes, so that
// this browser's own save is not taken for work from another device. Only the exact text sent last counts: another tab
// may have saved since, and its work must not be written over.
const postedKey=()=>uidKey('posted');
const lastPosted=()=>{try{return localStorage.getItem(postedKey())}catch{return null}};
const ownSave=(record,posted)=>Boolean(posted&&browserId&&record?.browser===browserId&&typeof record.dataJson==='string'&&fingerprint(record.dataJson)===posted);
const storedText=()=>{try{return localStorage.getItem(core.getStorageKey())}catch{return null}};
const pendingInStorage=()=>{try{return localStorage.getItem(uidKey('pending'))==='1'}catch{return false}};
function adoptStoredRevision(){
 core.takeOtherTab?.();
 try{revision=Math.max(revision,Number(localStorage.getItem(uidKey('revision')))||0);}catch{}
}
const messageError = e => (e?.message || e?.code || String(e)).slice(0,280);
function updateBadge(){
 const shown=user&&document.querySelector?.('.account-state');if(shown)shown.textContent=stateWords();

 if(!configured)return status('Set up Google', 'error');
 if(!user)return status('Sign in', 'idle');
 if(conflict)return status('Sync conflict', 'conflict');
 if(lastError)return status('Sync paused', 'error');
 if(!navigator.onLine)return status('Offline changes', 'saving');
 if(!signedInReady)return status('Connecting…','saving');
 if(dirty||busy)return status('Saving…','saving');
 return status('✓ Synced', 'synced');
}
function notify(message){ core.toast(message); updateBadge(); }
let loginInProgress = false;
// A single Google consent flow can authorize both Firebase sign-in and Drive.
const DRIVE_FILE_SCOPE='https://www.googleapis.com/auth/drive.file';
let accountChanging=false,pendingDriveCredential=null;
function deliverDriveCredential(){
 if(accountChanging||!pendingDriveCredential)return;
 const {uid,token}=pendingDriveCredential;
 if(!user||user.uid!==uid)return;
 if(window.PsychDeskCloud?.acceptGoogleSignInDriveToken?.(token,uid)){
  pendingDriveCredential=null;
 }
}
async function signIn(button){
 if(!configured) return openAccount();
 if(loginInProgress) return;
 if(!auth){ alert('Firebase authentication is not ready. Check your connection, then reload PsychDesk in Chrome.'); return; }
 const finish=window.PsychDeskFeedback?.(button);
 loginInProgress=true;lastError='';updateBadge();window.PsychDeskSetup?.start?.();
 try {
  const provider=new GoogleAuthProvider();
  // A deployed backend requests offline Drive permission separately (only once).
   // Avoid competing short-lived Firebase popup tokens overwriting the restored grant.
   if(!window.PsychDeskDrivePersistence?.enabled?.())provider.addScope(DRIVE_FILE_SCOPE);
  const result=await signInWithPopup(auth,provider);
  const credential=GoogleAuthProvider.credentialFromResult(result);
  if(credential?.accessToken && result?.user?.uid){
   pendingDriveCredential={uid:result.user.uid,token:credential.accessToken};
   deliverDriveCredential();
  }
  const loginEvent=new Event('psychdesk:login-complete');
  loginEvent.driveGranted=Boolean(credential?.accessToken);
  window.dispatchEvent(loginEvent);
  finish?.('success');
 }
 catch(e){
  finish?.('error');
  const code=e?.code||'unknown-error';
  lastError=code+': '+messageError(e);
  const hints={
   'auth/cancelled-popup-request':'A second sign-in popup request interrupted the first. Close extra login tabs, open PsychDesk directly in Chrome, then tap Continue with Google once.',
   'auth/popup-blocked':'The browser blocked the Google login window. Open PsychDesk directly in Google Chrome, allow popups, and retry.',
   'auth/popup-closed-by-user':'The Google login window closed before completion. Open the website directly in Chrome and retry.',
   'auth/unauthorized-domain':'Add sid964.github.io in Firebase Authentication > Settings > Authorized domains.',
   'auth/operation-not-allowed':'Enable Google under Firebase Authentication > Sign-in method and save it.',
   'auth/invalid-api-key':'Check the public Firebase web configuration.',
   'auth/network-request-failed':'Check your connection, disable aggressive browser blocking, and retry.',
   'auth/internal-error':'Retry in Chrome. If the problem continues, capture this error code.'
  };
  console.error('PsychDesk Google sign-in failed',code,e);
  updateBadge();
  if(window.PsychDeskSetup?.fail) window.PsychDeskSetup.fail('Google sign-in failed: '+lastError, code); else alert('Google sign-in failed.\n\nError: '+lastError+'\n\n'+(hints[code]||'Try Chrome and share the exact error code.')+'\n\nWebsite: '+location.origin+location.pathname);
 }finally{loginInProgress=false;}
}
async function accountChanged(next){
 // Firebase may resolve its initial signed-out state after the guest has
 // already begun writing. No identity changed: keep that editor/reader open.
 // A cached signed-in workspace must still switch safely back to guest below.
 if(!next&&!user&&core.getStorageKey()==='psychdesk-v1'){updateBadge();return;}
 // Flush the old account's editor while it still has its original owner.
 // A returning visitor is already at this account's desk: what they have just opened stays open.
 const resumed=next&&!user&&core.getStorageKey()==='psychdesk-user-'+next.uid;
 if(!resumed)core.closeModal({force:true});
 accountEpoch++;
 // Clear independent Drive authority and pending file operations, including sign-out in another tab.
 window.PsychDeskCloud?.resetSession?.({keepRefreshSession:Boolean(next && (!user || user.uid===next.uid))});
 clearTimeout(syncTimer); if(unsubscribe){unsubscribe();unsubscribe=null;}
 signedInReady=false;busy=false;dirty=false;conflict=false;lastError='';revision=0;changes=0;
 if(!next){ pendingDriveCredential=null;user=null;try{localStorage.removeItem('psychdesk-last-user-v3');}catch{}core.useStorageKey('psychdesk-v1');updateBadge();return; }
 // The old offline-only data stays under psychdesk-v1, even after account login.
 let oldGuest=null;
 try{oldGuest=JSON.parse(localStorage.getItem('psychdesk-v1')||'null');}
 catch{oldGuest=null;} // Bad guest JSON must not prevent loading a valid Google account.
 if(!valid(oldGuest))oldGuest=core.getStorageKey()==='psychdesk-v1'?core.getData():{version:2,subjects:[],tasks:[],cards:[],sessions:[]};
 user=next;localGuest=structuredClone(oldGuest);
 try{localStorage.setItem('psychdesk-last-user-v3',next.uid);}catch{}
 core.useStorageKey('psychdesk-user-'+next.uid);
  window.dispatchEvent(new Event('psychdesk:identity-ready'));
  // A same-tab Drive grant should not depend on a successful Firestore data fetch.
  void window.PsychDeskCloud?.restoreDriveSession?.();
 try{
  dirty=localStorage.getItem(uidKey('pending'))==='1';
  revision=Number(localStorage.getItem(uidKey('revision'))||0);
 }catch{
  dirty=true;
  revision=0;
  lastError='Browser storage cannot be read. Export a safety backup before syncing.';
 }
 updateBadge();
 if(!navigator.onLine){lastError='Offline: saved on this device; reconnect to check cloud data.';updateBadge();return;}
 try { await initializeAccount(); }
 catch(e){if(user!==next)return;lastError='Could not load cloud: '+messageError(e); signedInReady=false;updateBadge();console.error(e);}
}
// A cloud load can add local-only annotations. Send that union back after
// adopting the remote revision, with the normal conflict and byte checks.
// Compare only ordinary study data. Reader data has its own merge rules;
// unrelated notebook/card conflicts continue to use the existing account UI.
function canonical(value){
 if(Array.isArray(value))return value.map(canonical);
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().filter(k=>value[k]!==undefined).map(k=>[k,canonical(value[k])]));
 return value;
}
function ordinaryState(data){
 const copy={...data};delete copy.readers;delete copy.readersMigrated;delete copy.exportedAt;
 for(const [key,value] of Object.entries(copy))if(Array.isArray(value)&&!value.length)delete copy[key];
 return JSON.stringify(canonical(copy));
}
function fingerprint(text){
 let a=0xdeadbeef,b=0x41c6ce57;
 for(let i=0;i<text.length;i++){a=Math.imul(a^text.charCodeAt(i),2654435761);b=Math.imul(b^text.charCodeAt(i),1597334677);}
 return (a>>>0).toString(36)+'-'+(b>>>0).toString(36)+'-'+text.length;
}
function cloudBase(){
 try{return JSON.parse(localStorage.getItem(uidKey('reader-cloud-base'))||'null');}catch{return null;}
}
function storeCloudBase(study,rev){
 try{localStorage.setItem(uidKey('reader-cloud-base'),JSON.stringify({revision:rev,ordinary:fingerprint(ordinaryState(study))}));}catch{}
}
function readingDiff(a,b){return JSON.stringify(canonical(a.readers||{}))!==JSON.stringify(canonical(b.readers||{}));}
function reconcileReading(local,remote,base,force=false){
 if(!force&&!readingDiff(local,remote))return null;
 const l=ordinaryState(local),r=ordinaryState(remote),same=l===r;
 const localUnchanged=base?.ordinary===fingerprint(l),remoteUnchanged=base?.ordinary===fingerprint(r);
 if(!force&&!same&&!localUnchanged&&!remoteUnchanged)return null;
 const chosen=!force&&!same&&localUnchanged?remote:local;
 return {...chosen,readers:core.combineReaders(local.readers,remote.readers),readersMigrated:local.readersMigrated||remote.readersMigrated};
}
function publishMergedReading(remote){
 if(readingDiff(remote,core.getData())){
  notePending(true);scheduleSync();
 }
}
async function initializeAccount(){
 if(!user||!navigator.onLine)return;
 const epoch=accountEpoch, changesAtStart=changes;
 const snapshot=await getDocFromServer(refFor());
 if(epoch!==accountEpoch)return;
 const remote=snapshot.exists()?snapshot.data():null;
 const remoteData=remote?decodeCloudData(remote):null;
 const remoteRev=Number(remote?.revision)||0;
 // Edits made while a slow fetch was in flight must never be replaced by its result.
 if(changes!==changesAtStart){
  notePending(true);conflict=true;signedInReady=true;updateBadge();
  notify('You edited while cloud data was loading. Open Account to choose which copy to keep.');
  return;
 }
 if(remote){
  if(dirty && ownSave(remote,lastPosted()))rememberRevision(remoteRev);
  if(dirty && revision !== remoteRev){
   const merged=reconcileReading(core.getData(),remoteData,cloudBase());
   if(merged){
    core.replaceData(merged);rememberRevision(remoteRev);storeCloudBase(remoteData,remoteRev);
    signedInReady=true;notePending(true);await syncNow();
   }else{
    conflict=true;signedInReady=true;updateBadge();notify('Your offline changes differ from the cloud. Open Account to choose a copy.');
   }
  }else if(dirty && revision === remoteRev){
   signedInReady=true;await syncNow();
  }else{
   core.replaceData(remoteData);
   rememberRevision(remoteRev);storeCloudBase(remoteData,remoteRev);notePending(false);signedInReady=true;publishMergedReading(remoteData);updateBadge();
  }
 }else{
  // First sign-in on an empty account: offer migration of old offline study data.
  if(!isCustomized(core.getData()) && isCustomized(localGuest)){
   if(confirm('This Google account has no PsychDesk data yet. Import the study notes and progress from this device into your account?\n\nCancel to start with a fresh planner; your old offline data will remain saved.')) core.replaceData(sanitize(localGuest));
  }
  revision=0;signedInReady=true;notePending(true);await syncNow();
 }
 if(epoch!==accountEpoch)return;
 if(core.ensureSubjectDepartments())core.save();
 window.dispatchEvent(new Event('psychdesk:account-ready'));
 // Subscribe after initial load. Newer remote changes only apply when local work is fully saved.
 if(unsubscribe)unsubscribe();
 const sessionUid=user.uid;
 unsubscribe=onSnapshot(refFor(), snap=>{
  if(epoch!==accountEpoch||!user||user.uid!==sessionUid||!signedInReady||!snap.exists()||snap.metadata.hasPendingWrites)return;
  const record=snap.data(), nextRev=Number(record.revision)||0;
  if(nextRev<=revision)return;
  if(busy)return; // This may be the acknowledgement of our own transaction.
  if(browserId&&record.browser===browserId){
   core.takeOtherTab?.();rememberRevision(nextRev);if(dirty)scheduleSync();else updateBadge();return;
  }
  // Another tab still has work to upload; replacing the shared record here would lose it.
  if(!dirty&&pendingInStorage())return;
  let incoming;
  try{incoming=decodeCloudData(record);}
  catch(e){conflict=true;lastError=messageError(e);updateBadge();return;}
  if(dirty||document.querySelector('#modalRoot .modal')){
   const merged=!document.querySelector('#modalRoot .modal')&&reconcileReading(core.getData(),incoming,cloudBase());
   if(!merged){conflict=true;updateBadge();return;}
   try{core.replaceData(merged);rememberRevision(nextRev);storeCloudBase(incoming,nextRev);notePending(true);scheduleSync();}
   catch(e){conflict=true;lastError=messageError(e);updateBadge();}
   return;
  }
  try{core.replaceData(incoming);rememberRevision(nextRev);storeCloudBase(incoming,nextRev);publishMergedReading(incoming);updateBadge();}
  catch(e){conflict=true;lastError='Could not preserve this cloud update on device: '+messageError(e);updateBadge();}
 }, e=>{if(epoch!==accountEpoch)return;lastError='Realtime sync stopped: '+messageError(e);updateBadge();});
}
async function syncNow(force=false,button){
 if(!user||!signedInReady||busy||(!dirty&&!force)||conflict&&!force)return;
 if(!navigator.onLine){lastError='Offline';updateBadge();return;}
 const posted=lastPosted(),noteAs=postedKey(); // Read before the stored record, which then holds at least that much.
 adoptStoredRevision();
 const startUid=user.uid, epoch=accountEpoch, ref=refFor(), oldRev=revision, seq=changes, sent=storedText();
 const local=structuredClone(core.getData()),base=cloudBase();
 let encoded,uploaded=local;
 try{encoded=encodeCloudData(local);}
 catch(e){lastError=messageError(e);notify(lastError);return;}
 const finish=window.PsychDeskFeedback?.(button);
 busy=true;lastError='';updateBadge();
 try {
  const newRev=await runTransaction(db,async tx=>{
   const snap=await tx.get(ref),currentRev=snap.exists()?Number(snap.data().revision)||0:0;
   uploaded=local;
   const record=snap.exists()?snap.data():null,elsewhere=currentRev!==oldRev&&!ownSave(record,posted);
   if(record&&(record.data||record.dataJson)){
    const remote=decodeCloudData(record);
    if(force||elsewhere){
     uploaded=reconcileReading(local,remote,base,force);
     if(!uploaded)throw Error('CHANGED_ELSEWHERE');
    }else if(readingDiff(local,remote))uploaded={...local,readers:core.combineReaders(local.readers,remote.readers)};
   }else if(!force&&elsewhere)throw Error('CHANGED_ELSEWHERE');
   encoded=encodeCloudData(uploaded);
   const nr=currentRev+1;
   try{localStorage.setItem(noteAs,fingerprint(encoded.dataJson));}catch{}
   tx.set(ref,{revision:nr,...encoded,browser:browserId,updatedAt:serverTimestamp()});
   return nr;
  });
  if(epoch!==accountEpoch||!user||user.uid!==startUid)return;
  const unchanged=seq===changes&&storedText()===sent;
  // A newer local edit may have arrived while the transaction was pending.
  if(ordinaryState(uploaded)!==ordinaryState(local)&&!unchanged){
   core.commitChange(d=>{d.readers=core.combineReaders(d.readers,uploaded.readers);});
   rememberRevision(newRev);storeCloudBase(uploaded,newRev);notePending(true);
   conflict=true;notify('Cloud study data changed during a new local edit. Open Account to reconcile the remaining study changes.');
   return;
  }
  if(unchanged&&(readingDiff(uploaded,local)||ordinaryState(uploaded)!==ordinaryState(local)))core.replaceData(uploaded);
  else if(readingDiff(uploaded,local))core.commitChange(d=>{d.readers=core.combineReaders(d.readers,uploaded.readers);});
  rememberRevision(newRev);storeCloudBase(uploaded,newRev);
  if(unchanged)notePending(false);
  else if(seq!==changes)notePending(true);
  else dirty=false; // A second tab saved meanwhile. It uploads that itself; the stored flag stays set.
  conflict=false;lastError='';
  finish?.('success');
 }catch(e){
  if(epoch!==accountEpoch)return;
  finish?.('error');
  if(messageError(e).includes('CHANGED_ELSEWHERE')){
   conflict=true;lastError='';core.toast('Cloud changed on another device. Open Account to resolve.');
  }else lastError=messageError(e);
 }finally{finish?.();if(epoch===accountEpoch){busy=false;updateBadge();if(dirty&&!conflict&&!lastError)scheduleSync();}}
}
function scheduleSync(){if(!user||!signedInReady||conflict)return;clearTimeout(syncTimer);syncTimer=setTimeout(()=>syncNow(),1300);updateBadge();}
async function reloadCloud(button){
 if(!user||!navigator.onLine)return alert('Sign in and connect to the internet first.');
 if(dirty && !confirm('This device has UNSYNCED changes. Loading the cloud will replace them. Export a JSON backup first if you want to preserve them. Continue?'))return;
 const epoch=accountEpoch, changesAtStart=changes;
 const finish=window.PsychDeskFeedback?.(button);
 try{
  const snap=await getDocFromServer(refFor());if(epoch!==accountEpoch)return;if(!snap.exists())throw Error('No compatible data saved to cloud yet.');
  if(changes!==changesAtStart)throw Error('You made new edits while the cloud copy was loading. Nothing was replaced. Retry when you are ready.');
  const restored=decodeCloudData(snap.data());
  core.replaceData(restored);rememberRevision(Number(snap.data().revision)||0);storeCloudBase(restored,revision);
  notePending(false);conflict=false;lastError='';signedInReady=true;publishMergedReading(restored);core.closeModal();notify('Latest cloud progress loaded');
  finish?.('success');
 }catch(e){if(epoch===accountEpoch){finish?.('error');alert('Could not reload: '+messageError(e));}}
 finally{finish?.();}
}
async function overwriteCloud(button){
 if(!user||!navigator.onLine)return alert('Sign in and connect to the internet first.');
 if(!confirm('Replace the Google cloud copy with ALL notes, flashcards, subjects and progress currently shown on this device? Work from other devices may be lost. Export a backup first.'))return;
 conflict=false;lastError='';notePending(true);signedInReady=true;
 await syncNow(true,button);if(!dirty){core.closeModal();notify('Device data uploaded to Google account')}else{alert('Cloud upload failed: '+(lastError||'Unknown error'));openAccount()}
}
function exportAccountBackup(){
 const blob=new Blob([JSON.stringify({...core.getData(),exportedAt:new Date().toISOString()},null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='psychdesk-cloud-safety-backup.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
async function leaveAccount(button){
 if(!user)return;
 if(dirty && !confirm('There are unsynced changes on this device. Sign out anyway? Local account data will stay in this browser but may not appear elsewhere.'))return;
 // Writing that could not be stored stays open; signing out would take it away.
 if(core.closeModal()===false)return;
 const finish=window.PsychDeskFeedback?.(button);
 try{await signOut(auth);finish?.('success');}
 catch(error){finish?.('error');throw error;}
}
// How the sync stands, for the account window; updateBadge keeps it current while the window is open.
function stateWords(){return conflict?'This device and your account hold different work.':lastError?lastError:!navigator.onLine?'You are offline. Your work is saved on this device and syncs when you are back online.':dirty?'Saved on this device. Waiting to sync.':signedInReady?'Everything is synced.':'Connecting…';}
function openAccount(){
 const h=core.esc;
 const body=!configured?`<div class="account-callout">Firebase is not configured yet. Open <b>firebase-config.js</b>, insert your project's public web app config, enable Google Authentication and create Firestore. Read <b>README.md</b> in the package for setup and deployment.</div><p class="account-meta">Host PsychDesk on Firebase Hosting for reliable Google sign-in. Never put private API keys or service account secrets in the public config.</p>`
 : !user?`<p class="note">Use one Google account for your study notes, tasks, flashcards and progress on all your devices. The first sign-in imports your offline work if your cloud account is empty.</p><button class="primary" style="width:100%" data-firebase="signin">Continue with Google</button><p class="account-meta">Google Drive backup requires a separate Drive permission. Signing in here creates the study-cloud connection.</p>`
 :`<p><strong>${h(user.displayName||'Google account')}</strong><br><span class="account-meta">${h(user.email||'')}</span></p><p class="account-state" role="status">${h(stateWords())}</p>
 ${conflict?'<div class="account-callout">Nothing has been overwritten. Download a safety backup first, then choose which version to keep.</div><div class="button-row"><button class="primary" data-firebase="backup">Download safety backup</button></div><div class="button-row"><button class="secondary" data-firebase="reload">Keep the account version</button><button class="secondary" data-firebase="overwrite">Keep this device’s version</button></div>'
 :`<div class="button-row"><button class="primary" data-firebase="sync">Sync now</button><button class="secondary" data-firebase="backup">Download a backup</button></div>
 <details class="account-more"><summary>Fix a sync problem</summary><p class="note">Each of these replaces one copy with the other. Download a backup first.</p><div class="button-row"><button class="secondary" data-firebase="reload">Use the account version here</button><button class="secondary" data-firebase="overwrite">Replace the account version with this device</button></div></details>`}
 <div class="button-row"><button class="secondary" data-firebase="signout">Sign out</button></div>
 <p class="account-meta">Changes sync by themselves after you save. Signing out keeps your work on this device and disconnects Google Drive in this tab.</p>`;
 core.openModal('Google account & study sync',`<div class="settings-section">${body}</div>`);
}
window.PsychDeskFirebase={
 openAccount,getUserId:()=>user?.uid||null,
  getIdToken:async()=>user&&auth?.currentUser?.uid===user.uid?auth.currentUser.getIdToken():null,
 getConnectionStatus:()=>({
  signedIn:!!user, email:user?.email||'', uid:user?.uid||'',
  synced:!!user&&signedInReady&&!dirty&&!busy&&!conflict&&!lastError&&navigator.onLine,
  loading:!!user&&(!signedInReady||busy||dirty)&&!lastError&&!conflict&&navigator.onLine,
  conflict, error:lastError, online:navigator.onLine, dirty
 })
};
accountBtn?.addEventListener('click',openAccount);
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-firebase]');if(!b)return;e.preventDefault();
 const a=b.dataset.firebase;
 if(a==='signin')signIn(b);
 else if(a==='backup')exportAccountBackup();
 else if(a==='reload')reloadCloud(b);
 else if(a==='overwrite')overwriteCloud(b);
 else if(a==='sync') {if(conflict)alert('Resolve the conflict by loading cloud or explicitly replacing cloud.');else {notePending(true);syncNow(false,b);}}
 else if(a==='signout')leaveAccount(b);
});
window.addEventListener('psychdesk:changed',()=>{if(!user)return;changes++;notePending(true);if(signedInReady)scheduleSync();else updateBadge();});
window.addEventListener('online',async()=>{
 lastError='';
 try{if(user&&!signedInReady)await initializeAccount();else if(user&&dirty&&!conflict)scheduleSync();}
 catch(error){lastError='Could not reconnect: '+messageError(error);}
 updateBadge();
});
window.addEventListener('offline',updateBadge);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&user&&dirty&&!conflict)scheduleSync();});
if(!configured){updateBadge();}
else{
 try {
  const firebaseApp=initializeApp(config);
  auth=getAuth(firebaseApp);db=getFirestore(firebaseApp);
  onAuthStateChanged(auth, next=>{
   accountChanging=true;
   return Promise.resolve(accountChanged(next)).catch(e=>{
    lastError='Account initialization: '+messageError(e);updateBadge();
   }).finally(()=>{
    accountChanging=false;
    if(!next) pendingDriveCredential=null;
    else deliverDriveCredential();
   });
  },e=>{lastError=messageError(e);updateBadge()});
  updateBadge();
 } catch(e){lastError='Firebase initialization: '+messageError(e);updateBadge();}
}

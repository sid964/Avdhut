/* Google for the browser tests: sign-in, the cloud record and the Drive owner check, kept in this process.
   firebase-sync.js runs unchanged; only the three Firebase files it imports are replaced. Made-up people only.

   The stand-in decides who is signed in and refuses what firestore.rules refuses, so a page cannot pass a test
   by claiming to be someone. A commit is refused when the record has moved on, as a Firestore transaction is. */
'use strict';
const person=name=>({uid:name.toLowerCase()+'-uid',email:name.toLowerCase()+'@example.test',displayName:name});
const MODULES={
 app:`export const initializeApp=config=>({config});`,
 auth:`
const listeners=[];let current=null;
const become=user=>{current=user&&{...user,getIdToken:async()=>'made-up'};return Promise.all(listeners.map(tell=>tell(current)));};
export const getAuth=()=>({get currentUser(){return current}});
export class GoogleAuthProvider{addScope(){} static credentialFromResult(result){return result.credential}}
export const onAuthStateChanged=(_auth,tell)=>{listeners.push(tell);__google('who').then(({user})=>{current=user&&{...user,getIdToken:async()=>'made-up'};tell(current);});};
export const signInWithPopup=async()=>{const {user,token,error}=await __google('signIn');if(error)throw Object.assign(Error(error),{code:error});await become(user);return {user:current,credential:{accessToken:token}};};
export const signOut=async()=>{await __google('signOut');await become(null);};`,
 firestore:`
const watching=new Map();let next=0;
const ask=async(...args)=>{if(!navigator.onLine)throw Object.assign(Error('client is offline'),{code:'unavailable'});const answer=await __google(...args);if(answer.error)throw Object.assign(Error(answer.error),{code:answer.error});return answer;};
const seen=({data})=>({exists:()=>Boolean(data),data:()=>structuredClone(data),metadata:{hasPendingWrites:false}});
window.__googleNews=(id,answer)=>watching.get(id)?.(seen(answer));
export const getFirestore=()=>({});
export const doc=(_db,...path)=>({path:path.join('/')});
export const serverTimestamp=()=>new Date().toISOString();
export const getDocFromServer=async ref=>seen(await ask('read',ref.path));
export const runTransaction=async(_db,work)=>{for(let i=0;i<5;i++){
 let found,write;const result=await work({get:async ref=>seen(found=await ask('read',ref.path)),set:(ref,data)=>{write=[ref.path,data];}});
 if(!(await ask('commit',...write,found.version)).moved)return result;
}throw Error('The record kept changing');};
export const onSnapshot=(ref,tell,fail)=>{const id=++next;watching.set(id,tell);ask('watch',ref.path,id).then(answer=>watching.get(id)?.(seen(answer)),fail);return()=>{watching.delete(id);__google('unwatch',id);};};`
};
function google(){
 const records=new Map(),devices=new Set(),refused=[],versions=[];
 const allowed=(device,path)=>device.user&&path==='users/'+device.user.uid+'/psychdesk/state';
 const answer=path=>records.get(path)||{data:null,version:0};
 const news=path=>{for(const device of devices)for(const [key,watch] of device.watches)if(watch.path===path){
  if(device.offline)watch.missed=true;else void device.page(key)?.evaluate(([id,found])=>window.__googleNews(id,found),[watch.id,answer(path)]).catch(()=>{});
 }};
 return {
  refused,versions, // every version that was saved, oldest first
  record:name=>records.get('users/'+person(name).uid+'/psychdesk/state')?.data||null,
  study:name=>{const data=records.get('users/'+person(name).uid+'/psychdesk/state')?.data;return data?JSON.parse(data.dataJson):null;},
  put(name,data){const path='users/'+person(name).uid+'/psychdesk/state';records.set(path,{data,version:answer(path).version+1});news(path);},
  /** A browser on which this stand-in answers for Google. `choose` is the account its Google window offers. */
  async device(context,{choose=''}={}){
   // `hold(page)` keeps back the next answer to that page until the returned function is called.
   const device={user:null,choose,offline:false,fail:'',held:null,hold(page){let release;device.held={page,asked:null,wait:new Promise(done=>{release=done;})};device.held.reached=new Promise(done=>{device.held.asked=done;});return {reached:device.held.reached,release};},watches:new Map(),pages:new Map(),page:key=>device.pages.get(key.split(':')[0]),
    async goOffline(){device.offline=true;await context.setOffline(true);},
    async goOnline(){device.offline=false;await context.setOffline(false);for(const watch of device.watches.values())if(watch.missed){watch.missed=false;news(watch.path);}}};
   devices.add(device);context.on('close',()=>devices.delete(device));
   let pages=0;const ids=new WeakMap();
   const actions={
    who:()=>({user:device.user}),
    signIn:()=>{if(!device.choose)return {error:'auth/popup-closed-by-user'};device.user=person(device.choose);return {user:device.user,token:'drive-of-'+device.choose};},
    signOut:()=>{device.user=null;device.watches.clear();return {};},
    read:(_page,path)=>allowed(device,path)?answer(path):(refused.push(path),{error:'permission-denied'}),
    commit:(_page,path,data,version)=>{
     if(!allowed(device,path)){refused.push(path);return {error:'permission-denied'};}
     if(device.fail==='before')return {error:'unavailable'};
     if(answer(path).version!==version)return {moved:true};
     records.set(path,{data,version:version+1});versions.push({path,study:JSON.parse(data.dataJson)});news(path);
     return device.fail==='after'?{error:'unavailable'}:{};
    },
    watch:(page,path,id)=>{if(!allowed(device,path)){refused.push(path);return {error:'permission-denied'};}device.watches.set(ids.get(page)+':'+id,{path,id});return answer(path);},
    unwatch:(page,id)=>{device.watches.delete(ids.get(page)+':'+id);return {};}
   };
   await context.exposeBinding('__google',({page},action,...args)=>{if(!ids.has(page)){ids.set(page,String(++pages));device.pages.set(ids.get(page),page);}
    const answer=actions[action](page,...args),held=device.held;if(held?.page!==page)return answer;
    device.held=null;held.asked();return held.wait.then(()=>answer);});
   await context.route(/^https:\/\/(?!localhost)/,route=>{
    const url=route.request().url(),name=url.match(/firebasejs\/[\d.]+\/firebase-(\w+)\.js$/)?.[1];
    if(MODULES[name])return route.fulfill({contentType:'text/javascript',body:MODULES[name],headers:{'access-control-allow-origin':'*'}});
    const token=(route.request().headers().authorization||'').match(/drive-of-(\w+)/)?.[1];
    if(token&&url.includes('/drive/v3/about'))return route.fulfill({json:{user:{emailAddress:person(token).email}},headers:{'access-control-allow-origin':'*'}});
    return route.abort();
   });
   return device;
  }
 };
}
module.exports={google,person};

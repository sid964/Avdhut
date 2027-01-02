/* The request handler itself (functions/index.js), with stand-ins for Firebase and Google in memory.
   Made-up identities and tokens only; nothing leaves this process. */
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),Module=require('node:module');
const {decrypt,SCOPE}=require('../lib/oauth');
const KEY=crypto.randomBytes(32).toString('base64'),OTHER_KEY=crypto.randomBytes(32).toString('base64');
const store=new Map(),people={};let google,revoked,used;
const ref=uid=>({
 get:async()=>{const found=store.get(uid);return {exists:Boolean(found),data:()=>found};},set:async value=>{store.set(uid,value)},
 update:async value=>{store.set(uid,{...store.get(uid),...value})},delete:async()=>{store.delete(uid)}
});
const standIns={
 'firebase-functions/v2/https':{onRequest:(options,handler)=>handler},
 'firebase-admin/app':{initializeApp(){}},
 'firebase-admin/auth':{getAuth:()=>({verifyIdToken:async token=>{if(!people[token])throw Error('bad token');return people[token];}})},
 'firebase-admin/firestore':{getFirestore:()=>({collection:()=>({doc:ref})}),FieldValue:{serverTimestamp:()=>'now'}}
};
const load=Module._load;let handler;
test.before(()=>{Module._load=function(name,...rest){return standIns[name]||load.call(this,name,...rest)};handler=require('../index.js').psychdeskDriveAuth;Module._load=load;});
const person=(uid,provider='google.com')=>({uid,email:uid+'@example.test',email_verified:true,firebase:{sign_in_provider:provider}});
const realFetch=globalThis.fetch,realError=console.error;
test.beforeEach(()=>{
 store.clear();revoked=[];used=[];Object.assign(people,{alice:person('alice'),bob:person('bob'),visitor:person('visitor','anonymous')});
 google={owner:'alice@example.test',grant:{access_token:'access',refresh_token:'refresh-of-alice',scope:SCOPE,expires_in:3600}};
 process.env.DRIVE_TOKEN_KEY=KEY;process.env.GOOGLE_DRIVE_CLIENT_SECRET='made-up';console.error=()=>{};
 globalThis.fetch=async(url,options={})=>{
  const body=new URLSearchParams(String(options.body||''));
  if(String(url).endsWith('/revoke')){revoked.push(body.get('token'));return {ok:true,json:async()=>({})};}
  if(body.get('refresh_token'))used.push(body.get('refresh_token'));
  if(String(url).endsWith('/token'))return {ok:!google.error,json:async()=>google.error?{error:google.error}:google.grant};
  if(String(url).includes('/about'))return {ok:true,json:async()=>({user:{emailAddress:google.owner}})};
  throw Error('unexpected request');
 };
});
test.after(()=>{globalThis.fetch=realFetch;console.error=realError;});
async function ask(who,action,headers={}){
 const out={};await handler({method:'POST',headers:{origin:'https://sid964.github.io','x-requested-with':'XmlHttpRequest',...(who?{authorization:'Bearer '+who}:{}),...headers},body:{action,code:'made-up-code'}},
  {set(){return this},status(code){out.status=code;return {json:body=>Object.assign(out,body)}}});
 return out;
}
test('the owner connects, gets short access, and disconnects; the grant is stored encrypted',async()=>{
 assert.equal((await ask('alice','exchange')).status,200);
 assert.doesNotMatch(JSON.stringify(store.get('alice')),/refresh-of-alice/);assert.equal(decrypt(store.get('alice').token,KEY),'refresh-of-alice');
 const access=await ask('alice','token');assert.equal(access.status,200);assert.equal(access.accessToken,'access');assert.doesNotMatch(JSON.stringify(access),/refresh-of-alice/);
 assert.equal((await ask('alice','disconnect')).status,200);assert.equal(store.size,0);assert.deepEqual(revoked,['refresh-of-alice']);
});
test('nobody else reaches the grant: no sign-in, another user, an anonymous user, another site',async()=>{
 await ask('alice','exchange');
 for(const action of ['token','disconnect','exchange']){
  assert.equal((await ask('',action)).status,401);assert.equal((await ask('made-up',action)).status,401);
  assert.equal((await ask('visitor',action)).status,403);assert.equal((await ask('alice',action,{origin:'https://evil.example'})).status,403);
  assert.equal((await ask('alice',action,{'x-requested-with':''})).status,403);
 }
 assert.equal((await ask('bob','token')).status,404);assert.equal((await ask('bob','disconnect')).status,200);
 assert.equal((await ask('bob','exchange')).error,'WRONG_GOOGLE_ACCOUNT');
 assert.deepEqual([...store.keys()],['alice']);assert.deepEqual(revoked,[]);
});
test('a Drive of a different Google account is not connected',async()=>{
 google.owner='mallory@example.test';const answer=await ask('alice','exchange');
 assert.equal(answer.status,403);assert.equal(answer.error,'WRONG_GOOGLE_ACCOUNT');assert.equal(store.size,0);
});
test('a grant copied to another person gives that person nothing',async()=>{
 await ask('alice','exchange');store.set('bob',{...store.get('alice')});
 assert.equal((await ask('bob','token')).error,'WRONG_GOOGLE_ACCOUNT');assert.deepEqual(used,[],'the other person’s permission is not even tried');
 store.get('bob').email='bob@example.test';assert.equal((await ask('bob','token')).error,'WRONG_GOOGLE_ACCOUNT');
});
test('after the encryption key was replaced, or a grant was damaged, a person can still disconnect and reconnect',async()=>{
 for(const spoil of [()=>{process.env.DRIVE_TOKEN_KEY=OTHER_KEY;},()=>{store.get('alice').token='damaged';}]){
  store.clear();process.env.DRIVE_TOKEN_KEY=KEY;await ask('alice','exchange');spoil();
  const access=await ask('alice','token');assert.equal(access.status,401);assert.equal(access.error,'RECONNECT_REQUIRED');
  assert.ok(store.has('alice'),'asking for access never removes a grant that only the key cannot open');
  const full=google.grant;google.grant={...full,refresh_token:undefined};
  assert.equal((await ask('alice','exchange')).error,'REFRESH_TOKEN_NOT_ISSUED');
  google.grant=full;assert.equal((await ask('alice','exchange')).status,200);assert.equal((await ask('alice','token')).status,200);
  spoil();if(process.env.DRIVE_TOKEN_KEY===OTHER_KEY)process.env.DRIVE_TOKEN_KEY=KEY;
  assert.equal((await ask('alice','disconnect')).status,200);assert.equal(store.size,0);
 }
});
test('a key that is not a key is a fault of the server: nobody is told to reconnect, but disconnecting works',async()=>{
 await ask('alice','exchange');process.env.DRIVE_TOKEN_KEY='not-a-key';
 assert.equal((await ask('alice','token')).status,503);assert.ok(store.has('alice'));
 assert.equal((await ask('alice','disconnect')).status,200);assert.equal(store.size,0);
});
test('access withdrawn at Google removes the grant; any other Google fault keeps it',async()=>{
 await ask('alice','exchange');google.error='temporarily_unavailable';assert.equal((await ask('alice','token')).status,503);assert.ok(store.has('alice'));
 google.error='invalid_grant';assert.equal((await ask('alice','token')).error,'RECONNECT_REQUIRED');assert.equal(store.size,0);
});

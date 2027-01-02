/* From the previous release to this one, in a browser that has the old one open and cached.
   The previous release is taken from git: PSYCHDESK_PREVIOUS_REF, or on a branch the place where it left main,
   or the parent commit. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const {execFileSync}=require('node:child_process'),{chromium}=require('playwright');
const current=path.resolve(__dirname,'..'),git=(...args)=>execFileSync('git',args,{cwd:current,maxBuffer:1<<28});
const branchedAt=()=>{try{const at=String(git('merge-base','HEAD','origin/main')).trim();return at===String(git('rev-parse','HEAD')).trim()?'':at;}catch{return '';}};
const ref=process.env.PSYCHDESK_PREVIOUS_REF||branchedAt()||(git('status','--porcelain','--untracked-files=no').length?'HEAD':'HEAD^1');
// What visitors receive: not the documents, tests, tools and server code, which are in the same folder.
const published=name=>/\.(?:js|css|html|json|svg|png|webp|woff2|txt|mesh|webmanifest)$/.test(name)&&!/^(?:docs|tests|scripts|functions|automation\/scripts|browser-audit-artifacts|\.[^/]+)\//.test(name)&&!['versions.lock.json','firebase.json'].includes(name);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
const stamp=root=>fs.readFileSync(path.join(root,'index.html'),'utf8').match(/app\.css\?v=\w+/)[0];
const cacheName=root=>/const CACHE='([^']+)'/.exec(fs.readFileSync(path.join(root,'sw.js'),'utf8'))[1];
(async()=>{
 const previous=fs.mkdtempSync(path.join(os.tmpdir(),'psychdesk-previous-'));
 let server,browser;
 try{
  execFileSync('tar',['-x','-C',previous],{input:git('archive',ref)});
  if(cacheName(previous)===cacheName(current)){
   // Without a new name, browsers that have been here keep the old files for good.
   const changed=String(git('diff','--name-only',ref)).split('\n').filter(published);
   assert.deepEqual(changed,[],'The site changed, but CACHE in sw.js has the same name as in '+ref);
   console.log('Same offline release as '+ref+': nothing to upgrade');return;
  }
  let root=previous;
  server=http.createServer((request,response)=>{
   let name=decodeURIComponent(new URL(request.url,'http://x').pathname);if(name.endsWith('/'))name+='index.html';
   const file=path.join(root,path.normalize(name));
   fs.readFile(file,(error,bytes)=>{
    if(error){response.writeHead(404);response.end();return;}
    response.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':name.endsWith('/sw.js')?'no-cache':'public, max-age=600'});response.end(bytes);
   });
  });
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const origin='http://127.0.0.1:'+server.address().port+'/';
  browser=await chromium.launch({args:['--disable-3d-apis']});
  const context=await browser.newContext({viewport:{width:1280,height:850},reducedMotion:'reduce'});
  await context.addInitScript(()=>localStorage.setItem('psychdesk-tour-v1','done'));
  await context.route(/gstatic|googleapis|google\.com|jsdelivr/,route=>route.abort());
  const ready=page=>page.waitForFunction(()=>window.PsychDeskCore&&/Bookshelf/.test(document.querySelector('#main h1')?.textContent||''));
  const style=page=>page.locator('link[href^="app.css"]').getAttribute('href');
  const one=await context.newPage(),two=await context.newPage();
  await one.goto(origin);await ready(one);await one.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:30000});
  await one.evaluate(()=>PsychDeskCore.commitChange(data=>data.notes.push({id:'kept',title:'Written before the update',body:''})));
  await two.goto(origin);await ready(two);assert.equal(await style(two),stamp(previous));
  let moved=0;two.on('framenavigated',frame=>{if(frame===two.mainFrame())moved++});
  root=current;
  await one.evaluate(()=>new Promise((resolve,reject)=>{
   setTimeout(()=>reject(Error('The new release never took over')),30000);
   navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true});
   navigator.serviceWorker.ready.then(registration=>registration.update()).catch(reject);
  }));
  assert.equal(moved,0,'An update must not reload an open tab');assert.equal(await style(two),stamp(previous));
  await one.waitForFunction(async name=>{const names=(await caches.keys()).filter(key=>key.startsWith('psychdesk-'));return names.length===1&&names[0]===name},cacheName(current));
  for(const page of [two,one]){await page.reload();await ready(page);assert.equal(await style(page),stamp(current),'A plain refresh shows the new release');}
  assert.ok(await one.evaluate(()=>PsychDeskCore.getData().notes.some(note=>note.id==='kept')),'Notes survive the update');
  await context.setOffline(true);await one.goto(origin+'index.html');await ready(one);assert.equal(await style(one),stamp(current));
  await one.goto(origin+'world/index.html');assert.equal(await one.locator('.world-places [data-visit]').count(),6);
  console.log('Upgrade from '+ref+' passed: '+cacheName(previous)+' to '+cacheName(current));
 }finally{await browser?.close();server?.close();fs.rmSync(previous,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exit(1);});

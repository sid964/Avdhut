const CACHE='psychdesk-academic-workspace-v158';const FILES=['./feature-loader.js','./offline-assets.js','./app.css','./fonts.css','./reader-theme.css','./reader-start.js','./reader-place.js','./reader-frame.js','./reader-page.css','./reader-type.js','./reader-grain.png','./vendor/fonts/type-latin.woff2','./vendor/fonts/type-latin-ext.woff2','./vendor/fonts/mono-latin.woff2','./vendor/fonts/display-latin-ext.woff2','./vendor/fonts/display-latin.woff2','./vendor/fonts/hand-latin.woff2','./vendor/fonts/read-greek.woff2','./vendor/fonts/read-latin-ext.woff2','./vendor/fonts/read-latin-italic.woff2','./vendor/fonts/read-latin.woff2','./vendor/fonts/ui-greek.woff2','./vendor/fonts/ui-latin-ext.woff2','./vendor/fonts/ui-latin.woff2','./book-covers/biological-psychology-14e.webp','./book-covers/counseling-psychotherapy-corey-9e.webp','./book-covers/dsm5-2013.webp','./book-covers/psychopathology-9e.webp','./book-covers/singh-research-methods.webp','./book-covers/abnormal-psychology-butcher.webp','./book-covers/social-psychology-branscombe-baron-14e.webp','./book-covers/cognitive-psychology-sternberg-6e.webp','./book-covers/biopsychology-pinel-11e.webp','./book-covers/psychology-ciccarelli-5e.webp','./book-covers/icd-11-cddr.webp','./book-covers/short-textbook-psychiatry-ahuja-7e.webp','./textbooks.html','./textbooks.css','./textbooks.js','./textbooks-data.js','./study-notes/search-index.json','./concepts/index.json','./concepts/short-textbook-psychiatry-ahuja-7e.json','./concepts/icd-11-cddr.json','./concepts/psychology-ciccarelli-5e.json','./concepts/biopsychology-pinel-11e.json','./concepts/cognitive-psychology-sternberg-6e.json','./concepts/social-psychology-branscombe-baron-14e.json','./concepts/abnormal-psychology-butcher.json','./study-notes/open.js','./study-notes/shell.html','./abnormal-psychology-butcher.html','./study-notes/abnormal-psychology-butcher.json','./social-psychology-branscombe-baron-14e.html','./study-notes/social-psychology-branscombe-baron-14e.json','./cognitive-psychology-sternberg-6e.html','./study-notes/cognitive-psychology-sternberg-6e.json','./biopsychology-pinel-11e.html','./study-notes/biopsychology-pinel-11e.json','./psychology-ciccarelli-5e.html','./study-notes/psychology-ciccarelli-5e.json','./icd-11-cddr.html','./study-notes/icd-11-cddr.json','./short-textbook-psychiatry-ahuja-7e.html','./study-notes/short-textbook-psychiatry-ahuja-7e.json','./motion-tokens.css','./book-motion.js','./silk-reader.css','./silk-reader.js','./vendor/gsap/gsap.min.js','./vendor/gsap/SplitText.min.js','./vendor/gsap/CustomEase.min.js','./vendor/gsap/Flip.min.js','./vendor/motion/spring.min.js','./shelf-3d.js','./practice-test.js','./study-notes/practice-index.json','./study-notes/practice-sources.json','./concept-search.js','./site-search.js','./topic-parts.json','./concepts.js','./concept-icons.js','./concept-experiments.js','./concept-scene.js','./vendor/three/three.subset.min.js','./companion-workspace.js','./psychopathology-9e.html','./psychopathology-assets/extra-diagrams.js','./biological-psychology-14e.html','./fast-pdf-reader.js','./bio-book-index.js','./book-suggestions.js','./book-suggestions.config.js','./book-catalog.js','./book-reader.js','./world/index.html','./world/world.css','./world/world.js','./world/world-ui.js','./world/world-bridge.js','./world/landscape.js','./world/places.js','./world/life.js','./lidar-scan.js','./motion-runtime.js','./autopilot/imports.js','./autopilot/preparation.js','./autopilot/studio.js','./autopilot/garden.js','./autopilot/worker.js','./automation/data/curated-concepts.json','./tour.js','./study-studio.js','./syllabus-data.js','./syllabus-links.js','./motion.js','./','./index.html','./app.js','./cloud.js','./materials.js','./theme.js','./sticky-notes.js','./study-extras.js','./study-boards.js','./phase3-knowledge.js','./phase4-garden.js','./phase5-chapters.js','./phase6-next-step.js','./phase7-weak-concepts.js','./phase8-reflection.js','./design-accessibility.js','./pdf-reader.js','./study-session.js','./psychology-data.js','./psychology-expanded-data.js','./psychology-knowledge.js','./psychology-imports.js','./psychology-online.js','./note-history.js','./psychopathology-course-data.js','./psychopathology-graph.js','./psychology-connections.js','./psychology-academic.js','./reference-manager.js','./ink-notes.js','./quick-note.js','./drive-indicator.js','./drive-persistence.js','./setup-status.js','./firebase-config.js','./firebase-sync.js','./page-ready.js','./manifest.webmanifest','./icons/icon-192.png','./icons/apple-touch-icon.png','./icons/icon-512.png','./topic-index.js'];
importScripts('./offline-assets.js');
const BOOT=new Set(["./theme.js", "./motion-runtime.js", "./motion.js", "./lidar-scan.js", "./feature-loader.js", "./app.js", "./ink-notes.js", "./cloud.js", "./drive-persistence.js", "./note-history.js", "./quick-note.js", "./drive-indicator.js", "./sticky-notes.js", "./setup-status.js", "./materials.js", "./study-extras.js", "./bio-book-index.js", "./psychology-connections.js", "./psychology-academic.js", "./pdf-reader.js", "./fast-pdf-reader.js", "./phase3-knowledge.js", "./phase4-garden.js", "./phase5-chapters.js", "./phase6-next-step.js", "./phase7-weak-concepts.js", "./phase8-reflection.js", "./study-session.js", "./book-catalog.js", "./textbooks-data.js", "./book-reader.js", "./book-suggestions.config.js", "./book-suggestions.js", "./study-studio.js", "./firebase-config.js", "./tour.js", "./design-accessibility.js", "./autopilot/garden.js", "./autopilot/studio.js", "./autopilot/preparation.js", "./autopilot/imports.js", "./world/world-bridge.js", "./book-motion.js", "./companion-workspace.js", "./firebase-sync.js", "./", "./index.html", "./app.css", "./fonts.css", "./manifest.webmanifest", "./page-ready.js", "./icons/icon-192.png", "./icons/apple-touch-icon.png", "./icons/icon-512.png", "./offline-assets.js"]);
const startup=FILES.filter(p=>BOOT.has(p)||p.startsWith('./vendor/fonts/')||p.startsWith('./book-covers/'));
const secondary=[...new Set([...FILES,...self.PsychDeskOfflineAssets])].filter(p=>!startup.includes(p));
let secondaryJob=null;
const PATIENCE=4000;
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(startup.map(path=>new Request(path,{cache:'reload'})));
  // File each start-up asset under the exact address index.html asks for, so the next visit opens from here.
  const html=await cache.match('./index.html').then(page=>page?.text?.()||'').catch(()=>'');
  await Promise.all([...html.matchAll(/(?:src|href)="((?!https?:)[^"?#]+)(\?v=[^"]+)"/g)].map(async([,path,version])=>{
   const copy=await cache.match('./'+path);if(copy)await cache.put('./'+path+version,copy);
  }));
 })());
 self.skipWaiting();
});
self.addEventListener('message',event=>{
 if(event.data?.type!=='psychdesk:cache-secondary')return;
 if(!secondaryJob)secondaryJob=(async()=>{
  const cache=await caches.open(CACHE);
  // About 42 MB, so it must never compete with the page being read: lowest priority, unchanged files are only
  // confirmed (no-cache) rather than sent again, and it waits for a better connection on Data Saver or 2G.
  const line=self.navigator?.connection,pace=line?.effectiveType==='3g'?2:6;
  if(line?.saveData||/2g/.test(line?.effectiveType||''))return;
  for(let i=0;i<secondary.length;i+=pace)await Promise.all(secondary.slice(i,i+pace).map(async path=>{
   try{if(!await cache.match(path))await cache.add(new Request(path,{cache:'no-cache',priority:'low'}));}catch{/* retry on the next visit */}
  }));
 })().finally(()=>secondaryJob=null);
 event.waitUntil(secondaryJob);
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith('psychdesk-')&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
 // Reader scripts embedded in old book HTML still run the current version.
 if(new URL(request.url).pathname.endsWith('/reader-frame.js')){
  event.respondWith(fetch(request,{cache:'reload'}).catch(async()=>{const cache=await caches.open(CACHE),url=new URL(request.url);return (await cache.match(url.origin+url.pathname))||Response.error();}));return;
 }
 // Cache the large study companion only when opened, not during ordinary app startup.
 if(new URL(request.url).pathname.endsWith('/counseling-psychotherapy-corey-9e.html')||new URL(request.url).pathname.endsWith('/singh-research-methods.html')||new URL(request.url).pathname.endsWith('/dsm5-2013.html')||new URL(request.url).pathname.endsWith('/dsm5-assets/enhance.js')||['/biological-psychology-assets/','/psychopathology-assets/part-','/dsm5-assets/part-','/concepts/'].some(prefix=>new URL(request.url).pathname.includes(prefix))){
  event.respondWith(fetch(request).then(response=>{
   if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(request,copy)));}
   return response;
  }).catch(async()=>{const cache=await caches.open(CACHE),url=new URL(request.url);return (await cache.match(request))||(await cache.match(url.origin+url.pathname))||Response.error();}));
  return;
 }
 if(request.mode==='navigate'){
  const saved=async()=>{
   const cache=await caches.open(CACHE);
   const url=new URL(request.url);
   // Each document needs its own HTML. Serving the app shell inside the World
   // iframe recursively launches PsychDesk instead of its accessible fallback.
   const root=new URL('./',self.location.href);
   const path=url.pathname===root.pathname?new URL('index.html',root).href:url.origin+url.pathname;
   return cache.match(path);
  };
  const network=fetch(request,{cache:'no-store'});
  // A connection that is up but not answering would leave a blank window for as long as the browser waits.
  // After PATIENCE the saved page opens instead; its own assets are in the same cache, so the two always match.
  const patient=new Promise(done=>{const timer=setTimeout(()=>done(saved().then(page=>page||network)),PATIENCE);network.then(()=>clearTimeout(timer),()=>clearTimeout(timer));});
  event.respondWith(Promise.race([network,patient]).catch(async()=>(await saved())||Response.error()));
  return;
 }
 // An address with a version (?v=) names one exact file of one release: once saved it is never asked for again.
 // versions.lock.json and tests/asset-versions.test.cjs make sure a changed file always gets a new version.
 if(new URL(request.url).searchParams.has('v')){
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE),exact=await cache.match(request.url);
   if(exact)return exact;
   try{
    const response=await fetch(request);
    if(response.ok&&response.type==='basic'){const copy=response.clone();event.waitUntil(cache.put(request.url,copy));}
    return response;
   }catch{const url=new URL(request.url);return (await cache.match(url.origin+url.pathname))||Response.error();}
  })());
  return;
 }
 // Offline fallback only from this service-worker release, never older caches.
 event.respondWith(fetch(request).catch(async()=>{
  const cache=await caches.open(CACHE),url=new URL(request.url);
  return (await cache.match(url.origin+url.pathname))||Response.error();
 }));
});

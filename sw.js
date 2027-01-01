const CACHE='psychdesk-academic-workspace-v148';const FILES=['./topic-index.js','./app.css','./fonts.css','./reader-theme.css','./reader-frame.js','./reader-page.css','./reader-type.js','./reader-grain.png','./vendor/fonts/type-latin.woff2','./vendor/fonts/type-latin-ext.woff2','./vendor/fonts/mono-latin.woff2','./vendor/fonts/display-latin-ext.woff2','./vendor/fonts/display-latin.woff2','./vendor/fonts/hand-latin.woff2','./vendor/fonts/read-greek.woff2','./vendor/fonts/read-latin-ext.woff2','./vendor/fonts/read-latin-italic.woff2','./vendor/fonts/read-latin.woff2','./vendor/fonts/ui-greek.woff2','./vendor/fonts/ui-latin-ext.woff2','./vendor/fonts/ui-latin.woff2','./book-covers/biological-psychology-14e.webp','./book-covers/counseling-psychotherapy-corey-9e.webp','./book-covers/dsm5-2013.webp','./book-covers/psychopathology-9e.webp','./book-covers/singh-research-methods.webp','./book-covers/abnormal-psychology-butcher.webp','./book-covers/social-psychology-branscombe-baron-14e.webp','./book-covers/cognitive-psychology-sternberg-6e.webp','./book-covers/biopsychology-pinel-11e.webp','./book-covers/psychology-ciccarelli-5e.webp','./book-covers/icd-11-cddr.webp','./book-covers/short-textbook-psychiatry-ahuja-7e.webp','./textbooks.html','./textbooks.css','./textbooks.js','./textbooks-data.js','./study-notes/open.js','./study-notes/shell.html','./abnormal-psychology-butcher.html','./study-notes/abnormal-psychology-butcher.json','./social-psychology-branscombe-baron-14e.html','./study-notes/social-psychology-branscombe-baron-14e.json','./cognitive-psychology-sternberg-6e.html','./study-notes/cognitive-psychology-sternberg-6e.json','./biopsychology-pinel-11e.html','./study-notes/biopsychology-pinel-11e.json','./psychology-ciccarelli-5e.html','./study-notes/psychology-ciccarelli-5e.json','./icd-11-cddr.html','./study-notes/icd-11-cddr.json','./short-textbook-psychiatry-ahuja-7e.html','./study-notes/short-textbook-psychiatry-ahuja-7e.json','./motion-tokens.css','./book-motion.js','./silk-reader.css','./silk-reader.js','./vendor/gsap/gsap.min.js','./vendor/gsap/SplitText.min.js','./vendor/gsap/CustomEase.min.js','./vendor/gsap/Flip.min.js','./vendor/motion/spring.min.js','./shelf-3d.js','./concepts.js','./concept-icons.js','./concept-experiments.js','./concept-scene.js','./vendor/three/three.subset.min.js','./companion-workspace.js','./psychopathology-9e.html','./psychopathology-assets/extra-diagrams.js','./biological-psychology-14e.html','./fast-pdf-reader.js','./bio-book-index.js','./book-suggestions.js','./book-suggestions.config.js','./book-catalog.js','./book-reader.js','./world/index.html','./world/world.css','./world/world.js','./world/world-ui.js','./world/world-bridge.js','./world/landscape.js','./world/places.js','./world/life.js','./lidar-scan.js','./motion-runtime.js','./autopilot/imports.js','./autopilot/preparation.js','./autopilot/studio.js','./autopilot/garden.js','./autopilot/worker.js','./automation/data/curated-concepts.json','./tour.js','./study-studio.js','./syllabus-data.js','./motion.js','./','./index.html','./app.js','./cloud.js','./materials.js','./theme.js','./sticky-notes.js','./study-extras.js','./study-boards.js','./phase3-knowledge.js','./phase4-garden.js','./phase5-chapters.js','./phase6-next-step.js','./phase7-weak-concepts.js','./phase8-reflection.js','./design-accessibility.js','./pdf-reader.js','./study-session.js','./psychology-data.js','./psychology-expanded-data.js','./psychology-knowledge.js','./psychology-imports.js','./psychology-online.js','./note-history.js','./psychopathology-course-data.js','./psychopathology-graph.js','./psychology-connections.js','./psychology-academic.js','./reference-manager.js','./ink-notes.js','./quick-note.js','./drive-indicator.js','./drive-persistence.js','./setup-status.js','./firebase-config.js','./firebase-sync.js','./page-ready.js','./manifest.webmanifest','./icons/icon-192.png','./icons/apple-touch-icon.png','./icons/icon-512.png'];
// Fetch new release assets rather than stale HTTP-cache precache entries.
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(path=>new Request(path,{cache:'reload'})))).then(cacheReaders));
 self.skipWaiting();
});
// Finish caching every reader before activating this release. The online app
// can still render on first visit while the service worker installs in the background.
// If any required asset fails, keep the previous complete release active.
async function cacheReaders(){
 const cache=await caches.open(CACHE);
 const files=['./singh-research-methods.html','./counseling-psychotherapy-corey-9e.html','./dsm5-2013.html','./dsm5-assets/enhance.js'];
 for(const [dir,count] of [['dsm5-assets',14],['psychopathology-assets',23],['biological-psychology-assets/comprehensive-20261122',29]]){
  for(let i=0;i<count;i++)files.push('./'+dir+'/part-'+String(i).padStart(2,'0')+'.txt');
 }
 async function worker(){
  while(files.length){
   const url=files.shift();
   if(!await cache.match(url))await cache.add(new Request(url,{cache:'reload'}));
  }
 }
 await Promise.all([worker(),worker(),worker()]);
}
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
 // Keep large reader and concept requests fresh online; use this complete release offline.
 if(new URL(request.url).pathname.endsWith('/counseling-psychotherapy-corey-9e.html')||new URL(request.url).pathname.endsWith('/singh-research-methods.html')||new URL(request.url).pathname.endsWith('/dsm5-2013.html')||new URL(request.url).pathname.endsWith('/dsm5-assets/enhance.js')||['/biological-psychology-assets/','/psychopathology-assets/part-','/dsm5-assets/part-','/concepts/'].some(prefix=>new URL(request.url).pathname.includes(prefix))){
  event.respondWith(fetch(request).then(response=>{
   if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(request,copy)));}
   return response;
  }).catch(async()=> (await caches.open(CACHE)).match(new URL(request.url).origin+new URL(request.url).pathname) || Response.error()));
  return;
 }
 if(request.mode==='navigate'){
  event.respondWith(fetch(request,{cache:'no-store'}).catch(async()=>{
   const cache=await caches.open(CACHE);
   const url=new URL(request.url);
   // Each document needs its own HTML. Serving the app shell inside the World
   // iframe recursively launches PsychDesk instead of its accessible fallback.
   const root=new URL('./',self.location.href);
   const path=url.pathname===root.pathname?new URL('index.html',root).href:url.origin+url.pathname;
   return (await cache.match(path))||Response.error();
  }));
  return;
 }
 // Offline fallback only from this service-worker release, never older caches.
 event.respondWith(fetch(request).catch(async()=>{
  const cache=await caches.open(CACHE),url=new URL(request.url);
  return (await cache.match(url.origin+url.pathname))||Response.error();
 }));
});

/* Concept Lab: every concept in the five of the study books, taught with something to look at
   and something to do. All teaching text is the notes' own (concepts/*.json). */
(()=>{
 'use strict';
 const core=window.PsychDeskCore,engine=window.PsychDeskMotionEngine,lab=window.PsychDeskExperiments,main=document.getElementById('main');
 if(!core||!lab||!main)return;
 const esc=core.esc,BOOKS=[
  {id:'biological-psychology-14e',name:'Biological Psychology',by:'James W. Kalat'},{id:'psychopathology-9e',name:'Psychopathology',by:'Barlow, Durand & Hofmann'},
  {id:'singh-research-methods',name:'Research Methods',by:'A. K. Singh'},{id:'dsm5-2013',name:'DSM-5',by:'American Psychiatric Association'},{id:'counseling-psychotherapy-corey-9e',name:'Counseling and Psychotherapy',by:'Gerald Corey'}];
 const state={view:'home',book:-1,query:'',shown:15,lesson:null};let index=null;const files=new Map();
 const get=async url=>{const r=await fetch(url);if(!r.ok)throw Error('Concept notes unavailable ('+r.status+')');return r.json();};
 const loadIndex=()=>index?Promise.resolve(index):get('concepts/index.json?v=2').then(v=>index=v);
 const loadBook=b=>{if(!files.has(b))files.set(b,get('concepts/'+BOOKS[b].id+'.json?v=2').catch(e=>{files.delete(b);throw e;}));return files.get(b);};
 const calm=()=>!engine?.isEnabled()||engine.getMode()!=='gentle';
 const spectrum='<div class="clab-spectrum" aria-hidden="true"></div>';
 const icon=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';
 const plural=(n,w)=>n.toLocaleString()+' '+w+(n===1?'':'s');
 // Small drawn emblems, one per book, for the catalogue tiles.
 const EMBLEM=['M12 4c-4 0-7 3-7 6 0 2 1 3 1 5s2 4 4 4v2M12 4c4 0 7 3 7 6 0 2-1 3-1 5s-2 4-4 4v2M12 4v15M8 9c2 0 2 2 4 2m4-1c-2 0-2 3-4 3','M12 3a6 6 0 0 0-6 6c0 4 3 4 3 8h6c0-4 3-4 3-8a6 6 0 0 0-6-6M9 20h6M9 9l3 3 3-3','M3 18c5 0 6-12 9-12s4 12 9 12M3 20h18M12 6v14','M5 3h11l3 3v15H5zM8 9h8M8 13h8M8 17h5','M4 5h11v8H9l-3 3v-3H4zM17 9h3v8h-2v3l-3-3h-5v-2'];
 const art=(d,b)=>'<span class="clab-art" data-tone="'+b+'" aria-hidden="true">'+icon(d)+'</span>';

 // --- Pages --------------------------------------------------------------------
 function home(){
  const total=index?index.reduce((n,b)=>n+b.concepts.length,0):0,chapters=index?index.reduce((n,b)=>n+b.chapters.length,0):0;
  const brain=[0,1,2,3],measure=[5,6,7];
  const path=(title,copy,ids,featured)=>'<article class="clab-path'+(featured?' is-featured':'')+'"><h3>'+title+'</h3><p>'+copy+'</p><ul>'+ids.map(i=>'<li><button type="button" data-lab="'+i+'">'+esc(lab.list[i].name)+'</button></li>').join('')+'</ul></article>';
  return '<div class="clab" data-page="home"><section class="clab-story"><div class="clab-pin"><div class="clab-frame"><canvas class="clab-scene" role="img" aria-label="A living network of neurons. Drag to turn it; tap a cell to send a signal along its axon."></canvas>'+
   '<svg class="clab-rulers" aria-hidden="true"></svg><div class="clab-hero"><p class="clab-mark">'+icon('M12 12C12 6 8 3 4 3c0 5 3 9 8 9Zm0 0c6 0 9-4 9-8-5 0-9 3-9 8Zm0 0c0 6 4 9 8 9 0-5-3-9-8-9Zm0 0c-6 0-9 4-9 8 5 0 9-3 9-8Z')+'<span>Concept Lab</span></p>'+
   '<div class="clab-intro"><nav class="clab-pills" aria-label="Concept Lab sections"><button type="button" data-jump="about" class="is-on">Start</button><button type="button" data-jump="labs">Experiments</button><button type="button" data-jump="catalogue">All concepts</button><button type="button" data-jump="check">Test yourself</button></nav>'+
   '<h1>See how the mind works, one concept at a time.</h1></div>'+
   '<aside class="clab-glass" aria-label="What is in the lab"><h2>From your bookshelf.<br>Every concept in five of your books.</h2><dl><div><dt>Concepts</dt><dd>'+(total?total.toLocaleString():'—')+'</dd></div><div><dt>Books</dt><dd>5</dd></div><div><dt>Chapters</dt><dd>'+(chapters||'—')+'</dd></div><div><dt>Experiments</dt><dd>'+lab.list.length+'</dd></div></dl>'+spectrum+'<p class="clab-caption">Concepts in each chapter</p></aside>'+
   '<div class="clab-notes"><p>Drag the network to turn it. Tap a cell and follow its signal along the axon.</p><p>Each lesson opens with a picture you can work, then the explanation.</p><p>Every lesson links to its page in the notes, so you can read further.</p></div></div></div></div></section>'+
   '<section class="clab-about" data-part="about"><p class="clab-kicker">How it works</p><h2 class="clab-lines"><span>Look at the idea first, change something,</span> <span>watch what happens, then read</span> <span>why it does.</span></h2>'+
   '<ul class="clab-three"><li><h3><b>'+lab.list.length+'</b> hands-on experiments</h3><p>Fire a neuron, raise the stress, bend a normal curve, dispute a belief.</p></li><li><h3><b>5</b> study books</h3><p>'+BOOKS.map(b=>esc(b.name)).join(', ')+'.</p></li><li><h3><b>'+(total?total.toLocaleString():'—')+'</b> concepts</h3><p>Each has a visual map of its key points, with the notes’ own diagrams where they exist.</p></li></ul></section>'+
   '<section class="clab-labs" data-part="labs"><p class="clab-kicker">Experiments</p><h2>Ten ideas you can work with your hands</h2><ul class="clab-bench">'+lab.list.map((e,i)=>'<li><button type="button" data-lab="'+i+'"><canvas data-still="'+i+'" aria-hidden="true"></canvas><span><strong>'+esc(e.name)+'</strong><em>'+esc(e.invite)+'</em></span></button></li>').join('')+'</ul></section>'+
   '<section class="clab-catalogue" data-part="catalogue"><div class="clab-arc" aria-hidden="true">'+[4,1,0,2,3,0,1].map((b,i)=>'<span style="--slot:'+i+'">'+art(i%2?lab.list[(i*3)%10].glyph:EMBLEM[b],b)+'</span>').join('')+'</div><p class="clab-kicker">The catalogue</p><h2>A closer look at<br>every concept</h2>'+
   '<div class="clab-find"><label><span>Search the concepts</span><input type="search" id="clabSearch" autocomplete="off" placeholder="Try memory, reliability, transference…" value="'+esc(state.query)+'"></label><div role="group" aria-label="Filter by book"><button type="button" data-book="-1">All books</button>'+BOOKS.map((b,i)=>'<button type="button" data-book="'+i+'">'+esc(b.name)+'</button>').join('')+'</div></div><p class="clab-count" role="status"></p><ul class="clab-grid"></ul><button type="button" class="clab-more" data-more>Show more concepts</button></section>'+
   '<section class="clab-paths"><p class="clab-kicker">Three ways in</p><h2>Follow a thread</h2><div>'+path('Inside the brain','From a single spike to memory, stress and the body.',brain)+path('Measuring the mind','What a score means, and what it does not.',measure,true)+path('Understanding distress','Vulnerability, beliefs and consequences.',[4,8,9])+'</div></section>'+
   '<section class="clab-check" data-part="check"><h2>Test yourself.</h2><div class="clab-list" id="clabQuiz"><p>Loading questions from your notes…</p></div></section></div>';
 }
 function lessonPage(){
  const {b,i,data,e}=state.lesson,c=data.concepts[i],book=BOOKS[b],title=e?e.name:c.t,route='./'+book.id+'.html#read='+encodeURIComponent(c.p);
  const lead=(c.s&&c.s.length>40?c.s:c.e.split(/(?<=[.!?])\s+/)[0]),rest=c.e.startsWith(lead)?c.e.slice(lead.length).trim():c.e;
  const sibs=data.concepts.map((x,n)=>[x,n]).filter(([x,n])=>x.p===c.p&&n!==i).slice(0,6),controls=e?[...e.controls.map(k=>'<label>'+esc(k.label)+'<output data-out="'+k.id+'"></output><input type="range" data-control="'+k.id+'" min="'+k.min+'" max="'+k.max+'" step="'+(k.step||1)+'"></label>'),
   e.choices?'<div class="clab-choices" role="group" aria-label="Choose one">'+e.choices.map(([id,l])=>'<button type="button" data-act="'+id+'" data-choice>'+esc(l)+'</button>').join('')+'</div>':'',
   e.actions.length?'<div class="clab-actions">'+e.actions.map(([id,l])=>'<button type="button" data-act="'+id+'">'+esc(l)+'</button>').join('')+'</div>':'',
   e.keypad?'<div class="clab-keys" role="group" aria-label="Digits">'+[1,2,3,4,5,6,7,8,9].map(n=>'<button type="button" data-act="'+n+'">'+n+'</button>').join('')+'</div>':''].join(''):
   '<div class="clab-choices" role="group" aria-label="Key points">'+c.b.map(([l],n)=>'<button type="button" data-point="'+n+'">'+esc(l)+'</button>').join('')+'</div>';
  const checks=(c.r||[]).map(([q,a])=>[q,a]).concat(c.b.slice(0,c.r?2:4).map(([l,t])=>['What does the note say about “'+l+'”?',t]));
  return '<article class="clab clab-lesson" data-page="lesson"><section class="clab-bay"><canvas class="clab-solid" aria-hidden="true"></canvas><canvas class="clab-model" role="img" aria-label="'+esc(e?e.invite:'A map of the key points in '+c.t)+'"></canvas>'+
   '<div class="clab-hero"><button type="button" class="clab-back" data-home>← Concept Lab</button><div class="clab-title"><p>'+esc(book.name)+' · '+esc(data.chapters[c.c])+(c.n?' · p. '+c.n:'')+'</p><h1>'+esc(title)+'</h1></div>'+
   '<aside class="clab-glass clab-panel" aria-label="'+(e?'Controls and readings':'Key points')+'"><h2>'+(e?esc(e.invite)+'.':'Touch a point to open it.')+'</h2>'+(e?'<dl></dl>':'')+controls+'<p class="clab-say" role="status"></p></aside></div></section>'+
   '<section class="clab-explain"><p class="clab-kicker">The idea</p><h2 class="clab-lead">'+esc(lead)+'</h2>'+(rest?'<p class="clab-body">'+esc(rest)+'</p>':'')+(c.f?'<p class="clab-body">'+esc(c.f)+'</p>':'')+(e?'<p class="clab-model-note"><b>About this model.</b> '+esc(e.about)+'</p>':'')+'</section>'+
   (c.d?'<section class="clab-diagrams"><p class="clab-kicker">Study diagram</p>'+c.d.map(d=>'<figure><img src="concepts/diagrams/'+d.f+'?v=2" alt="'+esc(d.a)+'" loading="lazy" width="760" height="380"><figcaption><b>'+esc(d.t)+'</b> '+esc(d.c)+'</figcaption></figure>').join('')+'</section>':'')+
   '<section class="clab-points"><p class="clab-kicker">Key points</p><ul class="clab-three">'+c.b.map(([l,t],n)=>'<li><h3><b>'+(n+1)+'</b> '+esc(l)+'</h3><p>'+esc(t)+'</p></li>').join('')+'</ul>'+(c.x?'<p class="clab-example"><b>For example</b> '+esc(typeof c.x==='string'?c.x:c.x.text||'')+'</p>':'')+'</section>'+
   (checks.length?'<section class="clab-check"><h2>Can you explain it?</h2><div class="clab-list">'+checks.map(([q,a])=>'<details><summary>'+esc(q)+'</summary><p>'+esc(a)+'</p></details>').join('')+'</div></section>':'')+
   '<section class="clab-next"><a class="clab-source" href="'+route+'"><span>From the notes'+(c.n?' · p. '+c.n:'')+'</span><strong>Read this in '+esc(book.name)+'</strong><em>'+(c.g?'Includes textbook Figure '+c.g.map(g=>esc(g[0])).join(', ')+'. ':'')+esc(book.by)+' →</em></a>'+
   (sibs.length?'<div><h2>Nearby concepts</h2><ul class="clab-grid">'+sibs.map(([x,n])=>card(b,n,x.t,data.chapters[x.c])).join('')+'</ul></div>':'')+'</section></article>';
 }
 function card(b,n,title,sub){
  const e=lab.list.findIndex(x=>x.book===BOOKS[b].id&&files.has(b)&&x.at===n);
  return '<li><button type="button" class="clab-card" data-open="'+b+':'+n+'">'+art(e>=0?lab.list[e].glyph:EMBLEM[b],b)+'<span><strong>'+esc(title)+'</strong><em>'+esc(sub)+'</em></span></button></li>';
 }
 function render(){return state.view==='lesson'&&state.lesson?lessonPage():home();}

 // --- Catalogue ----------------------------------------------------------------
 function results(){
  if(!index)return [];const q=state.query.trim().toLowerCase(),out=[];
  index.forEach((b,bi)=>{if(state.book>=0&&bi!==state.book)return;b.concepts.forEach(([t,c],n)=>{if(!q||t.toLowerCase().includes(q)||b.chapters[c].toLowerCase().includes(q))out.push([bi,n,t,b.chapters[c],q&&!t.toLowerCase().includes(q)?1:0]);});});
  if(q)return out.sort((a,b)=>a[4]-b[4]);
  if(state.book>=0)return out;
  // Front matter goes last, so the first cards are ideas rather than introductions.
  const front=r=>/^(introduction|use of|cautionary|suggestions|where i stand|overview|three main points|the field of|organi[sz]ation)/i.test(r[2]),lanes=BOOKS.map((_,i)=>out.filter(r=>r[0]===i)).map(l=>[...l.filter(r=>!front(r)),...l.filter(front)]),mixd=[];for(let i=0;mixd.length<out.length;i++)for(const l of lanes)if(l[i])mixd.push(l[i]);return mixd;
 }
 function fill(){
  const root=main.querySelector('.clab[data-page=home]');if(!root||!index)return;
  const all=results(),part=all.slice(0,state.shown);
  root.querySelector('.clab-catalogue .clab-grid').innerHTML=part.map(r=>card(r[0],r[1],r[2],r[3])).join('');
  root.querySelector('.clab-count').textContent=all.length?'Showing '+part.length.toLocaleString()+' of '+plural(all.length,'concept'):'No concept has that name yet. Try a shorter word.';
  const more=root.querySelector('[data-more]');more.hidden=all.length<=state.shown;root.querySelector('.clab-catalogue .clab-grid').classList.toggle('is-cut',!more.hidden);
  root.querySelectorAll('[data-book]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.book===state.book)));
 }
 async function quiz(root){
  try{const [s,c]=await Promise.all([loadBook(2),loadBook(4)]),pool=[...s.concepts.map((x,n)=>[2,n,x]),...c.concepts.map((x,n)=>[4,n,x])].filter(x=>x[2].r&&x[2].r[0][0].length<120);
   const day=Math.floor(Date.now()/864e5),box=root.querySelector('#clabQuiz');if(!box)return;
   box.innerHTML=[0,1,2,3,4].map(i=>pool[(day*31+i*83)%pool.length]).map(([b,n,x])=>'<details><summary>'+esc(x.r[0][0])+'</summary><p>'+esc(x.r[0][1])+'</p><button type="button" class="clab-link" data-open="'+b+':'+n+'">Open '+esc(x.t)+'</button></details>').join('');
  }catch{const box=root.querySelector('#clabQuiz');if(box)box.innerHTML='<p>The questions could not load. Check your connection and open this page again.</p>';}
 }
 async function openConcept(b,n,e=null){
  try{
   const data=await loadBook(b);e||=lab.list.find(x=>x.book===BOOKS[b].id&&x.key===data.concepts[n].k)||null;
   state.view='lesson';state.lesson={b,i:n,data,e};
   history.pushState({...history.state,psychdeskConcept:[b,n]},'',location.href);
   draw();
  }catch(error){core.toast(error.message+'. Please try again.');}
 }
 async function openLab(i){const e=lab.list[i],b=BOOKS.findIndex(x=>x.id===e.book);try{const data=await loadBook(b);openConcept(b,data.concepts.findIndex(c=>c.k===e.key),e);}catch(error){core.toast(error.message+'. Please try again.');}}
 function draw(){core.render();scrollTo({top:0,behavior:'instant'});const h=main.querySelector('h1');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}}
 function goHome(){state.view='home';state.lesson=null;draw();main.querySelector('[data-part=catalogue]')?.scrollIntoView({block:'start',behavior:'instant'});}
 // Back leaves a lesson before it leaves the lab.
 window.addEventListener('popstate',event=>{
  if(!main.querySelector('.clab'))return;const at=event.state?.psychdeskConcept;
  if(at){loadBook(at[0]).then(data=>{state.view='lesson';state.lesson={b:at[0],i:at[1],data,e:lab.list.find(x=>x.book===BOOKS[at[0]].id&&x.key===data.concepts[at[1]].k)||null};draw();});}
  else if(state.view==='lesson'){state.view='home';state.lesson=null;draw();}
 });

 // --- Pictures -------------------------------------------------------------------
 function fitCanvas(canvas){const r=canvas.getBoundingClientRect(),k=Math.min(devicePixelRatio||1,2);if(!r.width)return null;canvas.width=Math.round(r.width*k);canvas.height=Math.round(r.height*k);const x=canvas.getContext('2d');x.scaleBy=k;x.setTransform(k,0,0,k,0,0);return {x,w:r.width,h:r.height,k};}
 const fresh=e=>{const s={};for(const c of e.controls)s[c.id]=c.value;e.start(s,e);return s;};
 // One 3D layer per open page. Without WebGL the same drawings are shaded flat.
 const solid=canvas=>import('./concept-scene.js?v=1').then(m=>m.mountLayer(canvas)).catch(error=>{console.warn('Concept Lab uses flat drawings.',error);return null;});
 async function stills(root,layer){
  root.querySelectorAll('canvas[data-still]').forEach(canvas=>{const e=lab.list[+canvas.dataset.still],f=fitCanvas(canvas);if(!f)return;const s=fresh(e);
   // Show each experiment at its telling moment.
   if(e.key.endsWith('h04')&&s.trace){s.push=22;e.act(s);for(let i=0;i<150;i++)e.step(s,.004);}if('pairs' in s){s.w=.75;s.B=.1;s.A=.1;}if('phase' in s){s.items=[7,2,9,4];s.phase='answer';s.answer=[7,2,9];}if('time' in s)s.time=64;if('st' in s)s.st=74;if(s.log)for(let i=0;i<4;i++){s.kind=i<2?'pos':'ext';e.act(s,'ten');}
   f.x.save();const W=f.w<400?470:600,H=W*.625,k=Math.min(f.w/W,f.h/H);f.x.translate((f.w-W*k)/2,(f.h-H*k)/2);f.x.scale(k,k);if(layer){f.x.solid=layer;layer.begin(f.w,f.h,f.k);}e.draw(f.x,W,H,s,e);f.x.restore();if(layer){layer.end();f.x.setTransform(1,0,0,1,0,0);f.x.globalCompositeOperation='destination-over';f.x.drawImage(layer.canvas,0,0,canvas.width,canvas.height);f.x.globalCompositeOperation='source-over';f.x.solid=null;}});
 }
 // Every other concept: its key points as cells around the idea, wired to it.
 function mapModel(c){
  const L=lab,n=c.b.length;
  return {pick:-1,hover:-1,t:0,spots:[],
   draw(x,w,h,t,on){const portrait=w<900,cx=portrait?w/2:w*.36,cy=portrait?h*.46:h*.56,R=portrait?Math.min(w*.3,h*.3):Math.min(w*.19,h*.24),core=R*.5;this.spots=[];
    c.b.forEach((_,i)=>{const a=-Math.PI/2+(i+.5)/n*Math.PI*2+Math.sin(t*.16+i)*.05,X=cx+Math.cos(a)*R*(portrait?1.25:1.5),Y=cy+Math.sin(a)*R*1.12,r=R*(on===i?.33:.26);const mid=[(cx+X)/2+Math.sin(a*3+i)*R*.14,(cy+Y)/2-Math.cos(a*2)*R*.12];
     L.tube(x,[[cx,cy],[cx+(mid[0]-cx)*.55,cy+(mid[1]-cy)*.4],mid,[X,Y]],R*.11,on===i?'#e0566a':'#a8213a');const k=(t*.3+i/n)%1;L.dot(x,k<.5?cx+(mid[0]-cx)*k*2:mid[0]+(X-mid[0])*(k*2-1),k<.5?cy+(mid[1]-cy)*k*2:mid[1]+(Y-mid[1])*(k*2-1),3.2,L.ink.GOLD);this.spots.push([X,Y,r]);});
    L.nerve(x,cx,cy,core,{arms:n*2+3,reach:.55,t,glow:.04});this.spots.forEach(([X,Y,r],i)=>{L.orb(x,X,Y,r,on===i?'#e0503f':'#b3243d',on===i?.5:0,L.ink.GOLD,true,i*1.7+t*.15);L.text(x,String(i+1),X,Y+1,{size:r*.95,serif:true,color:L.ink.PALE,align:'center',base:'middle'});});
    L.ruler(x,cx-R*1.6,cy+R*1.62,R*3.2,plural(n,'key point'));}};
 }
 let live=null;
 function mountLesson(root){
  const {e,data,i}=state.lesson,c=data.concepts[i],canvas=root.querySelector('.clab-model'),panel=root.querySelector('.clab-panel'),say=panel.querySelector('.clab-say');
  const solidCanvas=root.querySelector('.clab-solid');let layer=null,f=null,frame=0,last=0,t=0,visible=true,gone=false,s=e?fresh(e):null,map=e?null:mapModel(c),pick=-1;
  const say2=v=>{if(say.textContent!==v)say.textContent=v;};
  function ui(){
   if(e){panel.querySelector('dl').innerHTML=e.read(s,e).map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(String(v))+'</dd></div>').join('');for(const k of e.controls){const input=panel.querySelector('[data-control='+k.id+']');if(+input.value!==s[k.id])input.value=s[k.id];const v=s[k.id];panel.querySelector('[data-out='+k.id+']').textContent=(k.step&&k.step<1?(+v).toFixed(2):Math.round(v))+(k.unit||'');}
    panel.querySelectorAll('[data-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.act===s.kind)));say2(e.say(s,e));}
   else{panel.querySelectorAll('[data-point]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.point===pick)));say2(pick>=0?c.b[pick][1]:c.t+' has '+plural(c.b.length,'key point')+' in the notes.');}
  }
  function paint(){
   if(!f)return;const {x,w,h}=f;x.clearRect(0,0,w,h);x.solid=layer;layer?.begin(w,h,f.k);
   if(e){const wide=w>=900,W=wide?w*.66:w,H=wide?h*.74:h,ox=wide?w*.02:0,oy=wide?h*.21:0;x.save();x.translate(ox,oy);e.draw(x,W-(wide?20:0),H,s,e);x.restore();}
   else map.draw(x,w,h,t,pick);
   layer?.end();
  }
  function tick(now){frame=0;const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;t+=dt;const more=e?e.step(s,dt):!calm();paint();if(e&&more)ui();if(more&&visible&&!gone&&!document.hidden)frame=requestAnimationFrame(tick);}
  const wake=()=>{if(!frame&&!gone&&visible&&!document.hidden){last=performance.now();frame=requestAnimationFrame(tick);}};
  const size=new ResizeObserver(()=>{f=fitCanvas(canvas);paint();}),sight=new IntersectionObserver(([v])=>{visible=v.isIntersecting;wake();});size.observe(canvas);sight.observe(canvas);
  panel.addEventListener('input',ev=>{const id=ev.target.dataset.control;if(!id)return;s[id]=+ev.target.value;ui();wake();});
  panel.addEventListener('click',ev=>{const a=ev.target.closest('[data-act]'),p=ev.target.closest('[data-point]');if(a){e.act(s,a.dataset.act,e);ui();wake();}if(p){pick=pick===+p.dataset.point?-1:+p.dataset.point;ui();paint();wake();}});
  if(map)canvas.addEventListener('click',ev=>{const r=canvas.getBoundingClientRect(),X=ev.clientX-r.left,Y=ev.clientY-r.top,n=map.spots.findIndex(([a,b,q])=>Math.hypot(a-X,b-Y)<q*1.5);if(n>=0){pick=n;ui();paint();}});
  solid(solidCanvas).then(v=>{if(gone)return v?.destroy();layer=v;paint();});
  ui();document.fonts.load("300 40px 'PsychDesk Display'").then(()=>paint()).catch(()=>{});
  return ()=>{gone=true;cancelAnimationFrame(frame);size.disconnect();sight.disconnect();layer?.destroy();};
 }
 function mountHome(root){
  const canvas=root.querySelector('.clab-scene'),rulers=root.querySelector('.clab-rulers'),frame=root.querySelector('.clab-frame'),pin=root.querySelector('.clab-story');let scene=null,gone=false;
  const undo=[];
  function measure({soma,edge,axon,end}){
   const box=canvas.getBoundingClientRect(),w=box.width,h=box.height;if(w<760){rulers.innerHTML='';return;}
   const r=Math.hypot(edge.x-soma.x,edge.y-soma.y),A=Math.atan2(soma.y-end.y,soma.x-end.x),deg=A*180/Math.PI,len=Math.hypot(end.x-soma.x,end.y-soma.y);
   const ticks=(n,s)=>Array.from({length:n},(_,i)=>'<path d="M'+i*s+' 0v'+(i%5?5:10)+'"/>').join('');
   rulers.setAttribute('viewBox','0 0 '+w+' '+h);
   rulers.innerHTML='<g transform="translate('+(soma.x-r*1.2)+' '+(soma.y-r*2.1)+') rotate(-18)"><path d="M0 0H'+r*2.4+'"/>'+ticks(Math.floor(r*2.4/9),9)+'<text y="-8">Cell body: gathers incoming signals</text></g>'+
    '<g transform="translate('+end.x+' '+end.y+') rotate('+deg+') translate(0 '+r*.95+')"><g transform="translate('+len*.34+' 0)"><path d="M0 0H'+len*.62+'"/>'+ticks(Math.floor(len*.62/9),9)+'<text y="26" x="'+len*.62+'" text-anchor="end">Axon: carries the spike onward</text></g></g><path class="is-dash" d="M'+(soma.x-r*1.2)+' '+(soma.y-r*2.1)+'L'+(soma.x-r*.7)+' '+(soma.y-r*.7)+'"/>';
  }
  import('./concept-scene.js?v=1').then(({mountScene})=>{if(gone)return;try{scene=mountScene(canvas,{still:calm(),onPlace:measure});root.classList.add('has-scene');}catch(error){console.warn('Concept Lab scene unavailable.',error);root.classList.add('no-scene');}}).catch(()=>root.classList.add('no-scene'));
  // The hero steps back into a frame as the page moves on. Scroll drives it; nothing is held up.
  if(!calm()&&engine.queueScroll){
   let top=0,span=1;const scale=()=>{const p=Math.min(1,Math.max(0,(scrollY-top)/span));frame.style.transform='scale('+(1-p*.07)+')';frame.style.borderRadius=p*26+'px';};
   const plan=()=>{top=0;for(let el=pin;el;el=el.offsetParent)top+=el.offsetTop;span=Math.max(1,pin.offsetHeight-frame.offsetHeight);engine.queueScroll(scale);},on=()=>engine.queueScroll(scale),ro=new ResizeObserver(plan);
   addEventListener('scroll',on,{passive:true});ro.observe(pin);undo.push(()=>{removeEventListener('scroll',on);ro.disconnect();engine.cancelScroll(scale);});
  }
  const bars=()=>{const box=root.querySelector('.clab-spectrum');if(!box||!index)return;const v=index.flatMap(b=>b.chapters.map((_,i)=>b.concepts.filter(c=>c[1]===i).length)),top=Math.max(...v);box.innerHTML=v.map((n,i)=>'<i style="height:'+Math.max(6,n/top*100)+'%;--d:'+(i%9)*.13+'s"></i>').join('');};
  bars();fill();quiz(root);let layer=null,drawn=0;const draws=()=>{const w=root.querySelector('.clab-bench canvas')?.clientWidth;if(w&&w!==drawn){drawn=w;stills(root,layer);}};Promise.all([solid(),document.fonts.load("300 40px 'PsychDesk Display'").catch(()=>{})]).then(([v])=>{if(gone)return v?.destroy();layer=v;drawn=0;draws();});undo.push(()=>layer?.destroy());const ro=new ResizeObserver(draws);ro.observe(root.querySelector('.clab-bench'));undo.push(()=>ro.disconnect());
  return ()=>{gone=true;scene?.destroy();undo.forEach(f=>f());};
 }
 function reveal(root){
  if(calm())return ()=>{};
  const seen=new IntersectionObserver(all=>{for(const x of all)if(x.isIntersecting){seen.unobserve(x.target);x.target.classList.add('is-seen');}},{rootMargin:'0px 0px -8% 0px'});
  root.classList.add('has-reveal');root.querySelectorAll('.clab-lines,.clab-three>li,.clab-bench>li,.clab-path,.clab-diagrams figure,.clab-lead').forEach(el=>{if(el.getBoundingClientRect().top>innerHeight)seen.observe(el);else el.classList.add('is-seen');});
  return ()=>seen.disconnect();
 }
 // The lab runs from the navigation rail to the window's edge, whatever the shell's padding is.
 function bleed(root){
  const fit=()=>{const pad=getComputedStyle(main);let left=parseFloat(pad.paddingLeft);for(let el=main;el;el=el.offsetParent)left+=el.offsetLeft;const rail=document.querySelector('.desktop-rail'),edge=rail?.offsetWidth?rail.offsetLeft+rail.offsetWidth:0;
   root.style.setProperty('--bleed-l',Math.max(0,left-edge)+'px');root.style.setProperty('--bleed-r',Math.max(0,document.documentElement.clientWidth-left-(main.offsetWidth-parseFloat(pad.paddingLeft)-parseFloat(pad.paddingRight)))+'px');root.style.setProperty('--bleed-t',pad.paddingTop);};
  const ro=new ResizeObserver(fit);ro.observe(main);ro.observe(document.documentElement);fit();return ()=>ro.disconnect();
 }
 function mount(){
  const root=main.querySelector('.clab');if(live?.root===root)return;live?.stop();live=null;if(!root)return;
  const c=bleed(root),a=root.dataset.page==='home'?mountHome(root):mountLesson(root),b=reveal(root);live={root,stop(){a();b();c();}};
  if(root.dataset.page==='home'&&!index)loadIndex().then(()=>{if(root.isConnected)core.render();}).catch(e=>{root.querySelector('.clab-count').textContent=e.message+'. Check your connection and reload.';});
 }
 main.addEventListener('click',event=>{
  const root=event.target.closest('.clab');if(!root)return;const hit=q=>event.target.closest(q);let el;
  if(el=hit('[data-lab]'))openLab(+el.dataset.lab);
  else if(el=hit('[data-open]')){const [b,n]=el.dataset.open.split(':').map(Number);openConcept(b,n);}
  else if(hit('[data-home]')){if(history.state?.psychdeskConcept)history.back();else goHome();}
  else if(el=hit('[data-jump]'))root.querySelector('[data-part='+el.dataset.jump+']')?.scrollIntoView({block:'start',behavior:calm()?'instant':'smooth'});
  else if(el=hit('[data-book]')){state.book=+el.dataset.book;state.shown=15;fill();}
  else if(hit('[data-more]')){const n=state.shown;state.shown+=30;fill();main.querySelectorAll('.clab-catalogue .clab-card')[n]?.focus({preventScroll:true});}
 });
 main.addEventListener('input',event=>{if(event.target.id==='clabSearch'){state.query=event.target.value;state.shown=15;fill();}});
 // Choosing the section again returns to its first page.
 document.addEventListener('click',event=>{if(event.target.closest('[data-tab=concepts]')){state.view='home';state.lesson=null;}},true);
 window.addEventListener('psychdesk:tab-changed',event=>{if(event.tab!=='concepts'){state.view='home';state.lesson=null;}});
 document.addEventListener('psychdesk:motion-changed',()=>{if(live&&!document.hidden&&live.calm!==calm()){live.calm=calm();}});
 new MutationObserver(mount).observe(main,{childList:true});
 window.PsychDeskConcepts={render,open:openConcept,openLab,state:()=>({...state,lesson:state.lesson&&{b:state.lesson.b,i:state.lesson.i}})};
 mount();
})();

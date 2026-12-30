/* Concept Lab: every concept in the five study books, taught with something to look at
   and something to do. All teaching text is the notes' own (concepts/*.json). */
(()=>{
 'use strict';
 const core=window.PsychDeskCore,engine=window.PsychDeskMotionEngine,lab=window.PsychDeskExperiments,main=document.getElementById('main');
 if(!core||!lab||!main)return;
 const esc=core.esc,BOOKS=[
  {id:'biological-psychology-14e',name:'Biological Psychology',by:'James W. Kalat'},{id:'psychopathology-9e',name:'Psychopathology',by:'Barlow, Durand & Hofmann'},
  {id:'singh-research-methods',name:'Research Methods',by:'A. K. Singh'},{id:'dsm5-2013',name:'DSM-5',by:'American Psychiatric Association'},{id:'counseling-psychotherapy-corey-9e',name:'Counseling and Psychotherapy',by:'Gerald Corey'}];
 const HUES=['#ff2f6d','#8b5cff','#ffa51f','#c9d6ff','#3f7dff'],THREADS=[['Inside the brain',[0,1,2,3]],['Measuring the mind',[5,6,7]],['Understanding distress',[4,8,9]]];
 const state={view:'home',book:-1,query:'',shown:24,lesson:null,ask:0};let index=null;const files=new Map();
 const get=async url=>{const r=await fetch(url);if(!r.ok)throw Error('Concept notes unavailable ('+r.status+')');return r.json();};
 const loadIndex=()=>index?Promise.resolve(index):get('concepts/index.json?v=1').then(v=>index=v);
 const loadBook=b=>{if(!files.has(b))files.set(b,get('concepts/'+BOOKS[b].id+'.json?v=1').catch(e=>{files.delete(b);throw e;}));return files.get(b);};
 const calm=()=>!engine?.isEnabled()||engine.getMode()!=='gentle';
// The name in a list of ideas: words only.
 const row=(b,n,title,sub)=>'<li><button type="button" class="clab-row" data-open="'+b+':'+n+'"><strong>'+esc(title)+'</strong><span>'+esc(sub)+'</span></button></li>';
 const cover=b=>'<img src="./book-covers/'+BOOKS[b].id+'.webp" alt="" width="760" height="973" loading="lazy">';
 const plural=(n,w)=>n.toLocaleString()+' '+w+(n===1?'':'s');

 // --- Pages --------------------------------------------------------------------
 function home(){
  const total=index?index.reduce((n,b)=>n+b.concepts.length,0):0;
  return '<div class="clab" data-page="home"><section class="clab-hero"><h1>Concept Lab</h1><canvas class="clab-scene" role="img" aria-label="Living nerve cells in several colours. Drag to turn them; click a cell to send a signal along it."></canvas>'+
   '<div class="clab-foot"><div><p class="clab-claim">'+(total?total.toLocaleString()+' ideas':'Every idea')+' from your five books. '+['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten'][lab.list.length]+' of them you can run yourself.</p><p class="clab-hint">Click a nerve cell to fire it. Drag to look around.</p></div>'+
   '<div class="clab-ask"><label for="clabAsk">What do you want to understand?</label><input type="search" id="clabAsk" autocomplete="off" placeholder="Try memory or anxiety"><ul class="clab-hits" hidden></ul></div></div></section>'+
   '<section class="clab-bench" data-part="labs"><div class="clab-names"><h2>Run it yourself</h2>'+THREADS.map(([title,ids])=>'<h3>'+title+'</h3><ul>'+ids.map(i=>'<li><button type="button" data-lab="'+i+'" style="--dye:'+HUES[BOOKS.findIndex(b=>b.id===lab.list[i].book)]+'">'+esc(lab.list[i].name)+'</button></li>').join('')+'</ul>').join('')+'</div>'+
   '<div class="clab-stage"><div class="clab-view"><canvas class="clab-solid" aria-hidden="true"></canvas><canvas class="clab-live" aria-hidden="true"></canvas></div><div class="clab-invite"><p></p><button type="button" data-lab="0">Try it</button></div></div></section>'+
   '<section class="clab-index" data-part="catalogue"><h2>Every idea, by book</h2><div class="clab-shelf" role="group" aria-label="Choose a book">'+BOOKS.map((b,i)=>'<button type="button" data-book="'+i+'">'+cover(i)+'<strong>'+esc(b.name)+'</strong><span>'+(index?plural(index[i].concepts.length,'idea'):'')+'</span></button>').join('')+'</div>'+
   '<div class="clab-find"><label><span>Search every book</span><input type="search" id="clabSearch" autocomplete="off" placeholder="Try memory, reliability, transference" value="'+esc(state.query)+'"></label><button type="button" data-book="-1">All five books</button></div><p class="clab-count" role="status"></p><div class="clab-out"></div><button type="button" class="clab-more" data-more>Show more</button></section>'+
   '<section class="clab-quiz" data-part="check"><h2>Can you answer this?</h2><div id="clabQuiz"><p class="clab-q">Loading a question from your notes.</p></div></section></div>';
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
  return '<article class="clab clab-lesson" data-page="lesson" style="--dye:'+HUES[b]+'"><section class="clab-bay"><canvas class="clab-solid" aria-hidden="true"></canvas><canvas class="clab-model" role="img" aria-label="'+esc(e?e.invite:'A map of the key points in '+c.t)+'"></canvas>'+
   '<header class="clab-title"><button type="button" class="clab-back" data-home>Back to Concept Lab</button><h1>'+esc(title)+'</h1><p>'+esc(data.chapters[c.c])+'<br>'+esc(book.name)+(c.n?', page '+c.n:'')+'</p></header>'+
   '<aside class="clab-panel" aria-label="'+(e?'Controls and readings':'Key points')+'"><h2>'+(e?esc(e.invite):'Touch a point to open it')+'</h2>'+(e?'<dl></dl>':'')+controls+'<p class="clab-say" role="status"></p></aside></section>'+
   '<section class="clab-read"><p class="clab-lead">'+esc(lead)+'</p>'+(rest?'<p>'+esc(rest)+'</p>':'')+(c.f?'<p>'+esc(c.f)+'</p>':'')+(c.x?'<p><b>For example.</b> '+esc(typeof c.x==='string'?c.x:c.x.text||'')+'</p>':'')+(e?'<p class="clab-model-note"><b>About this model.</b> '+esc(e.about)+'</p>':'')+'</section>'+
   '<section class="clab-points"><h2>Key points</h2><ol>'+c.b.map(([l,x])=>'<li><h3>'+esc(l)+'</h3><p>'+esc(x)+'</p></li>').join('')+'</ol></section>'+
   (c.d?'<section class="clab-diagrams">'+c.d.map(d=>'<figure><img src="concepts/diagrams/'+d.f+'" alt="'+esc(d.a)+'" loading="lazy" width="760" height="380"><figcaption><b>'+esc(d.t)+'</b> '+esc(d.c)+'</figcaption></figure>').join('')+'</section>':'')+
   (checks.length?'<section class="clab-check"><h2>Can you explain it?</h2><div class="clab-list">'+checks.map(([q,a])=>'<details><summary>'+esc(q)+'</summary><p>'+esc(a)+'</p></details>').join('')+'</div></section>':'')+
   '<section class="clab-next"><a class="clab-source" href="'+route+'">'+cover(b)+'<span><strong>Read it in '+esc(book.name)+'</strong>'+(c.n?'Page '+c.n+'. ':'')+(c.g?'Includes textbook Figure '+c.g.map(g=>esc(g[0])).join(', ')+'. ':'')+esc(book.by)+'</span></a>'+
   (sibs.length?'<div><h2>Close to this idea</h2><ul class="clab-rows">'+sibs.map(([x,n])=>row(b,n,x.t,data.chapters[x.c])).join('')+'</ul></div>':'')+'</section></article>';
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
  const all=results(),out=root.querySelector('.clab-out'),more=root.querySelector('[data-more]'),count=root.querySelector('.clab-count'),byChapter=state.book>=0&&!state.query.trim();
  if(byChapter){
   // One book reads like its own contents page.
   const chapters=index[state.book].chapters.map((name,c)=>[name,all.filter(r=>index[state.book].concepts[r[1]][1]===c)]).filter(x=>x[1].length),shown=Math.max(3,Math.round(state.shown/8)),part=chapters.slice(0,shown);
   out.innerHTML=part.map(([name,rows])=>'<section class="clab-chapter"><h3>'+esc(name)+'</h3><ul class="clab-rows">'+rows.map(r=>row(r[0],r[1],r[2],'')).join('')+'</ul></section>').join('');
   count.textContent=BOOKS[state.book].name+' has '+plural(all.length,'idea')+' in '+plural(chapters.length,'chapter')+'.';more.hidden=chapters.length<=shown;more.textContent='Show more chapters';
  }else{
   const part=all.slice(0,state.shown);out.innerHTML='<ul class="clab-rows">'+part.map(r=>row(r[0],r[1],r[2],state.query.trim()?r[3]:BOOKS[r[0]].name)).join('')+'</ul>';
   count.textContent=all.length?'Showing '+part.length.toLocaleString()+' of '+plural(all.length,'idea')+'.':'No idea has that name. Try a shorter word.';more.hidden=all.length<=state.shown;more.textContent='Show more ideas';
  }
  root.querySelectorAll('[data-book]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.book===state.book)));
 }
 // Answers under the question box at the top.
 function ask(value){
  const list=main.querySelector('.clab-hits');if(!list||!index)return;const q=value.trim().toLowerCase();list.hidden=q.length<2;if(list.hidden)return;
  const hits=[];index.forEach((b,bi)=>b.concepts.forEach(([t],n)=>{const at=t.toLowerCase().indexOf(q);if(at>=0)hits.push([at?1:0,t.length,bi,n,t]);}));hits.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  list.innerHTML=hits.slice(0,5).map(h=>row(h[2],h[3],h[4],BOOKS[h[2]].name)).join('')+(hits.length>5?'<li><button type="button" class="clab-row" data-see><strong>See all '+hits.length+'</strong></button></li>':hits.length?'':'<li><p>No idea has that name. Try a shorter word.</p></li>');
 }
 function see(){const from=main.querySelector('#clabAsk'),to=main.querySelector('#clabSearch');state.query=from.value;state.book=-1;state.shown=24;to.value=from.value;main.querySelector('.clab-hits').hidden=true;fill();main.querySelector('[data-part=catalogue]').scrollIntoView({block:'start',behavior:calm()?'instant':'smooth'});}
 async function quiz(root){
  const box=root.querySelector('#clabQuiz');if(!box)return;
  try{const [s,c]=await Promise.all([loadBook(2),loadBook(4)]),pool=[...s.concepts.map((x,n)=>[2,n,x]),...c.concepts.map((x,n)=>[4,n,x])].filter(x=>x[2].r&&x[2].r[0][0].length<120);
   const [b,n,x]=pool[(Math.floor(Date.now()/864e5)*31+state.ask*83)%pool.length];
   box.innerHTML='<p class="clab-q">'+esc(x.r[0][0])+'</p><p class="clab-a" hidden>'+esc(x.r[0][1])+'</p><div><button type="button" class="is-main" data-reveal>Show the answer</button><button type="button" data-nextq>Next question</button><button type="button" data-open="'+b+':'+n+'">Open '+esc(x.t)+'</button></div>';
  }catch{box.innerHTML='<p class="clab-q">The questions could not load. Check your connection and open this page again.</p>';}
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
 const solid=canvas=>import('./concept-scene.js?v=2').then(m=>m.mountLayer(canvas)).catch(error=>{console.warn('Concept Lab uses flat drawings.',error);return null;});
 // Every other concept: its key points as cells around the idea, wired to it.
 function mapModel(c,b){
  const L=lab,n=c.b.length;
  return {pick:-1,hover:-1,t:0,spots:[],
   draw(x,w,h,t,on){const portrait=w<900,cx=portrait?w/2:w*.35,cy=portrait?h*.46:h*.6,R=portrait?Math.min(w*.3,h*.3):Math.min(w*.19,h*.24),core=R*.5;L.use(BOOKS[b].id);this.spots=[];
    c.b.forEach((_,i)=>{const a=-Math.PI/2+(i+.5)/n*Math.PI*2+Math.sin(t*.16+i)*.05,X=cx+Math.cos(a)*R*(portrait?1.25:1.32),Y=cy+Math.sin(a)*R*1.12,r=R*(on===i?.33:.26);const mid=[(cx+X)/2+Math.sin(a*3+i)*R*.14,(cy+Y)/2-Math.cos(a*2)*R*.12];
     L.tube(x,[[cx,cy],[cx+(mid[0]-cx)*.55,cy+(mid[1]-cy)*.4],mid,[X,Y]],R*.11,on===i?L.ink.CORAL:L.ink.CELL);const k=(t*.3+i/n)%1;L.dot(x,k<.5?cx+(mid[0]-cx)*k*2:mid[0]+(X-mid[0])*(k*2-1),k<.5?cy+(mid[1]-cy)*k*2:mid[1]+(Y-mid[1])*(k*2-1),3.2,L.ink.GOLD);this.spots.push([X,Y,r]);});
    L.nerve(x,cx,cy,core,{arms:n*2+3,reach:.55,t,glow:.04});this.spots.forEach(([X,Y,r],i)=>{L.orb(x,X,Y,r,on===i?L.ink.CORAL:L.ink.CELL,on===i?.5:0,L.ink.GOLD,true,i*1.7+t*.15);L.text(x,String(i+1),X,Y+1,{size:r*.95,serif:true,color:L.ink.PALE,align:'center',base:'middle'});});}};
 }
 let live=null;
 function mountLesson(root){
  const {e,data,i}=state.lesson,c=data.concepts[i],canvas=root.querySelector('.clab-model'),panel=root.querySelector('.clab-panel'),say=panel.querySelector('.clab-say');
  const solidCanvas=root.querySelector('.clab-solid');let layer=null,f=null,frame=0,last=0,t=0,visible=true,gone=false,s=e?fresh(e):null,map=e?null:mapModel(c,state.lesson.b),pick=-1;
  const say2=v=>{if(say.textContent!==v)say.textContent=v;};
  function ui(){
   if(e){panel.querySelector('dl').innerHTML=e.read(s,e).map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(String(v))+'</dd></div>').join('');for(const k of e.controls){const input=panel.querySelector('[data-control='+k.id+']');if(+input.value!==s[k.id])input.value=s[k.id];const v=s[k.id];panel.querySelector('[data-out='+k.id+']').textContent=(k.step&&k.step<1?(+v).toFixed(2):Math.round(v))+(k.unit||'');}
    panel.querySelectorAll('[data-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.act===s.kind)));say2(e.say(s,e));}
   else{panel.querySelectorAll('[data-point]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.point===pick)));say2(pick>=0?c.b[pick][1]:c.t+' has '+plural(c.b.length,'key point')+' in the notes.');}
  }
  function paint(){
   if(!f)return;const {x,w,h}=f;x.clearRect(0,0,w,h);x.solid=layer;layer?.begin(w,h,f.k);
   if(e){const wide=w>=900,W=wide?w*.66:w,H=wide?h*.74:h,ox=wide?w*.02:0,oy=wide?h*.24:0;x.save();x.translate(ox,oy);e.draw(x,W-(wide?20:0),H,s,e);x.restore();}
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
  ui();document.fonts.load("700 40px 'PsychDesk Lab'").then(()=>paint()).catch(()=>{});
  return ()=>{gone=true;cancelAnimationFrame(frame);size.disconnect();sight.disconnect();layer?.destroy();};
 }
 function mountHome(root){
  const canvas=root.querySelector('.clab-scene');let scene=null,gone=false;
  import('./concept-scene.js?v=2').then(({mountScene})=>{if(gone)return;try{scene=mountScene(canvas,{still:calm()});root.classList.add('has-scene');}catch(error){console.warn('Concept Lab scene unavailable.',error);root.classList.add('no-scene');}}).catch(()=>root.classList.add('no-scene'));
  fill();quiz(root);
  // The stage plays whichever experiment is pointed at.
  const view=root.querySelector('.clab-live'),names=[...root.querySelectorAll('.clab-names [data-lab]')],invite=root.querySelector('.clab-invite p'),go=root.querySelector('.clab-invite button');
  let at=-1,e=null,s=null,t=0,layer=null,f=null,frame=0,last=0,visible=false;
  const paint=()=>{if(!f||!e)return;const {x,w,h}=f;x.clearRect(0,0,w,h);x.solid=layer;layer?.begin(w,h,f.k);e.draw(x,w,h,s,e);layer?.end();};
  const run=dt=>{t+=dt;e.demo?.(s,t,e);e.step(s,dt);};
  function tick(now){frame=0;run(Math.min(.05,Math.max(0,(now-last)/1000)));last=now;paint();if(visible&&!gone&&!document.hidden)frame=requestAnimationFrame(tick);}
  const wake=()=>{if(!frame&&!gone&&visible&&!calm()&&!document.hidden){last=performance.now();frame=requestAnimationFrame(tick);}};
  function pick(i){if(i===at)return;at=i;e=lab.list[i];s=fresh(e);t=0;for(let k=0;k<(calm()?90:24);k++)run(.03);names.forEach(b=>b.classList.toggle('is-on',+b.dataset.lab===i));invite.textContent=e.invite+'.';go.dataset.lab=i;root.querySelector('.clab-stage').style.setProperty('--dye',HUES[BOOKS.findIndex(b=>b.id===e.book)]);paint();wake();}
  for(const b of names)for(const kind of ['pointerenter','focus'])b.addEventListener(kind,()=>pick(+b.dataset.lab));
  pick(0);const size=new ResizeObserver(()=>{f=fitCanvas(view);paint();}),sight=new IntersectionObserver(([v])=>{visible=v.isIntersecting;wake();});size.observe(view);sight.observe(view);document.addEventListener('visibilitychange',wake);
  solid(root.querySelector('.clab-stage .clab-solid')).then(v=>{if(gone)return v?.destroy();layer=v;paint();});document.fonts.load("700 40px 'PsychDesk Lab'").then(paint).catch(()=>{});
  return ()=>{gone=true;cancelAnimationFrame(frame);size.disconnect();sight.disconnect();document.removeEventListener('visibilitychange',wake);layer?.destroy();scene?.destroy();};
 }
 // The lab runs from the navigation rail to the window's edge, whatever the shell's padding is.
 function bleed(root){
  const fit=()=>{const pad=getComputedStyle(main);let left=parseFloat(pad.paddingLeft);for(let el=main;el;el=el.offsetParent)left+=el.offsetLeft;const rail=document.querySelector('.desktop-rail'),edge=rail?.offsetWidth?rail.offsetLeft+rail.offsetWidth:0;
   root.style.setProperty('--bleed-l',Math.max(0,left-edge)+'px');root.style.setProperty('--bleed-r',Math.max(0,document.documentElement.clientWidth-left-(main.offsetWidth-parseFloat(pad.paddingLeft)-parseFloat(pad.paddingRight)))+'px');root.style.setProperty('--bleed-t',pad.paddingTop);};
  const ro=new ResizeObserver(fit);ro.observe(main);ro.observe(document.documentElement);fit();return ()=>ro.disconnect();
 }
 function mount(){
  const root=main.querySelector('.clab');if(live?.root===root)return;live?.stop();live=null;if(!root)return;
  const c=bleed(root),a=root.dataset.page==='home'?mountHome(root):mountLesson(root);live={root,stop(){a();c();}};
  if(root.dataset.page==='home'&&!index)loadIndex().then(()=>{if(root.isConnected)core.render();}).catch(e=>{root.querySelector('.clab-count').textContent=e.message+'. Check your connection and reload.';});
 }
 main.addEventListener('click',event=>{
  const root=event.target.closest('.clab');if(!root)return;const hit=q=>event.target.closest(q);let el;
  if(el=hit('[data-lab]'))openLab(+el.dataset.lab);
  else if(el=hit('[data-open]')){const [b,n]=el.dataset.open.split(':').map(Number);openConcept(b,n);}
  else if(hit('[data-home]')){if(history.state?.psychdeskConcept)history.back();else goHome();}
  else if(hit('[data-see]'))see();
  else if(el=hit('[data-reveal]')){root.querySelector('.clab-a').hidden=false;el.hidden=true;}
  else if(hit('[data-nextq]')){state.ask++;quiz(root);}
  else if(el=hit('[data-book]')){state.book=state.book===+el.dataset.book?-1:+el.dataset.book;state.shown=24;fill();}
  else if(hit('[data-more]')){const n=main.querySelectorAll('.clab-out .clab-row').length;state.shown+=36;fill();main.querySelectorAll('.clab-out .clab-row')[n]?.focus({preventScroll:true});}
 });
 main.addEventListener('input',event=>{if(event.target.id==='clabSearch'){state.query=event.target.value;state.shown=24;fill();}if(event.target.id==='clabAsk')ask(event.target.value);});
 main.addEventListener('keydown',event=>{if(event.target.id==='clabAsk'&&event.key==='Enter'){event.preventDefault();see();}if(event.key==='Escape'&&event.target.closest('.clab-ask'))main.querySelector('.clab-hits').hidden=true;});
 // Choosing the section again returns to its first page.
 document.addEventListener('click',event=>{if(event.target.closest('[data-tab=concepts]')){state.view='home';state.lesson=null;}},true);
 window.addEventListener('psychdesk:tab-changed',event=>{if(event.tab!=='concepts'){state.view='home';state.lesson=null;}});
 document.addEventListener('psychdesk:motion-changed',()=>{if(live&&!document.hidden&&live.calm!==calm()){live.calm=calm();}});
 new MutationObserver(mount).observe(main,{childList:true});
 window.PsychDeskConcepts={render,open:openConcept,openLab,state:()=>({...state,lesson:state.lesson&&{b:state.lesson.b,i:state.lesson.i}})};
 mount();
})();

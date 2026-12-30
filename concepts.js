/* Concept Lab: every concept in the five of the study books, taught with something to look at
   and something to do. All teaching text is the notes' own (concepts/*.json). */
(()=>{
 'use strict';
 const core=window.PsychDeskCore,engine=window.PsychDeskMotionEngine,lab=window.PsychDeskExperiments,icons=window.PsychDeskConceptIcons,main=document.getElementById('main');
 if(!core||!lab||!icons||!main)return;
 const esc=core.esc,BOOKS=[
  {id:'biological-psychology-14e',name:'Biological Psychology',by:'James W. Kalat'},{id:'psychopathology-9e',name:'Psychopathology',by:'Barlow, Durand & Hofmann'},
  {id:'singh-research-methods',name:'Research Methods',by:'A. K. Singh'},{id:'dsm5-2013',name:'DSM-5',by:'American Psychiatric Association'},{id:'counseling-psychotherapy-corey-9e',name:'Counseling and Psychotherapy',by:'Gerald Corey'}];
 const state={view:'home',book:-1,query:'',shown:15,lesson:null};let index=null;const files=new Map();
 const get=async url=>{const r=await fetch(url);if(!r.ok)throw Error('Concept notes unavailable ('+r.status+')');return r.json();};
 const loadIndex=()=>index?Promise.resolve(index):get('concepts/index.json?v=3').then(v=>index=v);
 const loadBook=b=>{if(!files.has(b))files.set(b,get('concepts/'+BOOKS[b].id+'.json?v=3').catch(e=>{files.delete(b);throw e;}));return files.get(b);};
 const calm=()=>!engine?.isEnabled()||engine.getMode()!=='gentle';
 const plural=(n,w)=>n.toLocaleString()+' '+w+(n===1?'':'s');
 const icon=name=>'<span class="clab-icon" data-figure="'+name+'" aria-hidden="true"><img src="concepts/icons/'+name+'.webp?v=1" alt="" width="96" height="96" loading="lazy" decoding="async"></span>';
 // Some notes label a point only as “Important detail”. Its own first words say more.
 const VAGUE=/^(important (detail|distinction|implication)|underlying mechanism|how it works|core idea|additional explanation|further (evidence|explanation)|explanation( and consequence)?|effect or outcome|related process|research evidence|scope|distinction|interpretation|source examples|(illustrative )?example)$/i;
 const pointName=([label,text])=>{if(!VAGUE.test(label))return label;const w=text.split(/\s+/);return w.length<=9?text.replace(/\.$/,''):w.slice(0,8).join(' ').replace(/[,;:.]$/,'')+'…';};

 // --- Pages --------------------------------------------------------------------
 function home(){
  const total=index?index.reduce((n,b)=>n+b.concepts.length,0):0;
  return '<div class="clab" data-page="home"><section class="clab-story"><div class="clab-pin"><canvas class="clab-scene" role="img" aria-label="A human brain in three dimensions. Every concept in your books has a place on it. Drag to turn it. The same concepts are listed further down the page."></canvas>'+
   '<div class="clab-hero"><h1>See how the mind works, one concept at a time.</h1><p>'+(total?total.toLocaleString()+' concepts from your books, each with its own place on this brain. ':'')+'Point anywhere on it to read a name. Click to open it.</p>'+
   '<label class="clab-ask"><span>Search the concepts</span><input type="search" data-query autocomplete="off" placeholder="memory, reliability, sleep…" value="'+esc(state.query)+'"></label><ul class="clab-found"></ul></div>'+
   '<nav class="clab-nav" aria-label="Concept Lab sections"><button type="button" data-jump="labs">Experiments</button><button type="button" data-jump="catalogue">All concepts</button><button type="button" data-jump="check">Test yourself</button></nav>'+
   '<ul class="clab-books" aria-label="Concepts by book">'+BOOKS.map((b,i)=>'<li><button type="button" data-shelf="'+i+'"><strong>'+esc(b.name)+'</strong><span>'+(index?plural(index[i].concepts.length,'concept'):'')+'</span></button></li>').join('')+'</ul><p class="clab-tip" aria-hidden="true"></p></div></section>'+
   '<section class="clab-labs" data-part="labs"><h2>Experiments</h2><div class="clab-bench"><canvas class="clab-stage" aria-hidden="true"></canvas><ul>'+lab.list.map((e,i)=>'<li><button type="button" data-lab="'+i+'">'+icon(icons.labs[i])+'<strong>'+esc(e.name)+'</strong><span>'+esc(e.invite)+'</span></button></li>').join('')+'</ul></div></section>'+
   '<section class="clab-catalogue" data-part="catalogue"><h2>All concepts</h2>'+
   '<div class="clab-find"><label class="clab-ask"><span>Search the concepts</span><input type="search" id="clabSearch" data-query autocomplete="off" placeholder="memory, reliability, sleep…" value="'+esc(state.query)+'"></label><div role="group" aria-label="Filter by book"><button type="button" data-book="-1">All books</button>'+BOOKS.map((b,i)=>'<button type="button" data-book="'+i+'">'+esc(b.name)+'</button>').join('')+'</div></div><p class="clab-count" role="status"></p><ul class="clab-grid"></ul><button type="button" class="clab-more" data-more>Show more concepts</button></section>'+
   '<section class="clab-check" data-part="check"><h2>Test yourself</h2><div class="clab-list" id="clabQuiz"><p>Loading questions from your notes…</p></div><p class="clab-credit">The heart, ear, larynx and inner brain are adapted from <a href="https://lifesciencedb.jp/bp3d/" rel="noopener" target="_blank">BodyParts3D</a>, © The Database Center for Life Science, <a href="https://creativecommons.org/licenses/by-sa/2.1/jp/" rel="noopener" target="_blank">CC BY-SA 2.1 Japan</a>. The outer brain is from Niivue.</p></section></div>';
 }
 function lessonPage(){
  const {b,i,data,e}=state.lesson,c=data.concepts[i],book=BOOKS[b],title=e?e.name:c.t,route='./'+book.id+'.html#read='+encodeURIComponent(c.p);
  const lead=(c.s&&c.s.length>40?c.s:c.e.split(/(?<=[.!?])\s+/)[0]),rest=c.e.startsWith(lead)?c.e.slice(lead.length).trim():c.e;
  const sibs=data.concepts.map((x,n)=>[x,n]).filter(([x,n])=>x.p===c.p&&n!==i).slice(0,6),controls=e?[...e.controls.map(k=>'<label>'+esc(k.label)+'<output data-out="'+k.id+'"></output><input type="range" data-control="'+k.id+'" min="'+k.min+'" max="'+k.max+'" step="'+(k.step||1)+'"></label>'),
   e.choices?'<div class="clab-choices" role="group" aria-label="Choose one">'+e.choices.map(([id,l])=>'<button type="button" data-act="'+id+'" data-choice>'+esc(l)+'</button>').join('')+'</div>':'',
   e.actions.length?'<div class="clab-actions">'+e.actions.map(([id,l])=>'<button type="button" data-act="'+id+'">'+esc(l)+'</button>').join('')+'</div>':'',
   e.keypad?'<div class="clab-keys" role="group" aria-label="Digits">'+[1,2,3,4,5,6,7,8,9].map(n=>'<button type="button" data-act="'+n+'">'+n+'</button>').join('')+'</div>':''].join(''):
   '<ol class="clab-pick" aria-label="Key points">'+c.b.map((p,n)=>'<li><button type="button" data-point="'+n+'"><b>'+(n+1)+'</b><span>'+esc(pointName(p))+'</span></button></li>').join('')+'</ol>';
  const checks=(c.r||[]).map(([q,a])=>[q,a]).concat(c.b.slice(0,c.r?2:4).map(([l,t])=>[VAGUE.test(l)?'What is key point '+(1+c.b.findIndex(p=>p[1]===t))+' of '+c.t+'?':'What does the note say about “'+l+'”?',t]));
  return '<article class="clab clab-lesson" data-page="lesson"><section class="clab-bay" data-kind="'+(e?'experiment':'figure')+'">'+(e?'<canvas class="clab-solid" aria-hidden="true"></canvas>':'')+'<canvas class="clab-model" role="img" aria-label="'+esc(e?e.invite:'A three-dimensional model for '+c.t+'. Drag to turn it.')+'"></canvas>'+(e?'':'<svg class="clab-leads" aria-hidden="true">'+c.b.map(()=>'<g><line/><circle r="2.5"/></g>').join('')+'</svg><div class="clab-tags" aria-hidden="true">'+c.b.map((_,n)=>'<span data-tag="'+n+'">'+(n+1)+'</span>').join('')+'</div>')+
   '<div class="clab-hero"><button type="button" class="clab-back" data-home>← Concept Lab</button><div class="clab-title"><p>'+esc(book.name)+' · '+esc(data.chapters[c.c])+(c.n?' · p. '+c.n:'')+'</p><h1>'+esc(title)+'</h1></div>'+
   '<aside class="clab-panel" aria-label="'+(e?'Controls and readings':'Key points')+'"><h2>'+(e?esc(e.invite):plural(c.b.length,'key point'))+'</h2>'+(e?'<dl></dl>':'')+controls+'<p class="clab-say" role="status"></p></aside></div></section>'+
   '<section class="clab-explain"><h2 class="clab-lead">'+esc(lead)+'</h2>'+(rest?'<p class="clab-body">'+esc(rest)+'</p>':'')+(c.f?'<p class="clab-body">'+esc(c.f)+'</p>':'')+(e?'<p class="clab-model-note"><b>About this model.</b> '+esc(e.about)+'</p>':'')+'</section>'+
   (c.d?'<section class="clab-diagrams">'+c.d.map(d=>'<figure><img src="concepts/diagrams/'+d.f+'?v=3" alt="'+esc(d.a)+'" loading="lazy" width="760" height="380"><figcaption><b>'+esc(d.t)+'</b> '+esc(d.c)+'</figcaption></figure>').join('')+'</section>':'')+
   '<section class="clab-points"><h2>Key points</h2><ol>'+c.b.map(([l,t],n)=>'<li><b aria-hidden="true">'+(n+1)+'</b><div>'+(VAGUE.test(l)?'':'<h3>'+esc(l)+'</h3>')+'<p>'+esc(t)+'</p></div></li>').join('')+'</ol>'+(c.x?'<p class="clab-example"><b>For example</b> '+esc(typeof c.x==='string'?c.x:c.x.text||'')+'</p>':'')+'</section>'+
   (checks.length?'<section class="clab-check"><h2>Can you explain it?</h2><div class="clab-list">'+checks.map(([q,a])=>'<details><summary>'+esc(q)+'</summary><p>'+esc(a)+'</p></details>').join('')+'</div></section>':'')+
   '<section class="clab-next"><a class="clab-source" href="'+route+'"><span>From the notes'+(c.n?' · p. '+c.n:'')+'</span><strong>Read this in '+esc(book.name)+'</strong><em>'+(c.g?'Includes textbook Figure '+c.g.map(g=>esc(g[0])).join(', ')+'. ':'')+esc(book.by)+' →</em></a>'+
   (sibs.length?'<div><h2>Nearby concepts</h2><ul class="clab-grid">'+sibs.map(([x,n])=>card(b,n,x.t,data.chapters[x.c],x.c)).join('')+'</ul></div>':'')+'</section></article>';
 }
 function card(b,n,title,sub,chapter){
  return '<li><button type="button" class="clab-card" data-open="'+b+':'+n+'">'+icon(icons.pick(title,chapter,b))+'<span><strong>'+esc(title)+'</strong><em>'+esc(sub)+'</em></span></button></li>';
 }
 function render(){return state.view==='lesson'&&state.lesson?lessonPage():home();}

 // --- Catalogue ----------------------------------------------------------------
 function results(){
  if(!index)return [];const q=state.query.trim().toLowerCase(),out=[];
  index.forEach((b,bi)=>{if(state.book>=0&&bi!==state.book)return;b.concepts.forEach(([t,c],n)=>{if(!q||t.toLowerCase().includes(q)||b.chapters[c].toLowerCase().includes(q))out.push([bi,n,t,b.chapters[c],q&&!t.toLowerCase().includes(q)?1:0,c]);});});
  if(q)return out.sort((a,b)=>a[4]-b[4]);
  if(state.book>=0)return out;
  // Front matter goes last, so the first cards are ideas rather than introductions.
  const front=r=>/^(introduction|use of|cautionary|suggestions|where i stand|overview|three main points|the field of|organi[sz]ation)/i.test(r[2]),lanes=BOOKS.map((_,i)=>out.filter(r=>r[0]===i)).map(l=>[...l.filter(r=>!front(r)),...l.filter(front)]),mixd=[];for(let i=0;mixd.length<out.length;i++)for(const l of lanes)if(l[i])mixd.push(l[i]);return mixd;
 }
 function fill(){
  const root=main.querySelector('.clab[data-page=home]');if(!root||!index)return;
  const all=results(),part=all.slice(0,state.shown);
  root.querySelector('.clab-catalogue .clab-grid').innerHTML=part.map(r=>card(r[0],r[1],r[2],r[3],r[5])).join('');
  root.querySelector('.clab-count').textContent=all.length?'Showing '+part.length.toLocaleString()+' of '+plural(all.length,'concept'):'No concept has that name yet. Try a shorter word.';
  const more=root.querySelector('[data-more]');more.hidden=all.length<=state.shown;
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

 // --- Icons ----------------------------------------------------------------------
 // Each icon is a picture of its model. Pointed at, it turns: a strip of 16 views, fetched when first needed.
 const STEPS=16,strips=new Map(),turning=new Map();let spinning=0,spunAt=0;
 const strip=name=>{if(!strips.has(name)){const i=new Image();i.src='concepts/icons/'+name+'-turn.webp?v=1';strips.set(name,i.decode().then(()=>i));}return strips.get(name);};
 function show(m){const n=m.img.naturalWidth/STEPS,at=Math.round(m.a*(STEPS-1)),k=m.canvas.width;if(at===m.at)return;m.at=at;const x=m.canvas.getContext('2d');x.clearRect(0,0,k,k);x.drawImage(m.img,at*n,0,n,m.img.naturalHeight,0,0,k,k);}
 function spin(now){spinning=0;const dt=Math.min(.05,(now-spunAt)/1000);spunAt=now;for(const [el,m] of turning){if(!el.isConnected){turning.delete(el);continue;}const to=m.on?1:0;m.a+=(to-m.a)*(1-Math.exp(-dt*(m.on?6:8)));if(Math.abs(to-m.a)<.012){m.a=to;if(!m.on){m.canvas.remove();el.classList.remove('is-turning');turning.delete(el);continue;}}show(m);}
  if([...turning.values()].some(m=>m.on?m.a<1:true))spinning=requestAnimationFrame(spin);}
 async function turn(el,on){if(!el||calm())return;let m=turning.get(el);if(!m){if(!on)return;m={a:0,at:-1,on:true};turning.set(el,m);try{m.img=await strip(el.dataset.figure);}catch{turning.delete(el);return;}if(!m.on||!el.isConnected){turning.delete(el);return;}m.canvas=document.createElement('canvas');m.canvas.width=m.canvas.height=Math.round(el.clientWidth*Math.min(devicePixelRatio||1,2));show(m);el.append(m.canvas);el.classList.add('is-turning');}
  m.on=on;if(m.canvas&&!spinning){spunAt=performance.now();spinning=requestAnimationFrame(spin);}}
 for(const [type,on] of [['pointerover',true],['pointerout',false],['focusin',true],['focusout',false]])main.addEventListener(type,ev=>{const b=ev.target.closest?.('.clab button');if(!b||b.contains(ev.relatedTarget)||ev.pointerType==='touch')return;turn(b.querySelector('.clab-icon'),on);});

 // --- Pictures -------------------------------------------------------------------
 function fitCanvas(canvas){const r=canvas.getBoundingClientRect(),k=Math.min(devicePixelRatio||1,2);if(!r.width)return null;canvas.width=Math.round(r.width*k);canvas.height=Math.round(r.height*k);const x=canvas.getContext('2d');x.scaleBy=k;x.setTransform(k,0,0,k,0,0);return {x,w:r.width,h:r.height,k};}
 const fresh=e=>{const s={};for(const c of e.controls)s[c.id]=c.value;e.start(s,e);return s;};
 const scenes=()=>import('./concept-scene.js?v=4');
 let live=null;
 function mountFigure(root){
  const {b,data,i}=state.lesson,c=data.concepts[i],canvas=root.querySelector('.clab-model'),panel=root.querySelector('.clab-panel'),say=panel.querySelector('.clab-say'),tags=[...root.querySelectorAll('.clab-tags span')],n=c.b.length;let model=null,gone=false,pick=-1;
  // The key points stand round the model like the labels of an anatomical plate, each joined to it by a fine line.
  const angle=k=>-Math.PI*.78+(k+.5)/n*Math.PI*2,way=c.b.map((_,k)=>[Math.cos(angle(k)),-Math.sin(angle(k))]),leads=[...root.querySelectorAll('.clab-leads g')],name=icons.pick(c.t,c.c,b);let spots=null,room=[1,1];
  const ui=()=>{panel.querySelectorAll('[data-point]').forEach(x=>x.setAttribute('aria-pressed',String(+x.dataset.point===pick)));for(const list of [tags,leads])list.forEach((x,k)=>x.classList.toggle('is-on',k===pick));say.textContent=pick>=0?c.b[pick][1]:'Choose a point, here or on the model, to read it.';model?.face(pick>=0?-way[pick][0]*.5:null);};
  const choose=k=>{pick=pick===k?-1:k;ui();},labels=root.querySelector('.clab-tags');panel.addEventListener('click',ev=>{const p=ev.target.closest('[data-point]');if(p)choose(+p.dataset.point);});labels.addEventListener('click',ev=>{const p=ev.target.closest('[data-tag]');if(p)choose(+p.dataset.tag);});
  const frame=(p,w,h)=>{room=[w,h];return w>=900?{x:(w-360)*.5,y:h*.55,r:Math.min((w-360)*.31,h*.36)}:{x:w/2,y:h*.52,r:Math.min(w*.33,h*.35)};};
  const seat=k=>{const f=frame(0,...room);return [f.x+way[k][0]*f.r*1.24,f.y-way[k][1]*f.r*1.16];};
  function label(project){if(!spots)return;spots.forEach((s,k)=>{const q=project(s),[x,y]=seat(k),d=Math.hypot(q.x-x,q.y-y)||1,l=leads[k].firstChild,o=leads[k].lastChild;tags[k].style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px)';l.setAttribute('x1',(x+(q.x-x)/d*16).toFixed(1));l.setAttribute('y1',(y+(q.y-y)/d*16).toFixed(1));l.setAttribute('x2',q.x.toFixed(1));l.setAttribute('y2',q.y.toFixed(1));o.setAttribute('cx',q.x.toFixed(1));o.setAttribute('cy',q.y.toFixed(1));leads[k].style.opacity=q.z<-.15?.3:1;});}
  scenes().then(({mountModel})=>gone?null:mountModel(canvas,{shape:name,still:calm(),frame,onFrame:label})).then(m=>{if(!m)return;if(gone)return m.destroy();model=m;spots=m.anchors(way);root.querySelector('.clab-bay').classList.add('is-ready');label(m.project);if(pick>=0)ui();}).catch(error=>{console.warn('Concept Lab shows a picture of the model.',error);root.querySelector('.clab-bay').insertAdjacentHTML('afterbegin','<img class="clab-flat" src="concepts/icons/'+name+'.webp?v=1" alt="">');});
  ui();return ()=>{gone=true;model?.destroy();};
 }
 function mountLesson(root){
  const {e}=state.lesson;if(!e)return mountFigure(root);
  const canvas=root.querySelector('.clab-model'),panel=root.querySelector('.clab-panel'),say=panel.querySelector('.clab-say'),solidCanvas=root.querySelector('.clab-solid');let layer=null,f=null,frame=0,last=0,t=0,visible=true,gone=false,s=fresh(e),aim=[0,0],sway=[0,0];
  const say2=v=>{if(say.textContent!==v)say.textContent=v;};
  function ui(){
   panel.querySelector('dl').innerHTML=e.read(s,e).map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(String(v))+'</dd></div>').join('');for(const k of e.controls){const input=panel.querySelector('[data-control='+k.id+']');if(+input.value!==s[k.id])input.value=s[k.id];const v=s[k.id];panel.querySelector('[data-out='+k.id+']').textContent=(k.step&&k.step<1?(+v).toFixed(2):Math.round(v))+(k.unit||'');}
   panel.querySelectorAll('[data-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.act===s.kind)));say2(e.say(s,e));
  }
  function paint(){
   if(!f)return;const {x,w,h}=f;x.clearRect(0,0,w,h);x.solid=layer;layer?.sway(...sway);layer?.time(t);layer?.begin(w,h,f.k);
   const wide=w>=900,W=wide?w-420:w,H=wide?h*.74:h,ox=wide?w*.02:0,oy=wide?h*.21:0;x.save();x.translate(ox,oy);e.draw(x,W-(wide?20:0),H,s,e);x.restore();layer?.end();
  }
  // The cells sit in space: they lean a little on their own, and towards the pointer.
  function tick(now){frame=0;const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;t+=dt;const more=e.step(s,dt),drift=e.deep&&layer&&!calm();if(drift){const k=1-Math.exp(-dt*3);sway[0]+=(aim[0]*.16+Math.sin(t*.5)*.06-sway[0])*k;sway[1]+=(aim[1]*.09+Math.sin(t*.37)*.035-sway[1])*k;}paint();if(more)ui();if((more||drift)&&visible&&!gone&&!document.hidden)frame=requestAnimationFrame(tick);}
  const wake=()=>{if(!frame&&!gone&&visible&&!document.hidden){last=performance.now();frame=requestAnimationFrame(tick);}};
  const size=new ResizeObserver(()=>{f=fitCanvas(canvas);paint();}),sight=new IntersectionObserver(([v])=>{visible=v.isIntersecting;wake();});size.observe(canvas);sight.observe(canvas);document.addEventListener('visibilitychange',wake);
  canvas.addEventListener('pointermove',ev=>{const r=canvas.getBoundingClientRect();aim=[(ev.clientX-r.left)/r.width*2-1,(ev.clientY-r.top)/r.height*2-1];});canvas.addEventListener('pointerleave',()=>{aim=[0,0];});
  panel.addEventListener('input',ev=>{const id=ev.target.dataset.control;if(!id)return;s[id]=+ev.target.value;ui();wake();});
  panel.addEventListener('click',ev=>{const a=ev.target.closest('[data-act]');if(a){e.act(s,a.dataset.act,e);ui();wake();}});
  scenes().then(m=>m.mountLayer(solidCanvas)).catch(error=>{console.warn('Concept Lab uses flat drawings.',error);return null;}).then(v=>{if(gone)return v?.destroy();layer=v;paint();wake();});
  ui();document.fonts.load("300 40px 'PsychDesk Display'").then(()=>paint()).catch(()=>{});
  return ()=>{gone=true;cancelAnimationFrame(frame);size.disconnect();sight.disconnect();document.removeEventListener('visibilitychange',wake);layer?.destroy();};
 }
 function mountHome(root){
  const undo=[];let gone=false,field=null,stage=null;const q=x=>root.querySelector(x),story=q('.clab-story'),pin=q('.clab-pin'),hero=q('.clab-hero'),shelf=q('.clab-books'),tip=q('.clab-tip'),found=q('.clab-found');
  fill();quiz(root);if(!index)return ()=>{gone=true;};
  const flat=index.flatMap((b,bi)=>b.concepts.map((c,n)=>[bi,n,c[0],b.chapters[c[1]],c[1]]));
  const wide=()=>root.clientWidth>=900,smooth=t=>t*t*(3-2*t);
  const frame=(p,w,h)=>{const W=w>=900,r=W?Math.min(w*.272,h*.5):Math.min(w*.42,h*.26),s=smooth(Math.min(1,p)),x=W?w*.663:w/2,y=W?h*.5:h*.76;return {x:x+(w/2-x)*s,y:y+(h*.45-y)*s,r,book:Math.min(w*.1,h*.17)/r,books:[0,1,2,3,4].map(b=>[((b+.5)/5-.5)*w*.92/r,0]),dot:W?8:6};};
  // Searching, or pointing at a book, marks its concepts on the brain.
  function light(){const text=state.query.trim().toLowerCase();if(!text){field?.mask(null);found.innerHTML='';return;}
   const hit=flat.map(c=>c[2].toLowerCase().includes(text)||c[3].toLowerCase().includes(text)),n=hit.filter(Boolean).length,top=flat.filter(c=>c[2].toLowerCase().includes(text)).slice(0,4);field?.mask(Uint8Array.from(hit,Number));
   found.innerHTML=top.map(c=>'<li><button type="button" data-open="'+c[0]+':'+c[1]+'"><strong>'+esc(c[2])+'</strong><span>'+esc(BOOKS[c[0]].name)+'</span></button></li>').join('')+(n>top.length?'<li><button type="button" data-jump="catalogue"><strong>See all '+n.toLocaleString()+'</strong></button></li>':n?'':'<li>No concept has that name yet. Try a shorter word.</li>');}
  root.addEventListener('input',ev=>{if(!ev.target.matches('[data-query]'))return;state.query=ev.target.value;root.querySelectorAll('[data-query]').forEach(x=>{if(x!==ev.target)x.value=ev.target.value;});light();});
  const only=b=>{if(b<0)light();else field?.mask(Uint8Array.from(flat,c=>+(c[0]===b)));};
  for(const [type,on] of [['pointerover',1],['pointerout',0],['focusin',1],['focusout',0]])shelf.addEventListener(type,ev=>{const b=ev.target.closest('[data-shelf]');if(b&&!b.contains(ev.relatedTarget))only(on?+b.dataset.shelf:-1);});
  shelf.addEventListener('click',ev=>{const b=ev.target.closest('[data-shelf]');if(!b)return;state.book=+b.dataset.shelf;state.shown=15;fill();q('[data-part=catalogue]').scrollIntoView({block:'start',behavior:calm()?'instant':'smooth'});});
  // Scrolling takes the brain apart into its books. The page itself is never held up.
  let top=0,span=1;const travel=!calm()&&!!engine.queueScroll;root.classList.toggle('has-travel',travel);
  const move=()=>{const p=wide()?Math.min(1,Math.max(0,(scrollY-top)/span)):0,a=Math.min(1,p*3.4),b=Math.min(1,Math.max(0,(p-.62)*4));field?.progress(Math.min(1,p*1.25));if(!wide()){for(const el of [hero,shelf]){el.style.opacity='';el.inert=false;}return;}hero.style.opacity=1-a;hero.style.transform='translateY('+(-a*24).toFixed(1)+'px)';hero.inert=a>.6;shelf.style.opacity=b;shelf.inert=b<.5;};
  if(travel){const plan=()=>{top=0;for(let el=story;el;el=el.offsetParent)top+=el.offsetTop;span=Math.max(1,story.offsetHeight-pin.offsetHeight);engine.queueScroll(move);},on=()=>engine.queueScroll(move),ro=new ResizeObserver(plan);addEventListener('scroll',on,{passive:true});ro.observe(story);ro.observe(root);undo.push(()=>{removeEventListener('scroll',on);ro.disconnect();engine.cancelScroll(move);});}
  const books=['neuron','mask','curve','clipboard','chat'];
  scenes().then(async({mountModel})=>{if(gone)return;
   const scene=await mountModel(q('.clab-scene'),{lights:flat.length,still:calm(),books,frame,
    onHover(i,at){tip.classList.toggle('is-on',i>=0);if(i<0)return;tip.innerHTML='<strong>'+esc(flat[i][2])+'</strong>'+esc(BOOKS[flat[i][0]].name);const w=pin.clientWidth,left=at.x>w-300;tip.style.transform='translate('+(at.x+(left?-16:16)).toFixed(0)+'px,'+(at.y-14).toFixed(0)+'px)'+(left?' translateX(-100%)':'');},onPick(i){openConcept(flat[i][0],flat[i][1]);}});
   if(gone)return scene.destroy();field=scene;if(travel)move();light();
   // The experiments share one set of lights, which becomes whichever one you point at.
   const bench=q('.clab-bench'),canvas=q('.clab-stage');let now=0;const show=i=>{if(i===now)return;now=i;bench.querySelectorAll('[data-lab]').forEach((b,n)=>b.classList.toggle('is-on',n===i));stage?.form(icons.labs[i]);};
   const near=new IntersectionObserver(([v])=>{if(!v.isIntersecting||gone||!canvas.clientWidth)return;near.disconnect();const first=now;mountModel(canvas,{shape:icons.labs[first],still:calm(),frame:(p,w,h)=>({x:w/2,y:h/2,r:Math.min(w,h)*.46})}).then(m=>{if(gone)return m.destroy();stage=m;if(now!==first)m.form(icons.labs[now]);}).catch(()=>{});bench.querySelectorAll('[data-lab]')[now].classList.add('is-on');},{rootMargin:'200px'});near.observe(canvas);undo.push(()=>near.disconnect());
   for(const type of ['pointerover','focusin'])bench.addEventListener(type,ev=>{const b=ev.target.closest('[data-lab]');if(b&&ev.pointerType!=='touch')show(+b.dataset.lab);});
  }).catch(error=>{console.warn('Concept Lab scene unavailable.',error);root.classList.add('no-scene');});
  return ()=>{gone=true;field?.destroy();stage?.destroy();undo.forEach(f=>f());};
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
  else if(el=hit('[data-jump]'))root.querySelector('[data-part='+el.dataset.jump+']')?.scrollIntoView({block:'start',behavior:calm()?'instant':'smooth'});
  else if(el=hit('[data-book]')){state.book=+el.dataset.book;state.shown=15;fill();}
  else if(hit('[data-more]')){const n=state.shown;state.shown+=30;fill();main.querySelectorAll('.clab-catalogue .clab-card')[n]?.focus({preventScroll:true});}
 });
 main.addEventListener('input',event=>{if(event.target.matches('.clab [data-query]')){state.query=event.target.value;state.shown=15;fill();}});
 // Choosing the section again returns to its first page.
 document.addEventListener('click',event=>{if(event.target.closest('[data-tab=concepts]')){state.view='home';state.lesson=null;}},true);
 window.addEventListener('psychdesk:tab-changed',event=>{if(event.tab!=='concepts'){state.view='home';state.lesson=null;}});
 document.addEventListener('psychdesk:motion-changed',()=>{if(live&&!document.hidden&&live.calm!==calm()){live.calm=calm();}});
 new MutationObserver(mount).observe(main,{childList:true});
 window.PsychDeskConcepts={render,open:openConcept,openLab,state:()=>({...state,lesson:state.lesson&&{b:state.lesson.b,i:state.lesson.i}})};
 mount();
})();

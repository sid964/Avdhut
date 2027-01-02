/* Concept Lab: concepts in all indexed study books. Ten can be tried out as experiments. A picture
   belongs to one concept: a scene of 3D models, and its drawing or its figure from the book. All teaching text is the notes' own (concepts/*.json). */
(()=>{
 'use strict';
 const core=window.PsychDeskCore,engine=window.PsychDeskMotionEngine,lab=window.PsychDeskExperiments,icons=window.PsychDeskConceptIcons,main=document.getElementById('main');
 const searchAPI=window.PsychDeskConceptSearch;
 if(!core||!lab||!icons||!main||!searchAPI)return;
 const esc=core.esc,BOOKS=[
  {id:'biological-psychology-14e',name:'Biological Psychology',by:'James W. Kalat'},{id:'psychopathology-9e',name:'Psychopathology',by:'Barlow, Durand & Hofmann'},
  {id:'singh-research-methods',name:'Research Methods',by:'A. K. Singh'},{id:'dsm5-2013',name:'DSM-5',by:'American Psychiatric Association'},{id:'counseling-psychotherapy-corey-9e',name:'Counseling and Psychotherapy',by:'Gerald Corey'}];
 const state={view:'home',book:0,query:'',searchBook:-1,shown:24,quiz:0,open:new Set(['0:0']),lesson:null};let index=null,searchIndex=null,indexPending=null,homeAt=0,resumed=false;const files=new Map();
 const get=async url=>{const r=await fetch(url);if(!r.ok)throw Error('Concept notes unavailable ('+r.status+')');return r.json();};
 const loadIndex=()=>index?Promise.resolve(index):(indexPending||=get('concepts/index.json?v=8').then(v=>{for(const b of v.slice(BOOKS.length))BOOKS.push({id:b.id,name:b.name,by:b.by});searchIndex=searchAPI.create(v,BOOKS);index=v;return index;}).finally(()=>{indexPending=null;}));
 const loadBook=b=>{if(!files.has(b))files.set(b,get('concepts/'+BOOKS[b].id+'.json?v=8').then(async data=>{if(data.notesBook){const source=await get('study-notes/'+data.notesBook+'.json');for(const c of data.concepts){const p=c.notesPicture,drawings=p?(source.chapters[p.chapter].topics[p.topic].pictures||[]):[];c.originalDrawings=[...(p?.indexes?drawings.filter((_,i)=>p.indexes.includes(i)):drawings),...(c.extraDrawings||[])];}}return data;}).catch(e=>{files.delete(b);throw e;}));return files.get(b);};
 const calm=()=>!engine?.isEnabled()||engine.getMode()!=='gentle';
 const plural=(n,w)=>n.toLocaleString()+' '+w+(n===1?'':'s');
 const icon=name=>'<span class="clab-icon" data-figure="'+name+'" aria-hidden="true"><img src="concepts/icons/'+name+'.webp?v=2" alt="" width="96" height="96" loading="lazy" decoding="async"></span>';
 // Some notes label a point only as “Important detail”. Its own first words say more.
 const VAGUE=/^(important (detail|distinction|implication)|underlying mechanism|how it works|core idea|additional explanation|further (evidence|explanation)|explanation( and consequence)?|effect or outcome|related process|research evidence|scope|distinction|interpretation|source examples|(illustrative )?example)$/i;

 // --- Pages --------------------------------------------------------------------
 // The reader's own flashcards, from the Dictionary, notes and books.
 function mine(){
  const all=(core.getData().cards||[]).length,due=core.dueCards?.().length||0;
  return '<div class="clab-mine"><h3>My cards</h3><p>'+(all?all+(all===1?' card':' cards')+' saved, '+(due||'none')+' ready to review'+(due?'.':' today.'):'Save a question from the Dictionary, your notes or a book. It comes back here when it is time to review it.')+'</p>'+
   (due?'<button type="button" class="clab-more" data-action="reviewCards">Review now</button> ':'')+'<button type="button" class="clab-more" data-tab="cards">Open My cards</button></div>';
 }
 function searchSection(){
  return '<section class="clab-search" data-part="search" aria-labelledby="clabSearchHeading"><h2 id="clabSearchHeading">Search Concept Lab</h2>'+
   '<div class="clab-search-controls"><label class="clab-search-input"><span>Find a concept</span><input type="search" id="clabSearch" data-query autocomplete="off" placeholder="e.g. working memory, OCD, reinforcement" value="'+esc(state.query)+'" aria-controls="clabSearchResults" aria-describedby="clabSearchStatus"></label>'+
   '<label class="clab-search-book"><span>Book</span><select data-search-book aria-label="Filter by book"><option value="-1">All books</option>'+BOOKS.map((b,i)=>'<option value="'+i+'"'+(state.searchBook===i?' selected':'')+'>'+esc(b.name)+'</option>').join('')+'</select></label>'+
   '<button type="button" data-clear-search hidden>Clear</button></div>'+
   '<p id="clabSearchStatus" class="clab-search-status" role="status" aria-live="polite">'+(index?plural(searchIndex.size,'concept')+' across '+plural(index.length,'book'):'Loading the concept index…')+'</p>'+
   '<ul class="clab-grid clab-search-results" id="clabSearchResults" aria-label="Concept search results"></ul><button type="button" class="clab-more" data-search-more hidden>Show more results</button>'+
   '<button type="button" class="clab-more clab-search-browse" data-jump="catalogue">Browse by book and chapter</button></section>';
 }
 function home(){
  const total=searchIndex?.size||0;
  return '<div class="clab" data-page="home"><nav class="clab-nav clab-bar" aria-label="Concept Lab sections"><button type="button" data-jump="search">Search</button><button type="button" data-jump="labs">Experiments</button><button type="button" data-jump="catalogue">All concepts</button><button type="button" data-jump="check">Test yourself</button></nav>'+searchSection()+
   '<section class="clab-story"><canvas class="clab-scene" role="img" aria-label="A human brain in three dimensions. Every concept in your books has a place on it. Drag to turn it. The same concepts are listed further down the page."></canvas>'+
   '<div class="clab-hero"><h1>See how the mind works, one concept at a time.</h1><p>'+(total?total.toLocaleString()+' concepts from your books, each with its own place on this brain. ':'')+'Point anywhere on it to read a name. Click to open it.</p>'+
   '<button type="button" class="clab-hero-search" data-search-focus>Search concepts</button></div><p class="clab-tip" aria-hidden="true"></p></section>'+
   '<section class="clab-labs" data-part="labs"><h2>Experiments</h2><div class="clab-bench"><canvas class="clab-stage" aria-hidden="true"></canvas><ul>'+lab.list.map((e,i)=>'<li><button type="button" data-lab="'+i+'">'+icon(icons.labs[i])+'<strong>'+esc(e.name)+'</strong><span>'+esc(e.invite)+'</span></button></li>').join('')+'</ul></div></section>'+
   '<section class="clab-catalogue" data-part="catalogue"><h2>All concepts</h2>'+
   '<div class="clab-find"><div role="group" aria-label="Choose a book">'+BOOKS.map((b,i)=>'<button type="button" data-book="'+i+'">'+esc(b.name)+'</button>').join('')+'</div></div><p class="clab-count" role="status"></p><div class="clab-shelf"></div></section>'+
   '<section class="clab-check" data-part="check"><h2>Test yourself</h2><div class="clab-list" id="clabQuiz"><p>Loading questions from your notes…</p></div>'+mine()+'<p class="clab-credit">The heart, ear, larynx and inner brain are adapted from <a href="https://lifesciencedb.jp/bp3d/" rel="noopener" target="_blank">BodyParts3D</a>, © The Database Center for Life Science, <a href="https://creativecommons.org/licenses/by-sa/2.1/jp/" rel="noopener" target="_blank">CC BY-SA 2.1 Japan</a>. The outer brain is from Niivue.</p></section></div>';
 }
 const PARTS={frontal:'frontal lobe',parietal:'parietal lobe',temporal:'temporal lobe',occipital:'occipital lobe',prefrontal:'prefrontal cortex',right:'right hemisphere',hypothalamus:'hypothalamus and pituitary gland'};
 // Every concept has a scene of its own (scripts/concept-models.txt), then its drawing or its figure in the book.
 function scene(c){
  const names=c.m.split(/[ >|]/),part=names.map(n=>n.split(':')[1]).find(Boolean);
  return '<figure class="is-model" data-wide="'+Math.min(3,names.length+(/[>|]/.test(c.m)?.5:0))+'"><canvas class="clab-model" role="img" aria-label="Three-dimensional models. '+esc(c.w)+' Drag to turn them."></canvas><figcaption>'+esc(c.w)+(part?' <b>In red: the '+(PARTS[part]||part)+'.</b>':'')+'</figcaption></figure>';
 }
 const pictures=(c,e)=>(e||!c.m?'':scene(c))+
  (c.d||[]).map(d=>'<figure class="is-drawn"><img src="concepts/diagrams/'+d.f+'?v=4" alt="'+esc(d.a||d.t)+'" width="'+d.w+'" height="'+d.h+'"><figcaption><b>'+esc(d.t)+'</b> '+esc(d.c)+'</figcaption></figure>').join('')+
  (c.originalDrawings||[]).map(d=>'<figure class="is-drawn"><img src="data:image/svg+xml,'+esc(encodeURIComponent(d.svg))+'" alt="'+esc(d.says||d.title)+'" width="'+d.width+'" height="'+d.height+'"><figcaption>'+esc(d.title)+'</figcaption></figure>').join('')+
  (c.g||[]).map((g,n)=>'<figure class="is-print"><img data-print="'+n+'" alt="'+esc(g[1])+'" width="'+g[4]+'" height="'+g[5]+'"><figcaption><b>Figure '+esc(g[0])+'</b> '+esc(g[1])+'</figcaption></figure>').join('');
 // Some notes say the same sentence as their opening and as a key point. It is shown once.
 function teach(c){
  const first=c.e.split(/(?<=[.!?])\s+(?=[A-Z“"(])/)[0],twice=t=>c.b.some(p=>p[1]===t),lead=c.s&&c.s.length>40&&!twice(c.s)?c.s:first,rest=c.e.startsWith(lead)?c.e.slice(lead.length).trim():c.e;
  const said=[lead,rest,c.f||''],points=c.b.filter((p,n)=>!said.includes(p[1])&&p[1]!==c.e&&c.b.findIndex(q=>q[1]===p[1])===n);
  return {lead,rest,points,checks:(c.r&&c.r.length?c.r:points.filter(p=>!VAGUE.test(p[0])).map(([l,t])=>['What does the note say about “'+l+'”?',t]).slice(0,4)).concat(c.r?[]:[['Explain “'+c.t+'” in your own words.',c.topicId?c.e:lead]])};
 }
 function lessonPage(){
  const {b,i,data,e}=state.lesson,c=data.concepts[i],book=BOOKS[b],title=e?e.name:c.t,route='./'+book.id+'.html#read='+encodeURIComponent(c.p)+'&topic='+encodeURIComponent(c.topicId||c.k),{lead,rest,points,checks}=teach(c),shown=pictures(c,e);
  const sibs=data.concepts.map((x,n)=>[x,n]).filter(([x,n])=>x.p===c.p&&n!==i).sort(([a],[b])=>Number(b.k===(c.topicId||c.k)||b.topicId===(c.topicId||c.k))-Number(a.k===(c.topicId||c.k)||a.topicId===(c.topicId||c.k))).slice(0,9),controls=e?[...e.controls.map(k=>'<label>'+esc(k.label)+'<output data-out="'+k.id+'"></output><input type="range" data-control="'+k.id+'" min="'+k.min+'" max="'+k.max+'" step="'+(k.step||1)+'"></label>'),
   e.choices?'<div class="clab-choices" role="group" aria-label="Choose one">'+e.choices.map(([id,l])=>'<button type="button" data-act="'+id+'" data-choice>'+esc(l)+'</button>').join('')+'</div>':'',
   e.actions.length?'<div class="clab-actions">'+e.actions.map(([id,l])=>'<button type="button" data-act="'+id+'">'+esc(l)+'</button>').join('')+'</div>':'',
   e.keypad?'<div class="clab-keys" role="group" aria-label="Digits">'+[1,2,3,4,5,6,7,8,9].map(n=>'<button type="button" data-act="'+n+'">'+n+'</button>').join('')+'</div>':''].join(''):'';
  const heading='<header class="clab-title"><p>'+esc(book.name)+' · '+esc(data.chapters[c.c])+(c.n?' · p. '+c.n:'')+'</p><h1'+(title.length>58?' class="is-long"':'')+'>'+esc(title)+'</h1></header>';
  const words='<h2 class="clab-lead">'+esc(lead)+'</h2>'+(rest?'<p class="clab-body">'+esc(rest)+'</p>':'')+(c.f?'<p class="clab-body">'+esc(c.f)+'</p>':'')+(c.reference?'<p class="clab-model-note"><b>'+ (c.sourceType==='notes-point'?'From reviewed study notes:':'Source:')+'</b> '+esc(c.reference)+' · '+esc(data.chapters[c.c])+'.</p>':'')+(e?'<p class="clab-model-note"><b>About this model.</b> '+esc(e.about)+'</p>':'');
  const keys=points.length?'<section class="clab-points"><h2>'+plural(points.length,'key point')+'</h2><ol>'+points.map(([l,t],n)=>'<li><b aria-hidden="true">'+(n+1)+'</b><div>'+(VAGUE.test(l)?'':'<h3>'+esc(l)+'</h3>')+'<p>'+esc(t)+'</p></div></li>').join('')+'</ol>'+(c.x?'<p class="clab-example"><b>For example</b> '+esc(typeof c.x==='string'?c.x:c.x.text||'')+'</p>':'')+'</section>':'';
  return '<article class="clab clab-lesson" data-page="lesson"><div class="clab-bar"><button type="button" class="clab-back" data-home>← Concept Lab</button></div>'+
   (e?'<section class="clab-bay"><canvas class="clab-solid" aria-hidden="true"></canvas><canvas class="clab-model" role="img" aria-label="'+esc(e.invite)+'"></canvas><div class="clab-hero">'+heading+'<aside class="clab-panel" aria-label="Controls and readings"><h2>'+esc(e.invite)+'</h2><dl></dl>'+controls+'<p class="clab-say" role="status"></p></aside></div></section>':'')+
   '<section class="clab-read">'+(e?'':'<div class="clab-head">'+heading+'</div>')+'<div class="clab-words">'+words+(shown?keys:'')+'</div>'+(shown?'<aside class="clab-pictures'+((shown.match(/<figure/g)||[]).length===1?' is-one':'')+'">'+shown+'</aside>':keys)+'</section>'+
   (checks.length?'<section class="clab-check"><h2>Can you explain it?</h2><div class="clab-list">'+checks.map(([q,a])=>'<details><summary>'+esc(q)+'</summary><p>'+esc(a)+'</p></details>').join('')+'</div></section>':'')+
   '<section class="clab-next"><a class="clab-source" href="'+route+'"><span>'+ (c.sourceType==='source-reviewed'?'Related study notes: '+esc(c.sourceTopic):'From the notes')+(c.n?' · p. '+c.n:'')+'</span><strong>'+ (c.sourceType==='source-reviewed'?'Open related topic in ':'Read this in ')+esc(book.name)+'</strong><em>'+esc(book.by)+' →</em></a>'+
   (sibs.length?'<div><h2>Nearby concepts</h2><ul class="clab-grid">'+sibs.map(([x,n])=>card(b,n,x.t)).join('')+'</ul></div>':'')+'</section></article>';
 }
 function card(b,n,title,sub){return '<li><button type="button" class="clab-card" data-open="'+b+':'+n+'"><strong>'+esc(title)+'</strong>'+(sub?'<em>'+esc(sub)+'</em>':'')+'</button></li>';}
 function render(){return state.view==='lesson'&&state.lesson?lessonPage():home();}

 // --- Catalogue ----------------------------------------------------------------
 const SEARCH_PAGE=24;
 const results=()=>searchIndex?.search(state.query,state.searchBook)||[];
 function fillSearch(root,all=results()){
  const list=root.querySelector('#clabSearchResults'),status=root.querySelector('#clabSearchStatus'),more=root.querySelector('[data-search-more]'),clear=root.querySelector('[data-clear-search]');
  const asked=!!state.query.trim()||state.searchBook>=0;clear.hidden=!asked;
  if(!searchIndex){status.textContent='Loading the concept index…';return;}
  if(!asked){list.innerHTML='';more.hidden=true;status.textContent=plural(searchIndex.size,'concept')+' across '+plural(index.length,'book')+'.';return;}
  const showing=Math.min(state.shown,all.length);
  status.textContent=all.length?plural(all.length,'result')+(showing<all.length?' · showing '+showing.toLocaleString():''):'No matching concepts. Try a shorter term or another book.';
  list.innerHTML=all.slice(0,state.shown).map(r=>card(r.b,r.n,r.title,r.book+' · '+r.chapter)).join('');
  more.hidden=showing>=all.length;
 }
 const chapterRows=(b,c)=>index[b].concepts.map((x,n)=>[x,n]).filter(([x])=>x[1]===c).map(([x,n])=>card(b,n,x[0])).join('');
 function fill(){
  const root=main.querySelector('.clab[data-page=home]');if(!root||!index)return;const shelf=root.querySelector('.clab-shelf'),count=root.querySelector('.clab-count');
  root.querySelectorAll('[data-book]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.book===state.book)));
  const b=index[state.book],sizes=b.chapters.map((_,c)=>b.concepts.filter(x=>x[1]===c).length);count.textContent=plural(b.concepts.length,'concept')+' in '+plural(sizes.filter(Boolean).length,'chapter');
  shelf.innerHTML=b.chapters.map((title,c)=>{if(!sizes[c])return '';const key=state.book+':'+c,open=state.open.has(key),name=icons.chapters[state.book]?.[c];return '<details data-chapter="'+key+'"'+(open?' open':'')+'><summary>'+(name?icon(name):'<span class="clab-icon"></span>')+'<strong>'+esc(title)+'</strong><span>'+sizes[c]+'</span></summary><ul class="clab-grid">'+(open?chapterRows(state.book,c):'')+'</ul></details>';}).join('');
 }
 main.addEventListener('toggle',ev=>{const d=ev.target;if(!d.dataset?.chapter||!index)return;const [b,c]=d.dataset.chapter.split(':').map(Number),list=d.querySelector('ul');if(d.open){state.open.add(d.dataset.chapter);if(!list.firstChild)list.innerHTML=chapterRows(b,c);}else state.open.delete(d.dataset.chapter);},true);
 function quiz(root){window.PsychDeskPractice?.mount(root.querySelector('#clabQuiz'));}
 const lesson=(b,n,data,e)=>({b,i:n,data,e:e||lab.list.find(x=>x.book===BOOKS[b].id&&x.key===data.concepts[n].k)||null});
 async function openConcept(b,n,e=null){
  try{
   await loadIndex();const data=await loadBook(b);if(!data.concepts[n])throw Error('Concept not found');if(state.view==='home')homeAt=scrollY;
   state.view='lesson';state.lesson=lesson(b,n,data,e);
   history.pushState({...history.state,psychdeskConcept:[b,n]},'',location.href);
   draw();
  }catch(error){core.toast(error.message+'. Please try again.');}
 }
 async function openLab(i){const e=lab.list[i],b=BOOKS.findIndex(x=>x.id===e.book);try{const data=await loadBook(b);openConcept(b,data.concepts.findIndex(c=>c.k===e.key),e);}catch(error){core.toast(error.message+'. Please try again.');}}
 function draw(at=0){core.render();const h=main.querySelector('.clab h1');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}scrollTo({top:at,behavior:'instant'});}
 // The first page comes back as it was left, at the same place.
 function goHome(){state.view='home';state.lesson=null;const at=homeAt;draw(at);requestAnimationFrame(()=>{if(state.view==='home')scrollTo({top:at,behavior:'instant'});});}
 window.addEventListener('popstate',event=>{
  if(!main.querySelector('.clab'))return;const at=event.state?.psychdeskConcept;
  if(at){if(state.view==='home')homeAt=scrollY;loadBook(at[0]).then(data=>{state.view='lesson';state.lesson=lesson(at[0],at[1],data);draw();}).catch(error=>core.toast(error.message+'. Please try again.'));}
  else if(state.view==='lesson')goHome();
 });
 // A lesson is still there after a reload, or after a visit to the notes.
 function resume(){const at=history.state?.psychdeskConcept;if(resumed)return;resumed=true;if(at&&BOOKS[at[0]])loadBook(at[0]).then(data=>{if(!data.concepts[at[1]]||!main.querySelector('.clab[data-page=home]'))return;state.view='lesson';state.lesson=lesson(at[0],at[1],data);draw();}).catch(()=>{});}

 // --- Icons ----------------------------------------------------------------------
 // Each icon is a picture of its model. Pointed at, it turns: a strip of 16 views, fetched when first needed.
 const STEPS=16,strips=new Map(),turning=new Map();let spinning=0,spunAt=0;
 const strip=name=>{if(!strips.has(name)){const i=new Image();i.src='concepts/icons/'+name+'-turn.webp?v=2';strips.set(name,i.decode().then(()=>i));}return strips.get(name);};
 function show(m){const n=m.img.naturalWidth/STEPS,at=Math.round(m.a*(STEPS-1)),k=m.canvas.width;if(at===m.at)return;m.at=at;const x=m.canvas.getContext('2d');x.clearRect(0,0,k,k);x.drawImage(m.img,at*n,0,n,m.img.naturalHeight,0,0,k,k);}
 function spin(now){spinning=0;const dt=Math.min(.05,(now-spunAt)/1000);spunAt=now;for(const [el,m] of turning){if(!el.isConnected){turning.delete(el);continue;}if(!m.canvas)continue;const to=m.on?1:0;m.a+=(to-m.a)*(1-Math.exp(-dt*(m.on?6:8)));if(Math.abs(to-m.a)<.012){m.a=to;if(!m.on){m.canvas.remove();el.classList.remove('is-turning');turning.delete(el);continue;}}show(m);}
  if([...turning.values()].some(m=>m.canvas&&(m.on?m.a<1:true)))spinning=requestAnimationFrame(spin);}
 async function turn(el,on){if(!el||calm())return;let m=turning.get(el);if(!m){if(!on)return;m={a:0,at:-1,on:true};turning.set(el,m);try{m.img=await strip(el.dataset.figure);}catch{turning.delete(el);return;}if(!m.on||!el.isConnected){turning.delete(el);return;}m.canvas=document.createElement('canvas');m.canvas.width=m.canvas.height=Math.round(el.clientWidth*Math.min(devicePixelRatio||1,2));show(m);el.append(m.canvas);el.classList.add('is-turning');}
  m.on=on;if(m.canvas&&!spinning){spunAt=performance.now();spinning=requestAnimationFrame(spin);}}
 for(const [type,on] of [['pointerover',true],['pointerout',false],['focusin',true],['focusout',false]])main.addEventListener(type,ev=>{const b=ev.target.closest?.('.clab :is(button,summary)');if(!b||b.contains(ev.relatedTarget)||ev.pointerType==='touch')return;turn(b.querySelector('.clab-icon[data-figure]'),on);});

 // --- Pictures -------------------------------------------------------------------
 function fitCanvas(canvas){const r=canvas.getBoundingClientRect(),k=Math.min(devicePixelRatio||1,2);if(!r.width)return null;canvas.width=Math.round(r.width*k);canvas.height=Math.round(r.height*k);const x=canvas.getContext('2d');x.scaleBy=k;x.setTransform(k,0,0,k,0,0);return {x,w:r.width,h:r.height,k};}
 const fresh=e=>{const s={};for(const c of e.controls)s[c.id]=c.value;e.start(s,e);return s;};
 const scenes=()=>import('./concept-scene.js?v=touch-laptop-1');
 let live=null;
 // A figure of the book is read from the book's own file, where its place is known.
 const pages=new Map(),page=url=>{if(!pages.has(url))pages.set(url,fetch(url).then(r=>{if(!r.ok)throw Error('missing');return r.text();}).catch(e=>{pages.delete(url);throw e;}));return pages.get(url);};
 async function print({dir,parts,sizes},[,,at,length]){let from=0,out='';for(const [n,size] of sizes.entries()){if(from<at+length&&from+size>at)out+=(await page(dir+'/'+parts[n])).slice(Math.max(0,at-from),at+length-from);from+=size;}if(!/^data:image\/(webp|png|jpeg);base64,[\w+/=]+$/.test(out))throw Error('not a picture');return out;}
 function mountFigure(root){
  const {data,i}=state.lesson,c=data.concepts[i],canvas=root.querySelector('.is-model .clab-model');let model=null,gone=false;
  root.querySelectorAll('[data-print]').forEach(img=>print(data.files,c.g[+img.dataset.print]).then(src=>{img.src=src;}).catch(()=>img.closest('figure').remove()));
  const flat=error=>{console.warn('Concept Lab shows pictures of the models.',error);canvas.outerHTML='<div class="clab-flat">'+c.m.split(/[ >|]/).map(n=>'<img src="concepts/icons/'+n.replace(/[:?*].*/,'')+'.webp?v=2" alt="">').join('')+'</div>';};
  if(canvas&&c.m)scenes().then(({mountModel,parse,prepare})=>gone?null:mountModel(canvas,{scene:c.m,still:calm()}).then(m=>{
   // The next concept's models are fetched while this one is read, so that it opens at once.
   const next=data.concepts[i+1];if(next?.m)prepare(parse(next.m).map(p=>p.name)).catch(()=>{});return m;})).then(m=>{if(gone)m?.destroy();else model=m;}).catch(flat);
  return ()=>{gone=true;model?.destroy();};
 }
 function mountLesson(root){
  const {e}=state.lesson,figures=mountFigure(root);if(!e)return figures;
  const canvas=root.querySelector('.clab-model'),panel=root.querySelector('.clab-panel'),say=panel.querySelector('.clab-say'),solidCanvas=root.querySelector('.clab-solid');let layer=null,f=null,frame=0,last=0,t=0,visible=true,gone=false,s=state.lesson.run||=fresh(e),head=0,aim=[0,0],sway=[0,0];
  const say2=v=>{if(say.textContent!==v)say.textContent=v;};
  function ui(){
   panel.querySelector('dl').innerHTML=e.read(s,e).map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(String(v))+'</dd></div>').join('');for(const k of e.controls){const input=panel.querySelector('[data-control='+k.id+']');if(+input.value!==s[k.id])input.value=s[k.id];const v=s[k.id];panel.querySelector('[data-out='+k.id+']').textContent=(k.step&&k.step<1?(+v).toFixed(2):Math.round(v))+(k.unit||'');}
   for(const [id,l,on] of e.actions){const t=on&&s.run?on:l,x=panel.querySelector('[data-act='+id+']');if(x.textContent!==t)x.textContent=t;}
   panel.querySelectorAll('[data-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.act===s.kind)));say2(e.say(s,e));
  }
  function paint(){
   if(!f)return;const {x,w,h}=f;x.clearRect(0,0,w,h);x.solid=layer;layer?.sway(...sway);layer?.time(t);layer?.begin(w,h,f.k);
   const wide=w>=900,W=wide?w-420:w,ox=wide?w*.02:0,oy=wide?head+20:0,H=wide?h-oy-16:h;x.save();x.translate(ox,oy);e.draw(x,W-(wide?20:0),H,s,e);x.restore();layer?.end();
  }
  // The cells sit in space: they lean a little on their own, and towards the pointer.
  function tick(now){frame=0;const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;t+=dt;const more=e.step(s,dt),drift=e.deep&&layer&&!calm();if(drift){const k=1-Math.exp(-dt*3);sway[0]+=(aim[0]*.16+Math.sin(t*.5)*.06-sway[0])*k;sway[1]+=(aim[1]*.09+Math.sin(t*.37)*.035-sway[1])*k;}paint();if(more)ui();if((more||drift)&&visible&&!gone&&!document.hidden)frame=requestAnimationFrame(tick);}
  const wake=()=>{if(!frame&&!gone&&visible&&!document.hidden){last=performance.now();frame=requestAnimationFrame(tick);}};
  const size=new ResizeObserver(()=>{f=fitCanvas(canvas);head=root.querySelector('.clab-title').getBoundingClientRect().bottom-canvas.getBoundingClientRect().top;paint();}),sight=new IntersectionObserver(([v])=>{visible=v.isIntersecting;wake();});size.observe(canvas);sight.observe(canvas);document.addEventListener('visibilitychange',wake);
  canvas.addEventListener('pointermove',ev=>{const r=canvas.getBoundingClientRect();aim=[(ev.clientX-r.left)/r.width*2-1,(ev.clientY-r.top)/r.height*2-1];});canvas.addEventListener('pointerleave',()=>{aim=[0,0];});
  panel.addEventListener('input',ev=>{const id=ev.target.dataset.control;if(!id)return;s[id]=+ev.target.value;if(s.goal!=null)s.goal=null;ui();wake();});
  panel.addEventListener('click',ev=>{const a=ev.target.closest('[data-act]');if(a){e.act(s,a.dataset.act,e);ui();wake();}});
  // The number keys of the keyboard answer too.
  const typed=ev=>{if(!e.keypad||s.phase!=='answer'||ev.ctrlKey||ev.metaKey||ev.altKey||!/^[1-9]$/.test(ev.key)||ev.target.closest?.('input:not([type=range]),textarea,[contenteditable]'))return;e.act(s,ev.key,e);ui();wake();};document.addEventListener('keydown',typed);
  scenes().then(m=>m.mountLayer(solidCanvas)).catch(error=>{console.warn('Concept Lab uses flat drawings.',error);return null;}).then(v=>{if(gone)return v?.destroy();layer=v;paint();wake();});
  ui();document.fonts.load("300 40px 'PsychDesk Display'").then(()=>paint()).catch(()=>{});
  return ()=>{gone=true;figures();document.removeEventListener('keydown',typed);cancelAnimationFrame(frame);size.disconnect();sight.disconnect();document.removeEventListener('visibilitychange',wake);layer?.destroy();};
 }
 function mountHome(root){
  const undo=[];let gone=false,field=null,stage=null,maskFrame=0;const q=x=>root.querySelector(x),story=q('.clab-story'),tip=q('.clab-tip'),input=q('[data-query]');
  const flat=index?.flatMap((b,bi)=>b.concepts.map((c,n)=>[bi,n,c[0],b.chapters[c[1]],c[1]]))||[];
  const frame=(w,h)=>w>=900?{x:w*.68,y:h*.5,r:Math.min(w*.262,h*.47),dot:8}:{x:w/2,y:h*.76,r:Math.min(w*.42,h*.26),dot:6};
  // Searching updates a bounded result list immediately. Optional 3D highlighting
  // is deferred to a single animation frame and never delays the search UI.
  function light(all=results()){
   cancelAnimationFrame(maskFrame);if(!field)return;
   maskFrame=requestAnimationFrame(()=>{
    if(gone||!field)return;
    if(!state.query.trim()&&state.searchBook<0){field.mask(null);return;}
    const hit=new Set(all.map(r=>r.b+':'+r.n));
    field.mask(Uint8Array.from(flat,c=>+hit.has(c[0]+':'+c[1])));
   });
  }
  function refresh(){const all=results();fillSearch(root,all);light(all);}
  function update(){state.query=input.value;state.shown=SEARCH_PAGE;refresh();}
  root.addEventListener('input',ev=>{if(ev.target===input&&!ev.isComposing)update();});
  input.addEventListener('compositionend',update);
  root.addEventListener('change',ev=>{if(!ev.target.matches('[data-search-book]'))return;state.searchBook=+ev.target.value;state.shown=SEARCH_PAGE;refresh();});
  root.addEventListener('keydown',ev=>{
   if(ev.isComposing||!['Enter','ArrowDown','ArrowUp','Escape'].includes(ev.key))return;
   const buttons=[...root.querySelectorAll('#clabSearchResults [data-open]')],at=buttons.indexOf(ev.target);
   if(ev.target===input){if((ev.key==='Enter'||ev.key==='ArrowDown')&&buttons.length){ev.preventDefault();if(ev.key==='Enter')buttons[0].click();else buttons[0].focus();}else if(ev.key==='Escape'&&input.value){ev.preventDefault();input.value='';update();}}
   else if(at>=0&&(ev.key==='ArrowDown'||ev.key==='ArrowUp')){ev.preventDefault();const next=at+(ev.key==='ArrowDown'?1:-1);if(next<0)input.focus();else buttons[next]?.focus();}
  });
  root.addEventListener('click',ev=>{
   if(ev.target.closest('[data-clear-search]')){input.value='';state.query='';state.searchBook=-1;state.shown=SEARCH_PAGE;q('[data-search-book]').value='-1';refresh();input.focus();}
   else if(ev.target.closest('[data-search-more]')){const n=state.shown;state.shown+=SEARCH_PAGE;refresh();root.querySelectorAll('#clabSearchResults [data-open]')[n]?.focus({preventScroll:true});}
   else if(ev.target.closest('[data-search-focus]')){jump(root,'search');input.focus({preventScroll:true});}
  });
  refresh();if(!index)return ()=>{gone=true;cancelAnimationFrame(maskFrame);};
  fill();quiz(root);
  scenes().then(async({mountModel})=>{if(gone)return;
   const scene=await mountModel(q('.clab-scene'),{lights:flat.length,still:calm(),frame,
    onHover(i,at,touch){tip.classList.toggle('is-on',i>=0);tip.classList.toggle('is-tapped',i>=0&&!!touch);tip.onclick=touch&&i>=0?()=>openConcept(flat[i][0],flat[i][1]):null;if(i<0)return;tip.innerHTML='<strong>'+esc(flat[i][2])+'</strong>'+esc(BOOKS[flat[i][0]].name)+(touch?' · Tap again to open':'');const w=story.clientWidth,left=at.x>w-300;tip.style.transform='translate('+(at.x+(left?-16:16)).toFixed(0)+'px,'+(at.y-14).toFixed(0)+'px)'+(left?' translateX(-100%)':'');},onPick(i){openConcept(flat[i][0],flat[i][1]);}});
   if(gone)return scene.destroy();field=scene;light();
   // The model beside the list becomes whichever experiment you point at.
   const bench=q('.clab-bench'),canvas=q('.clab-stage');let now=0;const show=i=>{if(i===now)return;now=i;bench.querySelectorAll('[data-lab]').forEach((b,n)=>b.classList.toggle('is-on',n===i));stage?.form(icons.labs[i]);};
   const near=new IntersectionObserver(([v])=>{if(!v.isIntersecting||gone||!canvas.clientWidth)return;near.disconnect();const first=now;mountModel(canvas,{shape:icons.labs[first],still:calm(),frame:(w,h)=>({x:w/2,y:h/2,r:Math.min(w,h)*.46})}).then(m=>{if(gone)return m.destroy();stage=m;if(now!==first)m.form(icons.labs[now]);}).catch(()=>{});bench.querySelectorAll('[data-lab]')[now].classList.add('is-on');},{rootMargin:'200px'});near.observe(canvas);undo.push(()=>near.disconnect());
   for(const type of ['pointerover','focusin'])bench.addEventListener(type,ev=>{const b=ev.target.closest('[data-lab]');if(b&&ev.pointerType!=='touch')show(+b.dataset.lab);});
  }).catch(error=>{console.warn('Concept Lab scene unavailable.',error);root.classList.add('no-scene');});
  return ()=>{gone=true;cancelAnimationFrame(maskFrame);field?.destroy();stage?.destroy();undo.forEach(f=>f());};
 }
 const jump=(root,part)=>root.querySelector('[data-part='+part+']')?.scrollIntoView({block:'start',behavior:calm()?'instant':'smooth'});
 // The lab runs from the navigation rail to the window's edge, whatever the shell's padding is.
 function bleed(root){
  const fit=()=>{const pad=getComputedStyle(main);let left=parseFloat(pad.paddingLeft);for(let el=main;el;el=el.offsetParent)left+=el.offsetLeft;const rail=document.querySelector('.desktop-rail'),edge=rail?.offsetWidth?rail.offsetLeft+rail.offsetWidth:0;
   root.style.setProperty('--bleed-l',Math.max(0,left-edge)+'px');root.style.setProperty('--bleed-r',Math.max(0,document.documentElement.clientWidth-left-(main.offsetWidth-parseFloat(pad.paddingLeft)-parseFloat(pad.paddingRight)))+'px');root.style.setProperty('--bleed-t',pad.paddingTop);};
  const ro=new ResizeObserver(fit);ro.observe(main);ro.observe(document.documentElement);fit();return ()=>ro.disconnect();
 }
 function mount(){
  const root=main.querySelector('.clab');if(live?.root===root)return;live?.stop();live=null;if(!root)return;
  const c=bleed(root),a=root.dataset.page==='home'?mountHome(root):mountLesson(root);live={root,stop(){a();c();}};if(root.dataset.page==='home')resume();
  if(root.dataset.page==='home'&&!index)loadIndex().then(()=>{
   if(root.isConnected&&state.view==='home'){
    const focused=document.activeElement===root.querySelector('#clabSearch');
    const titled=document.activeElement===root.querySelector('h1');
    core.render();if(focused)main.querySelector('#clabSearch')?.focus({preventScroll:true});else if(titled){const h=main.querySelector('.clab h1');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}}
   }
  }).catch(e=>{const status=root.querySelector('#clabSearchStatus');if(status)status.textContent=e.message+'. Check your connection and reopen Concept Lab.';});
 }
 main.addEventListener('click',event=>{
  const root=event.target.closest('.clab');if(!root)return;const hit=q=>event.target.closest(q);let el;
  if(el=hit('[data-lab]'))openLab(+el.dataset.lab);
  else if(el=hit('[data-open]')){const [b,n]=el.dataset.open.split(':').map(Number);openConcept(b,n);}
  else if(hit('[data-home]')){history.pushState({...history.state,psychdeskConcept:null},'',location.href);goHome();}
  else if(el=hit('[data-jump]')){jump(root,el.dataset.jump);if(el.dataset.jump==='search')root.querySelector('#clabSearch')?.focus({preventScroll:true});}
  else if(el=hit('[data-book]')){if(!index)return;state.book=+el.dataset.book;state.open.add(state.book+':'+index[state.book].concepts[0][1]);fill();}

 });
 // Choosing the section again returns to its first page.
 document.addEventListener('click',event=>{if(event.target.closest('[data-tab=concepts]')){resumed=true;homeAt=0;state.view='home';state.lesson=null;}},true);
 window.addEventListener('psychdesk:tab-changed',event=>{if(event.tab!=='concepts'){state.view='home';state.lesson=null;}});
 document.addEventListener('psychdesk:motion-changed',()=>{if(live&&!document.hidden&&live.calm!==calm()){live.calm=calm();}});
 new MutationObserver(mount).observe(main,{childList:true});
 window.PsychDeskConcepts={render,open:openConcept,openLab,search:async(q,book=-1)=>(await loadIndex(),searchIndex.search(q,book).map(({b,n,title,chapter,book:label})=>({b,n,title,chapter,book:label}))),state:()=>({...state,lesson:state.lesson&&{b:state.lesson.b,i:state.lesson.i}})};
 mount();
})();

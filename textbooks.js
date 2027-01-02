/* The Books section. The site knows each book's chapters; the words come from files the reader
   adds here, which stay in this browser (IndexedDB) and are never sent anywhere. */
(()=>{
 'use strict';
 const BOOKS=window.PsychDeskTextbooks||[],page=document.getElementById('page'),picker=document.getElementById('files'),root=document.documentElement;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const store=(key,value)=>{try{if(value===undefined)return JSON.parse(localStorage.getItem(key)||'null');localStorage.setItem(key,JSON.stringify(value));}catch{}return null;};
 const HAVE='psychdesk-textbooks-have',SPOT='psychdesk-textbooks-read',LOOK='psychdesk-textbooks-look';
 let have={},look={size:18,as:'pdf',...store(LOOK)},sheet='',waiting=[],report=[];
 let desk=null;try{desk=parent!==window&&parent.PsychDeskCompanion?parent:null;}catch{}
 const say=text=>{const p=document.getElementById('say');p.textContent=text;clearTimeout(say.timer);say.timer=setTimeout(()=>p.textContent='',4000);};
 const theme=()=>{try{root.dataset.theme=localStorage.getItem('psychdesk-theme')==='light'?'light':'dark';}catch{}};
 addEventListener('storage',e=>{if(e.key==='psychdesk-theme')theme();if(e.key===HAVE)start();});

 // --- Files kept in this browser ------------------------------------------------
 let opened=null;
 const db=()=>opened||=new Promise((yes,no)=>{const r=indexedDB.open('psychdesk-textbooks',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>yes(r.result);r.onerror=()=>{opened=null;no(r.error);};});
 const task=async(mode,run)=>{const t=(await db()).transaction('files',mode),r=run(t.objectStore('files'));return new Promise((yes,no)=>{t.oncomplete=()=>yes(r.result);t.onabort=t.onerror=()=>no(t.error);});};
 const getFile=(id,kind)=>task('readonly',s=>s.get(id+':'+kind));
 async function count(){
  have={};try{for(const key of await task('readonly',s=>s.getAllKeys())){const [id,kind]=key.split(':');(have[id]||=[]).push(kind);}}catch{}
  store(HAVE,have);
 }
 async function keep(book,kind,{bytes,known},name){
  await task('readwrite',s=>s.put({blob:new Blob([bytes],{type:kind==='pdf'?'application/pdf':'text/markdown'}),name,known},book.id+':'+kind));
 }
 const sha=async bytes=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');

 // --- Zip ------------------------------------------------------------------------
 async function unzip(blob){
  const v=new DataView(await blob.arrayBuffer()),bytes=new Uint8Array(v.buffer),out=[];let end=v.byteLength-22;
  while(end>=0&&v.getUint32(end,true)!==0x06054b50)end--;
  if(end<0)throw Error('This zip file could not be read.');
  let at=v.getUint32(end+16,true);const total=v.getUint16(end+10,true);
  for(let i=0;i<total&&v.getUint32(at,true)===0x02014b50;i++){
   const method=v.getUint16(at+10,true),packed=v.getUint32(at+20,true),full=v.getUint32(at+24,true),n=v.getUint16(at+28,true),head=v.getUint32(at+42,true);
   const name=new TextDecoder().decode(bytes.subarray(at+46,at+46+n));at+=46+n+v.getUint16(at+30,true)+v.getUint16(at+32,true);
   if(!/\.(md|markdown|txt|pdf)$/i.test(name)||/(^|\/)(__MACOSX|\._)/.test(name)||full>3e8)continue;
   const from=head+30+v.getUint16(head+26,true)+v.getUint16(head+28,true),part=blob.slice(from,from+packed);
   const data=method===0?part:method===8?await new Response(part.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob():null;
   if(data&&data.size===full)out.push({name:name.split('/').pop(),blob:data});else report.push(name+' could not be unpacked.');
  }
  return out;
 }
 // --- Adding ---------------------------------------------------------------------
 async function add(list){
  report=[];waiting=[];say('Reading your files…');
  const files=[];
  for(const f of list){try{if(/\.zip$/i.test(f.name))files.push(...await unzip(f));else files.push({name:f.name,blob:f});}catch(e){report.push(f.name+': '+e.message);}}
  try{await navigator.storage?.persist?.();}catch{}
  let done=0;
  for(const f of files){
   const kind=/\.pdf$/i.test(f.name)?'pdf':'md',bytes=new Uint8Array(await f.blob.arrayBuffer());
   const near=BOOKS.filter(b=>b.files[kind]?.size===bytes.length),sum=near.length?await sha(bytes):'',book=near.find(b=>b.files[kind].sha===sum);
   if(!book){
    if(kind==='pdf')waiting.push({name:f.name,bytes});
    else report.push(f.name+' is not one of the twelve book files, so its chapters are not known.');
    continue;
   }
   try{await keep(book,kind,{bytes,known:true},f.name);done++;}
   catch(e){report.push(f.name+' could not be saved'+(e?.name==='QuotaExceededError'?': this browser is out of space.':'.'));}
  }
  await count();say(done?done+(done===1?' file':' files')+' added. Your chapters are ready.':'No book files were added.');show();
 }
 picker.addEventListener('change',()=>{if(picker.files.length)add([...picker.files]);picker.value='';});
 for(const type of ['dragover','dragleave','drop'])addEventListener(type,e=>{
  const files=e.dataTransfer?.types?.includes('Files');if(!files)return;e.preventDefault();
  document.querySelector('.add')?.classList.toggle('is-over',type==='dragover');if(type==='drop')add([...e.dataTransfer.files]);
 });

 // --- Markdown to page -------------------------------------------------------------
 const inline=s=>esc(s.replace(/\\([\\`*_{}[\]()#+\-.!|<>$"'~^&])/g,(_,c)=>String.fromCharCode(0xE000+c.charCodeAt(0))))
  .replace(/&#96;([^`]+)&#96;/g,'<code>$1</code>').replace(/!\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1')
  .replace(/\*\*\s*([^*]+?)\s*\*\*/g,'<strong>$1</strong> ').replace(/(^|[^\w*])\*([^*\s][^*]*?)\s*\*(?!\w)/g,'$1<em>$2</em>').replace(/(^|[^\w])_([^_\s][^_]*)_(?!\w)/g,'$1<em>$2</em>').replace(/\*\*/g,'')
  .replace(/[\uE000-\uE07F]/g,c=>esc(String.fromCharCode(c.charCodeAt(0)-0xE000)));
 const RIGHTS=/^(\W*)(Copyright 20\d\d Cengage|Editorial review has deemed|Due to electronic rights)/;
 function pageOf(line,last,to){ // A running head such as "58 Neurodevelopmental Disorders".
  const s=line.replace(/[#*_|\\]/g,'').trim();if(s.length>110||/[.?!:]$/.test(s))return 0;
  const n=+(/^(\d{1,4})(?=\s*\)?\s*$|\s+\)?\s*[A-Z“"])/.exec(s)?.[1]||/[A-Za-z)]\s+(\d{1,4})$/.exec(s)?.[1]||0);
  return n>last&&n<=last+14&&n<=to?n:0;
 }
 function render(lines,from,start,to){
  let html='',last=start-1,rights='',i=0;const n=lines.length,at=()=>' data-l="'+(from+i)+'"';
  while(i<n){
   const line=lines[i],s=line.trim();
   if(!s||/^([-*_]\s*){3,}$/.test(s)){i++;continue;}
   if(RIGHTS.test(s)){rights||=s;i++;continue;}
   const p=pageOf(line,last,to);if(p){last=p;html+='<span class="tb-page" data-page="'+p+'"'+at()+'>p. '+p+'</span>';i++;continue;}
   const h=/^(#{1,6})\s+(.*)$/.exec(s);if(h){const k=Math.min(4,h[1].length+1);html+='<h'+k+at()+'>'+inline(h[2].replace(/\s#+$/,''))+'</h'+k+'>';i++;continue;}
   if(s.startsWith('|')){
    const mark=at(),rows=[];while(i<n&&lines[i].trim().startsWith('|')){const r=lines[i].trim();if(!/^\|[\s:|-]+\|?$/.test(r))rows.push(r.replace(/^\||\|$/g,'').split(/(?<!\\)\|/));i++;}
    html+='<div class="table"'+mark+'><table>'+rows.map((r,j)=>'<tr>'+r.map(c=>j||rows.length<2?'<td>'+inline(c.trim())+'</td>':'<th>'+inline(c.trim())+'</th>').join('')+'</tr>').join('')+'</table></div>';continue;
   }
   const item=/^([-*+]|\d{1,3}[.)])\s+(.*)$/;
   if(item.test(s)){
    const tag=/^\d/.test(s)?'ol':'ul';html+='<'+tag+(tag==='ol'?' start="'+parseInt(s,10)+'"':'')+at()+'>';
    while(i<n){let m=item.exec(lines[i].trim());if(!m){let j=i;while(j<n&&!lines[j].trim())j++;m=j<n&&j-i<3&&item.exec(lines[j].trim());if(!m)break;i=j;}if(/^\d/.test(m[1])!==(tag==='ol')||RIGHTS.test(lines[i]))break;let t=m[2];i++;while(i<n&&lines[i].trim()&&!item.test(lines[i].trim())&&!/^[#|>]/.test(lines[i].trim()))t+=' '+lines[i++].trim();html+='<li>'+inline(t)+'</li>';}
    html+='</'+tag+'>';continue;
   }
   const quote=s.startsWith('>'),mark=at();let t='';
   do{t+=(t?' ':'')+lines[i].trim().replace(/^>\s?/,'');i++;}while(i<n&&lines[i].trim()&&!/^\s*([#|]|[-*+]\s|\d{1,3}[.)]\s)/.test(lines[i])&&quote===lines[i].trim().startsWith('>'));
   html+=quote?'<blockquote'+mark+'>'+inline(t)+'</blockquote>':'<p'+mark+'>'+inline(t)+'</p>';
  }
  return html+(rights?'<p class="rights">'+inline(rights)+'</p>':'');
 }

 // --- Pages ----------------------------------------------------------------------
 const go=hash=>{if(location.hash==='#'+hash)show();else location.hash=hash;};
 const link=(b,c)=>'#'+b.id+'/c'+(c+1);
 const notes=(b,c)=>{const a=b.chapters[c][2];return a?'./'+b.id+'.html#read='+a:'';};
 const chapters=(b,now=-1)=>'<ol class="chapters">'+b.chapters.map(([title,p],i)=>'<li><a href="'+link(b,i)+'"'+(i===now?' aria-current="true"':'')+'><span>'+String(i+1).padStart(2,'0')+'</span><b>'+esc(title)+'</b><span>p. '+p+'</span></a>'+(notes(b,i)?'<a class="to-notes" href="'+notes(b,i)+'" aria-label="Notes on '+esc(title)+'">Notes</a>':'')+'</li>').join('')+'</ol>';
 const state=b=>{const k=have[b.id]||[];return k.length?'Ready · '+k.map(x=>x==='pdf'?'PDF':'text').sort().join(' + '):'File not added';};
 function addPanel(b){
  const some=Object.keys(have).length;
  return '<section class="add" id="add"><h2>'+(b?'Add this book to read it here':some?'Add more files':'Add your book files once')+'</h2><p>Choose the zip of Markdown files, single .md files, or PDFs, or drop them on this page. They are kept only in this browser and are not uploaded, so the books stay private to you. Add them again if you use another computer or clear your browsing data. A PDF shows the pages as printed; the Markdown files have jumbled sentences in places.</p><div class="acts"><button type="button" class="act main" data-do="pick">Choose files</button>'+(!b&&some?'<button type="button" class="act" data-do="clear">Remove all files</button>':'')+'</div>'+
   (waiting.length||report.length?'<ul>'+waiting.map((w,i)=>'<li>'+esc(w.name)+'<label>Which book is this? <select data-which="'+i+'"><option value="">Choose…</option>'+BOOKS.map(x=>'<option value="'+x.id+'">'+esc(x.title)+'</option>').join('')+'</select></label></li>').join('')+report.map(r=>'<li>'+esc(r)+'</li>').join('')+'</ul>':'')+'</section>';
 }
 function library(){
  document.title='Books · PsychDesk';const spot=store(SPOT)?.last,last=BOOKS.find(b=>b.id===spot?.id),total=BOOKS.reduce((n,b)=>n+b.chapters.length,0);
  page.innerHTML='<div class="wrap"><h1>Books</h1><p class="lead">All '+total+' chapters of your twelve books. Open a book to see its chapters, or go straight to the notes on one.</p>'+(last?'<div class="acts"><a class="act main" href="'+link(last,spot.c)+'">Continue '+esc(last.title)+', chapter '+(spot.c+1)+'</a></div>':'')+
   (BOOKS.every(b=>have[b.id])&&!waiting.length&&!report.length?'':addPanel())+
   '<div class="shelf">'+BOOKS.map(b=>'<details><summary><img src="./book-covers/'+b.id+'.webp" alt="" width="44" height="56" loading="lazy"><span><strong>'+esc(b.title)+'</strong><small>'+esc(b.by)+' · '+b.chapters.length+' chapters</small></span><span class="label">'+state(b)+'</span></summary><div class="inside">'+chapters(b)+'</div></details>').join('')+'</div>'+
   (BOOKS.every(b=>have[b.id])&&!waiting.length&&!report.length?addPanel():'')+'</div>';
 }
 function overview(b){
  document.title=b.title+' · Books';const spot=store(SPOT)?.at?.[b.id],ready=have[b.id];
  page.innerHTML='<div class="wrap"><p class="label"><a href="#">Books</a></p><div class="book-head"><img src="./book-covers/'+b.id+'.webp" alt="" width="180" height="230"><div><h1>'+esc(b.title)+'</h1><p class="lead">'+esc(b.by)+' · '+b.chapters.length+' chapters</p><div class="acts">'+(ready?'<a class="act main" href="'+link(b,spot?.c||0)+'">'+(spot?'Continue at chapter '+(spot.c+1):'Start reading')+'</a>':'')+'<a class="act" href="./'+b.id+'.html">Open the notes</a></div></div></div>'+(ready?'':addPanel(b))+'<div style="margin-top:40px">'+chapters(b,spot?.c)+'</div></div>';
 }
 const bar=(b,c,kinds,as)=>'<header class="bar"><a href="#'+b.id+'">Contents</a><strong>'+esc(b.title)+' · '+(c+1)+' '+esc(b.chapters[c][0])+'</strong>'+
  (kinds.length>1?'<button type="button" data-do="as" data-as="text" aria-pressed="'+(as==='md')+'">Text</button><button type="button" data-do="as" data-as="pdf" aria-pressed="'+(as==='pdf')+'">PDF</button>':'')+
  (as==='md'?'<button type="button" data-do="size" data-by="-1" aria-label="Smaller text">A−</button><button type="button" data-do="size" data-by="1" aria-label="Larger text">A+</button><form role="search"><input type="search" name="q" placeholder="Search this book" aria-label="Search this book"></form>':'')+
  (c?'<a href="'+link(b,c-1)+'" aria-label="Previous chapter">← Prev</a>':'')+(c<b.chapters.length-1?'<a href="'+link(b,c+1)+'" aria-label="Next chapter">Next →</a>':'')+(notes(b,c)?'<a href="'+notes(b,c)+'">Notes</a>':'')+'</header>';
 const texts=new Map();
 async function linesOf(b){if(!texts.has(b.id)){texts.clear();texts.set(b.id,(await (await getFile(b.id,'md')).blob.text()).split('\n'));}return texts.get(b.id);}
 const span=(b,c)=>{const f=b.files.md;return [f.starts[c],f.starts[c+1]||f.end+1];};
 let turn=0,reading=null;
 async function chapter(b,c,{pageNo=0,line=0}={}){
  const mine=++turn,kinds=have[b.id]||[];
  if(!kinds.length)return overview(b);
  const as=kinds.length>1?(look.as==='pdf'&&!line?'pdf':'md'):kinds[0],[title,start]=b.chapters[c],next=b.chapters[c+1]?.[1];
  document.title=title+' · '+b.title;let body='';
  try{
   if(as==='pdf'){
    const f=b.files.pdf,file=await getFile(b.id,'pdf'),exact=file.known&&f;
    if(sheet)URL.revokeObjectURL(sheet);sheet=URL.createObjectURL(file.blob);
    const at=exact?(pageNo?pageNo+f.offset:f.starts[c]):pageNo||start;
    body='<iframe class="sheet" title="'+esc(b.title)+', PDF" src="'+sheet+'#page='+at+'&view=FitH"></iframe>';
   }else{
    const all=await linesOf(b),[from,to]=span(b,c);
    body='<article class="text"><p class="label">Chapter '+(c+1)+' · p. '+start+'</p><h1>'+esc(title)+'</h1>'+render(all.slice(from-1,to-1),from,start,next?next+1:start+140)+'</article><nav class="turn" aria-label="Chapters">'+
     (c?'<a href="'+link(b,c-1)+'"><small class="label">Previous</small>'+esc(b.chapters[c-1][0])+'</a>':'')+(next?'<a href="'+link(b,c+1)+'"><small class="label">Next</small>'+esc(b.chapters[c+1][0])+'</a>':'')+'</nav>';
   }
  }catch{body='<div class="wrap"><h1>This file could not be opened</h1><p class="lead">Add it again from the Books page.</p><div class="acts"><a class="act main" href="#add">Add files</a></div></div>';}
  if(mine!==turn)return;
  page.innerHTML=bar(b,c,kinds,as)+body;root.style.setProperty('--size',look.size+'px');
  const spots=store(SPOT)||{},old=spots.at?.[b.id];reading=as==='md'?{b,c}:null;
  let y=0;
  if(as==='md'){
   if(line){const el=[...page.querySelectorAll('[data-l]')].filter(e=>+e.dataset.l<=line).pop();if(el){el.classList.add('is-found');y=el.getBoundingClientRect().top+scrollY-innerHeight*.3;}}
   else if(pageNo){ // To the printed page if the file marks it, otherwise to about the right place.
    const marks=[...page.querySelectorAll('.tb-page')],el=marks.filter(e=>+e.dataset.page<=pageNo).pop(),text=page.querySelector('.text');
    y=el&&pageNo-el.dataset.page<3?el.getBoundingClientRect().top+scrollY-80:text.offsetHeight*Math.min(.96,Math.max(0,(pageNo-start)/Math.max(1,(next||start+40)-start)));
   }else if(old?.c===c)y=old.r*(root.scrollHeight-innerHeight);
  }
  scrollTo({top:Math.max(0,y),behavior:'instant'});page.focus({preventScroll:true});
  save(b,c);
 }
 function save(b,c){const s=store(SPOT)||{},max=root.scrollHeight-innerHeight;s.last={id:b.id,c};(s.at||={})[b.id]={c,r:max>0?Math.min(1,scrollY/max):0};store(SPOT,s);}
 let due=0;addEventListener('scroll',()=>{clearTimeout(due);due=setTimeout(()=>reading&&save(reading.b,reading.c),250);},{passive:true});

 async function search(b,c,q){
  const all=await linesOf(b),words=q.toLowerCase(),hits=[];let k=0;const f=b.files.md;
  for(let i=f.starts[0]-1;i<f.end&&hits.length<80;i++){while(f.starts[k+1]&&i+1>=f.starts[k+1])k++;const at=all[i].toLowerCase().indexOf(words);if(at<0||RIGHTS.test(all[i]))continue;hits.push([k,i+1,all[i].slice(Math.max(0,at-90),at).replace(/^\S*\s/,''),all[i].slice(at,at+q.length),all[i].slice(at+q.length,at+150)]);}
  reading=null;turn++;
  page.innerHTML=bar(b,c,have[b.id],'md')+'<div class="found"><p class="label">'+(hits.length===80?'First 80 matches':hits.length+(hits.length===1?' match':' matches'))+' for “'+esc(q)+'”</p>'+hits.map(([ch,l,a,m,z])=>'<a href="#'+b.id+'/c'+(ch+1)+'/l'+l+'"><span class="label">'+(ch+1)+' · '+esc(b.chapters[ch][0])+'</span><br>'+esc(a)+'<mark>'+esc(m)+'</mark>'+esc(z)+'</a>').join('')+(hits.length?'':'<p>Try a shorter word. Scanned pages can contain spelling mistakes.</p>')+'<p><a href="'+link(b,c)+'">Back to the chapter</a></p></div>';
  page.querySelector('input').value=q;scrollTo({top:0,behavior:'instant'});
 }

 function show(){
  reading=null;turn++;
  let address=location.hash.slice(1);try{address=decodeURIComponent(address);}catch{address='';} // Damaged: the list of books.
  const [id,where='',more='']=address.split('/'),b=BOOKS.find(x=>x.id===id);
  if(!b){library();if(id==='add')document.getElementById('add')?.scrollIntoView({block:'center'});else scrollTo({top:0,behavior:'instant'});return;}
  const c=/^c(\d+)$/.exec(where),p=/^p(\d+)$/.exec(where),l=/^l(\d+)$/.exec(more);
  if(c&&b.chapters[c[1]-1])return chapter(b,c[1]-1,{line:l?+l[1]:0});
  if(p){let i=b.chapters.length-1;while(i&&b.chapters[i][1]>+p[1])i--;return chapter(b,i,{pageNo:+p[1]});}
  overview(b);scrollTo({top:0,behavior:'instant'});
 }
 const here=()=>{const [id,where]=location.hash.slice(1).split('/'),b=BOOKS.find(x=>x.id===id);let c=/^c(\d+)/.exec(where||'')?.[1]-1;if(!(c>=0))c=store(SPOT)?.last?.c||0;return [b,c];};
 page.addEventListener('click',async e=>{
  const a=e.target.closest('a[href^="./"]');
  if(a&&desk&&!e.ctrlKey&&!e.metaKey){e.preventDefault();const u=new URL(a.href);desk.location.hash='#companion/'+u.pathname.split('/').pop().replace('.html','')+(u.hash?'/'+encodeURIComponent(u.hash.slice(1)):'');return;}
  const d=e.target.closest('[data-do]')?.dataset;if(!d)return;
  if(d.do==='pick')picker.click();
  if(d.do==='as'){look.as=d.as;store(LOOK,look);const [b,c]=here();chapter(b,c);}
  if(d.do==='size'){look.size=Math.min(28,Math.max(14,look.size+ +d.by));store(LOOK,look);root.style.setProperty('--size',look.size+'px');}
  if(d.do==='clear'&&confirm('Remove every book file from this browser? Your notes are not affected.')){await task('readwrite',s=>s.clear());texts.clear();await count();show();}
 });
 page.addEventListener('change',async e=>{
  const i=e.target.dataset?.which;if(i===undefined||!e.target.value)return;
  const book=BOOKS.find(b=>b.id===e.target.value),[file]=waiting.splice(+i,1);
  try{await keep(book,'pdf',{bytes:file.bytes,known:false},file.name);say('Saved. In this PDF, chapters open at the printed page number, which may be a few pages out.');}catch{report.push(file.name+' could not be saved.');}
  await count();show();
 });
 page.addEventListener('submit',e=>{e.preventDefault();const q=new FormData(e.target).get('q').trim(),[b,c]=here();if(q.length>1&&b)search(b,c,q);});
 addEventListener('hashchange',show);
 async function start(){await count();show();}
 window.PsychDeskTextbookReader={render,pageOf,unzip,add};
 start();
})();

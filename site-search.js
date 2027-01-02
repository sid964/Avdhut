/* Search everything: pages, books, topics, concepts, terms, questions and whatever the reader wrote, in one place.
   Loaded with the Search page. The lists are fetched once and the searching happens here: no word that is typed
   leaves the device. Each list loads by itself, so one that fails does not stop the others. */
(()=>{
'use strict';
const core=window.PsychDeskCore,tools=window.PsychDeskConceptSearch;if(!core||!tools)return;
const h=core.esc,norm=tools.normalize,$=s=>document.querySelector(s);
const list=key=>{const rows=core.getData()[key];return Array.isArray(rows)?rows.filter(x=>x&&typeof x==='object'):[];};
const syllabusOn=()=>Boolean(core.getData().preferences?.syllabusEnabled);
const KINDS=[['pages','Pages and tools'],['books','Books and chapters'],['topics','Book topics'],['concepts','Concept Lab'],['dictionary','Dictionary'],['marks','My book highlights'],['notes','Notes'],['stickies','Sticky notes'],['cards','Flashcards'],['tasks','Study plan'],['materials','Library'],['pdfHighlights','PDF highlights'],['research','References'],['timeline','Timeline'],['questions','Questions'],['files','Book files']];
const FEW=5,MANY=60;
let query='',kind='all',shown=MANY,hits=[],found={},turn=0;

// --- Matching ---------------------------------------------------------------
// A row is found by its title, by where it stands (its chapter and book) and by its text, with the words in any order.
// Every word has to begin a word of the row; a word of one to three letters has to be that word, except in a title.
const SMALL=new Set('a an and are as at be by did do does for from how in into is it its of on or than that the their this to was were what when where which who why with'.split(' '));
const root=w=>w.length>5&&w.endsWith('ies')?w.slice(0,-3):w.length>4&&w.endsWith('s')&&!/(ss|us|is)$/.test(w)?w.slice(0,-1):w;
function forms(q){
 const text=norm(q),words=text.split(' ').filter(Boolean),out=new Set(tools.forms(text));
 // An abbreviation inside a longer question: "OCD treatment" also means "obsessive compulsive treatment".
 words.forEach((w,i)=>{for(const long of tools.forms(w).slice(1))out.add([...words.slice(0,i),long,...words.slice(i+1)].join(' '));});
 return [...out].slice(0,6).map((text,i)=>{const all=text.split(' '),main=all.filter(w=>!SMALL.has(w));return {text,words:(main.length?main:all).map(root),less:i?25:0};});
}
const begins=(hay,w)=>hay.includes(' '+w),inText=(hay,w)=>hay.includes(' '+w+(w.length<4?' ':''));
function rank(row,form,spare=0){
 const {title,all}=row,{text,words}=form;
 if(title===' '+text+' ')return 1000;
 if(title.startsWith(' '+text+' '))return 900;
 if(title.startsWith(' '+text))return 850;
 if(title.includes(' '+text+' '))return 800;
 if(title.includes(' '+text))return 750;
 let heading=0,missing=0,unsure=0;
 for(const w of words){
  if(begins(title,w)){heading++;continue;}
  if(inText(all,w))continue;
  const said=row.says?.(w);if(said===null)unsure++;else if(!said&&++missing>spare)return 0;
 }
 if(missing+unsure===words.length)return 0;
 return (heading===words.length?650:heading?300+20*heading:all.includes(' '+text)?160:100)-60*missing;
}
// The normalised words of a row that can change are kept until its text does.
const kept=new WeakMap();
// `also` are words that lead to the row and are not shown.
function row(item,title,near,text,rest){
 const raw=[title,near,text,rest.also].join('\n'),old=item&&kept.get(item);
 const words=old?.raw===raw?old:{raw,title:' '+norm(title)+' ',all:' '+norm(raw)+' '};if(item&&words!==old)kept.set(item,words);
 return {name:String(title),near:String(near),text:String(text),title:words.title,all:words.all,...rest};
}
function best(rows,asked,spare){
 const out=[];
 rows.forEach((r,i)=>{let score=0;for(const f of asked){const s=rank(r,f,spare);if(s)score=Math.max(score,s-f.less);}if(score)out.push({r,score,i});});
 return out.sort((a,b)=>b.score-a.score||(a.score>=600?a.r.title.length-b.r.title.length:0)||a.i-b.i);
}

// --- The lists of the site --------------------------------------------------
const loaded={topics:[],parts:[],concepts:[],questions:[],chapters:[],syllabus:[]},state={},vocabulary={words:[],rows:new Map()};
const json=async path=>{const r=await fetch(path);if(!r.ok)throw Error(path);return r.json();};
const bookName=id=>window.PsychDeskBooks?.cover?.(id)?.name||id,author=id=>textbooks().find(b=>b.id===id)?.by||'';
const textbooks=()=>window.PsychDeskTextbooks||[];
const place=(book,part,key='')=>'./'+book+'.html#read='+encodeURIComponent(part)+(key?'&topic='+encodeURIComponent(key):'');
const nearBook=(chapter,book)=>chapter+' · '+bookName(book);
let indexed={at:new Map(),part:new Map(),under:[]};
const steps={
 // Key notes first, then the other topics. Without the first list Search still works.
 topics:async()=>{
  const [topics,key]=await Promise.all([json('study-notes/search-index.json'),json('key-notes/topics.json').catch(()=>[])]);
  loaded.topics=[...key,...topics].map(([book,part,key,title,chapter])=>row(null,title,nearBook(chapter,book),'',{also:author(book),href:place(book,part,key),part,says:says('topics',part+' '+key)}));
 },
 // topic-index.js knows the words of each topic, topic-parts.json the words of a part that none of its topics has:
 // objectives, key terms, summaries, questions, captions.
 words:async()=>{
  const [,{parts,words}]=await Promise.all([window.PsychDeskFeatures.load('lookup'),json('topic-parts.json')]);
  const rows=window.PsychDeskTopicIndex,terms=window.PsychDeskTopicTerms,number=new Map(parts.map((p,i)=>[p[1],i]));
  indexed={at:new Map(rows.map((r,i)=>[r[1]+' '+r[2],i])),part:number,under:rows.map(r=>number.get(r[1]))};
  for(const [from,field] of [[terms,'topics'],[words,'parts']])for(const word of Object.keys(from))for(const w of norm(word).split(' ')){if(!w)continue;let entry=vocabulary.rows.get(w);if(!entry)vocabulary.rows.set(w,entry={topics:[],parts:[]});entry[field].push(from[word]);}
  vocabulary.words=[...vocabulary.rows.keys()].sort();heard.clear();
  loaded.parts=parts.map(([book,part,title,chapter])=>row(null,title,(title===chapter?'Notes':'Notes · '+chapter)+' · '+bookName(book),'',{also:author(book),href:place(book,part),part,says:says('parts',part)}));
 },
 concepts:async()=>{
  const books=await json('concepts/index.json?v=7');
  loaded.concepts=books.flatMap((b,bi)=>b.concepts.map(([title,c],n)=>row(null,title,nearBook(b.chapters[c],b.id),'',{also:author(b.id),go:()=>Promise.resolve(core.setTab('concepts')).then(()=>window.PsychDeskConcepts?.open(bi,n))})));
 },
 questions:async()=>{loaded.questions=(await json('study-notes/practice-index.json')).map(x=>row(null,x.q,nearBook(x.chapter,x.book),x.a,{href:place(x.book,x.part,x.key)}));},
 syllabus:async()=>{
  if(!syllabusOn())return;
  await window.PsychDeskFeatures.load('syllabus');
  loaded.syllabus=(window.PsychDeskSyllabus||[]).flatMap(c=>c.units.flatMap((u,i)=>u.topics.map((title,j)=>row(null,title,'Syllabus · '+c.name+' · '+u.name,'',{go:()=>{
   core.setTab('syllabus');const box=$('[data-syllabus-done="'+c.code+'-'+i+'-'+j+'"]');if(box){box.closest('details').open=true;box.scrollIntoView({block:'center',behavior:'instant'});box.focus({preventScroll:true});}
  }}))));
 }
};
function prepare(){
 if(!loaded.chapters.length)loaded.chapters=textbooks().flatMap(b=>[
  row(null,b.title,'Study notes · '+b.by,'',{whole:true,href:'./'+b.id+'.html'}),
  ...b.chapters.map(([title,page],i)=>row(null,title,'The book itself · chapter '+(i+1)+', p. '+page+' · '+b.title,'',{also:b.by,href:'./textbooks.html#'+b.id+'/c'+(i+1)}))]);
 for(const name of Object.keys(steps)){
  if(state[name]==='ready'&&!(name==='syllabus'&&!loaded.syllabus.length)||state[name]==='loading')continue;
  state[name]='loading';steps[name]().then(()=>{state[name]='ready';},()=>{state[name]='failed';}).then(draw);
 }
}
// Which topics and parts have a word that begins with this one.
const heard=new Map();
function rowsWith(w){
 if(heard.has(w))return heard.get(w);
 const topics=new Set(),parts=new Set(),{words,rows}=vocabulary;
 let a=0,b=words.length;while(a<b){const m=(a+b)>>1;if(words[m]<w)a=m+1;else b=m;}
 for(;a<words.length&&(w.length<4?words[a]===w:words[a].startsWith(w));a++){const e=rows.get(words[a]);for(const l of e.topics)for(const i of l){topics.add(i);parts.add(indexed.under[i]);}for(const l of e.parts)for(const i of l)parts.add(i);}
 if(heard.size>80)heard.clear();
 const out={topics,parts};heard.set(w,out);return out;
}
// The lists hold words of three letters or more. A shorter one cannot be looked up, so it does not decide.
const says=(field,id)=>w=>w.length<3?null:rowsWith(w)[field].has(field==='topics'?indexed.at.get(id):indexed.part.get(id));

// --- Pages, and what the reader keeps here ------------------------------------
const click=selector=>()=>$(selector)?.click(),tab=(name,title,near,words)=>row(null,title,near,'',{also:words,data:{tab:name}});
const PAGES=[
 tab('today','Bookshelf','Twelve textbooks as study notes, and the books by chapter','home start shelf books reading'),
 tab('concepts','Concept Lab','See and work through every concept','diagrams experiments practice test quiz'),
 tab('cards','My cards','Review the flashcards you saved','flashcards recall revision review due'),
 tab('dictionary','Dictionary','Look up a term','glossary definitions meaning words wikipedia'),
 tab('timeline','Timeline','How psychology developed','history dates years milestones'),
 tab('files','Library','Your own PDFs, documents and links','files notes upload material'),
 tab('reader-fast','PDF reader','Open a PDF from this device or Drive','annotate highlight'),
 tab('research','References','Save sources and copy citations','bibliography citation apa doi ris bibtex articles'),
 tab('stickies','Sticky notes','Keep short thoughts','quick note'),
 tab('focus','Focus','A quiet study timer','pomodoro timer session sound rain'),
 tab('tools','All tools','Everything in PsychDesk, in one place','more menu'),
 row(null,'Books, chapter by chapter','The books themselves, from your own files','',{also:'add files markdown pdf textbooks zip',href:'./textbooks.html'}),
 row(null,'Write a new note','Notes','',{also:'create page notebook',data:{cloud:'newNote'}}),
 row(null,'Make a new flashcard','My cards','',{also:'create question',data:{action:'newCard'}}),
 row(null,'Study settings','Daily goal, sidebar, syllabus and movement','',{also:'preferences options motion animation reduce goal minutes hide syllabus exam date',go:click('#settingsBtn')}),
 row(null,'Dark or light theme','Change the colours','',{also:'dark mode light mode night colour appearance',go:click('#themeToggle')}),
 row(null,'Account and sync','Sign in with Google','',{also:'login log in sign out account cloud devices',go:click('#accountBtn')}),
 row(null,'Google Drive and backups','Connect Drive, back up and restore','',{also:'cloud save restore connect',data:{action:'cloudSettings'}}),
 row(null,'Export a backup','Save all your work as a file','',{also:'download data copy',data:{action:'export'}}),
 row(null,'Import a backup','Open a backup file','',{also:'restore upload data',data:{action:'import'}}),
 row(null,'Introduction to PsychDesk','A short tour of the desk','',{also:'help guide tour how to start',data:{action:'replayTour'}}),
 row(null,'3D world','A room to walk through','',{also:'garden world game',go:()=>window.PsychDeskWorldNavigation?.openWorld()})
];
const clip=(s,n)=>{const t=String(s??'').trim().replace(/\s+/g,' ');return t.length>n?t.slice(0,n-1).trimEnd()+'…':t;};
const named=(s,other)=>clip(s,140)||other;
function partOf(id){const i=indexed.part.get(id);return i===undefined?null:loaded.parts[i];}
// Highlights, notes and saved places from inside the books. An old record names its book only in its key.
function marks(){
 return Object.entries(core.getData().readers||{}).flatMap(([key,r])=>{
  if(!r||typeof r!=='object')return [];
  const book=(textbooks().find(b=>b.id===r.bookId)||textbooks().find(b=>b.id.startsWith(key.split(':')[1])))?.id;if(!book)return [];
  const at=(item,part,title,what,text='')=>row(item,title,what+' · '+(partOf(part)?partOf(part).name+' · ':'')+bookName(book),text,{href:place(book,part||'')});
  return [
   ...(Array.isArray(r.highlights)?r.highlights:[]).filter(x=>x?.quote).map(x=>at(x,x.partId,named(x.quote,''),'Highlight',x.quote+' '+(x.note||''))),
   ...Object.entries(r.notes||{}).filter(([,text])=>typeof text==='string'&&text.trim()).map(([part,text])=>at(null,part,named(text,''),'My note',text)),
   ...(Array.isArray(r.bookmarks)?r.bookmarks:[]).filter(x=>typeof x==='string').map(part=>at(null,part,partOf(part)?.name||'Saved place','Saved'))
  ];
 });
}
const openPdf=(id,page)=>{if(list('materials').some(m=>m.id===id&&m.kind!=='link'))window.PsychDeskReader?.open?.(id,page);else{core.setTab('files');core.toast('This PDF is no longer in your Library.');}};
const SOURCES={
 pages:()=>PAGES.concat(syllabusOn()?tab('syllabus','Syllabus','Track your M.A. Semester I progress','course units exam'):[]),
 books:()=>[...loaded.chapters.filter(r=>r.whole),...loaded.parts,...loaded.chapters.filter(r=>!r.whole)],
 topics:()=>loaded.topics,concepts:()=>loaded.concepts,questions:()=>loaded.questions,
 dictionary:()=>(window.PsychDeskKnowledge?.glossary()||[]).map(t=>row(t,t.term||'Term',t.category||'',[t.definition,t.example].filter(Boolean).join(' '),{go:()=>window.PsychDeskKnowledge.openTerm(t.id)})),
 timeline:()=>{const own=new Map(list('timelineAnnotations').map(n=>[n.eventId,n.text||n.note||'']));return (window.PsychDeskKnowledge?.history()||[]).map(t=>row(t,t.title||'Milestone',String(t.year??''),[t.description,t.people,own.get(t.id)].filter(Boolean).join(' '),{go:()=>window.PsychDeskKnowledge.openEvent(t.id)}));},
 marks,
 notes:()=>list('notes').map(n=>row(n,named(n.title,'Untitled note'),n.tags||'',n.body||'',{go:()=>{core.setTab('notes');window.PsychDeskCloud?.noteEditor?.(n);}})),
 stickies:()=>list('stickies').map(n=>row(n,named(n.title,'Sticky note'),'',(Array.isArray(n.lines)?n.lines:[]).join(' '),{go:()=>window.PsychDeskStickies?.edit?.(n.groupId||n.id)})),
 cards:()=>list('cards').map(c=>row(c,named(c.question,'Flashcard'),'',c.answer||'',{data:{action:'editCard',id:c.id}})),
 tasks:()=>[...list('tasks').map(t=>row(t,named(t.title,'Topic'),t.done?'Done':t.due?'Planned for '+t.due:'Planned','',{data:{action:'editTask',id:t.id}})),...(syllabusOn()?loaded.syllabus:[])],
 materials:()=>list('materials').map(m=>{const url=m.kind==='link'&&core.webLink(m.url||m.webUrl||'');return row(m,named(m.title,'Document'),m.kind==='link'?'Link':'Document',(m.fileName||'')+' '+(m.notes||''),url?{href:url,out:true}:m.kind==='link'?{data:{tab:'files'}}:{go:()=>openPdf(m.id)});}),
 pdfHighlights:()=>list('pdfHighlights').map(x=>row(x,named(x.text,'Highlight'),[list('materials').find(m=>m.id===x.materialId)?.title,x.page&&'p. '+x.page].filter(Boolean).join(' · '),x.text+' '+(x.note||''),{go:()=>openPdf(x.materialId,x.page)})),
 research:()=>list('research').map(r=>row(r,named(r.title,'Reference'),[r.authors,r.year].filter(Boolean).join(' · '),[r.journal,r.doi,r.notes,r.abstract].filter(Boolean).join(' '),{go:()=>Promise.resolve(core.setTab('research')).then(()=>{const b=$('[data-ref=edit][data-id="'+CSS.escape(r.id)+'"]');b?.closest('article')?.scrollIntoView({block:'center',behavior:'instant'});b?.focus({preventScroll:true});})}))
};

// Every kind with its rows, best first. `type` limits it to one kind.
function items(q=query,type='all',spare=0){
 const asked=forms(q),out={};if(!norm(q))return out;
 for(const [id] of KINDS){
  if(id==='files'||type!=='all'&&type!==id&&!(id==='topics'&&type==='books'))continue;
  let rows=[];try{rows=best(SOURCES[id](),asked,spare);}catch(error){console.warn('PsychDesk search ('+id+'):',error);}
  out[id]=rows;
 }
 // A topic and its key note often share a title and stand in the same part: one row leads there.
 if(out.topics){const seen=new Set();out.topics=out.topics.filter(({r})=>{const key=r.part+r.title;return !seen.has(key)&&seen.add(key);});}
 // A part is listed for its text only when none of its topics already has all the words.
 if(out.books){const has=new Set((out.topics||[]).map(x=>x.r.part));out.books=out.books.filter(x=>x.score>=160||!x.r.part||!has.has(x.r.part));}
 if(type!=='all')for(const id of Object.keys(out))if(id!==type)delete out[id];
 return out;
}

// --- Found later: saved dictionary entries and the reader's own book files -------
const fileBooks=()=>{let have={};try{have=JSON.parse(localStorage.getItem('psychdesk-textbooks-have')||'{}')||{};}catch{}return textbooks().filter(b=>have[b.id]?.includes?.('md')&&b.files?.md);};
let later={q:'',dictionary:[],files:null},texts=new Map();
async function linesOf(b){
 if(!texts.has(b.id))texts.set(b.id,new Promise((yes,no)=>{
  // The same store as textbooks.js.
  const r=indexedDB.open('psychdesk-textbooks',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onerror=()=>no(r.error);
  r.onsuccess=()=>{const db=r.result,ask=db.transaction('files').objectStore('files').get(b.id+':md');ask.onerror=()=>no(ask.error);ask.onsuccess=()=>{db.close();ask.result?ask.result.blob.text().then(t=>yes(t.split('\n')),no):yes([]);};};
 }));
 return texts.get(b.id);
}
async function lookLater(){
 const mine=++turn,q=query,asked=forms(q)[0];
 if(later.q!==q)later={q,dictionary:[],files:null};
 if(!norm(q))return;
 if(kind==='files'&&!later.files){
  const rows=[],words=asked.words;
  for(const b of fileBooks()){
   let lines=[];try{lines=await linesOf(b);}catch{}
   if(mine!==turn)return;
   const {starts,end}=b.files.md,inBook=[];let c=0;
   for(let i=starts[0]-1;i<Math.min(end,lines.length);i++){
    while(starts[c+1]&&i+1>=starts[c+1])c++;
    const low=lines[i].toLowerCase();if(!words.every(w=>low.includes(w)))continue;
    const text=lines[i].replace(/[#*_|\\]+/g,' ').replace(/\s+/g,' ').trim(),one={r:{name:b.chapters[c][0],near:'Chapter '+(c+1)+' · '+b.title,text,title:'',all:' '+norm(text)+' ',href:'./textbooks.html#'+b.id+'/c'+(c+1)+'/l'+(i+1)}};
    if(words.every(w=>inText(one.r.all,w)))inBook.push({...one,score:one.r.all.includes(' '+asked.text)?2:1});
   }
   rows.push(...inBook.sort((a,b)=>b.score-a.score).slice(0,40));
  }
  later.files=rows.sort((a,b)=>b.score-a.score);draw();
 }else if(kind==='all'||kind==='dictionary'){
  const packs=window.PsychDeskDictionaryPacks;if(!packs)return;
  try{
   const {entries}=await packs.search(q.trim().toLowerCase());if(mine!==turn||!entries.length)return;
   later.dictionary=entries.slice(0,40).map(e=>({score:500,r:row(null,e.term,'Saved term · '+(e.category||''),e.definition||'',{go:()=>{core.setTab('dictionary');const field=$('#psyDictionaryQuery');if(field){field.value=e.term;field.dispatchEvent(new Event('input',{bubbles:true}));}}})}));draw();
  }catch{}
 }
}

// --- A word that is nowhere -----------------------------------------------------
function near(a,b,most){ // Letters to change, add, drop or swap.
 if(Math.abs(a.length-b.length)>most)return most+1;
 let before=[],row=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(row[j]+1,next[j-1]+1,row[j-1]+(a[i-1]===b[j-1]?0:1),i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1]?before[j-2]+1:99);before=row;row=next;if(Math.min(...row)>most)return most+1;}
 return row[b.length];
}
function meant(){
 const words=norm(query).split(' ');let changed=false;
 const out=words.map(w=>{
  if(w.length<4||SMALL.has(w)||rowsWith(root(w)).parts.size)return w;
  const most=w.length<7?1:2;let pick='',least=most+1;
  for(const v of vocabulary.words){if(v.length<4||Math.abs(v.length-w.length)>=least)continue;const d=near(w,v,least-1)+(v[0]===w[0]?0:.5);if(d<least){least=d;pick=v;}}
  if(pick)changed=true;return pick||w;
 });
 return changed?out.join(' '):'';
}

// --- The page ---------------------------------------------------------------------
const letters=/[\p{L}\p{N}]/u;
// The words that were searched, marked in the text as it was written.
function marked(text,words){
 const spots=[],low=text.toLowerCase();if(low.length!==text.length)return h(text);
 for(const w of words)for(let at=low.indexOf(w);at>=0;at=low.indexOf(w,at+w.length)){if(at&&letters.test(low[at-1]))continue;let end=at+w.length;while(end<low.length&&letters.test(low[end]))end++;if(w.length>3||end===at+w.length)spots.push([at,end]);}
 let out='',from=0;for(const [a,b] of spots.sort((x,y)=>x[0]-y[0])){if(a<from)continue;out+=h(text.slice(from,a))+'<mark>'+h(text.slice(a,b))+'</mark>';from=b;}
 return out+h(text.slice(from));
}
function extract(text,words){
 const flat=text.replace(/\s+/g,' ').trim(),low=flat.toLowerCase(),at=words.map(w=>{let i=low.indexOf(w);while(i>0&&letters.test(low[i-1]))i=low.indexOf(w,i+1);return i;}).filter(i=>i>=0);
 if(!flat)return '';
 const from=Math.max(0,Math.min(...at,flat.length)-70),start=from&&at.length?flat.indexOf(' ',from)+1:0,part=flat.slice(start,start+210);
 return (start?'… ':'')+part+(start+210<flat.length?'…':'');
}
const inNear=(r,words)=>{const all=' '+norm(r.near)+' ';return words.every(w=>inText(all,w));};
function hit({r,score},words){
 const i=hits.push(r)-1,quote=r.text.trim()===r.name?'':extract(r.text,words);
 const body='<strong>'+marked(r.name,words)+'</strong><small>'+h(r.near)+(r.says&&score<300&&!inNear(r,words)?' · found in the text':'')+'</small>'+(quote?'<small class="study-search-text">'+marked(quote,words)+'</small>':'');
 if(r.href)return '<a class="study-search-hit" href="'+h(r.href)+'"'+(r.out?' target="_blank" rel="noopener noreferrer"':'')+'>'+body+'</a>';
 return '<button type="button" class="study-search-hit" '+(r.data?Object.entries(r.data).map(([k,v])=>'data-'+k+'="'+h(v)+'"').join(' '):'data-find-open="'+i+'"')+'>'+body+'</button>';
}
const waiting=()=>Object.values(state).includes('loading'),count=n=>n.toLocaleString('en-IN');
function collect(){
 found=items();if(later.q===query&&later.dictionary.length)found.dictionary=[...(found.dictionary||[]).filter(x=>x.score>=500),...later.dictionary,...(found.dictionary||[]).filter(x=>x.score<500)];
 let loose=false;
 // A whole question may hold a word that is nowhere. Then the rows with most of its words are the answer.
 if(!Object.values(found).some(x=>x.length)&&!waiting()&&forms(query)[0].words.length>2){found=items(query,'all',1);loose=Object.values(found).some(x=>x.length);}
 if(later.q===query&&later.files)found.files=later.files;
 return loose;
}
function filters(){
 const asked=query.trim(),files=fileBooks().length;
 return [['all','Everything'],...KINDS].filter(([id])=>id==='all'||id===kind||(id==='files'?files:!asked||found[id]?.length)).map(([id,label])=>'<button type="button" data-find="'+id+'" aria-pressed="'+(kind===id)+'"'+(kind===id?' class="active"':'')+'>'+label+(asked&&found[id]?.length?' <span>'+count(found[id].length)+'</span>':'')+'</button>').join('');
}
const examples=['Working memory','OCD','Piaget','Dark mode'];
function results(loose){
 hits=[];
 if(!query.trim())return '<div class="study-empty">Try a theory, a person, a symptom, something you wrote, or a page of the app.<div class="study-search-try">'+examples.map(x=>'<button type="button" class="secondary" data-find-word="'+x+'">'+x+'</button>').join('')+'</div></div>';
 const words=forms(query).flatMap(f=>f.words).filter((w,i,all)=>w.length>1&&all.indexOf(w)===i),failed=Object.values(state).includes('failed');
 const notice=(failed?'<p class="study-search-note" role="status">Part of the search could not load. <button type="button" class="link-btn" data-find-again>Try again</button></p>':'')+(loose?'<p class="study-search-note">Nothing has all of these words. These have most of them.</p>':'');
 const section=(label,body,more='')=>'<section><h2>'+h(label)+'</h2>'+body+more+'</section>';
 if(kind==='files'&&!later.files)return notice+'<p class="study-search-note" role="status">Searching the text of your book files…</p>';
 // A title that is exactly what was typed comes first, whatever it is; Enter opens it.
 const exact=id=>found[id][0].score>=975?1:0;
 const some=KINDS.filter(([id])=>found[id]?.length&&(kind==='all'?id!=='files':kind===id)).sort((a,b)=>exact(b[0])-exact(a[0]));
 if(!some.length){
  if(waiting())return notice+'<p class="study-search-note" role="status">Loading the books…</p>';
  const better=kind==='all'&&meant();
  return notice+'<div class="study-empty">Nothing found'+(kind==='all'?' for “'+h(query.trim())+'”. '+(better?'Did you mean <button type="button" class="link-btn" data-find-word="'+h(better)+'">'+h(better)+'</button>?':'Check the spelling or try fewer words.'):' here. <button type="button" class="link-btn" data-find="all">Search everything</button>')+'</div>'+filesOffer();
 }
 return notice+some.map(([id,label])=>{
  const rows=found[id],n=kind==='all'?FEW:shown,left=rows.length-n;
  return section(label,rows.slice(0,n).map(x=>hit(x,words)).join(''),left>0?'<button type="button" class="study-search-more" '+(kind==='all'?'data-find="'+id+'">Show all '+count(rows.length):'data-find-more>Show '+count(Math.min(left,MANY))+' more')+'</button>':'');
 }).join('')+(waiting()?'<p class="study-search-note" role="status">Loading the rest…</p>':'')+(kind==='all'?filesOffer():'');
}
const filesOffer=()=>{const n=kind==='all'?fileBooks().length:0;return n?'<button type="button" class="study-search-more" data-find="files">Search the text of your '+(n===1?'book file':n+' book files')+' too</button>':'';};
function said(){if(!query.trim())return '';const n=Object.entries(found).reduce((n,[id,x])=>n+(id==='files'&&kind!=='files'?0:x.length),0);return n?count(n)+(n===1?' result':' results'):'';}
function draw(){
 const box=$('#searchResults');if(!box)return;
 const on=[...box.querySelectorAll('.study-search-hit')].indexOf(document.activeElement);
 const loose=collect();$('.study-filter-row').innerHTML=filters();box.innerHTML=results(loose);
 if(on>=0)box.querySelectorAll('.study-search-hit')[on]?.focus({preventScroll:true}); // A list that arrives late.
 const line=$('#searchCount');if(line.textContent!==said())line.textContent=said();
}
const mac=/Mac|iPhone|iPad/.test(navigator.platform||''),keys=mac?'⌘ K':'Ctrl K';
function render(){
 prepare();const loose=collect();void lookLater();
 return '<section class="hero page-head"><h1>Search everything</h1><p>Your twelve books, every concept, term, question and date, and all you wrote yourself. What you type stays on this device.</p></section>'+
 '<div class="study-search-bar"><svg class="pd-icon" aria-hidden="true"><use href="#i-search"/></svg><input id="studySearchInput" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" placeholder="Search for anything" value="'+h(query)+'" aria-label="Search everything" aria-controls="searchResults"><span id="searchCount" role="status">'+said()+'</span><span class="study-key-hint" aria-hidden="true">'+keys+'</span></div>'+
 '<div class="study-filter-row" role="group" aria-label="What to search">'+filters()+'</div>'+
 '<div id="searchResults" class="study-search-results">'+results(loose)+'</div>';
}
const ask=(q,next=kind)=>{query=q;kind=next;shown=MANY;draw();void lookLater();};
document.addEventListener('input',e=>{if(e.target?.id==='studySearchInput')ask(e.target.value);});
document.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-find],[data-find-open],[data-find-more],[data-find-word],[data-find-again]');if(!b)return;const d=b.dataset;
 if('findOpen' in d){hits[+d.findOpen]?.go?.();return;}
 if('findWord' in d){const field=$('#studySearchInput');field.value=d.findWord;ask(d.findWord,'all');field.focus();return;}
 if('findMore' in d){const at=document.querySelectorAll('.study-search-hit').length;shown+=MANY;draw();document.querySelectorAll('.study-search-hit')[at]?.focus({preventScroll:true});return;}
 if('findAgain' in d){prepare();draw();$('#studySearchInput').focus();return;}
 const row=b.closest('.study-filter-row');ask(query,d.find);const chip=$('.study-filter-row [data-find="'+d.find+'"]');chip?.focus({preventScroll:true});chip?.scrollIntoView({block:'nearest',inline:'nearest'});
 if(!row)scrollTo({top:0,behavior:'instant'});
});
document.addEventListener('keydown',e=>{
 if(!e.target.closest?.('#studySearchInput,#searchResults')||e.ctrlKey||e.metaKey||e.altKey)return;
 const all=[...document.querySelectorAll('#searchResults .study-search-hit')],field=$('#studySearchInput');if(!all.length)return;
 if(e.key==='Enter'&&e.target===field&&!e.isComposing){e.preventDefault();all[0].click();return;}
 if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
 e.preventDefault();const i=all.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1);(i<0?field:all[Math.min(all.length-1,i)]).focus();
});
// The page opens ready to type. On a phone the keyboard would cover the results of a search that is already there.
function ready(){const field=$('#studySearchInput');if(!field||query&&matchMedia('(pointer:coarse)').matches)return;field.focus({preventScroll:true});field.select();}
window.addEventListener('psychdesk:tab-changed',e=>{if(e.tab==='search')ready();else{turn++;texts=new Map();}});
// Another person on this computer does not see the words of the last one.
window.addEventListener('psychdesk:session-reset',()=>{turn++;query='';kind='all';later={q:'',dictionary:[],files:null};const field=$('#studySearchInput');if(field){field.value='';draw();}});
window.PsychDeskSearch={render,items:(q,type)=>Object.entries(items(q,type)).flatMap(([id,rows])=>rows.map(({r,score})=>({kind:id,title:r.name,near:r.near,href:r.href||'',score}))),prepare};
})();

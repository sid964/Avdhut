/* PsychDesk Library books. Book packages contain plain text and stable identifiers. */
(() => {
 'use strict';
 const core = window.PsychDeskCore;
 const esc = core.esc;
 const validId = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,79}$/.test(value);
 const validText = (value, max = 240) => typeof value === 'string' && value.trim() && value.length <= max;
 function validateCatalog(packages) {
  if (!Array.isArray(packages)) throw Error('The book catalog must be a list.');
  const unique = (value, seen) => validId(value) && !seen.has(value) && seen.add(value);
  const books = new Set();
  return packages.map(book => {
   if (!book || !unique(book.id, books) || !validText(book.title) || !validText(book.subject) ||
       !validText(book.author) || !validText(book.edition) || !Array.isArray(book.chapters) || !book.chapters.length ||
       (book.pdfOffset !== undefined && !Number.isSafeInteger(book.pdfOffset)))
    throw Error('Invalid book metadata or duplicate book ID.');
   const chapters = new Set(), parts = new Set(), sections = [];
   for (const chapter of book.chapters) {
    if (!chapter || !unique(chapter.id, chapters) || !validText(chapter.title) ||
        !Array.isArray(chapter.sections) || !chapter.sections.length) throw Error('Invalid book chapter: ' + book.id);
    for (const section of chapter.sections) {
     if (!section || !unique(section.id, parts) || !validText(section.title) ||
         !Array.isArray(section.blocks) || !section.blocks.length ||
         (section.page !== undefined && (!Number.isSafeInteger(section.page) || section.page < 1 ||
            section.page + (book.pdfOffset ?? 0) < 1 || section.page + (book.pdfOffset ?? 0) > 100000)))
      throw Error('Invalid reading section: ' + book.id);
     const blocks = new Set();
     if (!section.blocks.every(block => block && unique(block.id, blocks) &&
          ['paragraph', 'heading', 'quote'].includes(block.type) && validText(block.text, 12000)))
      throw Error('Invalid reading block: ' + section.id);
     sections.push({...section, chapterId: chapter.id, chapterTitle: chapter.title});
    }
   }
   return {...book, sections};
  });
 }
 let catalog = [], catalogError = '';
 try { catalog = validateCatalog(window.PsychDeskBookCatalog); }
 catch (error) { catalogError = error.message; console.error('PsychDesk Books:', error); }
 const lookup = id => catalog.find(book => book.id === id);
 const records = () => core.getData().bookReading || [];
 const record = book => records().find(row => row.bookId === book.id) || {};
 const savedSection = book => book.sections.find(section => section.id === record(book).sectionId) || book.sections[0];
 const defaults = {theme:'sepia', size:19, leading:1.8, width:660};
 function preferences(book) {
  const saved = record(book).preferences || {};
  return {
   theme:['sepia','white','dark'].includes(saved.theme)?saved.theme:defaults.theme,
   size:Number.isInteger(saved.size)&&saved.size>=15&&saved.size<=27?saved.size:defaults.size,
   leading:Number.isFinite(saved.leading)&&saved.leading>=1.5&&saved.leading<=2.2?saved.leading:defaults.leading,
   width:[560,660,780].includes(saved.width)?saved.width:defaults.width
  };
 }
 const route = (book, section, block) => '#books' + (book ? '/' + book.id + '/' + section.id + (block ? '/' + block : '') : '');
 let current = {}, shelfSubject = '', shelfQuery = '', shelfBookId = '', focus = false;
 let pending = null, saveTimer, restoreFrame, renderedOwner;

 function patch(book, changes) {
  return core.commitChange(data => {
   data.bookReading ||= [];
   const index = data.bookReading.findIndex(row => row.bookId === book.id);
   const row = {bookId:book.id, ...data.bookReading[index], ...changes};
   if (index === -1) data.bookReading.push(row);
   else data.bookReading[index] = row;
  });
 }
 function flushPosition() {
  clearTimeout(saveTimer);
  const position = pending;
  pending = null;
  if (position?.owner === core.getStorageKey()) {
   const old = record(position.book);
   if (old.sectionId !== position.sectionId || old.blockId !== position.blockId)
    patch(position.book, {sectionId:position.sectionId, blockId:position.blockId, visitedAt:new Date().toISOString()});
  }
 }
 function latestBook() {
  return records().filter(row => row.visitedAt && lookup(row.bookId))
   .sort((a, b) => b.visitedAt.localeCompare(a.visitedAt)).map(row => lookup(row.bookId))[0];
 }
 function readRoute() {
  const [root, bookId, sectionId, blockId] = location.hash.slice(1).split('/');
  if (root !== 'books') return false;
  const book = lookup(bookId);
  const section = book?.sections.find(item => item.id === sectionId);
  if(book&&!section)shelfBookId=book.id;
  current = section ? {book, section, blockId:section.blocks.some(item => item.id === blockId) ? blockId : ''} : {};
  if (section) {
   const saved = record(book);
   const anchor = current.blockId || (saved.sectionId === section.id ? saved.blockId || '' : '');
   current.blockId = anchor;
   const visited=saved.visitedParts||[];
   if (saved.sectionId !== section.id || saved.blockId !== anchor || !visited.includes(section.id))
    patch(book, {sectionId:section.id, blockId:anchor, visitedAt:new Date().toISOString(),
     visitedParts:visited.includes(section.id)?visited:[...visited,section.id]});
  }
  core.setTab('books');
  return true;
 }
 function navigate(book, section, blockId = '') {
  flushPosition();
  const hash = route(book, section, blockId);
  if (location.hash !== hash) history.pushState(null, '', hash);
  readRoute();
 }
 function open(id) {
  const book = lookup(id);
  if (!book) return;
  navigate(book, savedSection(book), record(book).blockId || '');
 }
 function sourceLink(source) {
  if(source?.kind==='study-notes'&&SHELF.some(b=>b.id===source.bookId)&&typeof source.partId==='string'&&typeof source.topicId==='string')return '<a class="bk-source-link" href="./'+esc(source.bookId)+'.html#read='+encodeURIComponent(source.partId)+(source.topicId?'&topic='+encodeURIComponent(source.topicId):'')+'">Open study notes source</a>';

  const book = lookup(source?.bookId);
  const section = source?.kind === 'library-book' && book?.sections.find(item => item.id === source.sectionId);
  if (!section) return '';
  const block = section.blocks.some(item => item.id === source.blockId) ? source.blockId : '';
  return '<a class="bk-source-link" href="' + route(book, section, block) + '">Open book source' +
   (section.page ? ' · p. ' + section.page : '') + '</a>';
 }
 function button(action, label, attrs = '') {
  return '<button type="button" data-book-action="' + action + '" ' + attrs + '>' + esc(label) + '</button>';
 }
 function chapterStatus(book,chapter) {
  const saved=record(book),completed=new Set(saved.completed||[]);
  if ((saved.completedChapters||[]).includes(chapter.id) || chapter.sections.every(section=>completed.has(section.id))) return 'Read';
  if (chapter.sections.some(section=>completed.has(section.id)||(saved.visitedParts||[]).includes(section.id)||saved.sectionId===section.id)) return 'In progress';
  return 'Not started';
 }
 function progressFor(book){
  const done=book.chapters.filter(chapter=>chapterStatus(book,chapter)==='Read').length;
  return {done,remaining:book.chapters.length-done,total:book.chapters.length,percent:Math.round(done/book.chapters.length*100)};
 }
 function renderExplore(){
   const groups=new Map();
   for(const item of window.PsychDeskBiologicalIndex||[]){
    if(!item.chapter||!item.module)continue;
    if(!groups.has(item.chapter))groups.set(item.chapter,new Set());
    groups.get(item.chapter).add(item.module);
   }
   if(!groups.size)return '';
   return '<section class="desk-explore" aria-labelledby="deskExploreTitle"><div class="desk-explore-backdrop" aria-hidden="true"><div class="desk-explore-light"></div></div><div class="desk-explore-intro"><h2 id="deskExploreTitle">Explore psychology</h2><p>Browse the topics in Biological Psychology, chapter by chapter.</p></div><div class="desk-explore-grid">'+
    Array.from(groups,([chapter,modules])=>'<button type="button" class="desk-explore-entry" data-explore-chapter="'+esc(chapter)+'"><strong>'+esc(chapter)+'</strong><small>'+modules.size+' '+(modules.size===1?'module':'modules')+'</small><span>Explore topics <span class="action-arrow" aria-hidden="true">→</span></span></button>').join('')+'</div></section>';
 }
 // A bound book: boards, spine and page block around the existing cover art.
 // Only the link's own label is exposed; the extra faces are presentational.
 function hardcover(title,art){
  return '<span class="book3d" aria-hidden="true"><span class="book3d-back"></span><span class="book3d-spine"><span>'+title+'</span></span>'+
   '<span class="book3d-head"></span><span class="book3d-tail"></span><span class="book3d-pages"></span><span class="book3d-paper"></span>'+
   '<span class="book3d-front"><span class="book3d-endpaper"></span><span class="book3d-art">'+art+'<span class="book3d-sheen"></span></span></span></span>';
 }
 const SHELF=[
  {id:'biological-psychology-14e',title:'Biological Psychology',spine:'Biological Psychology',words:['Biological','Psychology','Neuron','Memory','Sleep','Emotion'],by:'James W. Kalat · 14th edition',board:'#1d2766',about:'448 topics in 14 chapters, from the neuron to memory, sleep and emotion.'},
  {id:'psychopathology-9e',title:'Psychopathology',spine:'Psychopathology',words:['Psychopathology','Assessment','Diagnosis','Anxiety','Mood','Treatment'],by:'Barlow, Durand & Hofmann · 9th edition',board:'#12586b',about:'588 topics in 16 chapters, with original diagrams.',checking:true},
  {id:'singh-research-methods',title:'Tests, Measurements and Research Methods in Behavioural Sciences',spine:'Research Methods',words:['Research','Methods','Measurement','Reliability','Validity','Sampling'],by:'A. K. Singh',board:'#24444f',about:'222 topics in 24 chapters, with worked examples.',checking:true},
  {id:'dsm5-2013',title:'DSM-5',spine:'DSM-5',words:['DSM-5','Diagnosis','Criteria','Disorders','Assessment','Manual'],by:'American Psychiatric Association · 2013',board:'#ece6d8',ink:'#26282a',about:'428 topics from the 2013 manual. For study, not diagnosis.',checking:true},
  {id:'counseling-psychotherapy-corey-9e',title:'Theory and Practice of Counseling and Psychotherapy',spine:'Counseling and Psychotherapy',words:['Counseling','Psychotherapy','Theory','Practice','Therapy','Person'],by:'Gerald Corey · 9th edition',board:'#2f5446',about:'290 topics in 16 chapters, from psychoanalysis to family therapy.',checking:true},
  {id:'abnormal-psychology-butcher',title:'Abnormal Psychology',spine:'Abnormal Psychology',words:['Abnormal','Psychology','Assessment','Stress','Therapy','Causes'],by:'Butcher, Hooley, Mineka & Dwivedi · 2017',board:'#6a2733',about:'90 topics in 17 chapters, from assessment and the causes of disorder to therapy and the law.'},
  {id:'social-psychology-branscombe-baron-14e',title:'Social Psychology',spine:'Social Psychology',words:['Social','Psychology','Attitudes','Groups','Influence','Self'],by:'Branscombe & Baron · 14th edition',board:'#a8482a',about:'71 topics in 12 chapters, from social cognition and attitudes to groups and well-being.'},
  {id:'cognitive-psychology-sternberg-6e',title:'Cognitive Psychology',spine:'Cognitive Psychology',words:['Cognitive','Psychology','Attention','Memory','Language','Reasoning'],by:'Sternberg & Sternberg · 6th edition',board:'#3b3166',about:'71 topics in 12 chapters, from perception and memory to language and reasoning.'},
  {id:'biopsychology-pinel-11e',title:'Biopsychology',spine:'Biopsychology',words:['Biopsychology','Synapse','Vision','Hormones','Sleep','Memory'],by:'Pinel & Barnes · 11th edition',board:'#191c22',about:'100 topics in 18 chapters, from the neuron to hunger, sleep, language and psychiatric disorder.'},
  {id:'psychology-ciccarelli-5e',title:'Psychology',spine:'Psychology',words:['Psychology','Learning','Memory','Development','Emotion','Therapy'],by:'Ciccarelli & White · 5th edition',board:'#dda63f',ink:'#22252b',about:'89 topics in 15 chapters, from research methods to therapy.'},
  {id:'icd-11-cddr',title:'ICD-11 Clinical Descriptions and Diagnostic Requirements',spine:'ICD-11 CDDR',words:['ICD-11','Features','Boundaries','Mood','Anxiety','Diagnosis'],by:'World Health Organization · 2024',board:'#dfe6e6',ink:'#1d2a33',about:'74 topics in 20 sections, with essential features and boundaries for each group of disorders. For study, not diagnosis.'},
  {id:'short-textbook-psychiatry-ahuja-7e',title:'A Short Textbook of Psychiatry',spine:'A Short Textbook of Psychiatry',words:['Psychiatry','History','Mood','Psychosis','Treatment','Law'],by:'Niraj Ahuja · 7th edition',board:'#54402f',about:'105 topics in 21 chapters, from history taking to treatment and the law. This edition uses ICD-10 names. For study, not diagnosis.'}
 ];
 const boards=b=>'--board:'+b.board+(b.ink?';--board-ink:'+b.ink:'');
 const printed=(b,lazy)=>hardcover(esc(b.spine),'<img src="./book-covers/'+b.id+'.webp" alt="" loading="'+(lazy?'lazy':'eager')+'" decoding="'+(lazy===undefined?'sync':'async')+'" width="506" height="648">');
 // The same bound book, for the reading workspace to show while it opens.
 function cover(id){const b=SHELF.find(item=>item.id===id);return b?{style:boards(b),html:printed(b),words:b.words,name:b.spine}:null;}
 // Where this browser last had a book open. Written by companion-workspace.js.
 function lastRead(){
  try{
   const latest=Object.values(window.PsychDeskCore.getData().readers||{}).filter(r=>r.readAt&&r.bookId&&r.resume?.partId).sort((a,b)=>b.readAt-a.readAt)[0];
   if(latest){
    const book=SHELF.find(b=>b.id===latest.bookId);
    if(book)return {book,anchor:'read='+encodeURIComponent(latest.resume.partId),title:String(latest.lastTitle||book.title).slice(0,140)};
   }
   const v=JSON.parse(localStorage.getItem('psychdesk-last-read:'+window.PsychDeskCore.getStorageKey())||(window.PsychDeskCore.getStorageKey()==='psychdesk-v1'&&localStorage.getItem('psychdesk-last-read'))||'null'),book=v&&SHELF.find(b=>b.id===v.id);
   return book&&typeof v.anchor==='string'&&/^read=[\w%.-]+(?:&topic=[\w%.-]+)?$/.test(v.anchor)&&typeof v.title==='string'?{book,anchor:v.anchor,title:v.title.slice(0,140)}:null;}catch{return null;}
 }
 // The books themselves, chapter by chapter. The text comes from the reader's own files (textbooks.js).
 function renderBooks(){
  const books=window.PsychDeskTextbooks||[];if(!books.length)return '';
  let have={};try{have=JSON.parse(localStorage.getItem('psychdesk-textbooks-have')||'{}')||{};}catch{}
  const ready=books.filter(b=>have[b.id]).length;
  return '<section class="desk-bookshelf-section desk-chapters" aria-labelledby="deskBooks"><h2 id="deskBooks">Books</h2><p class="desk-section-lead">All '+books.reduce((n,b)=>n+b.chapters.length,0)+' chapters of the twelve books. '+(ready?ready+' of '+books.length+' books are ready to read in this browser.':'Add your own book files once to read them here; they stay in this browser.')+' <a href="./textbooks.html#add">'+(ready?'Manage files':'Add book files')+'</a></p>'+
   books.map(b=>'<details><summary><i style="background:'+(SHELF.find(x=>x.id===b.id)?.board||'')+'" aria-hidden="true"></i><strong>'+esc(b.title)+'</strong><span>'+esc(b.by)+'</span><small>'+b.chapters.length+' chapters</small></summary><ol>'+b.chapters.map(([title],i)=>'<li><a href="./textbooks.html#'+b.id+'/c'+(i+1)+'">'+esc(title)+'</a></li>').join('')+'</ol></details>').join('')+'</section>';
 }
 // Flat covers stand on the stage until the 3D books are ready. index.html paints the same five first.
 const still='<div class="shelf3d-still" aria-hidden="true">'+[10,11,0,1,2].map(i=>'<img src="./book-covers/'+SHELF[i].id+'.webp" alt="" width="506" height="648">').join('')+'</div>';
 function todayStrip(){
  const last=lastRead(),d=core.getData(),due=core.dueCards?.().length||0;
  const minutes=(d.sessions||[]).filter(s=>s.day===core.today()).reduce((n,s)=>n+Number(s.minutes||0),0);
  const goal=d.preferences?.dailyGoal||60,exam=core.nextExam?.()??null;
  const rows=[
   (last?'<a class="desk-continue" href="./'+last.book.id+'.html#'+esc(last.anchor)+'"><img src="./book-covers/'+last.book.id+'.webp" alt="" width="76" height="97"><span><small>Continue reading</small><strong>'+esc(last.title)+'</strong><em>'+esc(last.book.spine)+'</em></span><svg class="pd-icon" aria-hidden="true"><use href="#i-go"/></svg></a>':''),
   due?'<button type="button" class="desk-today-stat" data-action="reviewCards"><strong>'+due+'</strong><span>'+(due===1?'Card':'Cards')+' due</span></button>':'',
   minutes||d.sessions?.length?'<button type="button" class="desk-today-stat" data-tab="focus"><strong>'+minutes+' / '+goal+' min</strong><span>'+(minutes>=goal?'Daily goal reached':'Daily study goal')+'</span><i class="desk-today-bar" aria-hidden="true" style="--done:'+Math.min(100,Math.round(minutes/goal*100))+'%"></i></button>':''
   ,exam!==null?'<button type="button" class="desk-today-stat" data-tab="syllabus"><strong>'+(exam===0?'Today':exam===1?'Tomorrow':exam+' days')+'</strong><span>'+(exam<2?'Next exam':'To the next exam')+'</span></button>':''
  ].filter(Boolean);
  return rows.length?'<section class="desk-today" aria-label="Today"><h2>Today</h2><div>'+rows.join('')+'</div></section>':'';
 }
 function refreshToday(){const el=document.getElementById('deskToday');if(el)el.innerHTML=todayStrip();}
 window.addEventListener('psychdesk:changed',refreshToday);
 window.addEventListener('psychdesk:data-replaced',refreshToday);
 window.addEventListener('psychdesk:reader-returned',refreshToday);
 window.addEventListener('storage',refreshToday);
 function renderHome(){
  const solid=window.PsychDeskMotionEngine?.canDraw3D?.(),first=SHELF[0];
  const notes='<section class="desk-bookshelf-section" aria-labelledby="deskAllBooks"><h2 id="deskAllBooks">Notes</h2><p class="desk-section-lead">Every topic explained in short, with key points and questions.</p>'+
   '<div class="desk-books-grid">'+SHELF.map(b=>'<article class="desk-book-item desk-featured-book">'+
    '<a class="desk-book-cover desk-original-cover" style="'+boards(b)+'" href="./'+b.id+'.html" aria-label="Open '+esc(b.title)+' study notes">'+printed(b,solid)+'</a>'+
    '<div class="desk-book-copy"><h3>'+esc(b.title)+'</h3><span>'+esc(b.by)+'</span><p>'+esc(b.about)+(b.checking?' Still being checked against the book.':'')+'</p><a class="desk-book-read" href="./'+b.id+'.html" aria-label="Open study notes: '+esc(b.title)+'">Open study notes</a></div></article>').join('')+'</div></section>';
  return '<section class="desktop-bookshelf'+(solid?' has-shelf3d':'')+'" aria-label="Bookshelf">'+
   '<header class="desk-bookshelf-header"><h1>Bookshelf</h1><p>Twelve psychology textbooks: study notes to read, search and test yourself on, and the books themselves, chapter by chapter.</p></header>'+
   // The stage keeps its size and its words from the first paint; the books arrive in it.
   (solid?'<div class="shelf3d shelf3d-wait">'+still+'<div class="shelf3d-info"><p class="shelf3d-meta"><b>01 / '+String(SHELF.length).padStart(2,'0')+'</b><span>James W. Kalat</span><span>14th edition · 2024</span></p><h2 class="shelf3d-title">'+first.title+'</h2><p class="shelf3d-about">Notes on every topic in all 14 chapters: 448 explanations with key points, figures and a glossary.</p><div class="shelf3d-go"><a class="primary shelf3d-open" href="./'+first.id+'.html" aria-label="Open study notes: '+first.title+'">Open study notes</a></div></div></div>':'')+
   '<div id="deskToday">'+todayStrip()+'</div>'+notes+renderBooks()+
   renderExplore()+
   '<p class="desk-suggest">Is there a book you need? <button type="button" class="link-btn" data-book-suggest="open">Suggest a book</button></p></section>';
 }
 function shelf(){return renderHome();}
function renderBlock(block, highlights) {
  const tag = {paragraph:'p', heading:'h2', quote:'blockquote'}[block.type];
  const ranges = highlights.filter(mark => mark.blockId === block.id && block.text.slice(mark.start, mark.end) === mark.quote)
   .sort((a, b) => a.start - b.start);
  let end = 0, content = '';
  for (const mark of ranges) {
   if (mark.end <= end) continue;
   const start = Math.max(end, mark.start);
   content += esc(block.text.slice(end, start)) + '<mark>' + esc(block.text.slice(start, mark.end)) + '</mark>';
   end = mark.end;
  }
  return '<'+tag+' data-book-block="'+block.id+'">'+content+esc(block.text.slice(end))+'</'+tag+'>';
 }
 function reader(book, section) {
  const state = record(book), prefs = preferences(book);
  const index = book.sections.indexOf(section);
  const chapter = book.chapters.find(ch=>ch.id===section.chapterId);
  const chapterIndex = book.chapters.indexOf(chapter);
  const chapterRead = (state.completedChapters||[]).includes(chapter.id);
  const chapterLabel = chapterStatus(book,chapter);
  const marked = state.bookmarks?.includes(section.id);
  const read = state.completed?.includes(section.id);
  const marks = (state.highlights || []).filter(mark => mark.sectionId === section.id);
  return `<section class="bk-reader${focus?' bk-focus':''}" data-bk-theme="${prefs.theme}" style="--bk-size:${prefs.size}px;--bk-leading:${prefs.leading};--bk-width:${prefs.width}px">
   <nav class="bk-bar" aria-label="Book tools">
   ${button('shelf','Books')}${button('contents','Contents')}${button('settings','Aa','aria-label="Reading appearance"')}
   ${button('bookmark',marked?'Bookmarked':'Bookmark','aria-pressed="'+Boolean(marked)+'"')}
   ${button('annotations','Highlights')}${button('focus',focus?'Exit focus':'Focus','aria-pressed="'+focus+'"')}
   </nav>
   <article class="bk-page"><header><p class="bk-kicker">${esc(book.title)} · ${esc(section.chapterTitle)}</p>
   <h1>${esc(section.title)}</h1><div class="bk-chapter-status"><span>Chapter ${chapterIndex+1} of ${book.chapters.length} · ${esc(chapterLabel)}</span>
   <span>${esc(section.kind==='guide'?'Brief study guide · not full textbook content':'Detailed companion section')}</span></div>${section.page ? '<p class="bk-page-ref">Printed page '+section.page+'</p>' : ''}</header>
   <div class="bk-text">${section.blocks.map(block => renderBlock(block,marks)).join('')}</div>
   <div class="bk-study" role="group" aria-label="Study with a selected passage">
   <p>Select text to highlight it or create a note or flashcard.</p>
   ${button('highlight','Highlight')}${button('note','Create note')}${button('card','Create flashcard')}
   ${section.page ? button('pdf','Open source PDF') : ''}</div>
   <div class="bk-page-end">${button('complete',read?'Part marked as read':'Mark this part read','aria-pressed="'+Boolean(read)+'"')}
    ${button('chapterComplete',chapterRead?'Undo chapter completion':'Mark chapter as read','aria-pressed="'+chapterRead+'"')}</div></article>
   <nav class="bk-bar bk-bottom" aria-label="Reading position">
   ${button('previous','Previous',index===0?'disabled':'')}
   ${button('jump','Part '+(index+1)+' of '+book.sections.length+' · '+Math.round((state.completed?.filter(id => book.sections.some(part => part.id===id)).length||0)/book.sections.length*100)+'% marked read','aria-haspopup="dialog"')}
   ${button('next','Next',index===book.sections.length-1?'disabled':'')}</nav>
   <div class="bk-selection" role="group" aria-label="Selected passage actions" hidden>
   ${button('highlight','Highlight')}${button('note','Create note')}${button('card','Create flashcard')}
   </div></section>`;
 }
 function render() {
  return current.section ? reader(current.book,current.section) : shelf();
 }
 function capturePosition() {
  const page = document.querySelector('.bk-page');
  if (!page || !current.section || restoreFrame) return;
  const blocks = [...page.querySelectorAll('[data-book-block]')];
  const blockId = (blocks.find(block => block.getBoundingClientRect().bottom > 120) || blocks.at(-1))?.dataset.bookBlock;
  if (!blockId || blockId === (pending?.blockId ?? record(current.book).blockId)) return;
  pending = {owner:core.getStorageKey(),book:current.book,sectionId:current.section.id,blockId};
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushPosition,1800);
 }
 function afterRender(tab) {
  if (tab !== 'books' || !current.section) return;
  const owner = core.getStorageKey();
  const section = current.section;
  const explicitBlock = renderedOwner && renderedOwner!==owner ? '' : current.blockId;
  renderedOwner = owner;
  current.blockId = '';
  cancelAnimationFrame(restoreFrame);
  restoreFrame = requestAnimationFrame(() => {
   restoreFrame = 0;
   if (current.section !== section || core.getStorageKey()!==owner) return;
   const saved = record(current.book);
   const blockId = explicitBlock || (saved.sectionId === section.id && saved.blockId);
   if (blockId && validId(blockId))
    document.querySelector('.bk-page [data-book-block="'+blockId+'"]')?.scrollIntoView({block:'start',behavior:'instant'});
  });
 }
 function refreshSection(blockId = '') {
  current.blockId = blockId || pending?.blockId || record(current.book).blockId;
  core.render();
 }
 function toggle(book, field, value) {
  const list = record(book)[field] || [];
  const next = list.includes(value) ? list.filter(item => item !== value) : [...list,value];
  if (patch(book,{[field]:next})) refreshSection();
 }
 function contents(book) {
  const bookmarks = record(book).bookmarks || [];
  core.openModal('Book contents', '<div class="field"><label>Search this book</label><input id="bk-find" type="search"></div><div id="bk-results" class="bk-results"></div>');
  const input = document.querySelector('#bk-find');
  const draw = () => {
   const query = input.value.trim().toLowerCase();
   document.querySelector('#bk-results').innerHTML = book.chapters.map(chapter => {
    const hits = book.sections.filter(section => section.chapterId === chapter.id &&
     (!query || [section.title,section.chapterTitle,...section.blocks.map(b=>b.text)].some(value => value.toLowerCase().includes(query))));
    return hits.length ? '<h3>'+esc(chapter.title)+' <small>· '+esc(chapterStatus(book,chapter))+'</small></h3>'+hits.map(section =>
     button('part',(bookmarks.includes(section.id)?'★ ':'')+section.title+(section.kind==='guide'?' · Brief guide':''),'data-part-id="'+section.id+'"')).join('') : '';
   }).join('') || '<p>No results in this book.</p>';
  };
  input.addEventListener('input',draw);
  draw();
 }
 function jump(book, section) {
  core.openModal('Go to a reading part', `<form id="bk-jump"><div class="field">
   <label for="bk-range">Reading part</label><input id="bk-range" type="range" min="1" max="${book.sections.length}" value="${book.sections.indexOf(section)+1}">
   </div><p id="bk-target" role="status"></p><button class="primary" type="submit">Go to part</button></form>`);
  const range = document.querySelector('#bk-range');
  const preview = () => {
   const part = book.sections[Number(range.value)-1];
   const text = 'Part '+range.value+' of '+book.sections.length+' · '+part.chapterTitle+' · '+part.title;
   document.querySelector('#bk-target').textContent = text;
   range.setAttribute('aria-valuetext',text);
  };
  range.addEventListener('input',preview);
  preview();
  document.querySelector('#bk-jump').addEventListener('submit',event => {
   event.preventDefault();
   core.closeModal();
   navigate(book,book.sections[Number(range.value)-1]);
  });
 }
 function appearance(book) {
  const prefs = preferences(book);
  core.openModal('Reading appearance', `<form id="bk-appearance">
   <div class="field"><label>Page tone</label><select name="theme">${[['sepia','Warm paper'],['white','White'],['dark','Dark']].map(([value,label]) =>
    '<option value="'+value+'"'+(prefs.theme===value?' selected':'')+'>'+label+'</option>').join('')}</select></div>
   <div class="field"><label>Font size</label><input name="size" type="range" min="15" max="27" value="${prefs.size}"></div>
   <div class="field"><label>Line spacing</label><input name="leading" type="range" min="1.5" max="2.2" step=".1" value="${prefs.leading}"></div>
   <div class="field"><label>Page width</label><select name="width">${[[560,'Narrow'],[660,'Normal'],[780,'Wide']].map(([value,label]) =>
    '<option value="'+value+'"'+(prefs.width===value?' selected':'')+'>'+label+'</option>').join('')}</select></div>
   <button class="primary" type="submit">Apply</button></form>`);
  document.querySelector('#bk-appearance').addEventListener('submit',event => {
   event.preventDefault();
   const data = new FormData(event.currentTarget);
   if (!patch(book,{preferences:{theme:data.get('theme'),size:+data.get('size'),leading:+data.get('leading'),width:+data.get('width')}})) return;
   core.closeModal();
   refreshSection();
  });
 }
 let passage = null;
 function readSelection() {
  const selection = window.getSelection();
  if (!selection?.rangeCount||!current.section) return null;
  const range = selection.getRangeAt(0);
  const blockOf = node => (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement)?.closest('.bk-text [data-book-block]');
  const block = blockOf(range.startContainer);
  if (!block || block !== blockOf(range.endContainer)) return null;
  const prefix = document.createRange();
  prefix.selectNodeContents(block);
  prefix.setEnd(range.startContainer,range.startOffset);
  const start = prefix.toString().length, quote = range.toString();
  if (!quote.trim() || quote.length > 1200) return null;
  return {sectionId:current.section.id,blockId:block.dataset.bookBlock,start,end:start+quote.length,quote};
 }
 function pickPassage() {
  const selected = readSelection() || passage;
  return selected?.sectionId === current.section.id ? selected : null;
 }
 function addHighlight(book, selected) {
  const highlights = record(book).highlights || [];
  if (highlights.some(mark => mark.sectionId === selected.sectionId && mark.blockId === selected.blockId &&
      mark.start === selected.start && mark.end === selected.end)) return core.toast('This passage is already highlighted.');
  if (highlights.length >= 250) return core.toast('Remove an older highlight before adding another to this book.');
  if (patch(book,{highlights:[...highlights,{id:core.id(),...selected}]})) {
   passage = null;
   refreshSection(selected.blockId);
   core.toast('Highlight saved.');
  }
 }
 function annotations(book) {
  const marks = record(book).highlights || [];
  core.openModal('Book highlights', '<div class="bk-results">'+(marks.map(mark => {
   const section = book.sections.find(item => item.id === mark.sectionId);
   return section ? '<article><h3>'+esc(section.title)+'</h3><p>'+esc(mark.quote)+'</p>'+
    button('source','Go to passage','data-part-id="'+section.id+'" data-block-id="'+esc(mark.blockId)+'"')+
    button('remove','Remove highlight','data-mark-id="'+esc(mark.id)+'"')+'</article>' : '';
  }).join('') || '<p>No highlights in this book yet.</p>')+'</div>');
 }
 function studyDraft(book, section, selected, type) {
  const isNote = type === 'note', source = {kind:'library-book',bookId:book.id,sectionId:section.id,blockId:selected.blockId};
  const owner = core.getStorageKey();
  core.openModal(isNote?'Create note':'Create flashcard', `<form id="bk-draft"><div class="field">
   <label>${isNote?'Title':'Question'}</label><input name="title" required maxlength="${isNote?140:500}" value="${isNote?esc(section.title.slice(0,140)):''}">
   </div><div class="field"><label>${isNote?'Note':'Answer'}</label><textarea name="body" required maxlength="1500">${esc(selected.quote)}</textarea></div>
   <div class="field"><label>Subject</label><select name="subject">${core.subjectOptions(core.getData().subjects.find(s=>s.name===book.subject)?.id)}</select></div>
   <p class="note">Source: ${esc(book.title)} · ${esc(section.title)}${section.page?' · p. '+section.page:''}</p>
   <button class="primary" type="submit">Save ${type}</button></form>`);
  document.querySelector('#bk-draft').addEventListener('submit',event => {
   event.preventDefault();
   if (owner !== core.getStorageKey()) return core.closeModal();
   const data = new FormData(event.currentTarget), title = data.get('title').trim(), body = data.get('body').trim();
   if (!title || !body) return core.toast('Fill in both fields to save.');
   const common = {id:core.id(),subjectId:data.get('subject'),sourceInfo:source};
   const time = new Date().toISOString();
   const saved = core.commitChange(snapshot => {
    if (isNote) snapshot.notes.unshift({...common,title,body,tags:'',createdAt:time,updatedAt:time});
    else snapshot.cards.push({...common,question:title,answer:body,due:core.today(),interval:0,ease:2.5,reps:0,lapses:0});
   });
   if (saved) { core.closeModal(); core.toast(isNote?'Note saved.':'Flashcard saved.'); }
  });
 }
 function openPdf(book, section) {
  core.openModal('Open your source PDF', '<div class="field"><label>Choose your copy of this edition</label><input id="bk-pdf" type="file" accept="application/pdf,.pdf"></div>');
  document.querySelector('#bk-pdf').addEventListener('change',event => {
   const file = event.target.files[0];
   if (file) { core.closeModal(); window.PsychDeskReader.openLocal(file,section.page+(book.pdfOffset ?? 0)); }
  });
 }

 document.addEventListener('selectionchange', () => {
  const selection = readSelection();
  if (selection) passage = selection;
  const bar = document.querySelector('.bk-selection');
  if(bar)bar.hidden=!selection;
 });
 document.addEventListener('pointerdown', event => {
  if (event.target.closest('.bk-text')) passage = null;
 });
 document.addEventListener('input', event => {
  if (event.target.id !== 'bk-search') return;
  shelfQuery = event.target.value;
  const cursor = event.target.selectionStart;
  core.render();
  const input = document.querySelector('#bk-search');
  if (input) {input.focus();if (Number.isInteger(cursor)) input.setSelectionRange(cursor,cursor);}
 });
 document.addEventListener('change', event => {
  if (event.target.id !== 'bk-subject') return;
  shelfSubject = event.target.value;
  core.render();
  document.querySelector('#bk-subject')?.focus();
 });
 document.addEventListener('click', event => {
  const control = event.target.closest('[data-book-action], .bk-source-link');
  if (!control) return;
  if (control.matches('.bk-source-link')) {
   if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
   event.preventDefault(); flushPosition(); core.closeModal();
   history.pushState(null,'',control.getAttribute('href')); readRoute(); return;
  }
  const action = control.dataset.bookAction;
  if (action === 'open') return open(control.dataset.bookId);
  if (action === 'openPart') {const book=lookup(control.dataset.bookId),part=book?.sections.find(p=>p.id===control.dataset.partId);if(book&&part)navigate(book,part);return;}
  if (action === 'selectBook') {if(lookup(control.dataset.bookId)){shelfBookId=control.dataset.bookId;history.pushState(null,'','#books/'+shelfBookId);readRoute();document.querySelector('.bk-reference-library')?.scrollIntoView({block:'start'});}return;}
  if (action === 'viewChapters') {document.querySelector('#bk-chapters')?.scrollIntoView({block:'start',behavior:'smooth'});return;}
  if (action === 'bookMenu') {document.querySelector(catalog.length>1?'#bk-book-list':'#bk-chapters')?.scrollIntoView({block:'start',behavior:'smooth'});return;}
  if (action === 'readingAppearance') {const book=lookup(shelfBookId)||latestBook()||catalog[0];if(book){open(book.id);appearance(book);}return;}
  if (action === 'shelf') return navigate();
  const {book,section} = current;
  if (!section) return;
  switch (action) {
   case 'contents': contents(book); break;
   case 'jump': jump(book,section); break;
   case 'settings': appearance(book); break;
   case 'annotations': annotations(book); break;
   case 'bookmark': toggle(book,'bookmarks',section.id); break;
   case 'complete': toggle(book,'completed',section.id); break;
   case 'chapterComplete': toggle(book,'completedChapters',section.chapterId); break;
   case 'focus': focus = !focus; refreshSection(); document.querySelector('[data-book-action="focus"]')?.focus(); break;
   case 'pdf': openPdf(book,section); break;
   case 'remove':
    if (patch(book,{highlights:record(book).highlights.filter(mark => mark.id !== control.dataset.markId)})) {
     core.closeModal(); refreshSection();
    }
    break;
   case 'part': case 'source':
    core.closeModal(); navigate(book,book.sections.find(item => item.id === control.dataset.partId),control.dataset.blockId); break;
   case 'next': case 'previous': {
    const part = book.sections[book.sections.indexOf(section)+(action==='next'?1:-1)];
    if (part) navigate(book,part);
    break;
   }
   case 'highlight': case 'note': case 'card': {
    const selected = pickPassage();
    if (!selected) return core.toast('Select text within one paragraph or heading first.');
    if (action === 'highlight') addHighlight(book,selected);
    else studyDraft(book,section,selected,action);
    break;
   }
  }
 });
 window.addEventListener('scroll',capturePosition,{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flushPosition()});
 window.addEventListener('pagehide',flushPosition);
 window.addEventListener('hashchange', () => {
  flushPosition();
  if (!readRoute() && document.querySelector('.bk-reader,.bk-shelf')) { current = {}; core.setTab('today'); }
 });
 window.addEventListener('psychdesk:tab-changed', event => {
  passage = null;
  if (event.tab === 'books') return;
  flushPosition();
  focus = false;
  current = {};
 });
 window.PsychDeskBooks = {render,renderHome,cover,afterRender,sourceLink,open,latestBook,validateCatalog};
 if (/^#books(?:\/|$)/.test(location.hash)) readRoute();
})();

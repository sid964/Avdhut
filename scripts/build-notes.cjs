/* Builds the notes for books kept as plain text in study-notes/source.
   Reads:  study-notes/books.json, study-notes/pages.json, study-notes/source/<id>.txt, study-notes/diagrams/<id>.txt
   Writes: study-notes/<id>.json, study-notes/shell.html, <id>.html, and the drawn diagrams in the Corey page
   The reader itself is the Counseling and Psychotherapy page, with its own text taken out.
   Run `node scripts/build-notes.cjs`, or with --check to see whether anything is out of date. */
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),at=(...p)=>path.join(root,...p),read=(...p)=>fs.readFileSync(at(...p),'utf8');
const {draw,words}=require('./draw-diagram.cjs'),art=require('./diagram-art.cjs');
// prepare-release.cjs renews these when the notes (data) or the reader (shell) have changed.
const V={data:'key-notes-1',shell:'touch-laptop-1'};
// Books with key notes (scripts/build-key-notes.cjs). Written out, so that lock-versions.cjs finds the addresses.
const KEYS={
 'abnormal-psychology-butcher':'./key-notes/abnormal-psychology-butcher.js?v=key-notes-2',
 'cognitive-psychology-sternberg-6e':'./key-notes/cognitive-psychology-sternberg-6e.js?v=key-notes-2',
 'icd-11-cddr':'./key-notes/icd-11-cddr.js?v=key-notes-2',
};

function parse(text,name){
 const chapters=[];let topic=null;
 text.split(/\r?\n/).forEach((line,i)=>{
  if(!line.trim())return;
  const fail=why=>{throw Error(name+':'+(i+1)+' '+why);},rest=line.slice(2).trim(),chapter=chapters.at(-1);
  if(line.startsWith('# ')){chapters.push({title:rest,intro:'',topics:[]});topic=null;}
  else if(line.startsWith('> '))chapter.intro=rest;
  else if(line.startsWith('@ ')){topic={title:rest,text:'',points:[],ask:''};chapter.topics.push(topic);}
  else if(line.startsWith('- ')){const cut=rest.indexOf(': ');if(cut<1)fail('point without a label');topic.points.push([rest.slice(0,cut),rest.slice(cut+2)]);}
  else if(line.startsWith('? ')){const cut=rest.indexOf(' = ');if(cut<1)fail('question without an answer');topic.ask=[rest.slice(0,cut),rest.slice(cut+3)];}
  else if(topic&&!topic.text)topic.text=line.trim();
  else fail('line belongs to nothing');
 });
 for(const c of chapters){if(!c.intro||!c.topics.length)throw Error(name+': '+c.title+' is empty');for(const t of c.topics)if(!t.text||t.points.length<2||!t.ask)throw Error(name+': '+t.title+' is incomplete');}
 return chapters;
}

// Each line of study-notes/diagrams/<id>.txt is: topic | kind | title | what it shows.
// Where two chapters share a topic title, the line starts with "chapter / topic"; a title that
// comes twice in one chapter ends in "#1" or "#2".
function diagrams(id,find){
 return read('study-notes/diagrams',id+'.txt').split(/\r?\n/).flatMap((line,i)=>{
  if(!line.trim())return [];
  const [topic,kind,title,...rest]=line.split(' | '),body=rest.join(' | ');
  try{
   const [,name,nth]=topic.match(/^(.*?)(?: #(\d))?$/),at=name.indexOf(' / ');let found=find(at<0?name:name.slice(at+3),at<0?null:name.slice(0,at));
   if(nth)found=found.slice(nth-1,nth);
   if(found.length!==1)throw Error(found.length+' topics are called '+topic);
   if(!body)throw Error('nothing to draw');
   return [{topic:found[0],title,says:words(kind,body)||title,...draw(kind,body,title,art)}];
  }catch(e){throw Error('study-notes/diagrams/'+id+'.txt:'+(i+1)+' '+e.message);}
 });
}
// The Corey page carries its own notes; its drawn diagrams are put in beside the older ones.
const COREY='counseling-psychotherapy-corey-9e',OPENS='const psychdeskBookData = ',CLOSES=';\nconst COVER_ART=';
function corey(){
 const html=read(COREY+'.html'),from=html.indexOf(OPENS)+OPENS.length,to=html.indexOf(CLOSES,from),book=JSON.parse(html.slice(from,to));
 for(const p of book.studyParts)if(p.classroomFigures)p.classroomFigures=p.classroomFigures.filter(f=>!f.id.startsWith('drawn-'));
 const all=book.studyParts.flatMap(p=>(p.classroomNotes||[]).map(t=>({part:p,note:t})));
 diagrams(COREY,(title,chapter)=>all.filter(x=>x.note.title===title&&(!chapter||x.part.title===chapter))).forEach(({topic:{part,note},title,says,svg,width,height},i)=>{
  (part.classroomFigures??=[]).push({id:'drawn-'+(i+1),headingId:note.headingId,number:part.moduleNumber+'-'+(part.classroomFigures.length+1),title,caption:'',alt:title+'. '+says,printedPage:note.printedPage,pdfPage:note.pdfPage,
   image:'data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64'),width,height,provenance:'companion_created'});
 });
 return html.slice(0,from)+JSON.stringify(book).replace(/</g,'\\u003c')+html.slice(to);
}

function shell(){
 let html=read(COREY+'.html');
 const from=html.indexOf(OPENS)+OPENS.length,to=html.indexOf(CLOSES,from);
 html=html.slice(0,from)+'/*BOOK*/'+html.slice(to);
 const swap=(was,now)=>{const parts=html.split(was);if(parts.length<2)throw Error('The Corey page no longer has: '+(was.source||was).slice(0,90));html=parts.join(now);};
 const between=(start,end,now)=>{const a=html.indexOf(start),b=html.indexOf(end,a+start.length);if(a<0||b<0)throw Error('The Corey page no longer has: '+start.slice(0,90));html=html.slice(0,a)+now+html.slice(b);};
 between('<meta name="description"','<style>','<title>{{short}} · PsychDesk</title>\n');
 between("const COVER_ART=","\nconst BOOK=","const BOOKS_PAGE='./textbooks.html#{{id}}/p';");
 swap("document.title='Counseling and Psychotherapy · Bookshelf | PsychDesk'","document.title='{{short}} · Bookshelf | PsychDesk'");
 between('<div class="book-cover"','<div class="feature-copy">','<div class="book-cover" style="background-image:url(./book-covers/{{id}}.webp)!important" role="img" aria-label="{{title}}, {{authors}}"></div>');
 swap('Featured textbook · personal edition','Study notes');
 swap('<p class="author">Gerald Corey</p>','<p class="author">{{authors}}</p>');
 between('<p class="description">Notes on','<div class="chips">','<p class="description">{{about}} Your bookmarks, highlights and notes stay in this browser.</p>');
 swap('<span class="chip">9th edition · 2013</span>','<span class="chip">{{edition}}</span>');
 swap('<span class="chip">${BOOK.coverage.indexedChapterHeadings} indexed headings</span>','<span class="chip">${BOOK.coverage.indexedTopicHeadings} topics</span>');
 swap('>Choose textbook PDF<','>Read the book itself<');
 swap("$('#chooseBookPdf').onclick=choosePdf","$('#chooseBookPdf').onclick=()=>pdfJump(CHAPTERS[0].pdfStart)");
 swap('<span>topics listed</span>','<span>topics with notes</span>');
 swap('<span>All 16 chapters</span>','<span>All ${CHAPTERS.length} chapters</span>');
 swap('<span class="classroom-card-chip">PARTIAL CLASSROOM NOTES</span>','<span class="classroom-card-chip">${c.modules[0].headings.length} TOPICS</span>');
 between('<div class="section-heading"><h2>Appendices & references</h2>','</div>`;updateBar()','<p class="library-footnote">These notes are written in our own words from the book. {{caution}} Page numbers were matched to the book by computer and can be a page or two out.</p>');
 between('<div class="note-group"><h3>Appendices & back matter</h3>','`}\n','');
 swap("part.title+' · Counseling and Psychotherapy Notes | PsychDesk'","part.title+' · {{short}} | PsychDesk'");
 between('<div class="reading-context"><p>Based on Corey',' · ${isread?','<div class="reading-context"><p>Based on {{authors}}, <em>{{title}}</em>{{editionTail}}, in our own words. {{caution}} Page numbers were matched by computer and can be a page or two out.</p><button type="button" class="secondary tiny" data-pdf="${part.pdfStart}">Read this chapter in the book</button></div>\n  <div class="reader-outro"><p>Study achievement');
 swap(' · PDF viewer ${part.pdfStart}–${part.pdfEnd}</p>','</p>');
 swap('aria-label="Open textbook page ${t.printedPage} for ${escapeHTML(t.title)}">Check textbook · p. ${t.printedPage}<','aria-label="Read about ${escapeHTML(t.title)} in the book, page ${t.printedPage}">Read in the book · p. ${t.printedPage}<');
 between('function pdfJump(p){','\nfunction navbar','function pdfJump(p){const to=BOOKS_PAGE+(Number(p)||1);let desk=null;try{desk=parent!==window&&parent.PsychDeskCompanion&&parent;}catch(_e){}if(desk)desk.location.hash=\'#companion/textbooks/\'+encodeURIComponent(to.split(\'#\')[1]);else location.href=to}');
 between('function renderPdf(n){','\nfunction renderRoute','');
 swap('else if(pdf){renderPdf(Number(pdf[1]))}else','else');
 swap("const pdf=h.match(/^pdf=(\\d+)$/);",'');
 swap('aria-label="Open local textbook PDF" title="Textbook PDF"','aria-label="Read the book itself" title="Read the book itself"');
 swap(' To open the book at a page, choose your own PDF first.','');
 swap('Search all original explanations and detailed textbook-derived facts, as well as exact topic titles.','Search every topic, explanation and key point in these notes.');
 swap('Try: transference, empathy, REBT…','{{example}}');
 swap('Search ${BOOK.coverage.indexedTopicHeadings} indexed headings and ${BOOK.coverage.detailedFactPoints} detailed source points.','Search ${BOOK.coverage.indexedTopicHeadings} topics and ${BOOK.coverage.detailedFactPoints} key points.');
 swap('<strong>Counseling and Psychotherapy</strong><span>Gerald Corey · 9th edition</span>','<strong>{{short}}</strong><span>{{by}}{{editionDot}}</span>');
 swap("'Corey, Counseling and Psychotherapy, 9th ed. · Printed page '","'{{short}} · Printed page '");
 swap('<strong>${overall} / ${PARTS.length}</strong><span>Chapters marked studied</span>','<strong>${BOOK.coverage.detailedFactPoints}</strong><span>key points</span>');
 swap('id="pdfBtn"','id="pdfBtn" data-says="Book"');
 swap('<b>Figure ${escapeHTML(f.number)}</b>','<b>Diagram ${escapeHTML(f.number)}</b>');
 swap("'Figure '+figure.number","'Diagram '+figure.number");
 swap('>Source p. ${f.printedPage}<','>Book p. ${f.printedPage}<');
 // Key notes (key-notes/reader.js), in the books that have them.
 swap('function classroomExtraParagraph(part,idx){','function classroomExtraParagraph(part,idx){const key=window.PsychDeskKeyNotes?.text(part.id,idx);if(key!==undefined)return key;');
 swap('if(!q)return[];const items=[];','if(!q)return[];const items=[...(window.PsychDeskKeyNotes?.search(q,normSearch)||[])];');
 swap('<div class="study-topic-list">${m.headings.map(','<div class="study-topic-list">${[...window.PsychDeskKeyNotes?.topics(m.readingPartId)||[],...m.headings].map(');
 swap('applyMode(\'learn\');','window.PsychDeskKeyNotes?.dress(part);applyMode(\'learn\');');
 html=html.replace(/Counseling and Psychotherapy/g,'{{short}}');
 return html;
}

const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
function page(b,about){
 const label=b.short||b.title;
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="description" content="Study notes for ${esc(b.title)}: ${esc(about)}">
<link rel="canonical" href="https://sid964.github.io/psychdesk/${b.id}.html">
<title>${esc(label)} · PsychDesk</title><link rel="icon" href="./icons/icon-192.png"><script>/* The page colour of the book, at once; reader-start.js takes over with the book. */try{document.documentElement.dataset.paper=localStorage.getItem('psychdesk-reader-paper-picked')&&localStorage.getItem('psychdesk-reader-paper')||(localStorage.getItem('psychdesk-theme')==='light'?'sepia':'dark')}catch{}</script><link rel="prefetch" href="./reader-start.js?v=safe-1"><link rel="prefetch" href="./fonts.css?v=2"><link rel="prefetch" href="./motion-tokens.css?v=silk-1"><link rel="prefetch" href="./silk-reader.css?v=silk-1"><link rel="prefetch" href="./reader-theme.css?v=touch-laptop-1"><link rel="prefetch" href="./reader-page.css?v=touch-laptop-1"><link rel="prefetch" href="./reader-place.js?v=key-notes-1"><link rel="prefetch" href="./reader-frame.js?v=touch-laptop-1"><link rel="prefetch" href="./reader-type.js?v=1"><link rel="prefetch" href="./silk-reader.js?v=key-notes-1">${KEYS[b.id]?`<link rel="prefetch" href="${KEYS[b.id]}">`:''}<style>body{margin:0;background:#f7f4ec;color:#24211c;font:16px/1.6 system-ui,sans-serif}html[data-paper=dark] body{background:#000;color:#efeae0}</style></head><body><main id="loadStatus" style="max-width:36rem;padding:12vh 24px;margin:auto" role="status"><h1 style="font:normal 32px Georgia,serif">${esc(label)}</h1><p>Opening your study notes…</p></main><script src="./study-notes/open.js?v=key-notes-1"></script><script>openStudyNotes('${b.id}','${V.data}','${V.shell}'${KEYS[b.id]?`,'${KEYS[b.id]}'`:''});</script></body></html>
`;
}

function build(){
 const books=JSON.parse(read('study-notes/books.json')),pages=JSON.parse(read('study-notes/pages.json')),out={},totals=[];
 for(const b of books){
  const chapters=parse(read('study-notes/source',b.id+'.txt'),b.id),p=pages[b.file];
  if(p.chapters.length!==chapters.length)throw Error(b.id+': pages do not match its chapters');
  let topics=0,points=0;
  chapters.forEach((c,i)=>{c.pages=p.chapters[i];if(p.topics[i].length!==c.topics.length)throw Error(b.id+': pages do not match the topics of '+c.title);c.topics.forEach((t,j)=>{t.page=p.topics[i][j];topics++;points+=t.points.length;});});
  const drawn=diagrams(b.id,(title,chapter)=>chapters.flatMap(c=>chapter&&c.title!==chapter?[]:c.topics.filter(t=>t.title===title)));
  for(const {topic,title,says,svg,width,height} of drawn)(topic.pictures??=[]).push({title,says,svg,width,height});
  const unit=b.unit||'chapter',about=topics+' topics in '+chapters.length+' '+unit+'s, '+b.lead+'.';
  const {file,lead,...meta}=b;
  out['study-notes/'+b.id+'.json']=JSON.stringify({...meta,about,pdfOffset:p.pdfOffset||0,topics,points,pictures:drawn.length,chapters})+'\n';
  out[b.id+'.html']=page(b,about);
  totals.push({id:b.id,chapters:chapters.length,topics,points,pictures:drawn.length,about});
 }
 out[COREY+'.html']=corey();
 out['study-notes/shell.html']=shell();
 return {out,totals};
}
module.exports={parse,build,shell,diagrams};
if(require.main===module){
 const {out,totals}=build(),check=process.argv.includes('--check');let stale=0;
 for(const [name,text] of Object.entries(out)){
  if(fs.existsSync(at(name))&&read(name)===text)continue;
  stale++;if(check)console.error('Out of date: '+name);else fs.writeFileSync(at(name),text);
 }
 console.table(totals);
 if(check&&stale)process.exit(1);
}

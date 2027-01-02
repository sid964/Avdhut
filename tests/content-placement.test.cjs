'use strict';
// Every topic says what it is about, every picture sits with a topic of its own section,
// and nothing points to a place that does not exist.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const joined=(dir,n)=>Array.from({length:n},(_,i)=>read(dir+'/part-'+String(i).padStart(2,'0')+'.txt')).join('');
const embedded=html=>{const row=html.split('\n').find(l=>l.startsWith('const psychdeskBookData = '));return JSON.parse(row.slice(row.indexOf('{'),row.lastIndexOf('}')+1));};
// The seven note books keep each picture inside its topic.
const noteBook=id=>({studyParts:JSON.parse(read('study-notes/'+id+'.json')).chapters.map(c=>({id:id+' / '+c.title,classroomNotes:c.topics}))});
const notes=JSON.parse(read('study-notes/books.json'));
const books={
 psychopathology:embedded(joined('psychopathology-assets',23)),
 biological:embedded(joined('biological-psychology-assets/by-chapter-20270101',15)),
 dsm:JSON.parse(joined('dsm5-assets',14).match(/<script id="book-data" type="application\/json">([\s\S]*?)<\/script>/)[1]),
 corey:embedded(read('counseling-psychotherapy-corey-9e.html')),
 ...Object.fromEntries((notes.books||notes).map(b=>[b.id,noteBook(b.id)]))
};
const BARE=/^(clinical (description|features|picture)|statistics|causes?|treatments?|management|prevention|diagnosis|features|forms|risks?( factors)?|specifiers|severity|history|investigations|indications|approach|development|comorbidity|prevalence|differential diagnosis|diagnostic features|(genetic|biological|psychological|social|cultural|environmental) (influences|dimensions|factors)|medications|types of research|conclusions?|comments)$/i;

for(const [name,book] of Object.entries(books))test(name+': topics are named for their subject and pictures sit with them',()=>{
 assert.ok(book.studyParts.length);
 const seen=new Map();
 for(const part of book.studyParts){
  const here=new Set((part.classroomNotes||[]).map(n=>n.headingId||n.id));
  for(const f of part.classroomFigures||[])if(f.headingId)assert.ok(here.has(f.headingId),part.id+': picture without its topic: '+f.title);
  for(const n of part.classroomNotes||[]){
   assert.doesNotMatch(n.title,BARE,part.id);
   assert.doesNotMatch(n.title,/ {2}|…$/,part.id);
   seen.set(n.title,[...(seen.get(n.title)||[]),part.id]);
  }
 }
 // DSM-5 lists antisocial personality disorder in two chapters on purpose.
 assert.deepEqual([...seen].filter(([t,at])=>at.length>1&&t!=='Antisocial Personality Disorder'),[]);
});

test('topics keep the order of the printed page',()=>{
 for(const name of ['psychopathology','biological'])for(const part of books[name].studyParts){
  const pages=part.classroomNotes.map(n=>n.printedPage);
  assert.deepEqual(pages,[...pages].sort((a,b)=>a-b),part.id);
 }
});

test('highlights of a moved Psychopathology topic have somewhere to go',()=>{
 const {moved,studyParts}=books.psychopathology,parts=new Map(studyParts.map(p=>[p.id,p]));
 const text=p=>p.classroomNotes.flatMap(n=>[n.paragraphIndex,n.followUpParagraphIndex,...n.bullets.map(b=>b.paragraphIndex)]).filter(i=>i!=null);
 assert.ok(Object.keys(moved).length>=24);
 for(const [from,[id,index]] of Object.entries(moved)){
  assert.ok(text(parts.get(id)).includes(index),from);
  const at=from.lastIndexOf(':');assert.ok(!text(parts.get(from.slice(0,at))).includes(+from.slice(at+1)),from+' is still in use');
 }
 for(const p of studyParts){const used=text(p);assert.equal(new Set(used).size,used.length,p.id+' uses a paragraph number twice');}
});

test('the Biological Psychology index uses the names in the book',()=>{
 const window={};vm.runInNewContext(read('bio-book-index.js'),{window});
 assert.deepEqual(Array.from(window.PsychDeskBiologicalIndex,x=>x.term),books.biological.studyParts.flatMap(p=>p.classroomNotes.map(n=>n.title)));
});

test('Concept Lab teaches the same topics as the books',()=>{
 for(const [id,name] of [['psychopathology-9e','psychopathology'],['biological-psychology-14e','biological'],['dsm5-2013','dsm'],['counseling-psychotherapy-corey-9e','corey']])
  assert.deepEqual(JSON.parse(read('concepts/'+id+'.json')).concepts.map(c=>c.t),books[name].studyParts.flatMap(p=>(p.classroomNotes||[]).map(n=>n.title)),id);
});

test('dictionary terms are in a category the site offers and link to real terms',()=>{
 const window={},box=vm.createContext({window});for(const f of ['psychology-data.js','psychology-expanded-data.js'])vm.runInContext(read(f),box);
 const terms=window.PSYCHDESK_PSYCHOLOGY_REFERENCE.definitions,ids=new Set(terms.map(t=>t.id));
 const offered=eval(read('psychology-knowledge.js').match(/const categories=(\[.*?\]);/)[1]),importable=eval(read('psychology-imports.js').match(/const CATEGORIES=(\[.*?\]);/)[1]);
 for(const t of terms){assert.ok(offered.includes(t.category),t.term);assert.ok(importable.includes(t.category),t.term);for(const r of t.related)assert.ok(ids.has(r),t.id+' → '+r);}
});

test('every Biological Psychology topic opens with whole sentences in our own words',()=>{
 for(const p of books.biological.studyParts){
  const copied=new Set((p.facts||[]).map(f=>f.text));
  for(const n of p.classroomNotes){
   assert.ok(!copied.has(n.explanation),p.id+' opens with a copied sentence: '+n.title);
   for(const text of [n.explanation,n.followUpExplanation,...n.bullets.map(b=>b.explanation)])if(text)assert.match(text.trim(),/^[^a-z(,;][\s\S]*[.?!:)”"'’\]]$/,p.id+': '+n.title);
  }
  for(const f of p.classroomFigures||[])assert.ok(f.width>0&&f.height>0&&f.alt,p.id+': '+f.title);
 }
});

// The notes of chapters 2 to 11 and 13 were once cut out of a two-column page by program: sentences began or
// ended in the middle, and the halves of two columns stood together. They are written by hand now.
test('biological: notes are whole sentences, and highlights find the text that is shown',()=>{
 const whole=t=>/^[^a-z\s]/.test(t)&&/[.?!)”"']$/.test(t);let topics=0;
 for(const part of books.biological.studyParts){
  const places=new Set();
  const check=(text,at,id)=>{assert.ok(whole(text),id+': '+text);assert.ok(!places.has(at),id+' shares a place');places.add(at);
   if(at<20000+part.classroomParagraphs.length)assert.equal(part.classroomParagraphs[at-20000],text,id);};
  for(const n of part.classroomNotes){topics++;
   check(n.explanation,n.paragraphIndex,n.headingId);assert.ok(n.bullets.length>1,n.headingId);
   if(n.followUpExplanation)check(n.followUpExplanation,n.followUpParagraphIndex,n.headingId);
   for(const b of n.bullets){check(b.explanation,b.paragraphIndex,n.headingId);assert.doesNotMatch(b.label,/^(Additional explanation|Underlying mechanism|Illustrative example|Research evidence)$/,n.headingId);}
  }
  for(const d of part.deeperStudy||[])for(const x of d.additionalStudyPoints||[])assert.ok(whole(x.text),d.headingId+': '+x.text);
  for(const x of part.chapterSummary||[])assert.ok(/[.?!)”"]$/.test(x.text),part.id+': '+x.text);
 }
 assert.equal(topics,448);
});

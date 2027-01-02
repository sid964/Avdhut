// Index existing headings, stable routes and individual keywords (no copied passages). Run after build-notes.
const fs=require('node:fs'),{expand}=require('../study-notes/open.js');
process.chdir(require('node:path').join(__dirname,'..'));
const rows=[],terms=[];
const stop=new Set('about above after again also among and are because been before being below between both but can could did does doing each for from had has have having here how into its may more most not of off one only other our out over own same she should since some such than that the their them then there these they this those through too under until upon use used very was were what when where which while who will with would you your'.split(' '));
function tokens(text){return String(text||'').normalize('NFKD').toLowerCase().match(/[a-z][a-z0-9-]{2,}/g)?.filter(t=>!stop.has(t)&&t.length<45)||[];}
function add(id,part,note){
 const title=note?.title||part.title;
 const fields=note?[note.explanation,note.takeaway,...(note.bullets||[]).flatMap(b=>[b.label,b.explanation,b.text]),...(note.revise||[]).flatMap(b=>typeof b==='string'?[b]:[b.label,b.text]),note.recall?.question,note.recall?.answer]:[];
 rows.push([id,part.id,note?.headingId||'',title]);
 terms.push([...new Set(tokens(fields.filter(v=>typeof v==='string').join(' ')))].sort());
}
function index(id,book){
 for(const part of book.studyParts){
  const notes=part.classroomNotes||[];
  if(!notes.length)add(id,part);
  for(const t of notes)add(id,part,t);
 }
}
for(const {id} of require('../study-notes/books.json'))index(id,expand(require('../study-notes/'+id+'.json')));
for(const [id,dir] of Object.entries({
 'biological-psychology-14e':'biological-psychology-assets/by-chapter-20270101',
 'psychopathology-9e':'psychopathology-assets','dsm5-2013':'dsm5-assets',
 'singh-research-methods':'','counseling-psychotherapy-corey-9e':''
})){
 const read=f=>fs.readFileSync(f,'utf8');
 const html=dir?fs.readdirSync(dir).filter(f=>/^part-\d+.txt$/.test(f)).sort().map(f=>read(dir+'/'+f)).join(''):read(id+'.html');
 const data=html.split(id==='dsm5-2013'?'id="book-data" type="application/json">':'const psychdeskBookData = ')[1];
 index(id,JSON.parse(data.slice(0,data.indexOf('</script>')).split(/;\s*const COVER_ART/)[0].trim().replace(/;$/,'')));
}
// The key notes last: a chapter's first row stays the one it was.
const keys=require('./build-key-notes.cjs');
for(const id of keys.books)for(const t of keys.places(id)){rows.push([id,t.part,t.id,t.title]);terms.push([...new Set(tokens(t.words))].sort());}
// A vocabulary with posting lists is smaller than repeating the keywords for every topic.
const postings=new Map();
terms.forEach((words,i)=>words.forEach(word=>{if(!postings.has(word))postings.set(word,[]);postings.get(word).push(i);}));
require('./write.cjs')('topic-index.js','window.PsychDeskTopicIndex='+JSON.stringify(rows)+';\nwindow.PsychDeskTopicTerms='+JSON.stringify(Object.fromEntries(postings))+';\n');

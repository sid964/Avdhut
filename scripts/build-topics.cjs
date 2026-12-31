// Index only existing headings and stable route IDs. Run after build-notes.
const fs=require('node:fs'),{expand}=require('../study-notes/open.js');
const rows=[];
function index(id,book){
 for(const part of book.studyParts){
  const notes=part.classroomNotes||[];
  if(!notes.length)rows.push([id,part.id,'',part.title]);
  for(const t of notes)rows.push([id,part.id,t.headingId,t.title||part.title]);
 }
}
for(const {id} of require('../study-notes/books.json'))index(id,expand(require('../study-notes/'+id+'.json')));
for(const [id,dir] of Object.entries({
 'biological-psychology-14e':'biological-psychology-assets/comprehensive-20261122',
 'psychopathology-9e':'psychopathology-assets','dsm5-2013':'dsm5-assets',
 'singh-research-methods':'','counseling-psychotherapy-corey-9e':''
})){
 const read=f=>fs.readFileSync(f,'utf8');
 const html=dir?fs.readdirSync(dir).filter(f=>/^part-\d+.txt$/.test(f)).sort().map(f=>read(dir+'/'+f)).join(''):read(id+'.html');
 const data=html.split(id==='dsm5-2013'?'id="book-data" type="application/json">':'const psychdeskBookData = ')[1];
 index(id,JSON.parse(data.slice(0,data.indexOf('</script>')).split(/;\s*const COVER_ART/)[0].trim().replace(/;$/,'')));
}
fs.writeFileSync('topic-index.js','window.PsychDeskTopicIndex='+JSON.stringify(rows)+';\n');

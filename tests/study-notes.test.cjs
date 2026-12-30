const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..'),src=p=>fs.readFileSync(path.join(root,p),'utf8');
const {expand,join}=require('../study-notes/open.js');
const books=JSON.parse(src('study-notes/books.json'));
const window={};vm.runInNewContext(src('textbooks-data.js'),{window});
const shelf=JSON.parse(JSON.stringify(window.PsychDeskTextbooks));

test('built notes match their plain-text source',()=>{
 execFileSync('node',[path.join(root,'scripts/build-notes.cjs'),'--check'],{cwd:root});
});
test('each book of notes joins the shared reader and keeps unique topics, pages and questions',()=>{
 for(const {id} of books){
  const short=JSON.parse(src('study-notes/'+id+'.json')),book=expand(short),ids=new Set();let topics=0;
  assert.equal(book.chapters.length,book.studyParts.length,id);
  for(const [i,part] of book.studyParts.entries()){
   const chapter=book.chapters[i];assert.ok(part.printedStart<=part.printedEnd,id+' '+part.title);
   if(i)assert.ok(part.printedStart>=book.studyParts[i-1].printedStart);
   for(const n of part.classroomNotes){
    assert.ok(!ids.has(n.headingId),n.headingId);ids.add(n.headingId);topics++;
    assert.ok(n.printedPage>=chapter.printedStart&&n.printedPage<=chapter.printedEnd,n.headingId+' page');
    assert.ok(n.bullets.length>1&&/[?.]$/.test(n.recall.question)&&n.recall.answer,n.headingId);
    assert.equal(part.classroomParagraphs[n.paragraphIndex-20000],n.explanation);
    for(const b of n.bullets)assert.equal(part.classroomParagraphs[b.paragraphIndex-20000],b.explanation);
   }
  }
  assert.equal(topics,short.topics);
  const page=join(src('study-notes/shell.html'),short);
  assert.doesNotMatch(page,/\{\{|\/\*BOOK\*\/|Corey, |Gerald/);
  for(const m of page.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi))if(m[1].trim())new vm.Script(m[1]);
  assert.ok(src('book-reader.js').includes(short.about),id+' count on the shelf');
  assert.ok(src('shelf-3d.js').includes('"id": "'+id+'"'));
  assert.ok(src('companion-workspace.js').includes("'"+id+"'"));
  for(const file of [id+'.html','study-notes/'+id+'.json','book-covers/'+id+'.webp']){assert.ok(fs.existsSync(path.join(root,file)));assert.ok(src('sw.js').includes("'./"+file+"'"),file);}
 }
});
test('every line of the diagram files is drawn beside its topic and stays on its page',()=>{
 const corey='counseling-psychotherapy-corey-9e',html=src(corey+'.html'),start=html.indexOf('const psychdeskBookData = ')+26;
 const own=JSON.parse(html.slice(start,html.indexOf(';\nconst COVER_ART=',start)));
 for(const id of [...books.map(b=>b.id),corey]){
  const lines=src('study-notes/diagrams/'+id+'.txt').split('\n').filter(l=>l.trim()),parts=id===corey?own.studyParts:expand(JSON.parse(src('study-notes/'+id+'.json'))).studyParts;
  const drawn=parts.flatMap(p=>(p.classroomFigures||[]).filter(f=>id!==corey||f.id.startsWith('drawn-')).map(f=>({...f,topic:p.classroomNotes.find(n=>n.headingId===f.headingId)})));
  assert.equal(drawn.length,lines.length,id);assert.ok(drawn.length>=35,id);assert.equal(new Set(drawn.map(f=>f.id)).size,drawn.length);
  for(const f of drawn){
   assert.ok(f.topic&&f.title&&f.alt.length>=f.title.length,id+' '+f.title);assert.equal(f.printedPage,f.topic.printedPage);
   const svg=f.image.includes(';base64,')?Buffer.from(f.image.split(',')[1],'base64').toString():decodeURIComponent(f.image.slice(f.image.indexOf(',')+1));
   assert.match(svg,/^<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"[\s\S]*<\/svg>$/);assert.doesNotMatch(svg,/NaN|undefined|<script|href=/);
   for(const m of svg.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)"/g))assert.ok(+m[1]>=0&&+m[1]<=f.width&&+m[2]<=f.height+80,id+' '+f.title);
   assert.ok(f.height>=90&&f.height<=700,f.title+' '+f.height);
  }
 }
});
test('the chapter list covers all twelve books and links to notes that exist',()=>{
 assert.equal(shelf.length,12);
 const html={'counseling-psychotherapy-corey-9e':1,'singh-research-methods':1,'dsm5-2013':0};
 for(const b of shelf){
  assert.ok(fs.existsSync(path.join(root,b.id+'.html')));
  for(const f of Object.values(b.files)){
   assert.match(f.sha,/^[0-9a-f]{64}$/);assert.equal(f.starts.length,b.chapters.length,b.id);
   f.starts.forEach((s,i)=>assert.ok(s>(i?f.starts[i-1]:0)&&s<=f.end,b.id+' '+i));
  }
  b.chapters.forEach(([title,page],i)=>{assert.ok(title&&page>=(i?b.chapters[i-1][1]:1),b.id+' '+title);});
  if(books.some(x=>x.id===b.id)){const parts=new Set(expand(JSON.parse(src('study-notes/'+b.id+'.json'))).studyParts.map(p=>p.id));for(const c of b.chapters)if(c[2])assert.ok(parts.has(c[2]),c[2]);}
  else if(html[b.id])for(const c of b.chapters)assert.ok(src(b.id+'.html').includes('"'+c[2]+'"'),c[2]);
 }
});
test('no book file is published with the site',()=>{
 const tracked=execFileSync('git',['ls-files'],{cwd:root,encoding:'utf8'}).split('\n');
 const sizes=new Set(shelf.flatMap(b=>Object.values(b.files).map(f=>f.size)));
 for(const f of tracked)if(/\.(md|pdf|zip|txt)$/i.test(f)&&fs.existsSync(path.join(root,f)))assert.ok(!sizes.has(fs.statSync(path.join(root,f)).size),f);
 assert.doesNotMatch(src('textbooks.js'),/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
});

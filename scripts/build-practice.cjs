'use strict';
// Only recall questions already present in our notes. No generated questions.
const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const topics=read('study-notes/search-index.json'),rows=[];
for(const b of read('concepts/index.json').slice(0,5)){
 const d=read('concepts/'+b.id+'.json');
 for(const c of d.concepts)for(const [q,a] of c.r||[])if(q&&a)rows.push({book:b.id,chapter:d.chapters[c.c],part:c.p,key:c.k,q,a});
}
for(const file of fs.readdirSync(path.join(root,'study-notes')).filter(x=>x.endsWith('.json')&&!['books.json','pages.json','search-index.json','practice-index.json','practice-sources.json'].includes(x))){
 const b=read('study-notes/'+file),matches=topics.filter(x=>x[0]===b.id);let i=0;
 for(const chapter of b.chapters)for(const t of chapter.topics){const [,part,key]=matches[i++];if(t.ask?.[0]&&t.ask[1])rows.push({book:b.id,chapter:chapter.title,part,key,q:t.ask[0],a:t.ask[1]});}
}
fs.writeFileSync(path.join(root,'study-notes/practice-index.json'),JSON.stringify(rows));
console.log(rows.length+' existing questions');
// The older three readers store their own recall questions in their reader data.
// Publish pointers only, not another copy of the questions or surrounding text.
const refs=[];
for(const [book,dir,marker] of [
 ['biological-psychology-14e','biological-psychology-assets/comprehensive-20261122','const psychdeskBookData'],
 ['psychopathology-9e','psychopathology-assets','const psychdeskBookData'],
 ['dsm5-2013','dsm5-assets','<script id="book-data"']
]){
 const parts=fs.readdirSync(path.join(root,dir)).filter(f=>/^part-\d+\.txt$/.test(f)).sort();
 const text=parts.map(f=>fs.readFileSync(path.join(root,dir,f),'utf8')),whole=text.join('');
 const start=whole.indexOf('{',whole.indexOf(marker)),end=whole.indexOf(book==='dsm5-2013'?'</script>':';\n',start);
 const data=JSON.parse(whole.slice(start,end)),chapters=new Map(data.chapters.map(c=>[c.id,c.title])),groups=[];
 for(const p of data.studyParts){
  const questions=p.selfCheck||p.recall||[];if(!questions.length)continue;
  const raw=JSON.stringify(questions),at=whole.indexOf(raw,start);if(at<0)throw Error('Missing question array '+p.id);
  groups.push({chapter:chapters.get(p.chapterId)||p.title,part:p.id,at,length:raw.length,count:questions.filter(q=>q.question&&q.answer).length});
 }
 refs.push({book,dir,parts,sizes:text.map(t=>t.length),groups});
}
fs.writeFileSync(path.join(root,'study-notes/practice-sources.json'),JSON.stringify(refs));
console.log(refs.map(b=>[b.book,b.groups.reduce((n,g)=>n+g.count,0)]));

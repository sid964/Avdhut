'use strict';
// Only recall questions already present in our notes. No generated questions.
const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const topics=read('study-notes/search-index.json'),rows=[];
for(const b of read('concepts/index.json').slice(0,5)){
 const d=read('concepts/'+b.id+'.json');
 for(const c of d.concepts)for(const [q,a] of c.r||[])if(q&&a)rows.push({book:b.id,chapter:d.chapters[c.c],part:c.p,key:c.k,q,a});
}
for(const file of fs.readdirSync(path.join(root,'study-notes')).filter(x=>x.endsWith('.json')&&!['books.json','pages.json','search-index.json','practice-index.json'].includes(x))){
 const b=read('study-notes/'+file),matches=topics.filter(x=>x[0]===b.id);let i=0;
 for(const chapter of b.chapters)for(const t of chapter.topics){const [,part,key]=matches[i++];if(t.ask?.[0]&&t.ask[1])rows.push({book:b.id,chapter:chapter.title,part,key,q:t.ask[0],a:t.ask[1]});}
}
fs.writeFileSync(path.join(root,'study-notes/practice-index.json'),JSON.stringify(rows));
console.log(rows.length+' existing questions');

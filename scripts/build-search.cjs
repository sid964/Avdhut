// Topic-only index from our study notes; no user data or textbook files.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const slug=s=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);
const rows=[];
for(const b of read('concepts/index.json').slice(0,5)){
 const data=read('concepts/'+b.id+'.json');
 data.concepts.forEach(c=>rows.push([b.id,c.p,c.k,c.t,data.chapters[c.c]]));
}
for(const file of fs.readdirSync(path.join(root,'study-notes')).filter(x=>x.endsWith('.json')&&!['books.json','pages.json','search-index.json','practice-index.json','practice-sources.json'].includes(x))){
 const b=read('study-notes/'+file),used=new Set();
 b.chapters.forEach((c,i)=>{const id=b.id+'-ch'+String(i+1).padStart(2,'0');c.topics.forEach(t=>{let key=id+'-'+slug(t.title);while(used.has(key))key+='-2';used.add(key);rows.push([b.id,id+'-m01',key,t.title,c.title])})});
}
fs.writeFileSync(path.join(root,'study-notes/search-index.json'),JSON.stringify(rows));
console.log(rows.length+' book topics');

'use strict';
// Convert one reviewed newer book. Keep the original study diagrams in one
// place (study-notes/*.json); the lab loads their SVGs only when that book opens.
const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const write=(p,v)=>fs.writeFileSync(path.join(root,p),JSON.stringify(v));
function add(id){
 const b=read('study-notes/'+id+'.json');
 const rows=read('study-notes/search-index.json').filter(r=>r[0]===id);
 let at=0;const concepts=b.chapters.flatMap((c,ci)=>c.topics.map((t,ti)=>{
  const [,part,key,title]=rows[at++];if(title!==t.title)throw Error('Search index out of date: '+t.title);
  const entry={k:key,t:title,c:ci,p:part,n:t.page,e:t.text,b:t.points,r:[t.ask],notesPicture:{chapter:ci,topic:ti}};
  if(!entry.e||!entry.b.length||!entry.r[0]?.[1])throw Error('Incomplete note '+title);
  return entry;
 }));
 const book={chapters:b.chapters.map(c=>c.title),concepts,notesBook:id};
 write('concepts/'+id+'.json',book);
 const index=read('concepts/index.json'),row={id,name:b.title,by:b.by,chapters:book.chapters,concepts:concepts.map(c=>[c.t,c.c])};
 const old=index.findIndex(x=>x.id===id);if(old<0)index.push(row);else index[old]=row;
 write('concepts/index.json',index);
 console.log(id,concepts.length,'concepts',b.chapters.flatMap(c=>c.topics).reduce((n,t)=>n+(t.pictures||[]).length,0),'original diagrams');
}
module.exports={add};

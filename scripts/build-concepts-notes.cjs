'use strict';
// Build one newer book without changing any of the existing concept indices.
// Curated expansion manifests contain references to our own notes and newly
// authored explanations of source-checked terms; never a textbook extract.
const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');
const {draw,words:diagramWords}=require('./draw-diagram.cjs');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const put=require('./write.cjs'),write=(p,v)=>put(p,JSON.stringify(v));
const slug=t=>t.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
function termForm(t){return slug(t.replace(/behaviour/gi,'behavior').replace(/isation/gi,'ization').replace(/colour/gi,'color').replace(/’s/g,"'s"));}
function add(id){
 const b=read('study-notes/'+id+'.json');
 const rows=read('study-notes/search-index.json').filter(r=>r[0]===id);
 let at=0;const bases=b.chapters.map((c,ci)=>c.topics.map((t,ti)=>{
  const [,part,key,title]=rows[at++];if(title!==t.title)throw Error('Search index out of date: '+t.title);
  const entry={k:key,t:title,c:ci,p:part,n:t.page,e:t.text,b:t.points,r:[t.ask],notesPicture:{chapter:ci,topic:ti}};
  if(!entry.e||!entry.b.length||!entry.r[0]?.[1])throw Error('Incomplete note '+title);
  return entry;
 }));
 const concepts=bases.flat(),seen=new Set(concepts.map(c=>termForm(c.t)));
 const manifest='scripts/concept-expansions/'+id+'.json';
 if(fs.existsSync(path.join(root,manifest))){
  const m=read(manifest);
  const addOne=(ci,ti,title,explanation,origin,diagram)=>{
   const base=bases[ci]?.[ti],topic=b.chapters[ci]?.topics[ti];if(!base||!title||!explanation)throw Error('Invalid expansion: '+title);
   const key=termForm(title);if(seen.has(key))throw Error('Repeated concept: '+title);seen.add(key);
   const c={k:'exp-'+key,t:title,c:ci,p:base.p,e:explanation,b:[],topicId:base.k,sourceTopic:base.t,sourceType:origin};
   if(origin==='notes-point')c.n=base.n;
   c.reference=m.edition;
   // Only attach a drawing if the term itself is identified in the original
   // illustration. A general parent illustration is not a new concept diagram.
   const pictureIndexes=(topic.pictures||[]).map((p,i)=>[termForm(p.title+' '+(p.says||'')),i]).filter(([s])=>('-'+s+'-').includes('-'+key+'-')).map(([,i])=>i);
   if(pictureIndexes.length)c.notesPicture={chapter:ci,topic:ti,indexes:pictureIndexes};
   if(diagram){
    const [kind,body]=diagram,{svg,width,height}=draw(kind,body,title);
    const size=svg.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/);
    c.extraDrawings=[{title,says:diagramWords(kind,body),svg,width:width||Number(size[1]),height:height||Number(size[2])}];
   }
   concepts.push(c);
  };
  for(const [ci,ti,pi,title,label] of m.points){
   const point=b.chapters[ci]?.topics[ti]?.points[pi];if(!point||point[0]!==label)throw Error('Source point changed: '+title);
   addOne(ci,ti,title,point[1],'notes-point');
  }
  for(const [ci,ti,title,explanation,diagram,sourceTerm] of m.additional){if(!sourceTerm)throw Error('Missing source search term: '+title);addOne(ci,ti,title,explanation,'source-reviewed',diagram);}
 }
 const book={chapters:b.chapters.map(c=>c.title),concepts,notesBook:id};
 write('concepts/'+id+'.json',book);
 const index=read('concepts/index.json'),row={id,name:b.title,by:b.by,chapters:book.chapters,concepts:concepts.map(c=>[c.t,c.c])};
 const old=index.findIndex(x=>x.id===id);if(old<0)index.push(row);else index[old]=row;
 write('concepts/index.json',index);
 console.log(id,concepts.length,'concepts ('+at+' original topics, '+(concepts.length-at)+' expansions)',concepts.filter(c=>c.notesPicture||c.extraDrawings).length,'with illustrations');
}
module.exports={add};
// On its own: every book of short notes. With --check: is anything out of date?
if(require.main===module)for(const {id} of read('study-notes/books.json'))add(id);

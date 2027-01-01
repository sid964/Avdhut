const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const index=require('../concepts/index.json'),rows=require('../study-notes/search-index.json');
for(const b of index.slice(5))test(b.id+' preserves original notes and validates expanded concepts',()=>{
 const lab=require('../concepts/'+b.id+'.json'),source=require('../study-notes/'+b.id+'.json');
 assert.equal(b.concepts.length,lab.concepts.length);assert(lab.concepts.length>=source.topics);
 const base=lab.concepts.slice(0,source.topics),ids=new Set(),titles=new Set();
 for(const c of base){let p=c.notesPicture,t=source.chapters[p.chapter].topics[p.topic];assert.equal(c.t,t.title);assert.equal(c.e,t.text);assert.deepEqual(c.b,t.points);assert.deepEqual(c.r,[t.ask]);assert(!ids.has(c.k));ids.add(c.k);titles.add(c.t.toLowerCase());assert(!c.g);for(const pic of t.pictures||[])assert(pic.svg.startsWith('<svg'))}
 for(const c of lab.concepts.slice(source.topics)){
  assert(c.k.startsWith('exp-')&&!ids.has(c.k));ids.add(c.k);
  assert(!titles.has(c.t.toLowerCase()));titles.add(c.t.toLowerCase());
  assert(c.e.trim().length>15);
  const parent=base.find(p=>p.k===c.topicId);assert(parent&&parent.c===c.c&&parent.p===c.p&&parent.t===c.sourceTopic);
  assert(rows.some(r=>r[0]===b.id&&r[1]===c.p&&r[2]===c.topicId));
  assert(!c.r&&!c.g);assert.deepEqual(c.b,[]);
  if(c.sourceType==='notes-point')assert(parent.b.some(p=>p[1]===c.e));
  else{assert.equal(c.sourceType,'source-reviewed');assert(c.reference&&!c.n)}
  if(c.notesPicture){const p=c.notesPicture,t=source.chapters[p.chapter].topics[p.topic];assert(p.indexes.length&&p.indexes.every(i=>t.pictures[i]?.svg.startsWith('<svg')))}
  for(const p of c.extraDrawings||[]){assert(p.svg.startsWith('<svg')&&p.says&&p.width>0&&p.height>0);}
 }
 assert.deepEqual(b.concepts,lab.concepts.map(c=>[c.t,c.c]));
});

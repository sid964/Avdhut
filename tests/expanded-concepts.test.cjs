const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const index=require('../concepts/index.json');
for(const b of index.slice(5))test(b.id+' only uses existing original study notes',()=>{
 const lab=require('../concepts/'+b.id+'.json'),source=require('../study-notes/'+b.id+'.json');
 assert.equal(lab.concepts.length,source.topics);assert.equal(b.concepts.length,source.topics);
 const ids=new Set();for(const c of lab.concepts){let p=c.notesPicture,t=source.chapters[p.chapter].topics[p.topic];assert.equal(c.t,t.title);assert.equal(c.e,t.text);assert.deepEqual(c.b,t.points);assert.deepEqual(c.r,[t.ask]);assert(!ids.has(c.k));ids.add(c.k);assert(!c.g);for(const pic of t.pictures||[])assert(pic.svg.startsWith('<svg'))}
});

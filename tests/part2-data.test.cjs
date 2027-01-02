'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const rows=require('../study-notes/search-index.json'),concepts=require('../concepts/index.json'),questions=require('../study-notes/practice-index.json');
test('global book search covers all twelve books with exact matching IDs',()=>{
 assert.equal(new Set(rows.map(r=>r[0])).size,12);
 const bookTopics=new Set(rows.map(r=>r[0]+'|'+r[2]));
 for(const b of concepts){const lab=require('../concepts/'+b.id+'.json');for(const c of lab.concepts)assert(bookTopics.has(b.id+'|'+(c.topicId||c.k)),c.k);}
 assert.equal(rows.length,concepts.reduce((n,b)=>n+require('../concepts/'+b.id+'.json').concepts.filter(c=>!c.topicId).length,0));
 const ids=new Set();for(const [book,part,key,title,chapter] of rows){assert(book&&part&&key&&title&&chapter);assert(!ids.has(book+'|'+key));ids.add(book+'|'+key)}
});
test('practice questions and answers are all present in the original notes',()=>{
 const source=new Map();for(const b of concepts){
  const data=require('../concepts/'+b.id+'.json');
  for(const c of data.concepts)source.set(b.id+'|'+c.k,c.r||[]);
 }
 for(const q of questions)assert(source.get(q.book+'|'+q.key)?.some(([question,answer])=>question===q.q&&answer===q.a),q.key);
 assert.equal(new Set(questions.map(q=>q.book)).size,9);
});
test('every syllabus link points at an actual topic, and visibility is opt-in',()=>{
 const context={window:{}};vm.runInNewContext(fs.readFileSync('syllabus-links.js','utf8'),context);
 const keys=new Set(rows.map(r=>JSON.stringify(r.slice(0,4))));
 for(const records of Object.values(context.window.PsychDeskSyllabusLinks))for(const r of records)assert(keys.has(JSON.stringify(r)),r[3]);
 assert.match(fs.readFileSync('index.html','utf8'),/data-tab="syllabus" data-syllabus-nav hidden/);
});
test('lazy groups request scripts once, in dependency order',async()=>{
 const requested=[],window={},document={createElement:()=>({remove(){}}),head:{append:s=>{if(!s.src)return;requested.push(s.src);queueMicrotask(s.onload)}}};
 vm.runInNewContext(fs.readFileSync('feature-loader.js','utf8'),{window,document});
 const api=window.PsychDeskFeatures;assert(api.needed('dictionary'));assert.equal(requested.length,0);
 await Promise.all([api.load('dictionary'),api.load('search'),api.load('timeline')]);
 assert.equal(requested.length,7);assert.match(requested[0],/^psychology-data/);assert.match(requested[4],/^psychology-online/);assert.match(requested[5],/^concept-search/);assert.match(requested[6],/^site-search/);assert(!api.needed('timeline'));
 assert(api.needed('concepts'));await api.load('concepts');assert.match(requested.at(-1),/^concepts.js/);
});
test('all generated offline manifest paths exist',()=>{
 const context={self:{}};vm.runInNewContext(fs.readFileSync('offline-assets.js','utf8'),context);
 for(const p of context.self.PsychDeskOfflineAssets)assert(fs.existsSync(p),p);
});

test('the remaining three books reuse existing recall arrays by reference, not copied questions',()=>{
 const refs=require('../study-notes/practice-sources.json');
 assert.equal(new Set([...questions.map(q=>q.book),...refs.map(b=>b.book)]).size,12);
 let count=0;for(const b of refs){const parts=b.parts.map(f=>fs.readFileSync(b.dir+'/'+f,'utf8'));assert.deepEqual(parts.map(p=>p.length),b.sizes);const text=parts.join('');
  for(const g of b.groups){assert(!('q' in g)&&!('a' in g));const list=JSON.parse(text.slice(g.at,g.at+g.length));assert.equal(list.filter(x=>x.question&&x.answer).length,g.count);count+=g.count;}
 }
 assert.equal(count,1655);
});

'use strict';
// The key notes of six books (key-notes/<book>.txt): every part exists in its book, and a mistake is named.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {parse,books,places,read}=require('../scripts/build-key-notes.cjs');
const root=path.join(__dirname,'..'),file=f=>fs.readFileSync(path.join(root,f),'utf8');
const index=(()=>{const window={};vm.runInNewContext(file('topic-index.js'),{window});return window.PsychDeskTopicIndex;})();

test('every part of the key notes is a chapter of its book, and the full notes are still there',()=>{
 assert.equal(books.length,6);
 for(const book of books){
  const known=new Set(index.filter(r=>r[0]===book&&!r[2].startsWith('key-')).map(r=>r[1])),parts=Object.keys(read(book));
  assert.ok(parts.length>10,book);for(const part of parts)assert.ok(known.has(part),book+' has no part '+part);
 }
});
test('the book loads exactly this text, with one id for each topic',()=>{
 for(const book of books){
  const window={};vm.runInNewContext(file('key-notes/'+book+'.js'),{window});const made=window.PsychDeskKeyNotes,source=read(book);
  for(const [part,topics] of Object.entries(source)){
   const ids=made.outline(part).flatMap(t=>[t.id,...t.parts.map(p=>p.id)]);assert.equal(new Set(ids).size,ids.length,part);
   const first=topics[0].g[0][1][0][0];assert.equal(made.text(part,30000),first.replace(/\*/g,''));assert.equal(made.text(part,20000),undefined);
  }
  const own=Object.keys(source)[0];assert.equal(made.topics(own).map(t=>t.title).join(),'Key points');assert.equal(made.topics('no-such-part').length,0);
 }
});
test('Search and Look up lead to the key notes',()=>{
 const titles=JSON.parse(file('key-notes/topics.json')),known=new Set(index.map(r=>r.slice(0,3).join('/')));
 for(const book of books.filter(b=>b!=='dsm5-2013')){const all=places(book);assert.ok(all.length);for(const t of all)assert.ok(known.has([book,t.part,t.id].join('/')));}
 for(const row of titles){assert.equal(row.length,5);assert.ok(known.has(row.slice(0,3).join('/')));}
});
test('a mistake in the text stops the build and names the line',()=>{
 const good='= a\n@ T | 1 | 2–3\n# H\n- A. one *two* | 4R\n- three |\n';
 assert.deepEqual(parse(good,'x'),{a:[{t:'T',s:'1',p:'2–3',g:[['H',[['A. one *two*','4',1],['three','']]]]}]});
 for(const [bad,why] of [['- lost | 1',/line 1: a point/],['= a\n@ T | 1',/line 2: a topic/],['= a\n@ T | 1 | 2\n# H\n- one',/line 4: a point/],['= a\n@ T | 1 | 2\n# H\n- o*ne | 3',/line 4: a \* has/],['plain',/line 1: starts/],[good+good,/line 6: this part comes twice/],['= a\n@ T | 1 | 2\n# H\n',/empty/]])assert.throws(()=>parse(bad,'x'),why);
});

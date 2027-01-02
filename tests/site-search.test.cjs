'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),{parts,words}=JSON.parse(read('topic-parts.json')),{forms}=require('../concept-search.js');
const window={};Function('window',read('topic-index.js'))(window);const rows=window.PsychDeskTopicIndex,terms=window.PsychDeskTopicTerms;
test('topic-parts.json holds every part once, and single words only: no sentence of a book',()=>{
 assert.equal(new Set(parts.map(p=>p[1])).size,parts.length);assert.equal(new Set(parts.map(p=>p[0])).size,12);
 const known=new Set(parts.map(p=>p[0]+' '+p[1]));for(const r of rows)assert.ok(known.has(r[0]+' '+r[1]),r[1]);
 for(const [word,list] of Object.entries(words)){assert.match(word,/^[a-z0-9][a-z0-9-]{2,44}$/);assert.ok(list.every((n,i)=>parts[n]&&(!i||n>list[i-1])),word);}
});
test('a word that a topic of the part already has is not listed a second time',()=>{
 const under=rows.map(r=>r[1]);
 for(const [word,list] of Object.entries(words)){const has=Object.hasOwn(terms,word)?new Set(terms[word].map(i=>under[i])):null;if(has)for(const n of list)assert.ok(!has.has(parts[n][1]),word+' in '+parts[n][1]);}
});
test('an abbreviation has its long form, and any other word only itself',()=>{
 assert.deepEqual(forms('ocd'),['ocd','obsessive compulsive']);assert.deepEqual(forms('memory'),['memory']);assert.deepEqual(forms('constructor'),['constructor']);
});
test('the search is loaded with its page only, works offline and sends no word anywhere',()=>{
 const js=read('site-search.js'),files=read('sw.js');
 assert.doesNotMatch(read('index.html'),/src="site-search\.js/);for(const f of ['site-search.js','topic-parts.json'])assert.ok(files.includes("'./"+f+"'"),f);
 assert.doesNotMatch(js,/https?:|XMLHttpRequest|sendBeacon/);for(const call of js.match(/fetch\([^)]*\)/g))assert.equal(call,'fetch(path)');
 assert.match(read('index.html'),/class="rail-search" data-tab="search"/);
});

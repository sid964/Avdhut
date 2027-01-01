'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {create,normalize}=require('../concept-search.js'),index=require('../concepts/index.json');
const originalNames=['Biological Psychology','Psychopathology','Research Methods','DSM-5','Counseling and Psychotherapy'];
const books=index.map((b,i)=>({name:b.name||originalNames[i],by:b.by||['James W. Kalat','Barlow, Durand & Hofmann','A. K. Singh','American Psychiatric Association','Gerald Corey'][i]}));
const lookup=create(index,books);
test('all twelve books and every concept have stable exact search coordinates',()=>{
 assert.equal(index.length,12);
 assert.equal(lookup.size,index.reduce((n,b)=>n+b.concepts.length,0));
 assert.equal(new Set(lookup.rows.map(r=>r.b+':'+r.n)).size,lookup.size);
 for(const [bi,b] of index.entries()){
  assert.equal(lookup.search('',bi).length,b.concepts.length);
  for(const [n,[title,ci]] of b.concepts.entries()){
   const row=lookup.rows.find(r=>r.b===bi&&r.n===n);
   assert.equal(row.title,title);assert.equal(row.chapter,b.chapters[ci]);
   assert(lookup.search(title,bi).some(r=>r.n===n),title);
  }
 }
});
test('instant search supports exact title, multiple terms, book names, abbreviations and formatting variants',()=>{
 assert.equal(normalize('  Cognitive–Behavioural Thérapy  '),'cognitive behavioral therapy');
 const exact=lookup.search('transference');
 assert(exact.length&&normalize(exact[0].title)==='transference');
 assert(lookup.search('ocd').some(r=>/obsessive.compulsive/i.test(r.title)));
 assert(lookup.search('CBT').some(r=>/cognitive behavio[u]?ral therapy/i.test(r.title)));
 assert(lookup.search('post-traumatic stress').some(r=>/post.?traumatic stress/i.test(r.title)));
 assert(lookup.search('Ciccarelli reinforcement').every(r=>r.b===9));
 assert(lookup.search('Ciccarelli reinforcement').length>0);
 assert(lookup.search('memory').length>24);
 assert(lookup.search('memory',8).every(r=>r.b===8));
 assert.equal(lookup.search('xyzzq9999').length,0);
 assert.equal(lookup.search('').length,0);
 const first=lookup.search('anhedonia');assert.strictEqual(lookup.search('anhedonia'),first);
});
test('search is lazy, offline-cached, has keyboard controls and leaves the catalogue independent',()=>{
 const loader=fs.readFileSync('feature-loader.js','utf8'),sw=fs.readFileSync('sw.js','utf8'),html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('concepts.js','utf8');
 assert.match(loader,/concept-search\.js\?v=1.*concepts\.js\?v=/);
 assert.match(sw,/'\.\/concept-search\.js'/);assert.doesNotMatch(html,/src="concept-search\.js/);
 assert.match(js,/id="clabSearchResults"/);assert.match(js,/aria-live="polite"/);
 assert.match(js,/data-search-book/);assert.match(js,/data-search-more/);
 assert.match(js,/ArrowDown/);assert.match(js,/ArrowUp/);
 assert.match(js,/searchAPI\.create\(v,BOOKS\)/);
 assert.match(js,/all\.slice\(0,state\.shown\)/);
});

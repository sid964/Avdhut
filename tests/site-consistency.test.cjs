'use strict';
// The twelve books are listed in several places a browser or a search engine reads without scripts. They must agree.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=file=>fs.readFileSync(file,'utf8');
const shelf=vm.runInNewContext(read('book-reader.js').match(/const SHELF=(\[[\s\S]*?\n \]);/)[1]),site='https://sid964.github.io/psychdesk/';
const text=value=>value.replaceAll('&amp;','&');
test('the sitemap lists the home page and every book page at its canonical address',()=>{
 const listed=[...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 assert.deepEqual(listed.sort(),[site,...shelf.map(b=>site+b.id+'.html')].sort());
 for(const book of shelf)assert.ok(read(book.id+'.html').includes('<link rel="canonical" href="'+site+book.id+'.html">'),book.id);
});
test('the first paint in index.html shows the same books as the shelf',()=>{
 const html=read('index.html'),first=html.slice(html.indexOf('data-first-paint'),html.indexOf('</main>'));
 const items=[...first.matchAll(/<h3>([^<]+)<\/h3><span>([^<]+)<\/span><a class="desk-book-read" href="#companion\/([^"]+)"/g)].map(m=>[m[3],text(m[1]),text(m[2])]);
 assert.deepEqual(items,Array.from(shelf,b=>[b.id,b.title,b.by]));
});
test('the descriptions agree on twelve books',()=>{
 const manifest=JSON.parse(read('manifest.webmanifest')),meta=read('index.html').match(/<meta name="description" content="([^"]+)"/)[1];
 assert.equal(shelf.length,12);assert.equal(manifest.description,meta);assert.match(meta,/^Twelve /);
});
test('accounts load last and hold nothing up; what they import is kept offline',()=>{
 const html=read('index.html'),scripts=[...html.matchAll(/<script[^>]*src="([^"]+)"[^>]*>/g)];
 assert.match(scripts.at(-1)[0],/type="module" src="firebase-sync\.js\?[^"]+" async/);
 assert.ok(scripts.every(m=>!/^https?:/.test(m[1])),'no other host is needed at startup');
 assert.match(read('firebase-sync.js'),/import '\.\/page-ready\.js'/);assert.ok(read('sw.js').includes("'./page-ready.js'"));
});

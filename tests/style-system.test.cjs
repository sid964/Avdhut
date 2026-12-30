'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..'),read=file=>fs.readFileSync(path.join(root,file),'utf8');
const order=JSON.parse(read('styles.order.json'));

test('the style bundle is up to date and is the only app stylesheet',()=>{
 execFileSync(process.execPath,[path.join(root,'scripts/build-styles.cjs'),'--check'],{cwd:root});
 const sheets=[...read('index.html').matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(sheets.length,1);assert.match(sheets[0],/^app\.css\?v=[0-9a-f]+$/);
});

test('no text is set smaller than 12px',()=>{
 for(const file of [...order,'reader-theme.css']){
  const css=read(file).replace(/\/\*[\s\S]*?\*\//g,'');
  for(const [rule,size] of css.matchAll(/(?:font-size:\s*|font:[^;}]*?\s)(\d*\.?\d+)px/g))
   assert.ok(+size===0||+size>=12,file+': '+rule);
 }
});

test('text uses the five site fonts, all served from this site',()=>{
 const fonts=read('fonts.css');
 for(const name of ['--font-display','--font-ui','--font-read','--font-hand','--font-lab'])assert.ok(fonts.includes(name+':'),name);
 for(const [,url] of fonts.matchAll(/url\(["']?([^)"']+\.woff2)/g))assert.ok(fs.existsSync(path.join(root,url)),url);
 for(const file of order)assert.doesNotMatch(read(file),/fonts\.(?:googleapis|gstatic)\.com|font-family:\s*["']?(?:Georgia|DM Sans|Inter|Arial)/i,file);
});

test('every icon used in the app exists in the icon sprite',()=>{
 const html=read('index.html'),have=new Set([...html.matchAll(/<symbol id="i-([a-z]+)"/g)].map(m=>m[1]));
 for(const [,name] of html.matchAll(/href="#i-([a-z]+)"/g))assert.ok(have.has(name),name);
 for(const file of fs.readdirSync(root).filter(f=>f.endsWith('.js')))for(const [,name] of read(file).matchAll(/pdIcon\('([a-z]+)'\)/g))assert.ok(have.has(name),file+': '+name);
});

test('sharing details and sitemap point to real files',()=>{
 const html=read('index.html'),site='https://sid964.github.io/psychdesk/';
 assert.ok(html.includes('<link rel="canonical" href="'+site+'">'));
 const image=html.match(/property="og:image" content="([^"]+)"/)[1];
 assert.ok(fs.existsSync(path.join(root,image.replace(site,''))),image);
 for(const [,loc] of read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g))assert.ok(fs.existsSync(path.join(root,loc.replace(site,'')||'index.html')),loc);
});

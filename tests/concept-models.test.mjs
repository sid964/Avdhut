/* Every picture belongs to one concept, and every model and its pictures are there and sound. */
import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {readFileSync,readdirSync,existsSync} from 'node:fs';
const root=new URL('../',import.meta.url),icons=createRequire(import.meta.url)('../concept-icons.js');
globalThis.fetch=async url=>{const file=new URL(url.split('?')[0],root);return existsSync(file)?new Response(readFileSync(file)):new Response('',{status:404});};
const {load,parse}=await import('../concept-scene.js'),models=readdirSync(new URL('concepts/models/',root)).filter(f=>f.endsWith('.mesh')).map(f=>f.slice(0,-5));
const scenes=readFileSync(new URL('scripts/concept-models.txt',root),'utf8').trim().split('\n').map(l=>l.split(' | '));
test('every model reads back whole and fits its stage',async()=>{
 assert.equal(icons.names.length,40);
 for(const name of models){
  const m=await load(name),n=m.position.length/3;let far=0,used=0;assert(n>100,name);
  for(let i=0;i<n;i++){const d=Math.hypot(m.position[i*3],m.position[i*3+1],m.position[i*3+2]);assert(Number.isFinite(d),name);far=Math.max(far,d);const l=Math.hypot(m.normal[i*3],m.normal[i*3+1],m.normal[i*3+2])/127;assert(l>.9&&l<1.1,name+' has a normal of length '+l);}
  assert(far>.95&&far<(name==='cell'?1.7:1.01),name+' reaches '+far);
  for(const p of m.parts){const g=p.geometry,c=g.attributes.position.count,index=g.index.array;used+=c;assert.equal(index.length%3,0);assert.equal(index.reduce((a,b)=>Math.max(a,b),0),c-1,name+' '+p.object);}
  assert.equal(used,n,name);}
});
test('every model has its picture and its turning strip',()=>{const files=readdirSync(new URL('concepts/icons/',root)).sort();assert.deepEqual(files,icons.names.flatMap(n=>[n+'-turn.webp',n+'.webp']).concat(models.filter(n=>n!=='cell'&&!icons.names.includes(n)).map(n=>n+'.webp')).sort());});
test('a scene is read as it is written',()=>{
 assert.deepEqual(parse('pill>brain:frontal mask?*3|cat').map(p=>[p.join,p.name,p.part,p.clear,p.count]),[['','pill','',false,1],['>','brain','frontal',false,1],[' ','mask','',true,3],['|','cat','',false,1]]);
});
test('every model is used, and every scene is made of models that exist',()=>{
 const used=new Set([...icons.names,'cell','arrow']);for(const [book,,title,scene,words] of scenes){const list=parse(scene.replace(' vs ','|'));assert(list.length&&list.length<=3,book+' '+title);assert(words&&words.length<90,title);for(const p of list){assert(models.includes(p.name),title+': '+p.name);assert(p.count<6);used.add(p.name);}}
 assert.deepEqual(models.filter(n=>!used.has(n)),[]);
});
test('no picture is used twice in a book, and every picture exists',()=>{
 const read=f=>JSON.parse(readFileSync(new URL('concepts/'+f,root))),index=read('index.json');let shown=0;
 index.slice(0,5).forEach((book,b)=>{
  const chapters=icons.chapters[b];assert.equal(chapters.length,book.chapters.length,book.id);const used=chapters.filter(Boolean);assert.equal(new Set(used).size,used.length,book.id+' repeats a chapter picture');for(const n of used)assert(icons.names.includes(n),n);
  const data=read(book.id+'.json'),seen=new Set(),parts=data.files?.parts.map(f=>readFileSync(new URL(data.files.dir+'/'+f,root),'utf8')),text=parts?.join('');parts?.forEach((t,i)=>assert.equal(t.length,data.files.sizes[i],'part '+i));
  for(const c of data.concepts){
   for(const picture of [...(c.d||[]).map(d=>d.f),...[c.m.split(/[ >|]/).sort().join(' ')]]){assert(!seen.has(picture),c.t+' repeats '+picture);seen.add(picture);}
   for(const d of c.d||[]){assert(existsSync(new URL('concepts/diagrams/'+d.f,root)),d.f);assert(d.w>0&&d.h>0&&d.t,d.f);}
   for(const [number,,at,length] of c.g||[]){const image=text.slice(at,at+length);assert.match(image.slice(0,40),/^data:image\/(webp|png|jpeg);base64,/,number);assert(!/[^\w+/=]/.test(image.slice(image.indexOf(',')+1)),number+' is cut short');}
   assert(c.w,c.t+' has no caption');shown++;}});
 assert.equal(shown,scenes.length,'every concept opens with its own scene');for(const l of icons.labs)assert(icons.names.includes(l),l);
});

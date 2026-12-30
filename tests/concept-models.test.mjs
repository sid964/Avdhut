/* Every concept has a model, and every model and its pictures are there and sound. */
import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {readFileSync,readdirSync,existsSync} from 'node:fs';
const root=new URL('../',import.meta.url),icons=createRequire(import.meta.url)('../concept-icons.js');
globalThis.fetch=async url=>{const file=new URL(url.split('?')[0],root);return existsSync(file)?new Response(readFileSync(file)):new Response('',{status:404});};
const {load}=await import('../concept-scene.js');
test('every model reads back whole and fits its stage',async()=>{
 assert.equal(icons.names.length,40);
 for(const name of [...icons.names,'cell']){
  const m=await load(name),n=m.position.length/3;let far=0,used=0;assert(n>500,name);
  for(let i=0;i<n;i++){const d=Math.hypot(m.position[i*3],m.position[i*3+1],m.position[i*3+2]);assert(Number.isFinite(d),name);far=Math.max(far,d);const l=Math.hypot(m.normal[i*3],m.normal[i*3+1],m.normal[i*3+2])/127;assert(l>.9&&l<1.1,name+' has a normal of length '+l);}
  assert(far>.95&&far<(name==='cell'?1.7:1.01),name+' reaches '+far);
  for(const p of m.parts){const g=p.geometry,c=g.attributes.position.count,index=g.index.array;used+=c;assert.equal(index.length%3,0);assert.equal(index.reduce((a,b)=>Math.max(a,b),0),c-1,name+' '+p.object);}
  assert.equal(used,n,name);}
});
test('every model has its picture and its turning strip',()=>{const files=readdirSync(new URL('concepts/icons/',root)).sort();assert.deepEqual(files,icons.names.flatMap(n=>[n+'-turn.webp',n+'.webp']).sort());});
test('every concept draws a figure that exists',()=>{const index=JSON.parse(readFileSync(new URL('concepts/index.json',root)));let n=0;index.forEach((b,bi)=>b.concepts.forEach(([title,chapter])=>{n++;assert(icons.names.includes(icons.pick(title,chapter,bi)),title);}));assert(n>1900);for(const l of icons.labs)assert(icons.names.includes(l),l);});

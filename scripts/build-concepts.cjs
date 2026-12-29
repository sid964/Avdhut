'use strict';
// Rebuild concepts/*.json from the study companions, so Concept Lab only ever
// teaches what the books' own notes say. Serve the repo on 127.0.0.1:8765 first:
//   node scripts/build-concepts.cjs
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const BOOKS=['biological-psychology-14e','psychopathology-9e','singh-research-methods','dsm5-2013','counseling-psychotherapy-corey-9e'];
(async()=>{
 const out=path.join(__dirname,'..','concepts');fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch(),page=await browser.newPage(),index=[];
 for(const [b,id] of BOOKS.entries()){
  await page.goto('http://127.0.0.1:8765/'+id+'.html');await page.waitForSelector('[data-read]',{state:'attached'});
  const book=await page.evaluate(()=>{
   const chapters=CHAPTERS.map(c=>c.title),at=new Map(CHAPTERS.map((c,i)=>[c.id,i]));
   for(const [i,c] of CHAPTERS.entries())for(const m of c.modules){at.set(m.id,i);at.set(m.readingPartId,i);}
   const concepts=PARTS.flatMap(p=>(p.classroomNotes||[]).map(n=>({k:n.headingId||n.id,t:n.title,c:at.get(p.chapterId)??at.get(p.id)??0,p:p.id,n:n.printedPage??n.sourcePrintedStart??null,
    e:n.explanation,f:n.followUpExplanation||undefined,b:(n.bullets||[]).map(x=>[x.label,x.explanation||x.text]),s:n.takeaway||n.keyTakeaway||undefined,x:n.example||undefined,
    r:[].concat(n.recall||[]).map(q=>[q.question,q.answer]),
    // Original study diagrams travel with the concept. Figures cropped from a textbook stay in the reader.
    d:(p.classroomFigures||[]).filter(f=>f.image.startsWith('data:image/svg+xml;base64,')&&(f.headingId?f.headingId===(n.headingId||n.id):p.classroomNotes.length===1)).map(f=>({t:f.title,a:f.alt,c:f.caption||f.explanation||'',svg:f.image})),
    g:(p.classroomFigures||[]).filter(f=>!f.image.startsWith('data:image/svg')&&f.headingId===(n.headingId||n.id)).map(f=>[f.number,f.title])})));
   return {chapters,concepts};
  });
  let drawn=0;fs.mkdirSync(path.join(out,'diagrams'),{recursive:true});
  for(const c of book.concepts){
   for(const key of ['r','d','g'])if(!c[key].length)delete c[key];
   for(const d of c.d||[]){d.f=['b','p','s','d','c'][b]+(++drawn)+'.svg';fs.writeFileSync(path.join(out,'diagrams',d.f),Buffer.from(d.svg.split(',')[1],'base64'));delete d.svg;}
  }
  fs.writeFileSync(path.join(out,id+'.json'),JSON.stringify(book));
  index.push({id,chapters:book.chapters,concepts:book.concepts.map(c=>[c.t,c.c])});
  console.log(id,book.chapters.length,'chapters',book.concepts.length,'concepts',drawn,'diagrams');
 }
 fs.writeFileSync(path.join(out,'index.json'),JSON.stringify(index));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});

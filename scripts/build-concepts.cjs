'use strict';
// Rebuild concepts/*.json from the study companions, so Concept Lab only ever
// teaches what the books' own notes say. Serve the repo on 127.0.0.1:8765 first:
//   node scripts/build-concepts.cjs
if(process.argv[2]==='--notes-book'){require('./build-concepts-notes.cjs').add(process.argv[3]);process.exit(0);}
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const {draw}=require('./draw-diagram.cjs'),art=require('./diagram-art.cjs');
const ASSETS={'biological-psychology-14e':'biological-psychology-assets/by-chapter-20270101'};
const BOOKS=['biological-psychology-14e','psychopathology-9e','singh-research-methods','dsm5-2013','counseling-psychotherapy-corey-9e'];
// Drawings chosen by hand, made for another book on the same topic. No picture is given to two concepts of one book.
//   book | concept | its title | drawing | book it was drawn for | title of the drawing
const chosen=new Map(fs.readFileSync(path.join(__dirname,'concept-pictures.txt'),'utf8').trim().split('\n').map(l=>l.split(' | ')).map(([b,k,,...rest])=>[b+'|'+k,rest]));
// The scene of 3D models that each concept opens with, and what it says. The names are files in concepts/models.
//   book | concept | its title | models | caption      a b: side by side, a>b: one leads to the other,
//   a vs b: one against the other, a*3: three of them, brain:frontal: one part in colour
const scenes=new Map(fs.readFileSync(path.join(__dirname,'concept-models.txt'),'utf8').trim().split('\n').map(l=>l.split(' | ')).map(([b,k,,m,w])=>[b+'|'+k,[m.replace(' vs ','|'),w]]));
const drawing=(book,title)=>{const l=fs.readFileSync(path.join(__dirname,'../study-notes/diagrams',book+'.txt'),'utf8').split('\n').map(x=>x.split(' | ')).find(x=>x[2]===title);if(!l)throw Error('No drawing called '+title);const {svg,words}=draw(l[1],l.slice(3).join(' | '),title,art);return {t:title,a:words,c:'',svg};};
/* The first study diagrams were drawn wide, with small print. Read back what they say and draw it
   again at a size that can be read beside the text. */
const plain=s=>s.replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/\s+/g,' ').trim();
function redraw(d){
 const svg=Buffer.from(d.svg.split(',')[1],'base64').toString();if(svg.includes('Segoe UI'))return;
 const num=(t,k)=>+(t.match(new RegExp('(?:^|\\s)'+k+'="([\\d.]+)"'))||[])[1]||0,W=+(svg.match(/viewBox="0 0 ([\d.]+)/)||[])[1];
 const boxes=[...svg.matchAll(/<rect([^>]*)>/g)].map(m=>({x:num(m[1],'x'),y:num(m[1],'y'),w:num(m[1],'width'),h:num(m[1],'height'),lines:[]})).filter(r=>r.h>=34&&r.w>=60&&!(r.x===0&&r.y===0)),loose=[];
 for(const m of svg.matchAll(/<text([^>]*)>([\s\S]*?)<\/text>/g)){const t=plain(m[2]),x=num(m[1],'x'),y=num(m[1],'y');if(!t||/^\d$/.test(t))continue;const b=boxes.filter(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h).sort((a,b)=>a.w*a.h-b.w*b.h)[0];if(b)b.lines.push({t,bold:/font-weight="(bold|[678]\d\d)"/.test(m[1]),size:num(m[1],'font-size')});else loose.push({t,y});}
 const nodes=boxes.filter(b=>b.lines.length);if(nodes.length<2||nodes.length>8)return;
 const low=Math.max(...nodes.map(b=>b.y+b.h)),foot=loose.filter(l=>l.y>low&&!/PsychDesk|^Source|^Based on|original (study )?illustration/i.test(l.t)&&!/^(INTERPRETATION|KEY POINT)/.test(l.t)).map(l=>l.t).join(' ').replace(/^[^.]*$/,'');
 const safe=s=>s.replace(/\s*;\s*/g,', ').replace(/ > /g,' → ').replace(/ :: /g,': ').replace(/ = /g,' is ');
 const links=[...svg.matchAll(/<(path|line|polyline|polygon)\b/g)].length-(svg.match(/<marker/g)||[]).length,around=/\b(cycle|loop|circle|feedback)\b/i.test(d.t)&&nodes.length>2&&nodes.length<7,
  apart=/\b(explanations?|explain|ways|domains|versus|considerations|types|designs|measures|dimensions|presentations|distinctions?|distinct|traditions|roles|strategies|targets|compared?|components|responsibilities|properties|kinds|or|pathways|clusters?|evidence|two|three|four)\b/i.test(d.t),
  steps=around||!apart&&(links>=nodes.length-1||loose.filter(l=>/^[→›➜>]$/.test(l.t)).length>=nodes.length-1);
 const parts=nodes.map(b=>{let n=b.lines.filter(l=>l.bold).length;if(!n||n===b.lines.length)n=b.lines.length>1&&!n?1:b.lines.length;if(b.lines.length>n&&!b.lines[0].bold)n=1;return [b.lines.slice(0,n),b.lines.slice(n)].map(p=>safe(p.map(l=>l.t).join(' ')));});
 const root=safe(d.t),list=s=>s.replace(/, /g,',\u00a0'),kind=around?'cycle':steps?(nodes.length>3&&/develop|course|stage|becomes?|path|history|across|recover|progress|escalat|maint/i.test(d.t)?'stairs':'flow'):nodes.length===2?'compare':'tree',body=steps?parts.map(([l,t])=>t?l+' = '+t:l).join(' > '):(nodes.length===2?'':root+' :: ')+parts.map(([l,t])=>t?l+' = '+list(t):l).join(' ; ');
 let made;try{made=draw(kind,body,d.t);}catch{return;}
 d.svg='data:image/svg+xml;base64,'+Buffer.from(made.svg.replaceAll('\u00a0',' ')).toString('base64');if(foot&&!d.c)d.c=foot;return true;
}
(async()=>{
 const out=path.join(__dirname,'..','concepts');fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch(),page=await browser.newPage(),index=[];
 for(const [b,id] of BOOKS.entries()){
  await page.goto('http://127.0.0.1:8765/'+id+'.html');await page.waitForSelector('[data-read]',{state:'attached'});
  // Biological Psychology fetches its pictures a chapter at a time; here all of them are wanted.
  await page.evaluate(async()=>{if(typeof loadPicture==='function')for(const p of PARTS)for(const f of p.classroomFigures||[])f.image=await loadPicture(f.image);});
  const book=await page.evaluate(()=>{
   const chapters=CHAPTERS.map(c=>c.title),at=new Map(CHAPTERS.map((c,i)=>[c.id,i]));
   for(const [i,c] of CHAPTERS.entries())for(const m of c.modules){at.set(m.id,i);at.set(m.readingPartId,i);}
   const concepts=PARTS.flatMap(p=>(p.classroomNotes||[]).map(n=>({k:n.headingId||n.id,t:n.title,c:at.get(p.chapterId)??at.get(p.id)??0,p:p.id,n:n.printedPage??n.sourcePrintedStart??null,
    e:n.explanation,f:n.followUpExplanation||undefined,b:(n.bullets||[]).map(x=>[x.label,x.explanation||x.text]),s:n.takeaway||n.keyTakeaway||undefined,x:n.example||undefined,
    r:[].concat(n.recall||[]).map(q=>[q.question,q.answer]),
    // Original study diagrams travel with the concept. A textbook figure stays in the
    // book's own file; the concept keeps only the place where it is found there.
    d:(p.classroomFigures||[]).filter(f=>f.image.startsWith('data:image/svg+xml;base64,')&&(f.headingId?f.headingId===(n.headingId||n.id):p.classroomNotes.length===1)).map(f=>({t:f.title,a:f.alt,c:f.caption||f.explanation||'',svg:f.image})),
    g:(p.classroomFigures||[]).filter(f=>!f.image.startsWith('data:image/svg')&&f.headingId===(n.headingId||n.id)).map(f=>[f.number,f.title,f.image,f.width,f.height])})));
   return {chapters,concepts};
  });
  let drawn=0,again=0;fs.mkdirSync(path.join(out,'diagrams'),{recursive:true});
  if(book.concepts.some(c=>c.g.length)){
   const dir=ASSETS[id],parts=fs.readdirSync(path.join(__dirname,'..',dir)).filter(f=>/^pictures-\d+\.txt$/.test(f)).sort(),text=parts.map(f=>fs.readFileSync(path.join(__dirname,'..',dir,f),'utf8'));
   const whole=text.join('');book.files={dir,parts,sizes:text.map(t=>t.length)};
   for(const c of book.concepts)c.g=c.g.map(([number,title,image,w,h])=>{const at=whole.indexOf(image);if(at<0)throw Error('Figure '+number+' is not in the files');return [number,title,at,image.length,w,h];});
  }
  for(const c of book.concepts){
   const pick=chosen.get(id+'|'+c.k);if(pick){chosen.delete(id+'|'+c.k);if(c.d.length||c.g.length)throw Error('Has a picture already: '+c.t);c.d=[drawing(pick[1],pick[2])];}
   [c.m,c.w]=scenes.get(id+'|'+c.k)||[];
   for(const key of ['r','d','g'])if(!c[key].length)delete c[key];
   for(const d of c.d||[]){if(d.svg.startsWith('data:'))again+=redraw(d)?1:0;else d.svg=','+Buffer.from(d.svg).toString('base64');d.f=['b','p','s','d','c'][b]+(++drawn)+'.svg';const svg=Buffer.from(d.svg.split(',')[1],'base64');fs.writeFileSync(path.join(out,'diagrams',d.f),svg);const box=svg.toString().match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);d.w=Math.round(box[1]);d.h=Math.round(box[2]);delete d.svg;}
  }
  fs.writeFileSync(path.join(out,id+'.json'),JSON.stringify(book));
  index.push({id,chapters:book.chapters,concepts:book.concepts.map(c=>[c.t,c.c])});
  console.log(id,book.chapters.length,'chapters',book.concepts.length,'concepts',drawn,'diagrams,',again,'drawn again');
 }
 const previous=JSON.parse(fs.readFileSync(path.join(out,'index.json'),'utf8')).filter(b=>!BOOKS.includes(b.id));
 fs.writeFileSync(path.join(out,'index.json'),JSON.stringify(index));
 for(const b of previous)require('./build-concepts-notes.cjs').add(b.id);
 if(chosen.size)throw Error('No such concept: '+[...chosen.keys()].join(', '));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});

/* Draws the study diagrams. Every one is our own drawing, made from a line of text in
   study-notes/diagrams/<book>.txt:   Topic | kind | Title | what it shows
     flow, stairs, cycle, timeline   A = note > B = note > C
     tree, compare                   Root :: A = x, y ; B = z        (compare has no root)
     pyramid                         top ; next ; bottom
     decide                          Question? => outcome ; Question? => outcome ; => otherwise
     bars                            Label 40 ; Label 20 % 
     scale                           left end ; middle ; right end
     matrix                          column, column ; row, row ; four cells, left to right
     venn                            A ; B ; both
     art                             a named picture from diagram-art.cjs
   Text is measured with a cautious table of letter widths, because no browser is at hand here. */
const INK='#2a2925',SOFT='#5f5b52',PAPER='#fbf8f1',LINE='#cfc7b6',W=560;
const HUES=['#2f5d8a','#a84c2f','#3f7352','#7a4b86','#9a6b12','#2b7a7d'],TINT=['#e3ecf5','#f7e6df','#e3efe6','#efe5f2','#f6ecd4','#dff0f0'];
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const wide=c=>/[iljtfI.,'’|!:;()\[\] ]/.test(c)?.31:/[mwMW@%]/.test(c)?.88:/[A-Z]/.test(c)?.68:/[–—+=→]/.test(c)?.62:.545;
const measure=(s,size,bold)=>[...s].reduce((n,c)=>n+wide(c),0)*size*(bold?1.05:1);
function wrap(text,max,size,bold){
 const out=[];let line='';
 for(const whole of String(text).split(/\s+/))for(const [i,word] of (measure(whole,size,bold)>max?whole.split(/(?<=-)/):[whole]).entries()){const next=line?line+(i?'':' ')+word:word;if(line&&measure(next,size,bold)>max){out.push(line);line=word;}else line=next;}
 if(line)out.push(line);return out;
}
function text(x,y,lines,{size=17,bold=false,fill=INK,anchor='middle',lead=1.26,italic=false}={}){
 return `<text x="${x}" y="${y}" font-size="${size}"${bold?' font-weight="650"':''}${italic?' font-style="italic"':''} fill="${fill}" text-anchor="${anchor}">`+[].concat(lines).map((l,i)=>`<tspan x="${x}"${i?` dy="${(size*lead).toFixed(1)}"`:''}>${esc(l)}</tspan>`).join('')+'</text>';
}
const box=(x,y,w,h,i=0,r=11)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${TINT[i%6]}" stroke="${HUES[i%6]}" stroke-width="1.6"/>`;
const arrow=(d,c=SOFT)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" marker-end="url(#a)"/>`;
const part=s=>{const i=s.indexOf(' = ');return i<0?[s.trim(),'']:[s.slice(0,i).trim(),s.slice(i+3).trim()];};
const split=(s,by)=>s.split(by).map(x=>x.trim()).filter(Boolean);
// A label with a quieter note under it, as one block of known height.
function block(label,note,w,{size=18,small=15,x=0,anchor='middle',color=INK}={}){
 const a=wrap(label,w,size,true),b=note?wrap(note,w,small):[],h=a.length*size*1.22+(b.length?5+b.length*small*1.27:0);
 return {h,draw:(cx,top)=>text(cx,(top+size*.92).toFixed(1),a,{size,bold:true,anchor,lead:1.22,fill:color})+(b.length?text(cx,(top+a.length*size*1.22+5+small*.9).toFixed(1),b,{size:small,anchor,lead:1.27,fill:SOFT}):'')};
}

const KINDS={
 flow(body){
  const nodes=split(body,' > ').map(part),w=nodes.length>4?470:420,x=(W-w)/2;let y=6,out='';
  nodes.forEach(([label,note],i)=>{
   const b=block(label,note,w-36),h=b.h+22;out+=box(x,y,w,h,i)+b.draw(W/2,y+11);y+=h;
   if(i<nodes.length-1){out+=arrow(`M${W/2} ${y+4}V${y+21}`);y+=27;}
  });
  return [out,y+6];
 },
 stairs(body){
  const nodes=split(body,' > ').map(part),n=nodes.length,step=Math.min(46,150/n),w=W-20-step*(n-1);let y=6,out='';
  nodes.forEach(([label,note],i)=>{
   const x=10+step*i,b=block(label,note,w-70,{anchor:'start'}),h=b.h+20;
   out+=box(x,y,w,h,i)+`<circle cx="${x+27}" cy="${y+h/2}" r="15" fill="${HUES[i%6]}"/>`+text(x+27,y+h/2+6,String(i+1),{size:16,bold:true,fill:'#fff'})+b.draw(x+54,y+10);y+=h+8;
  });
  return [out,y];
 },
 cycle(body){
  const nodes=split(body,' > ').map(part),n=nodes.length,w=n>4?168:184,parts=nodes.map(([l,t])=>block(l,t,w-20,{size:17,small:14.5})),tall=Math.max(...parts.map(p=>p.h+20));
  const rx=W/2-w/2-6,ry=n===3?tall*.95+36:n===4?tall+34:tall*1.25+48,cy=ry+tall/2+8,at=i=>-Math.PI/2+i*2*Math.PI/n;let out='';
  const pts=nodes.map((_,i)=>[W/2+rx*Math.cos(at(i)),cy+ry*Math.sin(at(i))]);
  // Arrows run along the ring, between the edges of the boxes.
  const inside=(px,py,k)=>{const [x,y]=pts[k],h=parts[k].h+20;return Math.abs(px-x)<w/2+7&&Math.abs(py-y)<h/2+7;};
  for(let i=0;i<n;i++){
   const run=[];for(let s=0;s<=60;s++){const t=at(i)+s/60*2*Math.PI/n,px=W/2+rx*Math.cos(t),py=cy+ry*Math.sin(t);if(!inside(px,py,i)&&!inside(px,py,(i+1)%n))run.push([px.toFixed(1),py.toFixed(1)]);}
   if(run.length>2)out+=arrow('M'+run.map(p=>p.join(' ')).join('L'),HUES[i%6]);
  }
  pts.forEach(([x,y],i)=>{const h=parts[i].h+20;out+=box((x-w/2).toFixed(1),(y-h/2).toFixed(1),w,h,i)+parts[i].draw(x.toFixed(1),y-h/2+10);});
  const low=Math.max(n%2?cy+ry+4:0,...pts.map((p,i)=>p[1]+(parts[i].h+20)/2)),high=Math.min(...pts.map((p,i)=>p[1]-(parts[i].h+20)/2));
  return [`<g transform="translate(0 ${(6-high).toFixed(1)})">${out}</g>`,low-high+12];
 },
 timeline(body){
  if(/ ; /.test(body))throw Error('a timeline goes from step to step with " > "');
  const nodes=split(body,' > ').map(part),first=Math.min(150,Math.max(...nodes.map(n=>measure(n[0],17,true)))+8);let y=8,out='';const line=first+22;
  nodes.forEach(([when,what],i)=>{
   const l=wrap(what,W-line-34,16.5),w=wrap(when,first,17,true),h=Math.max(38,l.length*21+14,w.length*22+14);
   if(i<nodes.length-1)out+=`<path d="M${line} ${y+18}v${h+4}" stroke="${LINE}" stroke-width="3"/>`;
   out+=text(first,y+23,w,{size:17,bold:true,anchor:'end',fill:HUES[i%6]})+`<circle cx="${line}" cy="${y+17}" r="8" fill="${HUES[i%6]}" stroke="${PAPER}" stroke-width="2.5"/>`+text(line+22,y+23,l,{size:16.5,anchor:'start',lead:1.27});y+=h+4;
  });
  return [out,y];
 },
 tree(body){const i=body.indexOf(' :: ');return branches(body.slice(0,i).trim(),body.slice(i+4));},
 compare(body){return branches('',body);},
 pyramid(body){
  const rows=split(body,' ; ').map(part),n=rows.length;let y=4,out='';const parts=[],heights=rows.map(([l,t],i)=>{const w=150+(W-170)*(i+.35)/n,b=block(l,t,w-26,{size:17,small:14.5});parts.push(b);return b.h+18;}),total=heights.reduce((a,b)=>a+b+5,0);
  const half=yy=>62+(W/2-68)*yy/total;let run=0;
  heights.forEach((h,i)=>{const a=half(run),b=half(run+h);out+=`<path d="M${(W/2-a).toFixed(1)} ${y}H${(W/2+a).toFixed(1)}L${(W/2+b).toFixed(1)} ${y+h}H${(W/2-b).toFixed(1)}Z" fill="${TINT[i%6]}" stroke="${HUES[i%6]}" stroke-width="1.6" stroke-linejoin="round"/>`+parts[i].draw(W/2,y+9);y+=h+5;run+=h+5;});
  return [out,y+2];
 },
 decide(body){
  const rows=split(body,' ; '),q=276,o=212;let y=6,out='';
  rows.forEach((r,i)=>{
   const [ask,end]=r.split('=>').map(s=>s.trim());
   if(!ask){const b=block(...part(end),q-30,{size:17,small:14.5}),h=b.h+20;out+=box(6,y,q,h,5)+b.draw(6+q/2,y+10);y+=h+6;return;}
   const a=block(ask,'',q-34,{size:16.5}),b=block(...part(end),o-24,{size:16.5,small:14.5}),h=Math.max(a.h+24,b.h+20);
   out+=`<rect x="6" y="${y}" width="${q}" height="${h}" rx="${h/2>26?26:h/2}" fill="#fff" stroke="${INK}" stroke-width="1.6"/>`+a.draw(6+q/2,y+(h-a.h)/2)+arrow(`M${q+10} ${y+h/2}H${W-o-15}`)+text((q+W-o)/2-2,y+h/2-8,'yes',{size:14.5,fill:SOFT,italic:true})+box(W-o-6,y+(h-b.h-20)/2,o,b.h+20,i)+b.draw(W-6-o/2,y+(h-b.h)/2);y+=h;
   if(i<rows.length-1){out+=arrow(`M${6+q/2} ${y+4}V${y+23}`)+text(6+q/2+11,y+19,'no',{size:14.5,fill:SOFT,italic:true,anchor:'start'});y+=30;}
  });
  return [out,y+2];
 },
 bars(body){
  const rows=split(body,' ; ').map(r=>{const m=r.match(/^(.*?)\s+([\d.]+)\s*(.*)$/);if(!m)throw Error('bar without a number: '+r);return [m[1],+m[2],m[3]];}),max=Math.max(...rows.map(r=>r[1]));let y=8,out='';
  rows.forEach(([label,v,unit],i)=>{const l=wrap(label,190,16),h=Math.max(36,l.length*20+8),len=Math.max(5,262*v/max);out+=text(198,y+h/2+6-(l.length-1)*10,l,{size:16,anchor:'end',lead:1.25})+`<rect x="210" y="${y+3}" width="${len.toFixed(1)}" height="${h-6}" rx="5" fill="${HUES[i%6]}"/>`+text((218+len).toFixed(1),y+h/2+6,v+(unit==='%'?'%':unit?' '+unit:''),{size:16,bold:true,anchor:'start'});y+=h+7;});
  return [out+`<path d="M210 4V${y}" stroke="${SOFT}" stroke-width="1.5"/>`,y+4];
 },
 scale(body){
  const ends=split(body,' ; ').map(part),n=ends.length,w=(W-16)/n;let out='<defs><linearGradient id="g">'+ends.map((_,i)=>`<stop offset="${(i/(n-1)).toFixed(2)}" stop-color="${HUES[[0,5,2,4,1,3][Math.round(i*4/(n-1))]]}"/>`).join('')+'</linearGradient></defs>'+`<rect x="8" y="10" width="${W-16}" height="22" rx="11" fill="url(#g)"/>`,low=0;
  ends.forEach(([l,t],i)=>{const cx=8+w*(i+.5),b=block(l,t,w-10,{size:16,small:14});out+=`<path d="M${cx} 32v12" stroke="${SOFT}" stroke-width="2"/><circle cx="${cx}" cy="21" r="6" fill="#fff"/>`+b.draw(cx,50);low=Math.max(low,b.h);});
  return [out,58+low];
 },
 matrix(body){
  const [cols,rows,...cells]=split(body,' ; '),c=split(cols,','),r=split(rows,','),left=Math.max(108,...r.join(' ').split(' ').map(x=>measure(x,16.5,true)+22)),w=(W-left-14)/2;let y=0,out='';
  const heads=c.map(x=>wrap(x,w-10,16.5,true)),hh=Math.max(...heads.map(x=>x.length))*21+12;heads.forEach((l,i)=>out+=text(left+w*(i+.5)+5*i,20,l,{size:16.5,bold:true}));y=hh;
  r.forEach((name,j)=>{const two=[0,1].map(i=>block(...part(cells[j*2+i]),w-24,{size:17,small:14.5})),h=Math.max(76,...two.map(b=>b.h+24)),l=wrap(name,left-14,16.5,true);
   out+=text(left-10,y+h/2+6-(l.length-1)*10,l,{size:16.5,bold:true,anchor:'end'});two.forEach((b,i)=>{const x=left+i*(w+6);out+=box(x,y,w,h,j*2+i)+b.draw(x+w/2,y+(h-b.h)/2);});y+=h+6;});
  return [out,y+4];
 },
 venn(body){
  const [a,b,both]=split(body,' ; ').map(part),r=150,cy=158,x1=150,x2=W-150;
  const A=block(a[0],a[1],150,{size:17,small:14.5}),B=block(b[0],b[1],150,{size:17,small:14.5}),C=block(both[0],both[1],88,{size:15,small:13.5});
  const c=(x,i)=>`<circle cx="${x}" cy="${cy}" r="${r}" fill="${HUES[i]}" fill-opacity=".14" stroke="${HUES[i]}" stroke-width="1.8"/>`;
  return [c(x1+34,0)+c(x2-34,1)+A.draw(x1-28,cy-A.h/2)+B.draw(x2+28,cy-B.h/2)+C.draw(W/2,cy-C.h/2),2*cy];
 },
 art(body,art){const make=art[body.trim()];if(!make)throw Error('no picture called '+body);return make({text,box,arrow,block,wrap,HUES,TINT,INK,SOFT,PAPER,LINE,W});}
};
function branches(root,body){
 const kids=split(body,' ; ').map(part),n=kids.length,roomy=kids.some(k=>measure(k[1],15)>330);let out='',y=4;
 if(root){const b=block(root,'',W-120,{size:19,color:'#fff'}),w=Math.min(W-20,Math.max(200,Math.max(...wrap(root,W-120,19,true).map(l=>measure(l,19,true)))+44));out+=`<rect x="${(W-w)/2}" y="${y}" width="${w}" height="${b.h+20}" rx="11" fill="${INK}"/>`+b.draw(W/2,y+10);y+=b.h+20;}
 const list=t=>split(t,', ');
 if(n<=3&&!(n===3&&roomy)){ // side by side
  const gap=12,w=(W-12-gap*(n-1))/n,size=n===2?18:16.5;
  const cols=kids.map(([l,t])=>({head:wrap(l,w-20,size,true),items:list(t).map(x=>wrap(x,w-34,n===2?15.5:14.5))})),hh=Math.max(...cols.map(c=>c.head.length))*size*1.22+18,lead=n===2?20:18.5;
  const bh=Math.max(...cols.map(c=>c.items.reduce((s,l)=>s+l.length*lead+7,0)))+(cols.some(c=>c.items.length)?14:0);
  if(root){const top=y;y+=34;out+=`<path d="M${W/2} ${top}v16" stroke="${SOFT}" stroke-width="2"/><path d="M${6+w/2} ${top+16}H${W-6-w/2}" stroke="${SOFT}" stroke-width="2"/>`;cols.forEach((_,i)=>out+=arrow(`M${6+i*(w+gap)+w/2} ${top+16}V${top+28}`));}
  cols.forEach((c,i)=>{const x=6+i*(w+gap);out+=`<rect x="${x}" y="${y}" width="${w}" height="${hh+bh}" rx="11" fill="${TINT[i]}" stroke="${HUES[i]}" stroke-width="1.6"/><path d="M${x} ${y+hh}v${11-hh}a11 11 0 0 1 11-11h${w-22}a11 11 0 0 1 11 11v${hh-11}z" fill="${HUES[i]}"/>`+text(x+w/2,y+9+size*.95+(hh-18-c.head.length*size*1.22)/2,c.head,{size,bold:true,fill:'#fff',lead:1.22});
   let yy=y+hh+12;for(const l of c.items){out+=`<circle cx="${x+13}" cy="${yy+9}" r="3" fill="${HUES[i]}"/>`+text(x+22,yy+14,l,{size:n===2?15.5:14.5,anchor:'start',lead:lead/(n===2?15.5:14.5)});yy+=l.length*lead+7;}});
  return [out,y+hh+bh+6];
 }
 const x=root?44:6,w=W-x-6,name=Math.min(186,Math.max(...kids.map(k=>Math.max(...wrap(k[0],166,16.5,true).map(l=>measure(l,16.5,true)))))+22),top=y;y+=root?12:0;let last=y; // one under another
 kids.forEach(([l,t],i)=>{const a=wrap(l,name-18,16.5,true),b=wrap(t,w-name-26,15.5),h=Math.max(a.length*20.5,b.length*20)+18;
  out+=`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${TINT[i%6]}" stroke="${HUES[i%6]}" stroke-width="1.6"/>`+text(x+12,y+h/2+6-(a.length-1)*10.2,a,{size:16.5,bold:true,anchor:'start',fill:HUES[i%6],lead:1.24})+(t?text(x+name+10,y+h/2+5.5-(b.length-1)*10,b,{size:15.5,anchor:'start',lead:1.29}):'');
  if(root)out+=arrow(`M24 ${y+h/2}H${x-7}`);last=y+h/2;y+=h+7;});
 if(root)out=`<path d="M24 ${top-14}V${last}" stroke="${SOFT}" stroke-width="2.4"/>`+out;
 return [out,y];
}
function draw(kind,body,title,art){
 if(!KINDS[kind])throw Error('unknown kind of diagram: '+kind);
 const [inner,h]=KINDS[kind](body,art),height=Math.ceil(h)+24;
 return {width:W,height,svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${height}" width="${W}" height="${height}" role="img" font-family="'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif"><title>${esc(title)}</title><defs><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4.6" markerHeight="4.6" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="context-stroke"/></marker></defs><rect width="${W}" height="${height}" fill="${PAPER}"/><g transform="translate(0 12)">${inner}</g></svg>`};
}
/* What a diagram says in words, for screen readers. */
const words=(kind,body)=>kind==='art'?'':body.replace(/ => /g,': ').replace(/=> ?/g,'otherwise ').replace(/ = /g,' (').replace(/ (>|;|::) /g,'$& ').split(/ (?:>|;|::) {2}/).map(x=>x.includes(' (')?x+')':x).join(kind==='flow'||kind==='cycle'||kind==='stairs'?', then ':'; ');
module.exports={draw,words,KINDS};

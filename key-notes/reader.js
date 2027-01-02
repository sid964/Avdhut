/* Shows the key notes of a book inside its reader. Not loaded on its own: scripts/build-key-notes.cjs puts it
   together with the notes (key-notes/<book>.txt) into key-notes/<book>.js, which the book loads before it draws.
   The reader calls dress(part) right after it has drawn a chapter, before the screen is painted. The key points
   come first, as the short version; the full notes of the chapter follow as the book always drew them.
   Book: {<part id>: [{t: title, s: code or chapter, p: pages, g: [[heading, [[text, page, 1 if repaired], …]], …]}, …]}
   In a text, *word* is bold. A point is a paragraph of its own (data-para from 30000), so it can be highlighted. */
book=>{
 'use strict';
 const FIRST=30000,TOP='key-points',LETTER=/^(?:[A-Z](?:–[A-Z])?|\d{1,2})\. /,slug=s=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);
 const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';'),plain=s=>s.replace(/\*/g,''),same=(a,b)=>slug(a)===slug(b);
 const points=topics=>topics.flatMap(t=>t.g.flatMap(([,list])=>list));
 // Ids come from the words, not from the order, so a saved place survives a new topic before it.
 function outline(id){
  const used=new Set([TOP]),name=s=>{let key='key-'+slug(s);while(used.has(key))key+='-2';used.add(key);return key;};
  return (book[id]||[]).map(t=>({id:name(t.t),title:t.t,note:t,parts:t.g.map(([h])=>({id:name(t.t+' '+h),title:h}))}));
 }
 // What the list of contents shows above the topics of the full notes.
 const topics=id=>book[id]?[{id:TOP,title:'Key points'}]:[];
 const text=(id,para)=>{const p=para>=FIRST&&book[id]&&points(book[id])[para-FIRST];return p?plain(p[0]):undefined;};
 // What the reader marked. The words decide where a mark belongs, so it stays right when a point is added later.
 function marks(id){
  const own=typeof state==='undefined'?[]:(state.highlights||[]).filter(h=>h.partId===id&&h.paragraphIndex>=FIRST),found=new Map();
  if(!own.length)return found;
  const all=points(book[id]).map(p=>plain(p[0]));
  for(const h of own){
   let i=h.paragraphIndex-FIRST,from=+h.start;
   if(all[i]?.slice(h.start,h.end)!==h.quote){i=all.findIndex(t=>t.includes(h.quote));if(i<0)continue;from=all[i].indexOf(h.quote);}
   if(!found.has(i))found.set(i,[]);found.get(i).push([from,from+h.quote.length]);
  }
  return found;
 }
 // Bold words and marks can cross, so the text is cut at every edge of either.
 function rich(raw,marked=[],words=false){
  const bold=[];let out='',said='';
  raw.split('*').forEach((piece,i)=>{if(i%2)bold.push([said.length,said.length+piece.length]);said+=piece;});
  const letter=LETTER.exec(said);if(letter)bold.push([0,letter[0].length-1]);
  // "Glia: cells that …" – up to the colon it is the word that is explained.
  const word=words&&raw[0]==='*'&&/^[^:.;]{2,60}:/.exec(said)?.[0].length||0;if(word)out='<span class="kn-word">';
  const edges=[...new Set([0,said.length,word,...bold.flat(),...marked.flat()])].sort((a,b)=>a-b),within=(list,at)=>list.some(([a,b])=>at>=a&&at<b);
  for(let i=0;i+1<edges.length;i++){
   let bit=esc(said.slice(edges[i],edges[i+1]));
   if(within(bold,edges[i]))bit='<b>'+bit+'</b>';
   if(within(marked,edges[i]))bit='<mark class="highlight">'+bit+'</mark>';
   out+=bit;if(word&&edges[i+1]===word)out+='</span>';
  }
  return out;
 }
 const pages=p=>/[–,]/.test(p)?'pp. '+p:'p. '+p;
 /* On a computer each book has the layout that fits what its points say (reader-page.css, at the end):
    DSM-5     criteria on the left, quick facts beside them        Sternberg  two columns, like a newspaper
    ICD-11    the disorder | what it needs | what differs           Kalat      the word | what it means
    Butcher   one card for each heading                             Barlow     headings in the margin, Remember in a box
    DSM-5 and ICD-11 need two blocks for that. Criteria and what specifies them stay in the first; otherwise the cut is
    where the page gets shortest (about 74 letters to a line there, 40 here). */
 const BLOCKS={'dsm5-2013':groups=>{
  const lines=(list,wide)=>list.reduce((n,[,points])=>n+2+points.reduce((m,[said])=>m+Math.ceil((said.length+8)/wide),0),0);
  let best=groups.length,least=lines(groups,74)-1;
  for(let i=groups.findLastIndex(([h])=>/criteria|^specif|^subtype/i.test(h))+1||1;i<groups.length;i++){const tall=Math.max(lines(groups.slice(0,i),74),lines(groups.slice(i),40));if(tall<least){least=tall;best=i;}}
  return best;
 },'icd-11-cddr':()=>1};
 function html(id,title){
  // The address, not html[data-book]: that is set after the first chapter is drawn.
  const own=location.pathname.split('/').pop().replace('.html',''),all=outline(id),marked=marks(id),alone=all.length===1&&same(all[0].title,title);let n=0;
  const repaired=points(book[id]).some(p=>p[2]);
  const body=all.map(({id,title,note,parts})=>{
   const about=[/^(?:Chapter|Module) [\d.]+$/.test(note.s)?'':note.s.replace(/; /g,' · '),note.p&&pages(note.p)].filter(Boolean).map(esc).join(' · '),head=alone?'h2':'h3';
   const groups=note.g.map(([h,list],i)=>`<div class="kn-part${/^(?:remember|easily confused)/i.test(h)?' kn-box':''}"><${head} class="kn-head kn-mark" id="${parts[i].id}">${esc(h)}</${head}><ul>`+list.map(([t,page,r])=>
     `<li${LETTER.test(t)?` class="${/^\d/.test(t)?'kn-sub':'kn-letter'}"`:''}><p data-para="${FIRST+n}">${rich(t,marked.get(n++),own==='biological-psychology-14e')}</p>${page||r?` <small>${page?'p. '+esc(page):''}${r?' <span title="Put back in order from a jumbled page">◆</span>':''}</small>`:''}</li>`).join('')+'</ul></div>'),at=BLOCKS[own]?.(note.g)??groups.length;
   return `<section class="kn-topic">${alone?'':`<h2 class="kn-title kn-mark" id="${id}">${esc(title)}</h2>`}${about?`<p class="kn-about">${about}</p>`:''}<div class="kn-parts">${groups.slice(0,at).join('')}</div>`+
    (at<groups.length?`<div class="kn-side">${groups.slice(at).join('')}</div>`:'')+'</section>';
  }).join('');
  return `${body}<p class="kn-key">The page in the book follows each point; it can be one page out.${repaired?' ◆ The text of that passage was jumbled and was put back in order, so check it in the book.':''}</p>`;
 }
 function dress(part){
  const guide=document.getElementById('guide-copy');
  if(!book[part.id]||!guide||guide.querySelector('.kn'))return;
  const now=document.createElement('section'),full=document.createElement('h2');
  now.className='kn';now.id=TOP;now.setAttribute('aria-label','Key points');
  now.innerHTML='<p class="kn-name"><span>Key points</span><button type="button">Full notes ↓</button></p>'+html(part.id,document.querySelector('#viewport h1')?.textContent||part.title);
  full.className='kn-full';full.id='full-notes';full.textContent='Full notes';
  now.querySelector('button').addEventListener('click',()=>full.scrollIntoView({block:'start',behavior:'instant'}));
  guide.prepend(now,full);
 }
 function search(wanted,normal){
  const found=[];
  for(const id of Object.keys(book))for(const t of outline(id))t.note.g.forEach(([h,list],i)=>{
   const whole=normal(t.title+' '+h).includes(wanted);
   for(const [said,page] of list)if(whole||normal(plain(said)).includes(wanted))found.push({kind:t.title+' · '+h,title:plain(said),page:page||t.note.p||'–',partId:id,topicId:t.parts[i].id});
  });
  return found;
 }
 const has=(id,wanted)=>!!book[id]&&points(book[id]).some(p=>plain(p[0]).toLowerCase().includes(wanted));
 return {dress,topics,text,search,has,outline};
}

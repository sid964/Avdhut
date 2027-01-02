/* Shows the key notes of a book inside its reader. Not loaded on its own: scripts/build-key-notes.cjs puts it
   together with the notes (key-notes/<book>.txt) into key-notes/<book>.js, which the book loads before it draws.
   The reader calls dress(part) right after it has drawn a chapter, before the screen is painted. The key notes
   come first; the earlier notes of the chapter stay below them, closed, so links, highlights and Revise still work.
   Book: {<part id>: [{t: title, s: code or chapter, p: pages, g: [[heading, [[text, page, 1 if repaired], …]], …]}, …]}
   In a text, *word* is bold. A point is a paragraph of its own (data-para from 30000), so it can be highlighted. */
book=>{
 'use strict';
 const FIRST=30000,slug=s=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);
 const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';'),plain=s=>s.replace(/\*/g,''),same=(a,b)=>slug(a)===slug(b);
 const points=topics=>topics.flatMap(t=>t.g.flatMap(([,list])=>list));
 // Ids come from the words, not from the order, so a saved place survives a new topic before it.
 function outline(id){
  const used=new Set(),name=s=>{let key='key-'+slug(s);while(used.has(key))key+='-2';used.add(key);return key;};
  return (book[id]||[]).map(t=>({id:name(t.t),title:t.t,note:t,parts:t.g.map(([h])=>({id:name(t.t+' '+h),title:h}))}));
 }
 // The list of contents: the topics, or the headings when the chapter is one topic.
 function topics(id){const all=outline(id);return !all.length?null:(all.length>1?all:all[0].parts).map(({id,title})=>({id,title}));}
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
 function rich(raw,marked=[]){
  const bold=[];let out='',said='';
  raw.split('*').forEach((piece,i)=>{if(i%2)bold.push([said.length,said.length+piece.length]);said+=piece;});
  const letter=/^(?:[A-Z]|\d{1,2})\. /.exec(said);if(letter)bold.push([0,letter[0].length-1]);
  const edges=[...new Set([0,said.length,...bold.flat(),...marked.flat()])].sort((a,b)=>a-b),within=(list,at)=>list.some(([a,b])=>at>=a&&at<b);
  for(let i=0;i+1<edges.length;i++){
   let bit=esc(said.slice(edges[i],edges[i+1]));
   if(within(bold,edges[i]))bit='<b>'+bit+'</b>';
   if(within(marked,edges[i]))bit='<mark class="highlight">'+bit+'</mark>';
   out+=bit;
  }
  return out;
 }
 const pages=p=>/[–,]/.test(p)?'pp. '+p:'p. '+p;
 function html(id,title){
  const all=outline(id),marked=marks(id),alone=all.length===1&&same(all[0].title,title);let n=0;
  const repaired=points(book[id]).some(p=>p[2]);
  const body=all.map(({id,title,note,parts})=>{
   const about=[/^(?:Chapter|Module) [\d.]+$/.test(note.s)?'':note.s.replace(/; /g,' · '),note.p&&pages(note.p)].filter(Boolean).map(esc).join(' · '),head=alone?'h2':'h3';
   return `<section class="kn-topic">${alone?'':`<h2 class="kn-title kn-mark" id="${id}">${esc(title)}</h2>`}${about?`<p class="kn-about">${about}</p>`:''}`+
    note.g.map(([h,list],i)=>`<${head} class="kn-head kn-mark" id="${parts[i].id}">${esc(h)}</${head}><ul>`+list.map(([t,page,r])=>
     `<li${/^\d{1,2}\. /.test(t)?' class="kn-sub"':''}><p data-para="${FIRST+n}">${rich(t,marked.get(n++))}</p>${page||r?` <small>${page?'p. '+esc(page):''}${r?' <span title="Put back in order from a jumbled page">◆</span>':''}</small>`:''}</li>`).join('')+'</ul>').join('')+'</section>';
  }).join('');
  return `${body}<p class="kn-key">The page in the book follows each point; it can be one page out.${repaired?' ◆ The text of that passage was jumbled and was put back in order, so check it in the book.':''}</p>`;
 }
 let unfolded=''; // The chapter whose earlier notes are open: a mark or "studied" draws it again, and must not close them.
 function dress(part){
  const guide=document.getElementById('guide-copy');
  if(!book[part.id]||!guide||guide.querySelector('.kn'))return;
  const now=document.createElement('section'),old=document.createElement('details');
  now.className='kn';now.setAttribute('aria-label','Key notes');now.innerHTML=html(part.id,document.querySelector('#viewport h1')?.textContent||part.title);
  old.className='kn-earlier';old.innerHTML='<summary>Earlier notes</summary>';
  if(unfolded!==part.id)unfolded='';old.open=!!unfolded;
  old.addEventListener('toggle',()=>{if(old.isConnected&&document.documentElement.dataset.pdMode!=='revise')unfolded=old.open?part.id:'';});
  // DSM-5 lays out its notes as the children of an article, so they get one again.
  const into=guide.tagName==='ARTICLE'?old.appendChild(document.createElement('article')):old;
  // Diagrams belong to the key notes as well; the revision list is opened by Revise.
  for(const el of [...guide.children])if(!el.matches('#coreyRevision,.module-diagrams,.figure')&&!(el.matches('.module-recap')&&/^\s*REVISE/.test(el.textContent)))into.append(el);
  guide.prepend(now);
  const last=guide.querySelector(':scope>.module-recap,:scope>#coreyRevision');if(last)last.before(old);else guide.append(old);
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

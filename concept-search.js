/* One local search index for Concept Lab. Built from the same compact chapter/title
   catalogue that drives navigation; lesson bodies and diagrams remain lazy-loaded. */
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PsychDeskConceptSearch=api;
})(typeof globalThis==='object'?globalThis:this,()=>{
 'use strict';
 const aliases={
  ocd:['obsessive compulsive'],ptsd:['posttraumatic stress'],adhd:['attention deficit hyperactivity','attention deficit'],
  gad:['generalized anxiety'],cbt:['cognitive behavior therapy','cognitive behavioral therapy'],ect:['electroconvulsive'],
  mdd:['major depressive'],bpd:['borderline personality'],asd:['autism spectrum'],rebt:['rational emotive'],
  dbt:['dialectical behavior','dialectical behavioral'],hpa:['hypothalamus pituitary adrenal','hypothalamic pituitary adrenal','hpa system'],
  tat:['thematic apperception'],iq:['intelligence quotient'],gas:['general adaptation'],did:['dissociative identity'],
  aspd:['antisocial personality'],eeg:['electroencephalogram','electroencephalography'],fmri:['functional magnetic resonance'],
  mri:['magnetic resonance'],pet:['positron emission tomography'],tms:['transcranial magnetic stimulation'],
  rem:['rapid eye movement','rem sleep'],nrem:['non rem','nonrem'],gaba:['gamma aminobutyric acid'],
  cns:['central nervous system'],pns:['peripheral nervous system'],ans:['autonomic nervous system'],
  tbi:['traumatic brain injury'],erp:['event related potential'],ltp:['long term potentiation']
 };
 // Unicode accents and punctuation, alternate spellings used across editions.
 function normalize(value){
  return String(value??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
   .replace(/behaviour/g,'behavior').replace(/colour/g,'color').replace(/judgement/g,'judgment')
   .replace(/organisation/g,'organization').replace(/isation/g,'ization').replace(/generalised/g,'generalized')
   .replace(/defence/g,'defense').replace(/labelling/g,'labeling').replace(/post[\s-]+traumatic/g,'posttraumatic')
   .replace(/['’]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');
 }
 // What was typed, and what an abbreviation stands for.
 const forms=q=>[q,...(Object.hasOwn(aliases,q)?aliases[q]:[]).map(normalize)];
 const tokens=s=>s.split(' ').filter(Boolean);
 const matches=(hay,words)=>words.every(w=>hay.includes(w));
 const starts=(hay,w)=>hay.some(t=>t.startsWith(w));
 function rank(r,q,words){
  if(r.titleNorm===q)return 1000;
  if(r.titleNorm.startsWith(q))return 850;
  if(r.titleNorm.includes(q))return 750;
  if(words.every(w=>starts(r.titleTokens,w)))return 650;
  if(matches(r.titleNorm,words))return 550;
  if(matches(r.allNorm,words)){
   const titleHits=words.filter(w=>r.titleNorm.includes(w)).length;
   return titleHits?300+titleHits*20:r.chapterNorm.includes(q)?220:r.bookNorm.includes(q)?160:140;
  }
  return 0;
 }
 function create(index,books=[]){
  // The book and lesson positions are intentionally unchanged: every result
  // opens the actual lesson, including the appended concepts in the seven books.
  const rows=index.flatMap((b,bi)=>{
   const book=books[bi]?.name||b.name||b.id,author=books[bi]?.by||b.by||'';
   const bookNorm=normalize(book+' '+author+' '+b.id);
   const chapters=b.chapters.map(normalize);
   return b.concepts.map(([title,ci],ni)=>{
    const titleNorm=normalize(title),chapterNorm=chapters[ci]||'';
    return {b:bi,n:ni,title,chapter:b.chapters[ci],book,bookNorm,titleNorm,chapterNorm,
     titleTokens:tokens(titleNorm),allNorm:titleNorm+' '+chapterNorm+' '+bookNorm};
   });
  });
  const byBook=index.map((_,bi)=>rows.filter(r=>r.b===bi));
  let lastKey=null,last=null;
  function search(raw,book=-1){
   const q=normalize(raw),key=book+'|'+q;
   if(key===lastKey)return last;
   const pool=book<0?rows:byBook[book]||[];
   if(!q){lastKey=key;return last=book<0?[]:pool;}
   const asked=forms(q).map((text,i)=>({text,words:tokens(text),penalty:i?25:0}));
   const scored=[];
   for(const row of pool){
    let score=0;
    for(const f of asked){const s=rank(row,f.text,f.words);if(s)score=Math.max(score,s-f.penalty);}
    if(score)scored.push([row,score]);
   }
   scored.sort((a,b)=>b[1]-a[1]||a[0].b-b[0].b||a[0].n-b[0].n);
   lastKey=key;return last=scored.map(([r])=>r);
  }
  return {size:rows.length,rows,search};
 }
 return {create,normalize,forms};
});

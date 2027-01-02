/* Opens the study notes of one book: the shared reader (shell.html) plus the book's own notes
   (<id>.json), joined here so that seven books do not each carry a copy of the reader. */
(root=>{
 'use strict';
 const slug=s=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);
 // The reader's own data format, built from the short one the notes are kept in.
 function expand(book){
  const offset=book.pdfOffset||0,chapters=[],studyParts=[],used=new Set();
  const span=p=>({printedStart:p[0],printedEnd:p[1],pdfStart:p[0]+offset,pdfEnd:p[1]+offset});
  book.chapters.forEach((c,i)=>{
   const id=book.id+'-ch'+String(i+1).padStart(2,'0'),module=id+'-m01',headings=[],notes=[],paragraphs=[],figures=[];
   const add=text=>20000+paragraphs.push(text)-1;
   for(const t of c.topics){
    let key=id+'-'+slug(t.title);while(used.has(key))key+='-2';used.add(key);
    const place={printedPage:t.page,pdfPage:t.page+offset};
    for(const f of t.pictures||[])figures.push({id:'diagram-'+(i+1)+'-'+(figures.length+1),headingId:key,number:(i+1)+'.'+(figures.length+1),title:f.title,caption:'',alt:f.title+'. '+f.says,
     image:'data:image/svg+xml,'+encodeURIComponent(f.svg).replace(/'/g,'%27'),width:f.width,height:f.height,...place});
    headings.push({id:key,title:t.title,level:1,...place,coverage:'explained'});
    notes.push({headingId:key,title:t.title,level:1,parentId:null,...place,explanation:t.text,paragraphIndex:add(t.text),
     bullets:t.points.map(([label,text])=>({label,explanation:text,paragraphIndex:add(text)})),
     takeaway:t.text,recall:{question:t.ask[0],answer:t.ask[1]},revise:t.points.map(([label,text])=>({label,text}))});
   }
   chapters.push({id,number:i+1,title:c.title,...span(c.pages),modules:[{id:module,number:(i+1)+'.1',title:c.title,...span(c.pages),headings,readingPartId:module}]});
   studyParts.push({id:module,chapterId:id,moduleId:module,moduleNumber:(i+1)+'.1',title:c.title,...span(c.pages),content:[{type:'paragraph',text:c.intro}],
    studySections:[],deepContentStart:1,deepTopics:[],topicNotes:[],selfCheck:c.topics.map((t,j)=>({topicId:notes[j].headingId,question:t.ask[0],answer:t.ask[1]})),classroomNotes:notes,classroomParagraphs:paragraphs,
    classroomFigures:figures,keyVocabulary:[],learningObjectives:[],chapterSummary:[],coverageSummary:{factNotes:c.topics.reduce((n,t)=>n+t.points.length,0)}});
  });
  return {slug:book.id,storageKey:'psychdesk-reader:'+book.id,metadata:{title:book.title,authors:book.authors},pageMapping:{viewerPages:9999},chapters,appendices:[],backMatter:[],studyParts,
   coverage:{indexedChapterHeadings:book.topics,indexedTopicHeadings:book.topics,detailedFactPoints:book.points}};
 }
 const esc=s=>String(s).replace(/[&<>"'`$\\]/g,c=>'&#'+c.charCodeAt(0)+';');
 function join(shell,book){
  const edition=[book.edition,book.year].filter(Boolean).join(' · ');
  const words={id:book.id,title:book.title,short:book.short||book.title,authors:book.authors,by:book.by,about:book.about,caution:book.caution||'',example:book.example,
   edition,editionTail:book.edition?', '+book.edition:'',editionDot:edition?' · '+edition:''};
  return shell.replace(/\{\{(\w+)\}\}/g,(_,k)=>esc(words[k])).replace('/*BOOK*/',()=>JSON.stringify(expand(book)).replace(/</g,'\\u003c'));
 }
 async function open(id,data,shell,keyNotes){
  const tell=(name,value)=>{try{if(parent!==window)parent.PsychDeskCompanion?.[name]?.(value);}catch{}};
  try{
   let done=0;
   const get=async url=>{const r=await fetch(url);if(!r.ok)throw Error('Cannot load '+url+' (HTTP '+r.status+')');const text=await r.text();tell('progress',++done/2);return text;};
   const [html,notes]=await Promise.all([get('./study-notes/shell.html?v='+shell),get('./study-notes/'+id+'.json?v='+data)]);
   let page=join(html,JSON.parse(notes));
   // The key notes have to be there before the reader draws (key-notes/reader.js).
   if(keyNotes)page=page.replace('</head>',()=>'<script src="'+keyNotes+'"></'+'script></head>');
   document.open();document.write(page);document.close();
  }catch(e){
   document.querySelector('#loadStatus').innerHTML='<h1>Could not open this book</h1><p>Check your connection and reload the page.</p><pre style="white-space:pre-wrap"></pre>';
   document.querySelector('#loadStatus pre').textContent=String(e);tell('failed');
  }
 }
 if(typeof module==='object'&&module.exports)module.exports={expand,join};else root.openStudyNotes=open;
})(this);

/* Self-marked practice, using only original recall questions saved in the notes. */
(()=>{
 'use strict';
 const core=window.PsychDeskCore,h=core.esc;
 let pool=null,refs=[],loading=null,box=null,session=null,ticker=0;
 const sourceParts=new Map();
 const label=id=>window.PsychDeskTopics?.bookName(id)||id.replace(/-\d+e$|-2013$/,'').replaceAll('-',' ').replace(/^./,x=>x.toUpperCase());
 const groupBy=(rows,key)=>rows.reduce((groups,row)=>{const id=key(row);(groups[id]||=[]).push(row);return groups;},Object.create(null));
 const normalize=s=>String(s).trim().toLowerCase().replace(/\s+/g,' ');
 const source=x=>'./'+x.book+'.html#read='+encodeURIComponent(x.part)+(x.key?'&topic='+encodeURIComponent(x.key):'');
 async function readSelected(selected){
  const result=[];
  for(const b of refs){
   const groups=b.groups.filter(g=>selected.has(b.book+'|'+g.chapter));if(!groups.length)continue;
   let base=0;const ranges=b.parts.map((file,i)=>{const start=base;base+=b.sizes[i];return {file,start,end:base,size:b.sizes[i]};});
   const get=async part=>{
    const key=b.dir+'/'+part.file;
    if(!sourceParts.has(key))sourceParts.set(key,fetch(key).then(r=>{if(!r.ok)throw Error('Question source unavailable');return r.text()}).then(t=>{if(t.length!==part.size)throw Error('Question source has changed');return t}).catch(e=>{sourceParts.delete(key);throw e}));
    return sourceParts.get(key);
   };
   for(const g of groups){
    const relevant=ranges.filter(r=>r.start<g.at+g.length&&r.end>g.at);
    const pieces=await Promise.all(relevant.map(async part=>(await get(part)).slice(Math.max(0,g.at-part.start),Math.min(part.size,g.at+g.length-part.start))));
    const questions=JSON.parse(pieces.join(''));for(const q of questions)if(q.question&&q.answer)result.push({book:b.book,chapter:g.chapter,part:g.part,key:'',q:q.question,a:q.answer});
   }
  }return result;
 }
 const clock=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
 const stop=()=>clearInterval(ticker);
 function setup(){
  session=null;stop();
  const groups=groupBy([...pool,...refs.flatMap(b=>b.groups.map(g=>({...g,book:b.book,count:g.count})))],x=>x.book);
  const countRows=rows=>rows.reduce((n,x)=>n+(x.count||1),0);
  box.innerHTML='<form data-practice-setup><p>Choose individual chapters, or select a whole book.</p>'+Object.entries(groups).map(([book,rows])=>'<details><summary>'+h(label(book))+' · '+countRows(rows)+' questions</summary><label><input type="checkbox" data-practice-book> All chapters</label>'+Object.entries(groupBy(rows,x=>x.chapter)).map(([chapter,items])=>'<label class="practice-chapter"><input type="checkbox" name="chapter" value="'+h(book+'|'+chapter)+'"> '+h(chapter)+' ('+countRows(items)+')</label>').join('')+'</details>').join('')+'<label>Questions <input type="number" name="count" min="1" max="'+countRows([...pool,...refs.flatMap(b=>b.groups)])+'" value="10" required></label><label>Timer (minutes, 0 for no timer) <input type="number" name="timer" min="0" max="180" value="0" required></label><p data-practice-status role="status"></p><button class="primary" type="submit">Start practice</button></form>';
  const form=box.querySelector('form');form.addEventListener('change',e=>{if(e.target.matches('[data-practice-book]'))e.target.closest('details').querySelectorAll('[name=chapter]').forEach(c=>c.checked=e.target.checked)});
  form.addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(form),selected=new Set(f.getAll('chapter')),seen=new Set();
   const status=form.querySelector('[data-practice-status]'),button=form.querySelector('[type=submit]');
   button.disabled=true;status.textContent='Loading selected questions…';
   let more;try{more=await readSelected(selected)}catch{status.textContent='Some selected questions could not load. Try again when connected.';button.disabled=false;return}
   if(!form.isConnected)return;button.disabled=false;status.textContent='';
   const available=[...pool,...more].filter(x=>{let key=normalize(x.q)+'|'+normalize(x.a);if(!selected.has(x.book+'|'+x.chapter)||seen.has(key))return false;seen.add(key);return true});
   if(!available.length){form.querySelector('[data-practice-status]').textContent='Select at least one chapter.';return;}
   for(let i=available.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[available[i],available[j]]=[available[j],available[i]]}
   const count=Math.min(available.length,Number(f.get('count'))),minutes=Number(f.get('timer'));
   if(!Number.isInteger(count)||count<1)return;
   session={rows:available.slice(0,count),marked:[],index:0,started:Date.now(),deadline:minutes?Date.now()+minutes*60000:0,answer:'',reveal:false};
   question();ticker=setInterval(tick,250);
  });
 }
 function tick(){if(!box?.isConnected){stop();return;}if(!session||session.finished)return;if(session.deadline){const remaining=Math.max(0,Math.ceil((session.deadline-Date.now())/1000));const a=box.querySelector('[data-practice-time]');if(a)a.textContent=clock(remaining);if(!remaining)finish();}}
 function question(){
  const s=session,x=s.rows[s.index];
  box.innerHTML='<p>Question '+(s.index+1)+' of '+s.rows.length+(s.deadline?' · <span data-practice-time></span> remaining':'')+'</p><h3 tabindex="-1">'+h(x.q)+'</h3><label>Your answer (optional)<textarea rows="4" data-practice-answer>'+h(s.answer)+'</textarea></label>'+(s.reveal?'<div class="answer"><strong>Correct answer</strong><p>'+h(x.a)+'</p></div><div class="button-row"><button class="primary" data-grade="right">Right</button><button class="secondary" data-grade="wrong">Wrong</button></div>':'<button class="primary" data-reveal>Reveal answer</button>')+'<button class="link-btn" data-end>End test</button>';
  box.querySelector('textarea').addEventListener('input',e=>s.answer=e.target.value);
  box.querySelector('[data-reveal]')?.addEventListener('click',()=>{s.reveal=true;question();box.querySelector('[data-grade]')?.focus()});
  box.querySelectorAll('[data-grade]').forEach(b=>b.addEventListener('click',()=>{s.marked.push({x,right:b.dataset.grade==='right',answer:s.answer});s.index++;s.answer='';s.reveal=false;if(s.index===s.rows.length)finish();else{question();box.querySelector('h3').focus()}}));
  box.querySelector('[data-end]').addEventListener('click',()=>finish());tick();
 }
 function finish(){
  stop();const s=session;if(!s.finished){s.finished=Date.now();for(let i=s.marked.length;i<s.rows.length;i++)s.marked.push({x:s.rows[i],right:false,answer:'',unanswered:true})}
  const wrong=s.marked.filter(m=>!m.right),right=s.marked.length-wrong.length,total=s.rows.length,skipped=wrong.filter(m=>m.unanswered).length,done=total-skipped;
  box.innerHTML='<h3 tabindex="-1">Practice summary</h3><p><strong>'+(done?right+' of '+done+' correct · '+Math.round(right*100/done)+'%':'No question answered')+'</strong></p><p>'+(skipped?skipped+' not answered · ':'')+clock(Math.round((s.finished-s.started)/1000))+' elapsed</p>'+wrong.map(({x,answer,unanswered})=>'<details><summary>'+h(x.q)+'</summary><p>'+h(unanswered?'Not answered':answer||'No written answer')+'</p><p><strong>Correct answer:</strong> '+h(x.a)+'</p><a href="'+h(source(x))+'">Return to book topic</a></details>').join('')+'<div class="button-row">'+(wrong.length?'<button class="primary" data-save-wrong>'+(skipped?'Add wrong and unanswered questions to My cards':'Add wrong answers to My cards')+'</button>':'')+'<button class="secondary" data-restart>Start another practice session</button></div><p data-practice-status role="status"></p>';
  box.querySelector('[data-restart]').onclick=setup;
  box.querySelector('[data-save-wrong]')?.addEventListener('click',()=>{
   const cards=core.getData().cards,seen=new Set(cards.map(c=>normalize(c.question)+'|'+normalize(c.answer))),fresh=[];
   for(const {x} of wrong){const key=normalize(x.q)+'|'+normalize(x.a);if(seen.has(key))continue;seen.add(key);fresh.push({id:core.id(),question:x.q,answer:x.a,subjectId:'',due:core.today(),interval:0,reps:0,sourceInfo:{kind:'study-notes',bookId:x.book,partId:x.part,topicId:x.key||''}})}
   const status=box.querySelector('[data-practice-status]');if(!fresh.length){status.textContent='All matching cards already exist.';return;}
   if(core.commitChange(()=>cards.push(...fresh)))status.textContent=fresh.length+(fresh.length===1?' card':' cards')+' added to My cards, ready to review.';else status.textContent='Could not save cards; your results are unchanged.';
  });
  box.querySelector('h3').focus();
 }
 async function mount(target){
  box=target;if(session){if(session.finished)finish();else{question();stop();ticker=setInterval(tick,250);}return;}box.innerHTML='<button type="button" class="primary" data-start-practice>Set up practice test</button>';
  box.querySelector('button').onclick=async()=>{const current=box;current.textContent='Loading existing questions…';try{if(!pool){loading ||= Promise.all(['study-notes/practice-index.json','study-notes/practice-sources.json?v=2'].map(url=>fetch(url).then(r=>{if(!r.ok)throw Error('Could not load questions');return r.json()})));[pool,refs]=await loading}if(current.isConnected){box=current;setup()}}catch(e){loading=null;if(current.isConnected){mount(current);current.append(document.createTextNode(' Could not load questions. Try again.'))}}};
 }
 // A test that was left waits, its clock running, and goes on when Concept Lab is opened again.
 window.addEventListener('psychdesk:tab-changed',()=>{if(!box?.isConnected)stop();});
 window.addEventListener('psychdesk:session-reset',()=>{stop();session=null;});
 window.PsychDeskPractice={mount};
})();

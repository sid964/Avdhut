/* Self-marked practice, using only original recall questions saved in the notes. */
(()=>{
 'use strict';
 const core=window.PsychDeskCore,h=core.esc;
 let pool=null,loading=null,box=null,session=null,ticker=0;
 const label=id=>id.replace(/-\d+e$|-2013$/,'').replaceAll('-',' ').replace(/^./,x=>x.toUpperCase());
 const groupBy=(rows,key)=>rows.reduce((groups,row)=>{const id=key(row);(groups[id]||=[]).push(row);return groups;},Object.create(null));
 const normalize=s=>String(s).trim().toLowerCase().replace(/\s+/g,' ');
 const source=x=>'./'+x.book+'.html#read='+encodeURIComponent(x.part)+'&topic='+encodeURIComponent(x.key);
 const clock=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
 const stop=()=>clearInterval(ticker);
 function setup(){
  session=null;stop();
  const groups=groupBy(pool,x=>x.book);
  box.innerHTML='<form data-practice-setup><p>Choose individual chapters, or select a whole book.</p>'+Object.entries(groups).map(([book,rows])=>'<details><summary>'+h(label(book))+' · '+rows.length+' questions</summary><label><input type="checkbox" data-practice-book> All chapters</label>'+Object.entries(groupBy(rows,x=>x.chapter)).map(([chapter,items])=>'<label class="practice-chapter"><input type="checkbox" name="chapter" value="'+h(book+'|'+chapter)+'"> '+h(chapter)+' ('+items.length+')</label>').join('')+'</details>').join('')+'<label>Questions <input type="number" name="count" min="1" max="1000" value="10" required></label><label>Timer (minutes, 0 for no timer) <input type="number" name="timer" min="0" max="180" value="0" required></label><p data-practice-status role="status"></p><button class="primary" type="submit">Start practice</button></form>';
  const form=box.querySelector('form');form.addEventListener('change',e=>{if(e.target.matches('[data-practice-book]'))e.target.closest('details').querySelectorAll('[name=chapter]').forEach(c=>c.checked=e.target.checked)});
  form.addEventListener('submit',e=>{e.preventDefault();const f=new FormData(form),selected=new Set(f.getAll('chapter')),seen=new Set(),available=pool.filter(x=>{let key=normalize(x.q)+'|'+normalize(x.a);if(!selected.has(x.book+'|'+x.chapter)||seen.has(key))return false;seen.add(key);return true});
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
  const wrong=s.marked.filter(m=>!m.right),right=s.marked.length-wrong.length,total=s.rows.length;
  box.innerHTML='<h3 tabindex="-1">Practice summary</h3><p><strong>'+right+' / '+total+' · '+Math.round(right*100/total)+'%</strong></p><p>'+total+' questions · '+right+' correct · '+wrong.length+' incorrect or unanswered · '+clock(Math.round((s.finished-s.started)/1000))+' elapsed</p>'+wrong.map(({x,answer,unanswered})=>'<details><summary>'+h(x.q)+'</summary><p>'+h(unanswered?'Not answered':answer||'No written answer')+'</p><p><strong>Correct answer:</strong> '+h(x.a)+'</p><a href="'+h(source(x))+'">Return to book topic</a></details>').join('')+'<div class="button-row">'+(wrong.length?'<button class="primary" data-save-wrong>Add incorrect answers to My cards</button>':'')+'<button class="secondary" data-restart>Start another practice session</button></div><p data-practice-status role="status"></p>';
  box.querySelector('[data-restart]').onclick=setup;
  box.querySelector('[data-save-wrong]')?.addEventListener('click',()=>{
   const cards=core.getData().cards,seen=new Set(cards.map(c=>normalize(c.question)+'|'+normalize(c.answer))),fresh=[];
   for(const {x} of wrong){const key=normalize(x.q)+'|'+normalize(x.a);if(seen.has(key))continue;seen.add(key);fresh.push({id:core.id(),question:x.q,answer:x.a,subjectId:'',due:core.today(),interval:0,reps:0,sourceInfo:{kind:'study-notes',bookId:x.book,partId:x.part,topicId:x.key}})}
   const status=box.querySelector('[data-practice-status]');if(!fresh.length){status.textContent='All matching cards already exist.';return;}
   if(core.commitChange(()=>cards.push(...fresh)))status.textContent=fresh.length+' cards added.';else status.textContent='Could not save cards; your results are unchanged.';
  });
  box.querySelector('h3').focus();
 }
 async function mount(target){
  box=target;if(session){if(session.finished)finish();else{question();stop();ticker=setInterval(tick,250);}return;}box.innerHTML='<button type="button" class="primary" data-start-practice>Set up practice test</button>';
  box.querySelector('button').onclick=async()=>{const current=box;current.textContent='Loading existing questions…';try{if(!pool){loading ||= fetch('study-notes/practice-index.json').then(r=>{if(!r.ok)throw Error('Could not load questions');return r.json()});pool=await loading}if(current.isConnected){box=current;setup()}}catch(e){loading=null;if(current.isConnected){mount(current);current.append(document.createTextNode(' Could not load questions. Try again.'))}}};
 }
 window.addEventListener('psychdesk:tab-changed',()=>{stop();session=null});
 window.PsychDeskPractice={mount};
})();

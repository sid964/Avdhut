/* Joins an open study book to the PsychDesk window around it: one header instead of two,
   and the book follows PsychDesk's light or dark theme until the reader picks a paper. */
(()=>{
 'use strict';
 const root=document.documentElement,PICKED='psychdesk-reader-paper-picked';
 const read=key=>{try{return localStorage.getItem(key);}catch{return null;}};
 root.dataset.book=location.pathname.split('/').pop().replace('.html','');
 // --- Theme ---------------------------------------------------------------
 const dark=()=>read('psychdesk-theme')!=='light';
 function follow(){if(read(PICKED)||!document.body)return;const want=dark()?'dark':'sepia';if(document.body.dataset.theme!==want)document.body.dataset.theme=want;}
 follow();new MutationObserver(follow).observe(document.body,{attributes:true,attributeFilter:['data-theme']});
 addEventListener('storage',event=>{if(event.key==='psychdesk-theme')follow();});
 const picked=event=>{if(event.isTrusted&&event.target.closest('[data-theme-choice],#themeChoice'))try{localStorage.setItem(PICKED,'1');}catch{}};
 document.addEventListener('click',event=>{if(event.target.closest('[data-theme-choice]'))picked(event);},true);
 document.addEventListener('change',picked,true);
 // --- Header --------------------------------------------------------------
 let desk=null;try{desk=parent!==window&&parent.PsychDeskCompanion||null;}catch{}
 if(!desk)return;
 root.classList.add('is-embedded');
 const icon=d=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>';
 const ICON={rail:'<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="m14 9 3 3-3 3"/>',back:'<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',tools:'<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/>',focus:'<path d="M15 3h6v6"/><path d="m21 3-7 7"/><path d="m3 21 7-7"/><path d="M9 21H3v-6"/>',leave:'<path d="m14 10 7-7"/><path d="M20 10h-6V4"/><path d="m3 21 7-7"/><path d="M4 14h6v6"/>'};
 const make=(name,label,html,run)=>{const b=document.createElement('button');b.type='button';b.className='pd-bar '+name;b.setAttribute('aria-label',label);b.title=label;b.innerHTML=html;b.addEventListener('click',run);return b;};
 const bar=()=>document.getElementById('topbar')||document.querySelector('body>header');
 function sync(){const s=desk.state(),r=document.querySelector('.pd-rail');if(r)r.hidden=s.rail!=='hidden'||s.focus;const t=document.querySelector('.pd-tools'),f=document.querySelector('.pd-focus');if(t)t.setAttribute('aria-pressed',String(s.tools));if(f&&f.getAttribute('aria-pressed')!==String(s.focus)){const label=s.focus?'Leave focus mode':'Focus mode';f.setAttribute('aria-pressed',String(s.focus));f.setAttribute('aria-label',label);f.title=label;f.innerHTML=icon(s.focus?ICON.leave:ICON.focus);}}
 function join(){
  const head=bar();if(!head||head.querySelector('.pd-back'))return;
  const start=head.querySelector('.top-start')||head.firstElementChild,end=head.querySelector('.top-end')||head.lastElementChild;if(!start||!end)return;
  start.prepend(make('pd-rail','Show sidebar',icon(ICON.rail),()=>desk.rail()),make('pd-back','Back to Bookshelf',icon(ICON.back)+'<span>Bookshelf</span>',()=>desk.exit()));
  const split=document.createElement('span');split.className='pd-split';
  end.append(split,make('pd-tools','Dictionary and sticky notes',icon(ICON.tools),()=>{desk.tools();sync();}),make('pd-focus','Focus mode',icon(ICON.focus),()=>{desk.focus();sync();}));
  const caption=head.querySelector('.top-caption'),home=document.getElementById('homeBtn');
  if(caption&&home){caption.style.cursor='pointer';caption.title='Book overview';caption.addEventListener('click',()=>document.getElementById('homeBtn')?.click());}
  sync();
 }
 join();if(bar())new MutationObserver(join).observe(bar(),{childList:true});
 addEventListener('psychdesk:reader-sync',sync);
 addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&!event.altKey&&!event.shiftKey&&event.key==='\\'){event.preventDefault();desk.rail();}});
 desk.ready();
})();

'use strict';
// A laptop with a touchscreen: the mouse stays the main pointer, "@media(hover:hover)" is true, and fingers come on top.
// Playwright's own hasTouch makes a tablet of it (no mouse), so the pointers are set for the browser and the touches are
// sent through its protocol, as the screen would. ONLY=<part> runs one part.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.BASE_URL||'http://127.0.0.1:8765/',only=process.env.ONLY;
const LAPTOP=['--blink-settings=availablePointerTypes=6,primaryPointerType=4,availableHoverTypes=2,primaryHoverType=2','--touch-events=enabled'];
const GL=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
// One page with one sentence, written here so that no one's document is needed.
function smallPDF(sentence){
 const drawing='BT /F1 24 Tf 40 120 Td ('+sentence+') Tj ET',parts=['<</Type/Catalog/Pages 2 0 R>>','<</Type/Pages/Count 1/Kids[4 0 R]>>','<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>',
  '<</Type/Page/Parent 2 0 R/MediaBox[0 0 460 200]/Resources<</Font<</F1 3 0 R>>>>/Contents 5 0 R>>','<</Length '+drawing.length+'>>stream\n'+drawing+'\nendstream'];
 let out='%PDF-1.4\n';const at=parts.map((body,i)=>{const start=out.length;out+=(i+1)+' 0 obj'+body+'endobj\n';return start;}),table=out.length;
 out+='xref\n0 6\n0000000000 65535 f \n'+at.map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer<</Size 6/Root 1 0 R>>\nstartxref\n'+table+'\n%%EOF';
 return Buffer.from(out,'latin1');
}
(async()=>{
 const failed=[],browsers=await Promise.all([['--disable-3d-apis'],GL].map(more=>chromium.launch({args:[...LAPTOP,...more],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})})));
 const open=async({solid=false,hash='',motion='reduce'}={})=>{
  const context=await browsers[+solid].newContext({viewport:{width:1440,height:800},serviceWorkers:'block',reducedMotion:motion}),page=await context.newPage(),line=await context.newCDPSession(page);
  page.errors=[];page.setDefaultTimeout(20000);page.on('pageerror',e=>page.errors.push(e.message));
  await page.addInitScript(()=>{if(window===top)localStorage.setItem('psychdesk-tour-v1','done');});
  await page.route(u=>!u.href.startsWith(base)&&!u.href.startsWith('blob:'),r=>r.abort());
  await page.goto(base+hash);await page.waitForFunction(()=>window.PsychDeskCore?.ready);
  assert.deepEqual(await page.evaluate(()=>['(pointer:fine)','(hover:hover)','(any-pointer:coarse)'].map(q=>matchMedia(q).matches)),[true,true,true],'This browser is a laptop with a touchscreen');
  const send=(type,x,y,timestamp)=>line.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,radiusX:10,radiusY:10}],...(timestamp?{timestamp}:{})});
  page.tap=async(x,y)=>{await send('touchStart',x,y);await send('touchEnd');};
  page.tapOn=async target=>{const spot=typeof target==='string'?page.locator(target).first():target;await spot.scrollIntoViewIfNeeded();const b=await spot.boundingBox();await page.tap(b.x+b.width/2,b.y+b.height/2);};
  // Eight moves, 10 ms apart. The times are written on the events, so a slow machine makes the same flick as a fast one.
  page.flick=async(x,y,by,down=0)=>{const from=Date.now()/1000,sent=[send('touchStart',x,y,from)];for(let i=1;i<=8;i++)sent.push(send('touchMove',x+by*i/8,y+down*i/8,from+i*.01));sent.push(send('touchEnd',0,0,from+.09));await Promise.all(sent);};
  page.done=async()=>{assert.deepEqual(page.errors,[]);await context.close();};return page;
 };
 const part=async(name,run)=>{if(only&&only!==name)return;try{await run();console.log('ok   '+name);}catch(e){failed.push(name);console.log('FAIL '+name+': '+e.message.split('\n').slice(0,8).join(' '));}};
 const input=where=>where.evaluate(()=>document.documentElement.dataset.input||'');
 const book=async(page)=>{const frame=await (await page.waitForSelector('#companionWorkspace iframe')).contentFrame();await frame.waitForFunction(()=>document.querySelector('.pd-tools')&&document.querySelectorAll('p[data-para]').length>5);return frame;};
 await Promise.all([
  part('hover',async()=>{ // What a finger has touched does not stay lit; the mouse lights it up as always.
   const page=await open();await page.evaluate(()=>PsychDeskCore.setTab('dictionary'));
   const button='.rail-link[data-tab=timeline]',look=()=>page.evaluate(sel=>{const c=getComputedStyle(document.querySelector(sel));return [c.backgroundColor,c.color,c.opacity].join(' ');},button),plain=await look();
   // How long the browser goes on counting a touched button as pointed at differs between computers, so the test holds it there.
   const css=await page.context().newCDPSession(page);await css.send('DOM.enable');await css.send('CSS.enable');
   const {root}=await css.send('DOM.getDocument'),{nodeId}=await css.send('DOM.querySelector',{nodeId:root.nodeId,selector:button});
   await page.tapOn('#main h1');await css.send('CSS.forcePseudoState',{nodeId,forcedPseudoClasses:['hover']});
   assert.equal(await look(),plain,'After a touch');assert.equal(await input(page),'touch');
   await page.mouse.move(700,500);assert.notEqual(await look(),plain,'With the mouse');assert.equal(await input(page),'');await page.done();
  }),
  part('review',async()=>{ // A swipe rates the card and is not also taken by the browser, and the hint is the right one.
   const page=await open();
   await page.evaluate(()=>PsychDeskCore.commitChange(d=>{for(const id of ['a','b'])d.cards.push({id,question:'Question '+id,answer:'Answer '+id,subjectId:'cog',due:'2026-01-01',interval:0,reps:0});}));
   await page.evaluate(()=>PsychDeskCore.setTab('cards'));await page.locator('[data-action=beginReview]').click();await page.locator('#reviewRoom').waitFor();
   const hints=()=>page.evaluate(()=>[...document.querySelectorAll('#reviewRoom .review-hint')].filter(e=>e.checkVisibility()).map(e=>e.textContent));
   await page.keyboard.press('Space');await page.locator('#reviewRoom .review-btns').waitFor();assert.deepEqual(await hints(),['Keys 1 to 4 rate the card.']);
   await page.evaluate(()=>{window.taken=0;document.addEventListener('pointercancel',()=>taken++,true);});
   const before=await page.locator('#reviewRoom header span').innerText();await page.flick(600,720,300);
   await page.waitForFunction(text=>document.querySelector('#reviewRoom header span').innerText!==text,before);
   assert.equal(await page.evaluate(()=>taken),0,'The browser left the sideways swipe to the card');
   await page.flick(900,720,-300);await page.locator('#reviewRoom .review-btns').waitFor();assert.deepEqual(await hints(),['Swipe left for Again or right for Good.']);await page.done();
  }),
  part('pdf',async()=>{ // The handles of a touch selection move it without any pointer event; the highlight must have the words that are marked.
   const page=await open();await page.evaluate(()=>PsychDeskCore.setTab('reader'));
   await page.locator('#localReaderFile').setInputFiles({name:'made-up.pdf',mimeType:'application/pdf',buffer:smallPDF('Memory is rebuilt, not replayed')});
   await page.locator('#readerTextLayer').getByText('Memory is rebuilt').waitFor();
   const mark=(from,to)=>page.evaluate(([from,to])=>{const text=document.createTreeWalker(document.querySelector('#readerTextLayer'),4).nextNode();getSelection().setBaseAndExtent(text,from,text,to);},[from,to]);
   for(const [from,to,words] of [[0,6,'Memory'],[0,17,'Memory is rebuilt']]){await mark(from,to);await page.waitForFunction(words=>document.querySelector('#readerSelectedText').textContent===words,words,{timeout:5000});}
   page.on('dialog',d=>d.accept(''));await page.tapOn('[data-reader=mark]');
   await page.waitForFunction(()=>PsychDeskCore.getData().pdfHighlights?.length===1);
   assert.equal(await page.evaluate(()=>PsychDeskCore.getData().pdfHighlights[0].text),'Memory is rebuilt');await page.done();
  }),
  part('book',async()=>{ // A passage is highlighted by touch, no button stays lit, and the Tools panel can be made wider with a finger.
   const page=await open({hash:'#companion/cognitive-psychology-sternberg-6e/read%3Dc1'}),frame=await book(page);
   const size=await frame.evaluate(()=>(state.highlights||[]).length);
   await frame.evaluate(()=>{const p=[...document.querySelectorAll('p[data-para]')].filter(e=>e.checkVisibility()&&e.textContent.length>40)[1];p.scrollIntoView({block:'center',behavior:'instant'});const text=document.createTreeWalker(p,4).nextNode();getSelection().setBaseAndExtent(text,0,text,Math.min(10,text.length));});
   await page.tapOn(frame.locator('#highlightAction'));await frame.waitForFunction(size=>state.highlights.length===size+1,size);
   const colour=()=>frame.evaluate(()=>getComputedStyle(document.querySelector('.pd-focus')).color),quiet=await colour();
   await page.tapOn(frame.locator('.pd-focus'));await frame.waitForFunction(()=>document.documentElement.classList.contains('pd-focused'));
   await page.tapOn(frame.locator('.pd-focus'));await frame.waitForFunction(()=>!document.documentElement.classList.contains('pd-focused'));
   await frame.waitForFunction(quiet=>getComputedStyle(document.querySelector('.pd-focus')).color===quiet,quiet,{timeout:5000});
   await page.tapOn(frame.locator('.pd-tools'));await page.locator('.companion-resizer').waitFor();
   const at=await page.locator('.companion-resizer').boundingBox(),wide=()=>page.evaluate(()=>document.querySelector('.companion-tools').getBoundingClientRect().width),before=await wide();
   const reach=await page.evaluate(([x,y])=>{let n=0;for(let i=-20;i<=30;i++)if(document.elementFromPoint(x+i,y)?.closest('.companion-resizer'))n++;return n;},[at.x,at.y+300]);
   assert.ok(reach>=20,'The edge has room for a finger: '+reach+' px');
   await page.flick(at.x+18,at.y+300,-60);assert.ok(await wide()>=before+50,'The panel follows the finger');assert.equal(await input(frame),'touch');await page.done();
  }),
  part('shelf',async()=>{ // A short flick turns one book on, a slow short drag does not, and an upward swipe still scrolls the page.
   const page=await open({solid:true,motion:'no-preference'});await page.waitForFunction(()=>document.querySelector('.shelf3d:not(.is-new,.shelf3d-wait) canvas'),null,{timeout:60000});
   const title=()=>page.evaluate(()=>document.querySelector('.shelf3d-title').textContent),b=await page.locator('.shelf3d canvas').boundingBox(),x=b.x+b.width/2,y=b.y+b.height*.45,first=await title();
   await page.flick(x,y,-80);await page.waitForFunction(first=>document.querySelector('.shelf3d-title').textContent!==first,first,{timeout:15000});
   const second=await title();await page.flick(x,y,80);await page.waitForFunction(first=>document.querySelector('.shelf3d-title').textContent===first,first,{timeout:15000});assert.notEqual(second,first);
   await page.flick(x,y+120,0,-240);await page.waitForFunction(()=>scrollY>100);assert.equal(await title(),first);await page.done();
  }),
  part('brain',async()=>{ // The lights of Concept Lab have no names on them. A finger reads the name first, then opens it.
   const page=await open({solid:true});await page.evaluate(()=>PsychDeskCore.setTab('concepts'));await page.locator('.clab-scene').waitFor();
   await page.evaluate(()=>document.querySelector('.clab-story').scrollIntoView({block:'start',behavior:'instant'}));
   const b=await page.locator('.clab-scene').boundingBox(),x=b.x+b.width*.68,y=b.y+b.height*.45;
   // The model is fetched and drawn first, which takes long without a graphics card. Pointing with the mouse opens nothing, so it can ask again and again.
   const tip=page.locator('.clab-tip.is-on');for(const end=Date.now()+90000;!await tip.count();){assert.ok(Date.now()<end,'The brain is ready');await page.mouse.move(x+Date.now()%2,y);await page.waitForTimeout(200);}
   await page.mouse.move(5,5);await tip.waitFor({state:'detached'});
   await page.tap(x,y);await tip.waitFor({state:'attached'});
   assert.equal(await page.evaluate(()=>document.querySelector('.clab').dataset.page),'home','One tap does not open anything');
   assert.match(await page.locator('.clab-tip').innerText(),/Tap again to open/);const name=await page.locator('.clab-tip strong').innerText();
   await page.tap(x,y);await page.waitForFunction(()=>document.querySelector('.clab')?.dataset.page==='lesson');
   assert.ok((await page.locator('.clab').innerText()).includes(name),'It opens the one that was named: '+name);await page.done();
  }),
 ]);
 await Promise.all(browsers.map(b=>b.close()));
 if(failed.length){console.error('Failed: '+failed.join(', '));process.exit(1);}
 console.log('Touchscreen laptop: all parts passed.');
})().catch(error=>{console.error(error);process.exit(1);});

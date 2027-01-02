'use strict';
// The 3D shelf with a software renderer. Guest only; serve on 127.0.0.1:8765.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
 for(const width of[1440,390]){
  const page=await browser.newPage({viewport:{width,height:width===390?844:900},serviceWorkers:'block'});page.setDefaultTimeout(60000);
  const problems=[],at=stage=>console.log('  '+width+' '+stage);page.on('pageerror',e=>problems.push(e.message)); // the last stage printed is the one that did not finish
  await page.addInitScript(()=>localStorage.setItem('psychdesk-tour-v1','done'));await page.goto(process.env.BASE_URL||'http://127.0.0.1:8765/');
  await page.waitForFunction(()=>window.PsychDeskShelf3D);
  const state=()=>page.evaluate(()=>PsychDeskShelf3D.state()),still=async()=>{await page.waitForTimeout(200);await page.waitForFunction(()=>!PsychDeskShelf3D.state().moving);};
  at('still');
  await still(); // the loop stops when nothing moves
  const canvas=page.locator('.shelf3d canvas');
  // In the wave no book stands behind the words under it, however long the name is. Measured in the picture itself, with
  // the words hidden: what is left where they stood has to be the bare page.
  at('names clear of the books');
  for(const book of [0,2,4,10]){
   await page.locator('.shelf3d-tools [data-shelf=index]').click();await page.locator('[data-go="'+book+'"]').click();await still();assert.equal((await state()).active,book);
   const lines=await page.evaluate(()=>['title','meta','about','go'].flatMap(name=>{const e=document.querySelector('.shelf3d-'+name);if(!e?.offsetWidth)return [];const r=document.createRange();r.selectNodeContents(e);return [...r.getClientRects()].filter(b=>b.width>1).map(b=>[name,b.x,b.y,b.width,b.height]);}));
   assert.ok(lines.some(l=>l[0]==='title')&&lines.every(l=>l[2]>0&&l[2]+l[4]<=(width===390?844:900)),'the words are on the first screen');
   const hide=await page.addStyleTag({content:'.shelf3d-info,.shelf3d-tools,.shelf3d-tag{visibility:hidden!important}'}),shot=(await page.screenshot()).toString('base64');await hide.evaluate(e=>e.remove());
   const covered=await page.evaluate(async([shot,lines])=>{
    const picture=new Image();picture.src='data:image/png;base64,'+shot;await picture.decode();const c=document.createElement('canvas');c.width=picture.width;c.height=picture.height;const x=c.getContext('2d');x.drawImage(picture,0,0);
    return lines.map(([name,l,t,w,h])=>{const d=x.getImageData(Math.max(0,Math.round(l)),Math.round(t),Math.max(1,Math.round(w)),Math.max(1,Math.round(h))).data;let n=0;for(let i=0;i<d.length;i+=4)if(Math.max(d[i],d[i+1],d[i+2])>40)n++;return [name,Math.round(n/(d.length/4)*100)];}).filter(r=>r[1]>1);
   },[shot,lines]);
   assert.deepEqual(covered,[],'book '+book+': covers behind its words (% of each line)');
  }
  await page.locator('.shelf3d-tools [data-shelf=index]').click();await page.locator('[data-go="0"]').click();await still();
  await canvas.press('ArrowRight');await still();assert.equal((await state()).active,1);
  await canvas.press('ArrowLeft');await canvas.press('ArrowLeft');await still();assert.equal((await state()).active,11,'the row is endless');
  // An ordinary wheel over the books scrolls the page.
  at('wheel');
  const box=await canvas.boundingBox();await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.wheel(0,300);await page.waitForTimeout(300);
  assert.ok(await page.evaluate(()=>scrollY)>100);await page.evaluate(()=>scrollTo(0,0));
  at('shelf');
  await page.locator('[data-shelf=line]').click();await still();assert.equal((await state()).layout,1);
  // On the shelf each book stands once, spine beside spine, and nothing leans into its neighbour.
  const {shown}=await state();assert.equal(shown.length,12);assert.equal(new Set(shown.map(b=>b.book)).size,12);
  shown.slice(1).forEach((b,i)=>assert.ok(b.x-b.half>=shown[i].x+shown[i].half-.001,shown[i].book+' and '+b.book+' overlap'));
  assert.equal(await page.locator('.shelf3d-tag').isVisible(),false,'no name printed over the spines');
  at('wave, index');
  await page.locator('[data-shelf=wave]').click();
  await page.locator('.shelf3d-tools [data-shelf=index]').click();await page.locator('[data-go="1"]').click();await still();assert.equal((await state()).active,1);
  at('one book');
  await canvas.press('Enter');await still();assert.equal((await state()).mode,'detail');
  at('open and close');
  await page.locator('[data-shelf=open]').click();await still();assert.ok((await state()).open>.98);
  await page.keyboard.press('Escape');await page.waitForFunction(()=>!PsychDeskShelf3D.state().full);await still();
  assert.equal(await page.evaluate(()=>document.querySelector('.app-shell').inert),false);
  at('into the notes');
  await canvas.press('Enter');await still();await page.locator('.shelf3d-bar .shelf3d-read').click();
  await page.locator('#companionWorkspace').waitFor({state:'visible'});assert.match(await page.evaluate(()=>location.hash),/psychopathology/);
  await page.locator('.shelf3d-detail').waitFor({state:'hidden'});
  at('back from the notes');
  await page.frameLocator('#companionFrame').locator('.pd-back').click();await page.waitForTimeout(500);await still();assert.equal((await state()).active,1,'returns to the same book');
  at('another screen and back');
  await page.evaluate(()=>PsychDeskCore.setTab('focus'));await page.evaluate(()=>PsychDeskCore.setTab('today'));await still();assert.equal(await page.locator('.shelf3d canvas').count(),1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  at('reduced motion');
  await page.emulateMedia({reducedMotion:'reduce'});await page.locator('.shelf3d').waitFor({state:'detached'});assert.ok(await page.locator('.desk-book-cover').first().isVisible(),'reduced motion keeps the still shelf');
  assert.deepEqual(problems,[]);console.log('3D shelf',width,'OK');await page.close();
 }
 }finally{await browser.close();} // a browser left open would keep a failed check running until its time limit
})().catch(e=>{console.error(e);process.exitCode=1;});

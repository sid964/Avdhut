'use strict';
// The 3D shelf with a software renderer. Guest only; serve on 127.0.0.1:8765.
// Without --ignore-gpu-blocklist: with it the whole page is drawn by the software GPU, and GitHub's machines never finish.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const width of[1440,390]){
  const page=await browser.newPage({viewport:{width,height:width===390?844:900},serviceWorkers:'block'});page.setDefaultTimeout(60000);
  const problems=[],at=stage=>console.log('  '+width+' '+stage);page.on('pageerror',e=>problems.push(e.message)); // the last stage printed is the one that did not finish
  await page.addInitScript(()=>localStorage.setItem('psychdesk-tour-v1','done'));await page.goto('http://127.0.0.1:8765/');
  await page.waitForFunction(()=>window.PsychDeskShelf3D);
  const state=()=>page.evaluate(()=>PsychDeskShelf3D.state()),still=async()=>{await page.waitForTimeout(200);await page.waitForFunction(()=>!PsychDeskShelf3D.state().moving);};
  at('still');
  await still(); // the loop stops when nothing moves
  const canvas=page.locator('.shelf3d canvas');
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
  assert.equal(await page.locator('.shelf3d-detail').isVisible(),false);
  at('back from the notes');
  await page.frameLocator('#companionFrame').locator('.pd-back').click();await page.waitForTimeout(500);await still();assert.equal((await state()).active,1,'returns to the same book');
  at('another screen and back');
  await page.evaluate(()=>PsychDeskCore.setTab('focus'));await page.evaluate(()=>PsychDeskCore.setTab('today'));await still();assert.equal(await page.locator('.shelf3d canvas').count(),1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  at('reduced motion');
  await page.emulateMedia({reducedMotion:'reduce'});await page.locator('.shelf3d').waitFor({state:'detached'});assert.ok(await page.locator('.desk-book-cover').first().isVisible(),'reduced motion keeps the still shelf');
  assert.deepEqual(problems,[]);console.log('3D shelf',width,'OK');await page.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exitCode=1;});

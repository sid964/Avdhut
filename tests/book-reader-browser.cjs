const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=(process.env.BASE_URL||'http://127.0.0.1:8765/').replace(/\/$/,'');

function sample(id,subject){
 return {id,title:id,subject,author:'Sample Author',edition:'Test edition',chapters:[{
  id:'first',title:'First chapter',sections:[1,2].map(number=>({
   id:'part-'+number,title:'Part '+number,blocks:[{
    id:'opening',type:'paragraph',text:'This short sample only tests navigation and storage.'
   }]
  }))
 }]};
}
async function verify(browser,width){
 const context=await browser.newContext({viewport:{width,height:820},serviceWorkers:'block'});
 const page=await context.newPage();
 const fixture=[sample('sample-cognition','Cognitive Psychology'),sample('sample-methods','Research Methods')];
 await page.route('**/book-catalog.js?*',route=>route.fulfill({
  contentType:'application/javascript',body:'window.PsychDeskBookCatalog = '+JSON.stringify(fixture)+';'
 }));
 try{
  await page.addInitScript(()=>localStorage.setItem('psychdesk-tour-v1','done'));
  const part=name=>page.getByRole('heading',{name,exact:true}).waitFor(),button=name=>page.getByRole('button',{name,exact:true});
  await page.goto(base+'/index.html#books/sample-cognition/part-1/opening');
  await part('Part 1');
  await button('Next').click();await part('Part 2');
  await button('Mark chapter as read').click();
  await page.getByText('Chapter 1 of 1 · Read').waitFor();
  await button('Undo chapter completion').click();
  await page.getByText('Chapter 1 of 1 · In progress').waitFor();
  await button('Mark chapter as read').click();
  await button('Bookmark').click();
  // Opening the other book does not carry over the bookmark or the progress.
  await page.evaluate(()=>{location.hash='#books/sample-methods/part-1/opening'});
  await page.getByText(/sample-methods/i).first().waitFor();
  await button('Bookmark').waitFor();await page.getByText('Chapter 1 of 1 · In progress').waitFor();
  await page.evaluate(()=>{location.hash='#books/sample-cognition/part-2/opening'});
  await part('Part 2');await page.reload();
  await button('Bookmarked').waitFor();await page.getByText('Chapter 1 of 1 · Read').waitFor();
  await page.getByRole('button',{name:/Part 2 of 2/}).click();
  await page.getByRole('dialog',{name:'Go to a reading part'}).waitFor();
  await page.getByRole('slider',{name:'Reading part'}).press('Home');
  await button('Go to part').click();await part('Part 1');
  await page.goBack();await part('Part 2');
  // Reading records belong to one account.
  const read=()=>page.evaluate(()=>(PsychDeskCore.getData().bookReading||[]).flatMap(row=>row.completedChapters||[]).length);
  assert.equal(await read(),1);
  await page.evaluate(()=>PsychDeskCore.useStorageKey('psychdesk-user-test-bob'));assert.equal(await read(),0);
  await page.evaluate(()=>PsychDeskCore.useStorageKey('psychdesk-v1'));assert.equal(await read(),1);
  await page.goto(base+'/index.html#books/sample-cognition/part-1/opening');await part('Part 1');
  assert.ok(await page.locator('.bk-reader').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 }finally{await context.close()}
}
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const width of [390,1280])await verify(browser,width);
  console.log('Books browser smoke passed at phone and desktop widths.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});

/* Phase 10: a local Markdown fixture exercises PDF reader chrome without Drive or a paid API.
 * Original PDF geometry is preserved by the existing PDF.js canvas, not reflowed.
 */
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=(process.env.BASE_URL||'http://127.0.0.1:8765/').replace(/\/$/,'');
// Two pages with one sentence each, written here so that no one's document is needed.
function smallPDF(...sentences){
 const parts=['<</Type/Catalog/Pages 2 0 R>>','<</Type/Pages/Count '+sentences.length+'/Kids['+sentences.map((_,i)=>(4+i*2)+' 0 R').join(' ')+']>>','<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
 for(const [i,text] of sentences.entries()){
  const drawing='BT /F1 24 Tf 40 120 Td ('+text+') Tj ET';
  parts.push('<</Type/Page/Parent 2 0 R/MediaBox[0 0 460 200]/Resources<</Font<</F1 3 0 R>>>>/Contents '+(5+i*2)+' 0 R>>','<</Length '+drawing.length+'>>stream\n'+drawing+'\nendstream');
 }
 let out='%PDF-1.4\n';const at=parts.map((body,i)=>{const start=out.length;out+=(i+1)+' 0 obj'+body+'endobj\n';return start;}),table=out.length;
 out+='xref\n0 '+(parts.length+1)+'\n0000000000 65535 f \n'+at.map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer<</Size '+(parts.length+1)+'/Root 1 0 R>>\nstartxref\n'+table+'\n%%EOF';
 return Buffer.from(out,'latin1');
}
// The reader draws a real PDF with the copy of PDF.js kept on this site: no other server supplies code for it,
// and once it has been used it also works without a connection.
async function realPDF(browser){
 const context=await browser.newContext({viewport:{width:1280,height:800}}),page=await context.newPage(),foreign=[];
 await page.addInitScript(()=>localStorage.setItem('psychdesk-tour-v1','done'));
 context.on('request',request=>{const host=new URL(request.url()).host;if(!request.url().startsWith(base)&&/^https?:/.test(request.url())&&!/(^|\.)(gstatic|google|googleapis)\.com$/.test(host))foreign.push(host);});
 const file={name:'made-up.pdf',mimeType:'application/pdf',buffer:smallPDF('Memory is rebuilt, not replayed','Attention is limited')};
 const read=async()=>{
  await page.evaluate(()=>PsychDeskCore.setTab('reader'));
  await page.locator('#localReaderFile').setInputFiles(file);
  await page.locator('#readerTextLayer').getByText('Memory is rebuilt, not replayed').waitFor({timeout:15000});
  assert.ok(await page.evaluate(()=>{const c=document.querySelector('#readerCanvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let dark=0;for(let i=0;i<d.length;i+=4)if(d[i+3]&&d[i]<120)dark++;return dark>200;}),'the page is drawn');
  await page.locator('[data-reader="next"]').first().click();
  await page.locator('#readerTextLayer').getByText('Attention is limited').waitFor();
 };
 await page.goto(base+'/index.html');await page.waitForFunction(()=>window.PsychDeskReader&&navigator.serviceWorker.controller,null,{timeout:30000});
 await read();
 await page.evaluate(()=>PsychDeskImport.open());await page.locator('#studioImportFile').setInputFiles(file);
 await page.waitForFunction(()=>/Memory is rebuilt[\s\S]*Attention is limited/.test(document.querySelector('#studioImportText')?.value||''),null,{timeout:15000});
 await page.evaluate(()=>PsychDeskCore.closeModal());
 await context.setOffline(true);await page.reload();await page.waitForFunction(()=>window.PsychDeskReader&&document.querySelector('#main')?.children.length);
 await read();
 assert.deepEqual([...new Set(foreign)],[],'another server supplied something for the reader');
 await context.close();
}
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const width of [390,1280]){
   const context=await browser.newContext({viewport:{width,height:800},serviceWorkers:'block'});
   const page=await context.newPage();
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.goto(base+'/index.html',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>!!window.PsychDeskReader&&!!window.PsychDeskCore);
   const before=await page.evaluate(()=>JSON.stringify(window.PsychDeskCore.getData()));
   await page.evaluate(async()=>{
    const file=new File(['A note on stress and cognition.\n\nStudy safely.'],'reading.md',{type:'text/markdown'});
    await window.PsychDeskReader.openLocal(file);
   });
   await page.locator('.reader-book-shell').waitFor();
   assert.match(await page.locator('#readerMarkdown').innerText(),/A note on stress/);
   const mode=await page.locator('.reader-book-shell').getAttribute('data-reader-tone');
   await page.getByRole('button',{name:'Change reading appearance'}).click();
   assert.notEqual(await page.locator('.reader-book-shell').getAttribute('data-reader-tone'),mode);
   await page.getByRole('button',{name:'Change reading appearance'}).click();
   await page.getByRole('button',{name:'Change reading appearance'}).click();
   assert.equal(await page.locator('.reader-book-shell').getAttribute('data-reader-tone'),mode);
   assert.match(await page.locator('.reader-hero').innerText(),/reading.md/);
   assert.ok(await page.locator('#readerMarkdown').isVisible(),'reader content remains after tone changes');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth<=3),'reader overflows at '+width);
   await page.locator('[data-reader="back"]').click();
   await page.getByRole('heading',{name:'Book reader.'}).waitFor();
   assert.ok(await page.locator('#localReaderFile').count(),'local file picker remains accessible');
   await page.evaluate(()=>window.PsychDeskCore.setTab('files'));
   await page.getByRole('heading',{name:'Library',exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>JSON.stringify(window.PsychDeskCore.getData())),before,'reader and Drive navigation must not mutate study data');
   assert.deepEqual(errors,[],'reader runtime errors at '+width);
   await context.close();
  }
  await realPDF(browser);
  console.log('PHASE10_BROWSER_PASS reader tones, local document, Drive separation, data safety and layout');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});

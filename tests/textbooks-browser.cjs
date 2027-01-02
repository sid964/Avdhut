'use strict';
// The Books section with a small made-up book: adding a zip, a .md and a PDF, reading, searching,
// moving between a chapter and its notes, and keeping the file after a reload.
// Guest only; serve the repository on 127.0.0.1:8765. No cloud access.
const assert=require('node:assert/strict'),zlib=require('node:zlib'),{createHash}=require('node:crypto'),{chromium}=require('playwright');
const base=process.env.BASE_URL||'http://127.0.0.1:8765/';
const text=['# Front matter','','# One: Signals','','A **first** passage about neurons & <b>no markup</b>.','','2 One: Signals','','- alpha','','- beta','','| Name | Use |','|:--- |:--- |','| Ion | Charge |','','# Two: Sleep','','A passage about dreaming.','','12 Two: Sleep','','The last line about dreaming.'].join('\n');
const md=Buffer.from(text),pdf=Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 0/Kids[]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');
const sha=b=>createHash('sha256').update(b).digest('hex'),id='biopsychology-pinel-11e';
const data='window.PsychDeskTextbooks='+JSON.stringify([{id,title:'Biopsychology',by:'Test',files:{md:{size:md.length,sha:sha(md),starts:[3,17],end:23},pdf:{size:pdf.length,sha:sha(pdf),starts:[5,14],offset:4,end:20}},chapters:[['Signals',1,id+'-ch01-m01'],['Sleep',10,id+'-ch02-m01']]}])+';';
function zip(name,body){
 const packed=zlib.deflateRawSync(body),n=Buffer.from(name),local=Buffer.alloc(30),head=Buffer.alloc(46),end=Buffer.alloc(22);
 local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(8,8);local.writeUInt32LE(packed.length,18);local.writeUInt32LE(body.length,22);local.writeUInt16LE(n.length,26);
 head.writeUInt32LE(0x02014b50,0);head.writeUInt16LE(8,10);head.writeUInt32LE(packed.length,20);head.writeUInt32LE(body.length,24);head.writeUInt16LE(n.length,28);
 end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);end.writeUInt32LE(46+n.length,12);end.writeUInt32LE(30+n.length+packed.length,16);
 return Buffer.concat([local,n,packed,head,n,end]);
}
(async()=>{
 const browser=await chromium.launch({args:['--no-sandbox','--disable-3d-apis']}),ctx=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block',reducedMotion:'reduce'});
 await ctx.addInitScript(()=>localStorage.setItem('psychdesk-tour-v1','done'));
 const page=await ctx.newPage(),problems=[],sent=[];page.on('pageerror',e=>problems.push(e.message));page.on('request',r=>{if(r.method()!=='GET')sent.push(r.url());});page.setDefaultTimeout(20000);
 try{
  // The real list, with nothing added yet.
  await page.goto(base+'textbooks.html');await page.locator('.shelf>details').first().waitFor();assert.equal(await page.locator('.shelf>details').count(),12);
  await page.locator('.shelf summary').first().click();await page.locator('.shelf .chapters a').first().click();
  await page.getByText('Add this book to read it here').waitFor().catch(()=>{});
  assert.match(await page.locator('.add').innerText(),/kept only in this browser/);

  await page.route('**/textbooks-data.js*',r=>r.fulfill({contentType:'text/javascript',body:data}));
  await page.goto(base+'textbooks.html#');await page.reload();
  await page.locator('#files').setInputFiles([{name:'books.zip',mimeType:'application/zip',buffer:zip('folder/Bio.md',md)},{name:'other.md',mimeType:'text/markdown',buffer:Buffer.from('# Something else')}]);
  await page.getByText('Ready · text').waitFor();
  assert.match(await page.locator('.add').innerText(),/other\.md is not one of the twelve/);

  // Reading: safe text, page marks, a table, and only this chapter.
  await page.goto(base+'textbooks.html#'+id+'/c1');await page.locator('.text h1').getByText('Signals').waitFor();
  assert.equal(await page.locator('.text p b').count(),0);assert.match(await page.locator('.text').innerText(),/<b>no markup<\/b>/);
  assert.equal(await page.locator('.text ul>li').count(),2);assert.equal(await page.locator('.text td').count(),2);
  assert.equal(await page.locator('.tb-page').innerText(),'P. 2');assert.doesNotMatch(await page.locator('.text').innerText(),/dreaming|Front matter/);
  await page.locator('.bar input').fill('last line');await page.keyboard.press('Enter');
  await page.locator('.found a').first().click();await page.locator('.is-found').getByText('The last line').waitFor();
  assert.match(page.url(),/c2\/l23$/);

  // The file is still there after a reload, and a printed page opens its chapter.
  await page.goto(base+'textbooks.html#'+id+'/p11');await page.reload();await page.locator('.text h1').getByText('Sleep').waitFor();
  await page.goto(base+'textbooks.html#');
  await page.locator('#files').setInputFiles([{name:'b.pdf',mimeType:'application/pdf',buffer:pdf},{name:'unknown.pdf',mimeType:'application/pdf',buffer:Buffer.concat([pdf,Buffer.from('\n')])}]);
  await page.getByText('Ready · PDF + text').waitFor();assert.equal(await page.locator('[data-which]').count(),1);
  await page.goto(base+'textbooks.html#'+id+'/c2');await page.locator('.sheet').waitFor();
  assert.match(await page.locator('.sheet').getAttribute('src'),/^blob:.*#page=14&/);
  await page.goto(base+'textbooks.html#'+id+'/p12');await page.waitForFunction(()=>document.querySelector('.sheet')?.src.includes('#page=16&'));
  await page.locator('[data-as=text]').click();await page.locator('.text').waitFor();

  // Inside PsychDesk: from the shelf to a chapter, to its notes, and back to the book.
  await page.goto(base);await page.locator('#deskBooks').waitFor();
  await page.locator('.desk-chapters summary').first().click();await page.locator('.desk-chapters li a').nth(1).click();
  await page.waitForURL(/#companion\/textbooks\//);
  await page.frameLocator('#companionFrame').locator('.text h1').getByText('Sleep').waitFor();
  await page.frameLocator('#companionFrame').locator('.bar').getByText('Notes').click();
  await page.waitForURL(new RegExp('#companion/'+id+'/read%3D'));
  await page.frameLocator('#companionFrame').locator('.classroom-source').first().click();
  await page.waitForURL(/#companion\/textbooks\/.*%2Fp\d+$/);await page.frameLocator('#companionFrame').locator('.text').waitFor();
  assert.deepEqual(problems,[]);assert.deepEqual(sent.filter(u=>u.startsWith(base)),[],'nothing is uploaded');
  console.log('TEXTBOOKS_BROWSER_OK');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

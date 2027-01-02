/* A damaged or unknown address still opens something to read: a "%" cut off in a message, a book that is not here,
   a screen of an earlier release. Every page, each address in a browser of its own. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const base=process.env.BASE_URL||'http://127.0.0.1:8765/',root=path.join(__dirname,'..');
const books=fs.readdirSync(root).filter(name=>name.endsWith('.html')&&name!=='index.html');
// What each page shows when it has opened: a book its reader, the app its first screen.
const open={book:()=>(document.body?.innerText||'').trim().length>800,app:()=>!document.querySelector('.first-paint-wait')&&(document.querySelector('#main:not([hidden]) h1')||document.querySelector('#companionWorkspace:not([hidden]) iframe'))};
const addresses=[
 ...books.flatMap(page=>[page+'#read=%E0%A4%A',page+'#%',page+'#read=no-such-chapter&topic=none']),
 'index.html#%','index.html#nonsense','index.html#pd-nonsense','index.html#pd-mindmap','index.html#books/%E0/x','index.html#companion/','index.html#companion/no-such-book/read',
 'index.html#companion/biological-psychology-14e/%E0','index.html#companion/biological-psychology-14e/read%3Dno-such-chapter'
];
(async()=>{
 const browser=await chromium.launch({args:['--disable-3d-apis']}),failed=[],queue=[...addresses];
 const visit=async address=>{
  const context=await browser.newContext({viewport:{width:1280,height:900},serviceWorkers:'block',reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
  await context.addInitScript(()=>localStorage.setItem('psychdesk-tour-v1','done'));await context.route(/gstatic|googleapis|google\.com/,route=>route.abort());
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(base+address);
  const shown=await page.waitForFunction(address.startsWith('index')?open.app:open.book,null,{timeout:12000}).then(()=>true,()=>false);
  // The address may be damaged again while the page is open. What is on the screen stays there.
  if(shown&&!address.startsWith('index')){await page.evaluate(()=>{location.hash='#read=%E0';return new Promise(done=>setTimeout(done,50));});if(!await page.evaluate(open.book))errors.push('a second damaged address emptied the page');}
  if(!shown||errors.length)failed.push(address+': '+(shown?'':'nothing shown ')+errors.join());
  await context.close();
 };
 try{
  await Promise.all([1,2,3,4].map(async()=>{while(queue.length)await visit(queue.shift());}));
  assert.deepEqual(failed.sort(),[]);console.log(addresses.length+' damaged and unknown addresses open a page');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});

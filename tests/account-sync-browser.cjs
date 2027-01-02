/* One Google account on several devices, and several people on one device, through the real firebase-sync.js.
   Google itself is support/google-stand-in.cjs: nothing is sent to an account. ONLY=<word> runs matching parts. */
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{google}=require('./support/google-stand-in.cjs');
// Google's window and Drive work on https and on localhost, not on 127.0.0.1.
const BASE=process.env.BASE_URL||'http://localhost:8765/';
let browser;
async function device(cloud,choose){
 const context=await browser.newContext({viewport:{width:1280,height:850},serviceWorkers:'block',reducedMotion:'reduce'}),link=await cloud.device(context,{choose}),errors=[],asked=[];
 await context.addInitScript(()=>localStorage.setItem('psychdesk-tour-v1','done'));
 const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
 const t={page,link,errors,asked,accept:true,
  async open(){await page.goto(BASE);await page.waitForFunction(()=>window.PsychDeskCore?.ready&&window.PsychDeskFirebase);},
  async account(){if(!await page.locator('#modalRoot .modal').count())await page.locator('#accountBtn').click();await page.getByRole('heading',{name:'Google account & study sync'}).waitFor();},
  async signIn(){await t.account();await page.getByRole('button',{name:'Continue with Google'}).click();},
  async ready(){await page.getByRole('button',{name:'Start studying'}).click();await t.says('✓ Synced');},
  async signOut(){await t.account();await page.getByRole('button',{name:'Sign out'}).click();await t.says('Sign in');},
  says:text=>page.waitForFunction(text=>document.querySelector('#accountBtn')?.textContent===text,text),
  // Written in the editor, as a person does.
  async write(title,body){await page.evaluate(()=>PsychDeskCloud.noteEditor());const form=page.locator('#noteForm');await form.getByText('Title, subject & tags').click();await form.locator('[name=title]').fill(title);await form.locator('[name=body]').fill(body);await form.getByRole('button',{name:'Done'}).click();await t.has(title+': '+body);await form.waitFor({state:'detached'});},
  edit:(title,body)=>page.evaluate(([title,body])=>PsychDeskCore.commitChange(d=>{const n=d.notes.find(n=>n.title===title);n.body=body;n.updatedAt=new Date().toISOString();}),[title,body]),
  notes:()=>page.evaluate(()=>PsychDeskCore.getData().notes.map(n=>n.title+': '+n.body).sort()),
  has:text=>page.waitForFunction(text=>PsychDeskCore.getData().notes.some(n=>(n.title+': '+n.body)===text),text),
  async close(){assert.deepEqual(errors,[]);await context.close();}};
 page.on('dialog',dialog=>{asked.push(dialog.message());return t.accept?dialog.accept():dialog.dismiss();});
 await t.open();return t;
}
const noted=(cloud,name)=>(cloud.study(name)?.notes||[]).map(n=>n.title+': '+n.body).sort();
async function until(what,check){for(let i=0;i<100;i++){if(check())return;await new Promise(done=>setTimeout(done,100));}assert.fail(what);}
const parts={
 async 'a save that arrives although its answer is lost'(){
  const cloud=google(),t=await device(cloud,'Alice'),saved=text=>until(text+' is saved',()=>noted(cloud,'Alice')[0]==='Trip: '+text);
  await t.signIn();await t.ready();await t.write('Trip','one');await saved('one');await t.says('✓ Synced');
  // It is this browser's own save, so there is nothing to choose between: not at once, and not after a reload.
  t.link.fail='after';await t.edit('Trip','two');await t.says('Sync paused');await saved('two');
  t.link.fail='';await t.edit('Trip','three');await t.account();await t.page.getByRole('button',{name:'Sync now'}).click();await saved('three');await t.says('✓ Synced');
  await t.page.evaluate(()=>PsychDeskCore.closeModal());
  t.link.fail='after';await t.edit('Trip','four');await t.says('Sync paused');await saved('four');await t.edit('Trip','five');
  t.link.fail='';await t.open();await saved('five');await t.says('✓ Synced');
  // But if another device saved in between, both versions are still kept and the person chooses.
  t.link.fail='after';await t.edit('Trip','six');await t.says('Sync paused');await saved('six');
  const phone=await device(cloud,'Alice');await phone.signIn();await phone.ready();await phone.edit('Trip','phone');await saved('phone');
  t.link.fail='';await t.edit('Trip','seven');await t.open();await t.says('Sync conflict');
  assert.deepEqual(await t.notes(),['Trip: seven']);assert.deepEqual(noted(cloud,'Alice'),['Trip: phone']);
  await t.close();await phone.close();
 },
 async 'first sign-in, a second device, and a reload'(){
  const cloud=google(),laptop=await device(cloud,'Alice');
  await laptop.write('Memory','written as a guest');
  await laptop.signIn();await laptop.ready();
  assert.match(laptop.asked.join(),/no PsychDesk data yet\. Import/);
  assert.deepEqual(noted(cloud,'Alice'),['Memory: written as a guest'],'work from before the first sign-in goes along');
  const phone=await device(cloud,'Alice');await phone.signIn();await phone.ready();
  assert.deepEqual(await phone.notes(),['Memory: written as a guest']);
  await phone.write('Attention','from the phone');await laptop.has('Attention: from the phone');await laptop.says('✓ Synced');
  await laptop.edit('Memory','changed on the laptop');await phone.has('Memory: changed on the laptop');
  // A reload finds the same person and the same work, and writes nothing.
  const revision=cloud.record('Alice').revision;await laptop.open();await laptop.says('✓ Synced');
  assert.equal((await laptop.notes()).length,2);assert.equal(cloud.record('Alice').revision,revision);
  await phone.account();await phone.page.locator('.account-more summary').first().click();
  const [file]=await Promise.all([phone.page.waitForEvent('download'),phone.page.getByRole('button',{name:'Download a backup'}).click()]);
  assert.deepEqual(JSON.parse(await require('node:fs/promises').readFile(await file.path(),'utf8')).notes.map(n=>n.title).sort(),['Attention','Memory'],'the account’s own backup file');
  await laptop.close();await phone.close();
 },
 async 'work done offline, and two devices that both changed'(){
  const cloud=google(),laptop=await device(cloud,'Alice'),phone=await device(cloud,'Alice');
  await laptop.signIn();await laptop.ready();await phone.signIn();await phone.ready();
  await laptop.write('Shared','first');await phone.has('Shared: first');await phone.says('✓ Synced');
  await laptop.link.goOffline();await laptop.edit('Shared','offline on the laptop');await laptop.says('Offline changes');
  assert.deepEqual(noted(cloud,'Alice'),['Shared: first']);
  await laptop.link.goOnline();await until('work done offline arrives later',()=>noted(cloud,'Alice')[0]==='Shared: offline on the laptop');await phone.has('Shared: offline on the laptop');
  // Now both change the same note, one of them offline. Nobody's words are replaced without asking.
  await laptop.link.goOffline();await laptop.edit('Shared','laptop');await phone.edit('Shared','phone');
  await until('the phone is saved',()=>noted(cloud,'Alice')[0]==='Shared: phone');
  await laptop.link.goOnline();await laptop.says('Sync conflict');
  assert.deepEqual(await laptop.notes(),['Shared: laptop']);assert.deepEqual(noted(cloud,'Alice'),['Shared: phone']);
  await laptop.account();await laptop.page.getByRole('button',{name:'Keep the account version'}).click();
  await laptop.has('Shared: phone');await laptop.says('✓ Synced');assert.match(laptop.asked.at(-1),/UNSYNCED/);
  await laptop.close();await phone.close();
 },
 async 'two tabs that save at the same moment'(){
  const cloud=google(),one=await device(cloud,'Alice');await one.signIn();await one.ready();await one.write('First','a');await one.write('Second','b');await until('saved',()=>noted(cloud,'Alice').length===2);await one.says('✓ Synced');
  const two=await one.page.context().newPage(),change=(page,title,body)=>page.evaluate(([title,body])=>PsychDeskCore.commitChange(d=>{d.notes.find(n=>n.title===title).body=body;}),[title,body]);
  await two.goto(BASE);await two.waitForFunction(()=>document.querySelector('#accountBtn')?.textContent==='✓ Synced');
  // The second tab has read the record and is about to write, when the first tab saves another note.
  const late=one.link.hold(two);await change(two,'Second','from the second tab');await late.reached;
  await change(one.page,'First','from the first tab');await until('the first tab is saved',()=>noted(cloud,'Alice').includes('First: from the first tab'));
  late.release();await two.waitForFunction(()=>{const text=document.querySelector('#accountBtn').textContent;return text!=='Saving…'&&text!=='Connecting…';});
  assert.deepEqual(noted(cloud,'Alice'),['First: from the first tab','Second: from the second tab']);
  // Not even for a moment: another device could have taken over a version without it.
  const texts=cloud.versions.map(v=>v.study.notes.map(n=>n.body).join()),first=texts.findIndex(text=>text.includes('from the first tab'));
  assert.ok(texts.slice(first).every(text=>text.includes('from the first tab')),'a later version lacks the first tab’s note');
  for(const page of [one.page,two])assert.equal(await page.evaluate(()=>PsychDeskCore.getData().notes.filter(n=>/from the/.test(n.body)).length),2);
  await one.close();
 },
 async 'the connection dialog stays still: keyboard and a slow press'(){
  const t=await device(google(),'Alice'),start=t.page.getByRole('button',{name:'Start studying'}),closed=()=>t.page.waitForFunction(()=>document.getElementById('setup-overlay').hidden);
  // It looks at the status twice a second; three looks are enough.
  const looks=()=>t.page.evaluate(()=>{for(let i=0;i<3;i++)PsychDeskSetup.refresh();});
  await t.signIn();await start.focus();await looks();
  assert.ok(await start.evaluate(el=>el===document.activeElement),'the button keeps the focus');
  await t.page.keyboard.press('Enter');await closed();
  await t.page.evaluate(()=>PsychDeskSetup.start());await start.waitFor();
  // The dialog slides in; a press belongs to where it comes to rest.
  await t.page.evaluate(()=>Promise.all(document.querySelector('.setup-panel').getAnimations().map(slide=>slide.finished)));
  await start.hover();await t.page.mouse.down();await looks();await t.page.mouse.up();await closed();
  await t.close();
 },
 async 'two people on one computer'(){
  const cloud=google(),shared=await device(cloud,'Alice');
  await shared.signIn();await shared.ready();await shared.write('Diary','only for Alice');await until('saved',()=>noted(cloud,'Alice').length===1);
  await shared.signOut();assert.deepEqual(await shared.notes(),[],'a guest sees nothing of Alice');
  assert.ok(!(await shared.page.locator('body').innerText()).includes('only for Alice'));
  shared.link.choose='Bob';await shared.signIn();await shared.ready();
  assert.deepEqual(await shared.notes(),[]);await shared.write('Essay','by Bob');await until('saved',()=>noted(cloud,'Bob').length===1);
  assert.deepEqual(noted(cloud,'Bob'),['Essay: by Bob']);assert.deepEqual(noted(cloud,'Alice'),['Diary: only for Alice']);
  await shared.signOut();shared.link.choose='Alice';await shared.signIn();await shared.ready();
  assert.deepEqual(await shared.notes(),['Diary: only for Alice']);assert.deepEqual(cloud.refused,[],'the page never asked for another person’s record');
  // Signed out in another tab: this page shows nothing of Alice after the next opening either.
  shared.link.user=null;await shared.open();await shared.says('Sign in');assert.deepEqual(await shared.notes(),[]);
  await shared.close();
 },
 async 'faults: a closed Google window, a failed save, a damaged and a refused record'(){
  const cloud=google(),t=await device(cloud,'');
  await t.write('Kept','on this device');
  await t.signIn();await t.page.locator('#setup-overlay').getByText(/popup-closed-by-user/).first().waitFor();
  assert.deepEqual(await t.notes(),['Kept: on this device']);
  t.link.choose='Alice';await t.open();await t.signIn();await t.ready();
  t.link.fail='before';await t.edit('Kept','edited while Google fails');await t.says('Sync paused');
  assert.deepEqual(noted(cloud,'Alice'),['Kept: on this device']);assert.deepEqual(await t.notes(),['Kept: edited while Google fails']);
  t.link.fail='';await t.account();await t.page.getByRole('button',{name:'Sync now'}).click();await t.says('✓ Synced');
  assert.deepEqual(noted(cloud,'Alice'),['Kept: edited while Google fails']);
  // A record that is not study data is never taken over.
  const good=cloud.record('Alice');cloud.put('Alice',{...good,browser:'another device',revision:good.revision+1,dataJson:'{"version":2,"subjects":"none"}'});
  await t.says('Sync conflict');assert.deepEqual(await t.notes(),['Kept: edited while Google fails']);
  await t.close();
  // Access withdrawn on Google's side: the page says so and keeps the work.
  const other=await device(cloud,'Bob');await other.signIn();await other.ready();await other.write('Mine','Bob');await until('saved',()=>noted(cloud,'Bob').length===1);
  other.link.user=null;await other.edit('Mine','after the withdrawal');await other.says('Sync paused');
  assert.deepEqual(await other.notes(),['Mine: after the withdrawal']);assert.deepEqual(noted(cloud,'Bob'),['Mine: Bob']);
  await other.close();
 }
};
(async()=>{
 browser=await chromium.launch({args:['--disable-3d-apis']});let failed=0;
 const chosen=Object.entries(parts).filter(([name])=>name.includes(process.env.ONLY||''));
 await Promise.all(chosen.map(async([name,run])=>{try{await run();console.log('ok   '+name);}catch(error){failed++;console.error('FAIL '+name+'\n',error);}}));
 await browser.close();process.exit(failed?1:0);
})().catch(error=>{console.error(error);process.exit(1);});

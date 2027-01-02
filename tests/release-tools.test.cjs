/* scripts/verify.cjs, scripts/prepare-release.cjs and the --check of the generators, in a throwaway copy of the site. */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync,spawnSync}=require('node:child_process');
const root=path.join(__dirname,'..'),copy=fs.mkdtempSync(path.join(os.tmpdir(),'psychdesk-tools-'));
test.after(()=>fs.rmSync(copy,{recursive:true,force:true}));
const git=(...args)=>execFileSync('git',['-c','user.name=Test','-c','user.email=test@example.test','-c','core.autocrlf=false','-c','commit.gpgsign=false',...args],{cwd:copy,stdio:['ignore','pipe','pipe']}).toString();
const tool=(name,...args)=>{const r=spawnSync(process.execPath,['scripts/'+name+'.cjs',...args],{cwd:copy,encoding:'utf8',env:{...process.env,NODE_TEST_CONTEXT:undefined}});return {code:r.status,said:r.stdout+r.stderr};};
const read=f=>fs.readFileSync(path.join(copy,f),'utf8'),add=(f,text)=>fs.appendFileSync(path.join(copy,f),text),cache=()=>Number(/const CACHE='[^']*-v(\d+)'/.exec(read('sw.js'))[1]);
test.before(()=>{
 for(const f of execFileSync('git',['ls-files','-co','--exclude-standard','-z'],{cwd:root}).toString().split('\0')){
  if(!f||/^(?:docs|tests|browser-audit-artifacts|book-covers|automation|functions)\//.test(f)||/\.(?:webp|png|mesh)$/.test(f)||!fs.existsSync(path.join(root,f)))continue;
  fs.mkdirSync(path.dirname(path.join(copy,f)),{recursive:true});fs.copyFileSync(path.join(root,f),path.join(copy,f));
 }
 fs.mkdirSync(path.join(copy,'tests'));fs.writeFileSync(path.join(copy,'tests/one.test.cjs'),"require('node:test')('one',()=>{});\n");
 tool('build-offline');git('init','-q','-b','main');git('add','-A');git('commit','-q','-m','published');git('checkout','-q','-b','work');
});
const clean=()=>{git('checkout','-q','.');git('clean','-fdq');};

test('a release gets its versions, its styles and one new offline name, also when it is prepared twice',()=>{
 const was=cache(),untouched=/cloud\.js\?v=[\w.-]+/.exec(read('index.html'))[0];
 add('app.js','\n// changed\n');add('polish.css','\n.release-tools-test{color:red}\n');
 const first=tool('prepare-release','tools-1','--base','main');assert.equal(first.code,0,first.said);
 assert.match(read('index.html'),/app\.js\?v=tools-1"/);assert.ok(read('index.html').includes(untouched),'an unchanged file keeps its version');
 assert.match(read('app.css'),/release-tools-test/);assert.equal(cache(),was+1);assert.match(first.said,new RegExp(was+' → '+(was+1)));
 add('app.js','\n// and again\n');const again=tool('prepare-release','tools-1','--base','main');assert.equal(again.code,0,again.said);assert.equal(cache(),was+1,'raised once');
 const checked=tool('verify');assert.equal(checked.code,0,checked.said);assert.match(checked.said,/All 11 checks passed/);
 assert.equal(git('log','--oneline').trim().split('\n').length,1,'it does not commit');clean();
});
test('a changed opener, reader or book text of the generated books gets a new address as well',()=>{
 const address=()=>/open\.js\?v=([\w.-]+)"><\/script><script>openStudyNotes\('icd-11-cddr','([\w.-]+)','([\w.-]+)'/.exec(read('icd-11-cddr.html')).slice(1),[open,data,shell]=address();
 add('study-notes/open.js','\n// changed\n');let r=tool('prepare-release','tools-2','--base','main');assert.equal(r.code,0,r.said);assert.deepEqual(address(),['tools-2',data,shell]);clean();
 fs.writeFileSync(path.join(copy,'study-notes/source/icd-11-cddr.txt'),read('study-notes/source/icd-11-cddr.txt').replace(/ the /,' this '));
 const corey='counseling-psychotherapy-corey-9e.html';fs.writeFileSync(path.join(copy,corey),read(corey).replace('<article class="reader-shell">','<article class="reader-shell" data-new>'));
 r=tool('prepare-release','tools-2','--base','main');assert.equal(r.code,0,r.said);assert.deepEqual(address(),[open,'tools-2','tools-2']);
 for(const name of ['build-concepts-notes','build-topics','build-practice'])assert.equal(tool(name,'--check').code,0,name+' still has the old words');clean();
});
test('wrong use changes nothing and ends with 2',()=>{
 add('app.js','\n// changed\n');const before=git('diff'),published=/app\.js\?v=([\w.-]+)/.exec(read('index.html'))[1];
 for(const [args,says] of [[[],/short name/],[['no spaces'],/short name/],[['a','b'],/Use:/],[['--force'],/Use:/],[['new-1','--base','nowhere'],/Cannot find the published version/],[[published,'--base','main'],/already published/]]){
  const r=tool('prepare-release',...args);assert.equal(r.code,2,args.join(' ')+r.said);assert.match(r.said,says);
 }
 assert.equal(git('diff'),before);
 for(const [args,says] of [[['--what'],/Unknown option/],[['--browser','nothing'],/no browser test/],[['startup'],/no browser test|add --browser/],[['--browser','--shard','4/3'],/--shard/],[['--jobs','0'],/--jobs/]]){
  const r=tool('verify',...args);assert.equal(r.code,2,args.join(' ')+r.said);assert.match(r.said,says);
 }
 clean();
});
test('verify names everything that is wrong, not only the first',()=>{
 add('world/world-ui.js','\nconst broken=;\n');add('polish.css','\n.not-built{color:red}\n');fs.writeFileSync(path.join(copy,'tests/two.test.cjs'),"require('node:test')('two',()=>{throw Error('no')});\n");
 const r=tool('verify');assert.equal(r.code,1);for(const name of ['syntax of every script','generated: styles','unit tests'])assert.match(r.said,new RegExp('FAILED '+name));
 assert.match(r.said,/world-ui\.js/);assert.match(r.said,/ok {5}generated: notes/);clean();
});
test('a generator asked to --check names the stale file and leaves it alone',()=>{
 for(const [script,file] of [['build-search','study-notes/search-index.json'],['build-key-notes','key-notes/topics.json'],['build-topics','topic-index.js'],['build-topics','topic-parts.json'],['build-practice','study-notes/practice-index.json'],['build-offline','offline-assets.js'],['build-concepts-notes','concepts/icd-11-cddr.json']]){
  assert.equal(tool(script,'--check').code,0,script);add(file,' ');const stale=read(file),r=tool(script,'--check');
  assert.equal(r.code,1,script);assert.match(r.said,new RegExp('Out of date: '+file+'. Run node scripts/'+script+'.cjs'));assert.equal(read(file),stale);
  assert.equal(tool(script).code,0);assert.equal(git('status','--porcelain').trim(),'','building puts it right');
 }
});

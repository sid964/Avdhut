/* All checks of PsychDesk, with one command. Nothing is changed, committed or published.
     node scripts/verify.cjs                          syntax, generated files, versions and unit tests (seconds)
     node scripts/verify.cjs --browser                every browser test as well (needs playwright and axe-core)
     node scripts/verify.cjs --browser startup grid   only these browser tests
     node scripts/verify.cjs --list                   the browser tests and how long they take
   --only-browser leaves the quick checks out. --jobs 2 runs so many browser tests at once (1 unless told otherwise:
   several of them watch single frames). --shard 1/4 takes one of four equally long parts.
   It goes on after a failure and lists all of them at the end. Exit code: 0 all passed, 1 a check failed, 2 wrong use. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),{spawn,execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..'),LIMIT=10*60e3;
// Seconds on GitHub (grid: estimated), to divide the tests evenly. A test that is not named here counts as 15.
const SECONDS={'concept-lab':389,'reading-motion':197,presentation:193,'student-part1':95,'shelf-3d':85,'world-navigation':68,grid:55,'student-desk':48,'study-safety':38,startup:35,accessibility:22};
const wrong=text=>{console.error(text+'\nSee the first lines of scripts/verify.cjs.');process.exit(2);};
const all=fs.readdirSync(path.join(root,'tests')).filter(f=>f.endsWith('-browser.cjs')).map(f=>f.slice(0,-12)).sort(),cost=name=>SECONDS[name]||15;

const args=process.argv.slice(2),names=[];let browser=false,quick=true,jobs=1,shard=null;
for(let i=0;i<args.length;i++){
 const a=args[i];
 if(a==='--list'){console.log(all.map(n=>n.padEnd(26)+cost(n)+' s').join('\n'));process.exit(0);}
 else if(a==='--browser')browser=true;
 else if(a==='--only-browser'){browser=true;quick=false;}
 else if(a==='--jobs'){jobs=Number(args[++i]);if(!Number.isInteger(jobs)||jobs<1||jobs>8)wrong('--jobs needs a number from 1 to 8.');}
 else if(a==='--shard'){const m=/^(\d+)\/(\d+)$/.exec(args[++i]||'');shard=m&&[Number(m[1]),Number(m[2])];if(!shard||shard[0]<1||shard[0]>shard[1]||shard[1]>all.length)wrong('--shard needs a part, for example 1/4.');}
 else if(a.startsWith('-'))wrong('Unknown option '+a+'.');
 else{const name=a.replace(/^.*\//,'').replace(/(-browser)?(\.cjs)?$/,'');if(!all.includes(name))wrong('There is no browser test called '+a+'.');names.push(name);}
}
if((names.length||shard)&&!browser)wrong('Names and --shard choose browser tests: add --browser.');

const results=[],logs=fs.mkdtempSync(path.join(os.tmpdir(),'psychdesk-verify-'));
// One check in a process of its own, with everything it started ended when its time is up.
function run(name,command,parts,env={},limit=LIMIT){
 return new Promise(done=>{
  const from=Date.now(),group=process.platform!=='win32',child=spawn(command,parts,{cwd:root,env:{...process.env,...env},detached:group});let out='',late=false;
  const clock=setTimeout(()=>{late=true;try{group?process.kill(-child.pid,'SIGKILL'):child.kill('SIGKILL');}catch{}},limit);
  for(const s of [child.stdout,child.stderr])s.on('data',d=>{out+=d;});
  const end=code=>{clearTimeout(clock);if(late)out+='\nStopped after '+limit/60e3+' minutes.';report(name,code===0&&!late,out,Date.now()-from);done(code);};
  child.on('error',error=>{out+=error.message;end(1);});child.on('close',end);
 });
}
function report(name,ok,out,ms){
 const log=path.join(logs,name.replace(/\W+/g,'-')+'.log');fs.writeFileSync(log,out);results.push({name,ok,log});
 console.log((ok?'ok    ':'FAILED')+' '+name.padEnd(44)+(ms/1000).toFixed(1).padStart(7)+' s');
 if(!ok)console.log(out.trimEnd().split('\n').slice(-30).map(line=>'       '+line.slice(0,400)).join('\n'));
}
async function pool(size,work){const next=[...work];await Promise.all(Array.from({length:size},async()=>{while(next.length)await next.shift()();}));}

async function quickChecks(){
 const files=execFileSync('git',['ls-files','-co','--exclude-standard','-z'],{cwd:root}).toString().split('\0').filter(f=>f&&fs.existsSync(path.join(root,f))&&!/^(?:vendor|node_modules)\//.test(f));
 const from=Date.now(),bad=[];
 for(const f of files.filter(f=>/\.(?:json|webmanifest)$/.test(f)))try{JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));}catch(error){bad.push(f+': '+error.message);}
 await pool(Math.max(2,os.cpus().length),files.filter(f=>/\.[cm]?js$/.test(f)).map(f=>()=>new Promise(done=>{let out='';const c=spawn(process.execPath,['--check',f],{cwd:root});c.stderr.on('data',d=>{out+=d;});c.on('close',code=>{if(code)bad.push(out.trim());done();});})));
 report('syntax of every script and data file',!bad.length,bad.join('\n\n'),Date.now()-from);
 await pool(4,[...['styles','notes','search','key-notes','topics','practice','concepts-notes','offline'].map(g=>()=>run('generated: '+g,process.execPath,['scripts/build-'+g+'.cjs','--check'])),
  ()=>run('versions',process.execPath,['scripts/lock-versions.cjs','--check'])]);
 const tests=files.filter(f=>/^(?:tests|functions\/tests)\/[^/]+\.test\.[cm]js$/.test(f));
 await run('unit tests ('+tests.length+' files)',process.execPath,['--test','--test-reporter=dot',...tests]);
}

// The repository as a visitor receives it. Only this computer can reach it.
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8','.xml':'text/xml','.wasm':'application/wasm'};
const serve=()=>new Promise(done=>{const server=http.createServer((request,response)=>{
 let file;try{const name=decodeURIComponent(new URL(request.url,'http://x').pathname);file=path.join(root,path.normalize(name.endsWith('/')?name+'index.html':name));}catch{response.writeHead(400);return response.end();}
 if(!file.startsWith(path.join(root,path.sep))){response.writeHead(403);return response.end();}
 fs.readFile(file,(error,bytes)=>{response.writeHead(error?404:200,{'Content-Type':TYPES[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});response.end(error?undefined:bytes);});
});server.listen(0,'127.0.0.1',()=>done(server));});
function part(list,[which,of]){ // the longest first, each to the part with the least to do
 const parts=Array.from({length:of},()=>({sum:0,names:[]}));
 for(const n of [...list].sort((a,b)=>cost(b)-cost(a)||a.localeCompare(b))){const p=parts.reduce((a,b)=>b.sum<a.sum?b:a);p.sum+=cost(n);p.names.push(n);}
 return parts[which-1].names;
}
async function browserTests(){
 const chosen=names.length?names:all,list=shard?part(chosen,shard):chosen;
 for(const need of ['playwright',...list.includes('accessibility')?['axe-core']:[]])try{require.resolve(need,{paths:[root]});}catch{wrong(need+' is not installed. Run: npm install --no-save --no-package-lock playwright@1.63.0 axe-core@4.14.1 && npx playwright install chromium');}
 const server=await serve(),BASE_URL='http://127.0.0.1:'+server.address().port+'/';
 try{await pool(jobs,list.map(n=>()=>run('browser: '+n,process.execPath,['tests/'+n+'-browser.cjs'],{BASE_URL})));}finally{server.close();server.closeAllConnections();}
}
(async()=>{
 if(quick)await quickChecks();
 if(browser)await browserTests();
 const failed=results.filter(r=>!r.ok);
 console.log(failed.length?'\n'+failed.length+' of '+results.length+' checks failed:\n'+failed.map(r=>'  '+r.name+'   '+r.log).join('\n'):'\nAll '+results.length+' checks passed.');
 process.exitCode=failed.length?1:0;
})().catch(error=>{console.error(error);process.exit(1);});

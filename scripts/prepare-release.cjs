/* The mechanical part of a release (docs/wiki/release.md, steps 1 to 4), with one command:
     node scripts/prepare-release.cjs <name>               for example: node scripts/prepare-release.cjs reader-2
   It builds every generated file, gives each changed file ?v=<name> where it is loaded, locks the versions and raises
   CACHE in sw.js once. "Changed" means: compared with what is published, origin/main (--base <ref> for another).
   Run it again with the same name after further changes. It edits files in this folder and nothing else:
   no commit, no push, no release. To undo it: git restore the files it names.
   Exit code: 0 ready, 1 a step failed, 2 wrong use (nothing was changed). */
'use strict';
const fs=require('node:fs'),path=require('node:path'),{execFileSync,spawnSync}=require('node:child_process'),published=require('./published.cjs');
const root=path.join(__dirname,'..'),at=f=>path.join(root,f),read=f=>fs.readFileSync(at(f),'utf8');
const stop=(text,code=2)=>{console.error(text);process.exit(code);},git=(...args)=>execFileSync('git',args,{cwd:root,maxBuffer:1<<28,stdio:['ignore','pipe','ignore']}).toString();
const args=process.argv.slice(2);let base='origin/main',name='';
for(let i=0;i<args.length;i++){if(args[i]==='--base')base=args[++i]||'';else if(args[i].startsWith('-')||name)stop('Use: node scripts/prepare-release.cjs <name> [--base <ref>]');else name=args[i];}
if(!/^[a-z0-9][\w.-]{1,40}$/i.test(name))stop('Give this release a short name of letters, digits, dots and hyphens, for example reader-2.');
let from,lock,worker;
try{from=git('merge-base','HEAD',base).trim();lock=git('show',from+':versions.lock.json');worker=git('show',from+':sw.js');}
catch{stop('Cannot find the published version "'+base+'". Run git fetch origin main, or name it with --base.');}
// An old browser keeps "?v=" files for good, so a name that is already out must not come back with other content.
const taken=Object.keys(JSON.parse(lock)).filter(key=>key.endsWith('?v='+name));
if(taken.length)stop('The name '+name+' is already published for '+taken[0].split('?')[0]+(taken.length>1?' and '+(taken.length-1)+' more':'')+'. Choose another.');

const step=(script,...more)=>{const r=spawnSync(process.execPath,[at('scripts/'+script),...more],{cwd:root,encoding:'utf8'});if(r.status!==0)stop('Stopped at '+script+':\n'+(r.stderr||r.stdout||String(r.error)).trim(),1);return r.stdout.trim().split('\n').pop();};
// Each of these reads what the ones before it wrote.
for(const script of ['build-notes','build-search','build-key-notes','build-concepts-notes','build-topics','build-practice','build-offline','build-styles'])step(script+'.cjs');
fs.writeFileSync(at('versions.lock.json'),lock);step('build-notes.cjs');
// The generated books load two files that are not in versions.lock.json: the notes (data) and the reader (shell).
const V=/const V=\{data:'([^']*)',shell:'([^']*)'\}/,out=V.exec((()=>{try{return git('show',from+':scripts/build-notes.cjs').replace(/open:'[^']*',/,'');}catch{return '';}})()),here=V.exec(read('scripts/build-notes.cjs'));
if(out&&here){
 const touched=git('diff','--name-only',from,'--','study-notes').split('\n'),renew=(was,now,changed)=>changed&&was===now?name:now;
 const data=renew(out[1],here[1],touched.some(f=>/^study-notes\/(?!search-|practice-|pages|books)[\w-]+\.json$/.test(f))),shell=renew(out[2],here[2],touched.includes('study-notes/shell.html'));
 fs.writeFileSync(at('scripts/build-notes.cjs'),read('scripts/build-notes.cjs').replace(V,"const V={data:'"+data+"',shell:'"+shell+"'}"));
}
step('lock-versions.cjs','--bump',name);step('build-notes.cjs');const locked=step('lock-versions.cjs');
const old=JSON.parse(lock),kept=Object.entries(JSON.parse(read('versions.lock.json'))).filter(([key,hash])=>old[key]&&old[key]!==hash);
if(kept.length)stop('Changed, but still loaded under its published version: '+kept.map(([key])=>key).join(', '),1);
const CACHE=/(const CACHE='[^']*?-v)(\d+)(')/,before=CACHE.exec(worker),now=CACHE.exec(read('sw.js'));if(!before||!now)stop('sw.js has no CACHE name that ends in a number.',1);
const changed=git('diff','--name-only',from).split('\n').concat(git('ls-files','-o','--exclude-standard').split('\n')).filter(published);
if(changed.length&&now[0]===before[0])fs.writeFileSync(at('sw.js'),read('sw.js').replace(CACHE,(all,head,number,end)=>head+(Number(number)+1)+end));
const own=Object.keys(JSON.parse(read('versions.lock.json'))).filter(key=>key.endsWith('?v='+name));
console.log([changed.length+' published files differ from '+base+'; '+own.length+' of them are loaded as ?v='+name+'.',locked+'.','Offline copy: '+before[2]+' → '+CACHE.exec(read('sw.js'))[2]+(changed.length?'':' (nothing published has changed)')+'.',
 'Next: node scripts/verify.cjs --browser, look at the site, update docs/wiki, then commit.'].join('\n'));

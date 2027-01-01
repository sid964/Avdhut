/* The service worker keeps every "?v=" address for good, so a changed file must get a new version.
   versions.lock.json remembers what each version contained. After changing a file, change its ?v= where it is
   used, then run: node scripts/lock-versions.cjs        (--check is what tests/asset-versions.test.cjs runs)
   Or let it do both: node scripts/lock-versions.cjs --bump <name>   gives every changed file ?v=<name>. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.join(__dirname,'..'),lock=path.join(root,'versions.lock.json');
const pages=fs.readdirSync(root).filter(f=>/\.(html|js|cjs)$/.test(f)&&f!=='sw.js').concat('autopilot/studio.js','world/world-bridge.js','study-notes/shell.html');
const used={},bump=process.argv[process.argv.indexOf('--bump')+1];
if(process.argv.includes('--bump')){
 if(!/^[\w.-]+$/.test(bump||''))throw Error('--bump needs a name, for example --bump reader-2');
 // A page that gets a new address inside it has changed too, so go round until nothing is left.
 for(let again=true;again;){
  again=false;const known=JSON.parse(fs.readFileSync(lock,'utf8'));
  for(const [key,old] of Object.entries(known)){
   const [file,v]=key.split('?v='),at=path.join(root,file);if(v===bump||file==='app.css'||!fs.existsSync(at))continue;
   if(crypto.createHash('sha256').update(fs.readFileSync(at,'utf8').replace(/\r\n/g,'\n')).digest('hex').slice(0,16)===old)continue;
   for(const page of pages.concat('scripts/build-notes.cjs')){
    const p=path.join(root,page),text=fs.readFileSync(p,'utf8'),next=text.replace(new RegExp('(["\'(](?:\\./)?'+file.replace(/[.]/g,'\\.')+'\\?v=)'+v.replace(/[.]/g,'\\.')+'(?=["\')])','g'),'$1'+bump);
    if(next!==text){fs.writeFileSync(p,next);again=true;}
   }
  }
 }
}
for(const page of pages){
 // Addresses are relative to the page that loads them, and every such page is at the site root.
 for(const [,file,v] of fs.readFileSync(path.join(root,page),'utf8').matchAll(/["'(](?:\.\/)?([\w./-]+\.(?:js|css))\?v=([\w.-]+)["')]/g)){
  if(fs.existsSync(path.join(root,file)))used[file+'?v='+v]=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n')).digest('hex').slice(0,16);
 }
}
const before=fs.existsSync(lock)?JSON.parse(fs.readFileSync(lock,'utf8')):{},names=Object.keys(used).sort();
const reused=names.filter(k=>before[k]&&before[k]!==used[k]),files={};
for(const k of names)(files[k.split('?')[0]]??=[]).push(k);
const mixed=Object.values(files).filter(list=>list.length>1);
if(reused.length){console.error('Changed without a new ?v=:\n  '+reused.join('\n  '));process.exit(1);}
if(mixed.length){console.error('Loaded under two versions:\n  '+mixed.map(l=>l.join('  ')).join('\n  '));process.exit(1);}
const text=JSON.stringify(Object.fromEntries(names.map(k=>[k,used[k]])),null,1)+'\n';
if(process.argv.includes('--check')){
 if(!fs.existsSync(lock)||fs.readFileSync(lock,'utf8')!==text){console.error('versions.lock.json is out of date: run node scripts/lock-versions.cjs');process.exit(1);}
 console.log('asset versions are up to date');
}else{fs.writeFileSync(lock,text);console.log(names.length+' versioned files locked');}

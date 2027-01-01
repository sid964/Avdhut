const test=require('node:test'),{execFileSync}=require('node:child_process'),path=require('node:path');
test('every changed file has a new ?v=, because the service worker keeps an old address for good',()=>{
 execFileSync('node',[path.join(__dirname,'../scripts/lock-versions.cjs'),'--check'],{stdio:'pipe'});
});

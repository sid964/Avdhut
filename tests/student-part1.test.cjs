const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('app.js','utf8');
function helpers(from,to){
 const start=source.indexOf(from),end=source.indexOf(to,start);
 assert.ok(start>=0&&end>start);
 const scope={structuredClone};
 vm.runInNewContext(source.slice(start,end),scope);
 return scope;
}
test('combining reader records retains both annotations and the latest position',()=>{
 const {combineReaders,checkReaders}=helpers('function checkReaders','function migrateReaders');
 const key='psychdesk-reader:fixture',a={[key]:{readAt:9,positions:{p:60},done:['a'],notes:{p:'first'},bookmarks:['a'],highlights:[{id:'a'}]}};
 const b={[key]:{readAt:3,positions:{p:2},done:['b'],notes:{p:'second'},bookmarks:['b'],highlights:[{id:'b'}]}};
 checkReaders();checkReaders(a);
 assert.throws(()=>checkReaders({[key]:{highlights:'broken'}}));
 for(const merged of [combineReaders(a,b),combineReaders(b,a)]){
  const r=merged[key];assert.equal(r.positions.p,60);
  for(const k of ['done','bookmarks','highlights'])assert.equal(r[k].length,2);
  assert.match(r.notes.p,/first/);assert.match(r.notes.p,/second/);
  assert.equal(combineReaders(merged,b)[key].notes.p,r.notes.p);
 }
 assert.equal(a[key].notes.p,'first');
});
test('Again is immediate and three positive intervals stay distinct',()=>{
 const {reviewDays}=helpers('function reviewDays','function updateReview');
 for(const interval of [0,1,2,30,180,365]){
  const [a,h,g,e]=['again','hard','good','easy'].map(r=>reviewDays({interval},r));
  assert.ok(a===0&&h>0&&h<g&&g<e&&e<=365);
 }
});
test('the heading index includes twelve books and all generated topic IDs',()=>{
 const window={};vm.runInNewContext(fs.readFileSync('topic-index.js','utf8'),{window});
 const rows=window.PsychDeskTopicIndex;
 assert.equal(new Set(rows.map(row=>row[0])).size,12);
 const ids=new Set(rows.map(row=>row.slice(0,3).join('/')));
 const {expand}=require('../study-notes/open.js');
 let count=0;
 for(const {id} of require('../study-notes/books.json')){
  for(const part of expand(require('../study-notes/'+id+'.json')).studyParts){
   assert.equal(part.selfCheck.length,part.classroomNotes.length);
   for(const note of part.classroomNotes){assert.ok(ids.has([id,part.id,note.headingId].join('/')));count++;}
  }
 }
 assert.ok(count>=600);
});

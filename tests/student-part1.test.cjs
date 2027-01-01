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
 const {combineReaders,checkReaders}=helpers('function readerFields','function migrateReaders');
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
test('reader deletion stays deleted when an older device reconnects, and explicit re-add works',()=>{
 const {recordReaderChanges,combineReaders}=helpers('function readerFields','function migrateReaders');
 const k='psychdesk-reader:test',original={done:['p'],bookmarks:['p'],highlights:[{id:'h',quote:'old'}],notes:{p:'old note'}};
 const deleted=recordReaderChanges(original,{done:[],bookmarks:[],highlights:[],notes:{p:''}},'a',10);
 for(const [a,b] of [[original,deleted],[deleted,original]]){
  const r=combineReaders({[k]:a},{[k]:b})[k];
  assert.equal(r.done.length,0);assert.equal(r.bookmarks.length,0);
  assert.equal(r.highlights.length,0);assert.equal(r.notes.p,'');
 }
 const readded=recordReaderChanges(deleted,{...deleted,bookmarks:['p'],notes:{p:'new'}},'b',20);
 const r=combineReaders({[k]:readded},{[k]:deleted})[k];
 assert.deepEqual(Array.from(r.bookmarks),['p']);assert.equal(r.notes.p,'new');
});
test('independent note edits converge without resurrecting old versions',()=>{
 const {recordReaderChanges,combineReaders}=helpers('function readerFields','function migrateReaders');
 const k='psychdesk-reader:test',original={notes:{p:'old'}};
 const a=recordReaderChanges(original,{notes:{p:'first edit'}},'a',10);
 const b=recordReaderChanges(original,{notes:{p:'second edit'}},'b',11);
 const joined=combineReaders({[k]:a},{[k]:b})[k];
 assert.match(joined.notes.p,/first edit/);assert.match(joined.notes.p,/second edit/);
 const edited=recordReaderChanges(joined,{...joined,notes:{p:'revised'}},'a',15);
 assert.equal(combineReaders({[k]:edited},{[k]:b})[k].notes.p,'revised');
 assert.equal(combineReaders({[k]:edited},{[k]:original})[k].notes.p,'revised');
});
test('the newest per-chapter anchor is retained, even if another chapter was read later',()=>{
 const {combineReaders}=helpers('function readerFields','function migrateReaders');
 const k='psychdesk-reader:test',a={readAt:40,positions:{p:25,q:60},anchors:{p:{at:10,y:12,offset:2},q:{at:40,y:20,offset:4}}};
 const b={readAt:30,positions:{p:80},anchors:{p:{at:30,y:80,offset:6}}};
 const r=combineReaders({[k]:a},{[k]:b})[k];
 assert.equal(r.positions.p,80);assert.equal(r.anchors.p.at,30);assert.equal(r.readAt,40);
});

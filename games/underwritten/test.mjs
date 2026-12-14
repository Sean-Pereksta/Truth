// Run with node --test test.mjs (Node 22+).
import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,course,ensure,current,fileData,advance,addFile,elapse,level,rank,valid,retry} from './career.js';
import {extra} from './cases.js';
import {expert} from './expert.js';
function check(d){
 assert.ok(d.steps.length && d.title);
 for(const q of d.steps){
  for(const k of ['title','who','teach','scene','q','why','hint'])assert.ok(q[k],d.title+' • '+k);
  assert.ok(Number.isFinite(q.answer));
  if(q.options)assert.ok(q.options[q.answer]);
 }
}
test('All 120 lessons, 24 cases, 6 promotions and 250 more files survive restore',()=>{
 let s=fresh();ensure(s);
 assert.deepEqual(['Lesson','Field case','Promotion'].map(t=>course.filter(d=>d.type===t).length),[120,24,6]);
 for(const c of course)check(c);
 for(let i=0;i<400;i++){
  let f=current(s);const id=f.id;
  do{
    advance(s,f);s=JSON.parse(JSON.stringify(s));assert.ok(valid(s));f=current(s)
  }while(f.id===id);
  if(i===49){assert.equal(s.points,1000+5*20);assert.equal(rank(s),2)}
 }
 assert.equal(s.finished,250);assert.equal(level(s),63);assert.equal(s.i,150)
});
test('Generated files keep their inputs and answers',()=>{
 for(let i=0;i<300;i++){
   for(const gen of [extra,expert]){
    const d=gen(i*1019,1+i%32);check(d);assert.deepEqual(d,gen(i*1019,1+i%32));
   }
 }
});
test('Timed work has a single penalty per file, dismissal, retry and assistant progress',()=>{
 const s=fresh();s.i=150;s.finished=120;ensure(s);addFile(s);addFile(s);
 s.files[0].left=1;s.files[1].left=5;s.files[2].left=7;
 s.jobs=[{id:1,left:4,part:0}];elapse(s,2);elapse(s,1);
 assert.equal(s.marks.length,1);assert.equal(s.jobs[0].left,1);
 elapse(s,2);assert.equal(s.jobs[0].left,0);assert.equal(s.marks.length,2);
 elapse(s,3);assert.ok(s.fired);assert.equal(s.marks.length,3);retry(s);
 assert.ok(!s.fired);assert.equal(s.marks.length,0);assert.ok(s.files.every(f=>f.left>0));
});
test('Study is untimed and unfinished data cannot masquerade as a save',()=>{
 const s=fresh('study');s.i=150;ensure(s);elapse(s,1e6);
 assert.equal(s.marks.length,0);assert.equal(s.files.length,1);assert.equal(s.files[0].left,undefined);
 assert.equal(valid({version:1}),false);
});

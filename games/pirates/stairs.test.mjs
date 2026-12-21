import assert from 'node:assert/strict'
import test from 'node:test'
import {classes,spawn} from './voyage.js'
import {hullHalf} from './ship.js'
import {clearLine,jump,landing,runStairs,walkDeck} from './traversal.js'

const ships=classes.map((_,i)=>spawn({serial:0,ships:[]},i,0,0))
const start=(s,level,dir)=>({...landing(s,dir),level,y:s.deck-2.65*level})
function move(s,h,dx,dz,dt=.02){
 if(!runStairs(s,h,dx,dz,dt))walkDeck(s,h,dx,dz,dt)
}

test('Walk and sprint through both ends of every stairway on all 20 hulls',()=>{
 for(const s of ships)for(let upper=0;upper<s.rows;upper++){
  for(const dir of [1,-1])for(const speed of [5.7,9]){
   const level=dir>0?upper:upper+1,h=start(s,level,dir),dt=1/30
   const name=s.name+' level '+level+' direction '+dir
   let ticks=0
   do{
    const z=h.z,y=h.y
    move(s,h,0,dir*speed*dt,dt)
    assert.ok((h.z-z)*dir>0&&(y-h.y)*dir>=0,name)
    assert.ok(Math.hypot(h.z-z,h.y-y)<=speed*dt+1e-6,name)
    if(h.onSteps)assert.equal(h.level,level)
   }while(h.onSteps&&++ticks<45)
   assert.equal(h.level,level+dir,name)
   assert.equal(h.y,s.deck-h.level*2.65)
   assert.ok(clearLine(s,h.level,h,h),name)
   assert.ok(ticks>6&&ticks<(speed===9?16:25))
  }
 }
})

test('Stop, look, reverse and resume ordinary walking without changing decks',()=>{
 for(const s of ships)for(const dir of [1,-1]){
  const h=start(s,dir>0?0:1,dir),origin={...h}
  for(let i=0;i<11;i++)move(s,h,0,.19*dir)
  assert.ok(Math.abs(h.y-origin.y)>1)
  const middle=structuredClone(h)
  jump(h)
  for(let i=0;i<50;i++)move(s,h,0,0)
  assert.deepEqual(h,middle)
  for(let i=0;i<12;i++)move(s,h,0,-.19*dir)
  assert.equal(h.onSteps,null)
  assert.equal(h.level,origin.level)
  assert.equal(h.y,origin.y)
  assert.ok((origin.z-h.z)*dir>.18)
 }
})

test('Stair sides, wrong ends, closed decks and jumps stay solid',()=>{
 for(const s of ships){
  for(const [level,dir] of [[0,-1],[s.rows,1]]){
   const h=start(s,level,dir)
   assert.equal(runStairs(s,h,0,dir*.2,.02),false)
  }
  const h=start(s,0,1)
  jump(h)
  assert.equal(runStairs(s,h,0,.2,.02),false)
  const side={x:hullHalf(s,s.length*.22)*.2+.5,z:s.length*.22,y:s.deck,level:0}
  move(s,side,-1,.05)
  assert.ok(!side.onSteps&&side.x>0)
  const edge=start(s,0,1)
  move(s,edge,0,.12)
  move(s,edge,5,0)
  assert.ok(edge.onSteps&&edge.x<hullHalf(s,s.length*.22)*.2-.29)
 }
})

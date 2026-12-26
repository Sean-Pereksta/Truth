import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame} from './voyage.js'
import {works,breakWall,integrity} from './fort.js'
import {floor} from './terrain.js'
import {rubbleTop,pileOpacity,pileLife,fadeTime} from './rubble.js'
import {advanceCollapse} from './collapse.js'

test('An unsupported gun tower sheds individual blocks that rebound and roll down the real cliff',()=>{
 const g=newGame(),p=g.ports[0],c=works(p).find(v=>v.hill&&v.gun)
 const strike={ammo:4,power:3,vx:0,vz:-95,source:g.flag}
 breakWall(p,{c,j:0},strike)
 const pieces=p.collapse.filter(r=>r.size===1&&!r.gun)
 const bounced=new Set()
 let dropped=false
 for(let i=0;i<601;i++){
  advanceCollapse(g,p,1/60)
  for(const r of pieces){
   if(r.vy>1&&r.y<c.base+2)bounced.add(r)
   if(r.y<c.base-12&&r.z>c.z+7&&Math.abs(r.turn)>4)dropped=true
  }
 }
 assert.ok(bounced.size)
 assert.ok(dropped)
 assert.equal(p.collapse,undefined)
 assert.equal(p.rubble.filter(r=>r.gun).length,1)
 const salvage=g.loot.length
 const restore=JSON.parse(JSON.stringify(p))
 for(const q of [p,restore]){
  advanceCollapse(g,q,q.rubbleTTL-.5*fadeTime)
  assert.ok(Math.abs(pileOpacity(q)-.5)<1e-6)
  advanceCollapse(g,q,fadeTime)
  assert.equal(q.rubble,undefined)
  assert.equal(q.rubbleTTL,undefined)
  assert.equal(integrity(q,c,0),0)
  assert.equal(g.loot.length,salvage)
 }
})

test('A pile holds up the next course, then fades without leaving invisible collision',()=>{
 const g=newGame(),p=g.ports[0],x=5,z=p.r*.54,y=floor(p,x,z)
 const drop=h=>({x,z,y:y+h,vx:0,vz:0,vy:0,turn:0,spin:0,size:1,stone:true,delay:0})
 p.collapse=[drop(2)]
 advanceCollapse(g,p,1.86)
 const first=rubbleTop(p,x,z)
 assert.ok(first>y+.94)
 p.collapse=[drop(4.5)]
 advanceCollapse(g,p,2.5)
 assert.equal(p.collapse,undefined)
 assert.ok(rubbleTop(p,x,z)>first+.87)
 advanceCollapse(g,p,pileLife)
 assert.equal(rubbleTop(p,x,z),-Infinity)
})
test('Old saved rubble can still provide cover, then gets cleaned up',()=>{
 const g=newGame(),p=g.ports[0]
 p.rubble=[{x:5,z:39,y:3.51,turn:.44,stone:true}]
 assert.ok(rubbleTop(p,5,39)>3.51)
 advanceCollapse(g,p,pileLife+.1)
 assert.equal(p.rubble,undefined)
})

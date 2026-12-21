import assert from 'node:assert/strict'
import test from 'node:test'
import {classes,newGame,spawn,point,move,navigate,pier,pierDistance,canDock,resolvePier} from './voyage.js'

test('The pier stops bows and sterns at speed while the turning hull remains clear',()=>{
 const g=newGame(),p=g.ports[0],tip=p.z+p.r+27
 for(const [i,k] of classes.entries()){
  const s=spawn(g,i,p.x,tip+k.length*.5+1)
  g.flag=s.id
  for(const sign of [1,-1]){
   s.z=tip+k.length*.5+1;s.speed=sign*18;s.sail=1;s.a=sign>0?0:Math.PI
   move(g,s,.08)
   assert.ok(s.z>tip+k.length*.5,k.name)
   assert.equal(s.speed,0)
   assert.ok(canDock(s,p))
   assert.equal(resolvePier(g,s),null)
  }
  s.a=-Math.PI/2;s.z=tip+s.beam*.5+2
  assert.equal(resolvePier(g,s),null)
  assert.ok(Math.abs(pierDistance(s,p)-2)<1e-7)
  for(let j=1;j<=90;j++){
   s.a+=Math.PI/180
   resolvePier(g,s)
   for(const x of [-1,1])for(const z of [-1,1]){
    const v=point(s,x*s.beam*.5,z*s.length*.5)
    assert.ok(Math.abs(v.x-p.x)>5.85/2||v.z>tip||v.z<p.z+p.r*.77,k.name)
   }
   assert.equal(resolvePier(g,s),null)
  }
 }
})

test('The quay sides stop a passing ship, but a hull beyond 18 m cannot dock',()=>{
 const g=newGame(),p=g.ports[0],tip=p.z+p.r+27
 const s=spawn(g,0,p.x,0)
 for(const side of [-1,1]){
  s.a=0;s.x=p.x+side*5;s.z=tip-9
  const delta=resolvePier(g,s)
  assert.ok(delta.x*side>0)
  assert.ok(Math.abs(s.x-p.x)>s.beam*.5+5.85*.5)
 }
 s.x=p.x;s.z=tip+s.length*.5+18.01
 assert.equal(canDock(s,p),false)
 s.z-=.02
 assert.equal(canDock(s,p),true)
 s.z=p.z-p.r-5
 assert.equal(canDock(s,p),false)
})

test('Every hull follows a real approach, reduces sail and coasts clear of the planks',()=>{
 const g=newGame(),p=g.ports[0]
 for(const [i,k] of classes.entries()){
  const s=spawn(g,i,0,0)
  g.flag=s.id
  const target=pier(p,s)
  for(let j=0;j<3000&&!canDock(s,p);j++){
   navigate(g,s,target,.06,10)
   move(g,s,.06)
  }
  assert.ok(canDock(s,p),k.name)
  assert.ok(s.sail<.5)
  s.sail=0
  for(let j=0;j<150;j++)move(g,s,.06)
  assert.ok(canDock(s,p)&&pierDistance(s,p)>0,k.name)
  assert.equal(s.hp,s.max)
 }
})

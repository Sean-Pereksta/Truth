import test from 'node:test'
import assert from 'node:assert/strict'
import {depthAt,draft,soundKeel} from './depth.js'
import {newGame,spawn,move,navigate,pier,dist} from './voyage.js'

function westApproach(kind,range,speed){
  const g=newGame(),p=g.ports[0]
  const s=spawn(g,kind,p.x-p.r-range,p.z)
  g.flag=s.id
  g.fast=true
  g.course={x:p.x,z:p.z}
  s.a=-Math.PI/2
  s.speed=speed
  s.sail=speed>0?1:0
  const fx=[],events=[]
  g.emit=type=>fx.push(type)
  const advance=()=>move(g,s,1/30,msg=>events.push(msg))
  return {g,p,s,fx,events,advance}
}

test('Water under the bow and stern matters before the centre reaches the reef',()=>{
  const {p,s}=westApproach(19,64,0)
  assert.ok(depthAt(p,s.x,s.z)>draft(s))
  const bow=soundKeel([p],s)
  assert.ok(bow.depth<draft(s)&&bow.along<0)
  s.a+=Math.PI
  const stern=soundKeel([p],s)
  assert.ok(stern.depth<draft(s)&&stern.along>0)
})

test('Shallow-draft hulls can cross water that stops heavier vessels',()=>{
  const {p,s,advance}=westApproach(0,26,2)
  advance()
  assert.ok(s.depth>draft(s))
  assert.equal(s.hp,s.max)
  assert.ok(s.speed>0)
  // A flooded hull draws more water even at the same position.
  const dry=draft(s)
  s.flood=.75
  assert.ok(draft(s)>dry)
  const port=westApproach(19,65,3)
  port.advance()
  assert.ok(port.s.depth<draft(port.s))
  assert.ok(port.s.hp<port.s.max)
  assert.ok(depthAt(p,p.x,p.z+p.r+32)>=9)
})

test('A fast reef strike stops the course, tears a breach and pushes off just once',()=>{
  const {g,s,advance,fx,events}=westApproach(10,36,12)
  for(let i=0;i<30&&!events.length;i++)advance()
  const x=s.x,hp=s.hp
  assert.equal(s.sail,0)
  assert.equal(s.speed,0)
  assert.equal(g.fast,false)
  assert.equal(g.course,null)
  assert.ok(hp<s.max*.86)
  assert.equal(s.holes.length,1)
  assert.ok(s.holes[0].z<0)
  assert.deepEqual(fx,['water','wood'])
  for(let i=0;i<180;i++)advance()
  assert.equal(events.length,1)
  assert.equal(s.hp,hp)
  assert.ok(s.depth>draft(s))
  assert.ok(s.x<x-3)
  s.a=Math.PI/2;s.sail=1
  for(let i=0;i<90;i++)advance()
  assert.ok(s.x<x-15)
})

test('An anchored ship takes no repeated damage and a gentle scrape costs less hull',()=>{
  const idle=westApproach(10,31,0)
  for(let i=0;i<160;i++)idle.advance()
  assert.equal(idle.s.hp,idle.s.max)
  assert.equal(idle.fx.length,0)
  const slow=westApproach(10,31,2)
  slow.advance()
  assert.ok(slow.s.hp<slow.s.max&&slow.s.hp>slow.s.max*.94)
  assert.equal(slow.s.holes.length,0)
})

test('The deepest keel can approach and depart every port in sequence',()=>{
  const g=newGame(),s=spawn(g,19,0,0)
  g.flag=s.id
  assert.equal(g.ports.length,96)
  for(const p of g.ports){
    const target=pier(p)
    for(let i=0;i<26000&&dist(s,target)>21;i++){
      navigate(g,s,target,.08,10)
      move(g,s,.08)
    }
    assert.ok(dist(s,target)<=21,p.name+' approach')
    assert.equal(s.hp,s.max,p.name+' clearance')
  }
})

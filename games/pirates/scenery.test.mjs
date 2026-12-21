import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from '../stonefall/three.module.js'
import {deckCrew,watchTargets} from './crew.js'
import {spawn} from './voyage.js'
import {deckObstacles,hullHalf} from './ship.js'
import {deckGuns,mendParts,partsCost,refitGuns} from './mounts.js'
import {gunLine} from './ordnance.js'
import {fireMount,shots} from './battle.js'
import {scenery,broken,railIntact,sceneryHit,sceneryKey} from './scenery.js'

function setup(){
 const g={ships:[],ports:[],war:[3],t:1,ammo:0,serial:0,wood:2}
 const s=spawn(g,10,0,0)
 g.flag=s.id
 const enemy=spawn(g,10,80,0,3)
 const ball={x:hullHalf(s,.7)+1,z:.7,y:s.deck+.55,vx:-105,vy:0,vz:0,gravity:0,
  source:enemy.id,faction:3,ammo:0,power:1,life:1}
 g.balls=[{...ball}]
 return {g,s,ball}
}

test('A ball tears off just the struck rail and the next shot can pass through',()=>{
 const {g,s,ball}=setup()
 const fx=[]
 let hits=0
 g.hitCrew=b=>{if(b.x<ball.x-1.65){hits++;return true}}
 shots(g,.02,type=>fx.push(type))
 assert.ok(fx.includes('wood'))
 assert.equal(hits,0)
 assert.equal(railIntact(s,1,.7),false)
 assert.equal(railIntact(s,-1,.7),true)
 assert.equal(railIntact(s,1,-.7),true)
 assert.deepEqual(s.sceneryDamage,{'rail:1:8':1})
 g.balls.push({...ball})
 shots(g,.02)
 assert.equal(hits,1)
 assert.equal(sceneryKey(s),1)
})

test('An inward-facing swivel can destroy its own opposite rail with a round',()=>{
 const {g,s}=setup()
 g.balls=[]
 const v=deckGuns(s).find(v=>v.defence)
 v.yaw=Math.atan2(v.x-s.beam*.5,v.z-.7)
 v.elevation=-.026
 v.load=2
 v.manual=true
 const {muzzle,dir}=gunLine(s,v)
 fireMount(g,s,v,muzzle,dir)
 shots(g,.3)
 assert.ok(broken(s,'rail:1:8'))
})

test('Grape pellets chip and finally break cover from inside the hull',()=>{
 const {g,s,ball}=setup()
 const pellet={...ball,source:s.id,top:true,ammo:2,power:.12,x:ball.x-2,vx:105}
 g.balls=[{...pellet}]
 shots(g,.02)
 assert.ok(s.sceneryDamage['rail:1:8']>0)
 assert.equal(railIntact(s,1,.7),true)
 g.balls.push({...pellet})
 shots(g,.02)
 assert.equal(railIntact(s,1,.7),false)
})

test('Crates and barrels stop shots, disappear from collision and return on refit',()=>{
 for(const kind of ['crate','barrel']){
  const {g,s,ball}=setup()
  const prop=scenery(s).find(v=>v.kind===kind&&v.side===1&&!v.level)
  assert.ok(deckObstacles(s).includes(prop))
  g.balls=[{...ball,z:prop.z,x:prop.x-1.25,source:s.id,top:true,vx:105}]
  shots(g,.02)
  assert.ok(broken(s,prop.id))
  assert.ok(!deckObstacles(s).includes(prop))
  assert.ok(partsCost(s)>0)
  refitGuns(s)
  assert.ok(deckObstacles(s).includes(prop))
  assert.equal(partsCost(s),0)
 }
})

test('Only a penetrating shot can reach below-deck stores',()=>{
 const {s,ball}=setup()
 const v=scenery(s).find(v=>v.level===1&&v.kind==='barrel')
 const from={x:v.x,y:v.y+.5,z:v.z+.8}
 const to={...ball,x:v.x,y:v.y+.5,z:v.z-.8}
 assert.equal(sceneryHit(s,from,to),undefined)
 to.rake=s.id
 assert.equal(sceneryHit(s,from,to).prop,v)
})

test('Changing flag and loading a saved ship preserve the breach until repair hands spend wood',()=>{
 const {g,s}=setup()
 shots(g,.02)
 const saved=JSON.parse(JSON.stringify(s))
 saved.faction=3
 mendParts(g,saved,40)
 saved.faction=0
 saved.assignments={pumps:8}
 mendParts(g,saved,40)
 assert.equal(railIntact(saved,1,.7),false)
 assert.equal(g.wood,2)
 saved.assignments={repair:3,pumps:2}
 mendParts(g,saved,6)
 assert.equal(railIntact(saved,1,.7),false)
 saved.assignments.repair=9
 g.wood=0
 mendParts(g,saved,40)
 assert.equal(railIntact(saved,1,.7),false)
 g.wood=2
 mendParts(g,saved,2)
 assert.equal(railIntact(saved,1,.7),true)
 assert.equal(g.wood,1)
})

test('The deck watch approaches the real break while the pump party is below',()=>{
 const {g,s}=setup()
 const group=new Group()
 deckCrew(group,s,0,.05,2)
 shots(g,.02)
 const gap=scenery(s).find(v=>broken(s,v.id))
 s.assignments={repair:6,pumps:6}
 for(let i=1;i<=110;i++)deckCrew(group,s,i*.05,.05,2)
 const hands=watchTargets(s).filter(v=>v.working)
 const repairing=hands.filter(v=>v.duty==='repair'&&!v.level)
 assert.equal(repairing.length,2)
 assert.ok(repairing.every(v=>Math.hypot(v.x-gap.x,v.z-gap.z)<2))
 assert.ok(hands.some(v=>v.duty==='pumps'&&v.level===s.rows))
 refitGuns(s)
 deckCrew(group,s,6,.05,2)
 assert.ok(!watchTargets(s).some(v=>v.working&&!v.level))
})

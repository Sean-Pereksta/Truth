import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3 as V} from '../stonefall/three.module.js'
import {newGame,flagship,spawn} from './voyage.js'
import {deckCrew,watchTargets} from './crew.js'
import {firearms} from './firearms.js'

const quiet=()=>{}
function skirmish(){
 const g=newGame(),origin=flagship(g),b=spawn(g,10,345,650,3)
 Object.assign(g,{ships:[origin,b],t:10,engaged:false})
 Object.assign(origin,{x:230,z:-700,a:1.2})
 Object.assign(b,{order:'Sail',musketOrder:'Deck',musketeers:1,training:{musketeers:[3]},watchSide:-1})
 const scene=new Group()
 for(const ship of g.ships){
  ship.view=new Group()
  ship.view.position.set(ship.x,0,ship.z)
  ship.view.rotation.y=ship.a
  scene.add(ship.view)
 }
 const boat={x:300,y:0,z:650,a:0,speed:0,hp:65,originId:origin.id}
 const h={host:origin,hero:true,hp:100,x:boat.x,y:.38,z:boat.z,a:0,launch:boat}
 const eye=()=>new V(h.x,h.y+1.46,h.z)
 const w={aim:()=>{
  const u=watchTargets(b).find(u=>u.specialist)
  const goal=new V(b.x+u.x,u.y+1.37,b.z+u.z)
  return {...eye(),dir:goal.sub(eye()).normalize()}
 },muzzleOf:()=>eye().add(new V(.85,0,0))}
 const arms=firearms(g,w,{yaw:-Math.PI/2,pitch:-.17},quiet,quiet,quiet)
 function step(n){
  for(let i=0;i<n;i++){
   boat.x-=Math.sin(boat.a)*boat.speed*.02
   boat.z-=Math.cos(boat.a)*boat.speed*.02
   if(h.launch){h.x=boat.x;h.z=boat.z}
   deckCrew(b.view,b,g.t,.02,2)
   scene.updateMatrixWorld()
   arms.prepare(h,null)
   arms.pose(h,.02)
   arms.update(.02)
   g.t+=.02
  }
 }
 return {g,h,origin,b,boat,arms,step}
}

test('A launch draws hostile musket fire outside flagship range and remains exposed after the original ship sinks',t=>{
 t.mock.method(Math,'random',()=>.5)
 for(const lost of [false,true]){
  const {g,h,origin,b,step,boat}=skirmish()
  if(lost){origin.sinking=1;g.ships=[b]}
  step(145)
  assert.equal(g.powder.length,1)
  assert.ok(h.hp<100&&h.hp>0)
  assert.equal(boat.hp,65)
 }
})

test('A marksman can lead a fast crossing launch',t=>{
 t.mock.method(Math,'random',()=>.5)
 const {h,boat,step}=skirmish()
 boat.speed=24
 boat.z=686
 step(145)
 assert.ok(h.hp<100)
})

test('A crossing round resolves against rider motion between frames',()=>{
 const {g,b,h,boat,step}=skirmish()
 b.musketOrder='Hold'
 step(1)
 boat.z-=1.45
 step(1)
 const fire=z=>g.hitCrew({x:303,y:1.4,z,vx:120,vz:0,power:1,travel:12},new V(297,1.4,z))
 assert.equal(fire(650),false)
 assert.equal(fire(648.55),false)
 assert.equal(fire(649.275),true)
 assert.equal(h.hp,0)
})

test('The rider fires back from world space and hits an exposed enemy despite the parent vessel’s heading',()=>{
 const {g,b,arms,h,step}=skirmish()
 b.musketOrder='Hold'
 Object.assign(h,{musket:true,aiming:true,aimTime:1})
 step(1)
 assert.match(h.sight,/^Musketeer/)
 assert.equal(h.a,-Math.PI/2)
 assert.ok(arms.trigger(h))
 step(20)
 assert.equal(b.musketeers,0)
 assert.ok(Math.abs(g.powder[0].x-h.x)<1&&Math.abs(g.powder[0].z-h.z)<1)
})

test('Boarding far from the flagship restores the raided deck as cover immediately',()=>{
 const {g,h,b,arms,step}=skirmish()
 b.musketOrder='Hold'
 step(1)
 delete h.launch
 Object.assign(h,{host:b,x:-4,y:b.deck-2.65,z:1.2,level:1})
 const f={solo:true,host:b,members:[],opponent:b,hero:h}
 const fire=()=>{
  arms.prepare(h,f)
  g.rounds.push({x:b.x-10,y:h.y+1.28,z:b.z+h.z,vx:160,vy:0,vz:0,life:.4,
   owner:b,shooter:{foe:true},damage:190,against:t=>t.unit===h})
  arms.update(.05)
 }
 fire()
 assert.equal(h.hp,100)
 b.holes=[{x:-6,z:h.z,y:h.y+1.28,size:.56}]
 fire()
 assert.equal(h.hp,0)
})

test('A low shot can splinter the launch. Leaving the boat removes its collision volume',()=>{
 const {g,h,b,boat,step}=skirmish()
 b.musketOrder='Hold'
 step(1)
 const fire=()=>g.hitCrew({x:302,y:.2,z:651.5,vx:200,vz:0,power:.5,travel:20},new V(298,.2,651.5))
 assert.ok(fire())
 assert.ok(boat.hp<65&&boat.hp>0)
 assert.equal(h.hp,100)
 delete h.launch
 Object.assign(h,{host:b,x:-4,y:b.deck,z:0})
 step(1)
 assert.equal(fire(),false)
 assert.ok(g.hitCrew({x:343,y:b.deck+1,z:650,vx:200,vz:0,power:1,travel:10},new V(340,b.deck+1,650)))
 assert.equal(h.hp,0)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3 as V,Matrix4} from '../stonefall/three.module.js'
import {newGame,flagship,spawn} from './voyage.js'
import {deckCrew} from './crew.js'
import {firearms,firstBlock} from './firearms.js'
import {repairScenery} from './scenery.js'
import {hullHalf} from './ship.js'

const quiet=()=>{}
function scenario(){
 const g=newGame(),s=flagship(g),b=spawn(g,20,48,0,3)
 Object.assign(g,{ships:[s,b],t:10,engaged:true})
 Object.assign(s,{order:'Sail',musketOrder:'Deck',musketeers:1,training:{musketeers:[3]},watchSide:1})
 const scene=new Group()
 for(const host of g.ships){
  host.view=new Group()
  host.view.position.set(host.x,0,host.z)
  scene.add(host.view)
 }
 const u={host:b,hp:50,level:1,foe:true,x:-5.6,y:b.deck-2.65,z:0,variant:1}
 const f={opponent:b,flag:s,units:[u],foes:1}
 const h={hero:true,host:s,hp:100,musket:true,aiming:true,aimTime:1,x:4,y:s.deck,z:0}
 const gap={x:-b.beam/2,y:u.y+1.34,z:0,size:.61}
 b.holes=[gap]
 const eye=new V(h.x,s.deck+1.46,0)
 const w={aim:()=>({...eye,dir:new V(b.x+u.x,u.y+1.18,u.z).sub(eye).normalize()}),
  muzzleOf:()=>eye.clone().add(new V(1,0,0))}
 const arms=firearms(g,w,{yaw:-Math.PI/2,pitch:0},quiet,quiet,quiet)
 function step(n,hero=null){
  for(let i=0;i<n;i++){
   if(!hero)deckCrew(s.view,s,g.t,.04,2)
   scene.updateMatrixWorld()
   arms.prepare(hero,f)
   arms.pose(hero,.04)
   arms.update(.04)
   g.t+=.04
  }
 }
 return {g,b,u,h,gap,arms,step}
}

test('A real opening in the near side exposes the gun deck to the captain. A patch seals it immediately',()=>{
 for(const [state,killed] of [['open',true],['wrong side',false],['patch',false],['miss',false],['late patch',false]]){
  const {h,gap,u,arms,step}=scenario()
  if(state==='wrong side')gap.x*=-1
  if(state==='patch')gap.patched=true
  if(state==='miss')gap.z=1.5
  step(1,h)
  assert.equal(!!h.sight,killed||state==='late patch',state)
  assert.ok(arms.trigger(h))
  step(1,h)
  if(state==='late patch')gap.patched=true
  step(9,h)
  assert.equal(u.hp===0,killed,state)
 }
})

test('Marksmen hold against solid wood and pick an exposed man below when only his shoulder is visible',t=>{
 t.mock.method(Math,'random',()=>.5)
 const {g,u,gap,step}=scenario()
 gap.patched=true
 step(70)
 assert.equal(g.powder.length,0)
 gap.patched=false
 gap.y=u.y+1.84
 gap.size=.36
 step(70)
 assert.equal(g.powder.length,1)
 assert.equal(u.hp,0)
})

test('A shot crossing a heeled ship needs a hole in both walls and a clear path between them',()=>{
 const {b,gap}=scenario()
 const m=new Matrix4().makeRotationZ(.27).setPosition(34,1,2)
 const cover=[{host:b,inverse:m.clone().invert()}]
 const through=(z=0)=>firstBlock(cover,new V(-15,gap.y,z).applyMatrix4(m),new V(15,gap.y,z).applyMatrix4(m))
 assert.equal(through(),true)
 b.holes.push({...gap,x:-gap.x})
 assert.equal(through(),false)
 assert.equal(through(.82),true)
 for(const h of b.holes)h.z=-.045*b.length
 assert.equal(through(gap.z),true,'the mast blocks the second hole')
})

test('A broken rail opens only its own section. Repairing it restores cover',()=>{
 const {b}=scenario(),cover=[{host:b,inverse:new Matrix4()}]
 const low=z=>firstBlock(cover,new V(-10,b.deck+.32,z),new V(-6,b.deck+.32,z))
 assert.equal(low(.3),true)
 b.sceneryDamage={'rail:-1:8':1}
 assert.equal(low(.3),false)
 assert.equal(low(-.3),true)
 repairScenery(b)
 assert.equal(low(.3),true)
})

test('A clear breach cannot bypass a deck or enter through an intact stern',()=>{
 const {b,gap}=scenario(),cover=[{host:b,inverse:new Matrix4()}]
 const x=-hullHalf(b,0)
 assert.equal(firstBlock(cover,new V(x-3,gap.y,0),new V(x+2,gap.y,0)),false)
 assert.equal(firstBlock(cover,new V(x-3,gap.y,0),new V(x+2,gap.y-2.65,0)),true)
 assert.equal(firstBlock(cover,new V(-2,gap.y,34),new V(-2,gap.y,31)),true)
 assert.equal(firstBlock(cover,new V(-2,b.deck+1,0),new V(-2,gap.y,0)),true)
})

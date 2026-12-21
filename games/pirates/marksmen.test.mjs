import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3 as V} from '../stonefall/three.module.js'
import {newGame,flagship,spawn} from './voyage.js'
import {deckCrew,watchTargets} from './crew.js'
import {gunStation,gunManned} from './stations.js'
import {firearms} from './firearms.js'

function ships({shown=false,hires=0}={}){
 const g=newGame(),s=flagship(g),b=spawn(g,10,48,0,3)
 Object.assign(g,{ships:[s,b],t:10,engaged:true})
 Object.assign(s,{watchSide:1,musketeers:hires,musketOrder:'Hold'})
 Object.assign(b,{watchSide:-1,musketeers:0,musketOrder:'Hold'})
 const scene=new Group()
 for(const host of g.ships){
  host.view=new Group()
  host.view.position.set(host.x,0,host.z)
  scene.add(host.view)
 }
 function render(){
  if(hires)deckCrew(s.view,s,g.t,.04,2)
  if(shown)deckCrew(b.view,b,g.t,.04,2)
  scene.updateMatrixWorld()
 }
 render()
 const eye=new V(2.4,s.deck+1.62,.52),muzzle=new V(5,s.deck+1.46,0)
 const aim=new V()
 const world={aim:()=>({...eye,dir:aim.clone().sub(eye).normalize()}),muzzleOf:()=>muzzle.clone()}
 const quiet=()=>{}
 const arms=firearms(g,world,{yaw:-Math.PI/2,pitch:.1},quiet,quiet,quiet)
 const h={host:s,x:4,y:s.deck,z:0,hp:100,hero:true,musket:true,aiming:true,aimTime:1}
 function step(n,hero=null){
  for(let i=0;i<n;i++){
   render()
   arms.prepare(hero,null);arms.pose(hero,.04);arms.update(.04);g.t+=.04
  }
 }
 function shoot(point){
  aim.copy(b.view.localToWorld(point))
  step(2,h)
  const sight=h.sight
  arms.trigger(h);step(12,h)
  return sight
 }
 return {g,s,b,shoot,step,muzzle}
}

test('An aimed shot through the upper gap removes one gunner even on a distant ship',()=>{
 for(const shown of [true,false]){
  const {b,shoot,step}=ships({shown})
  const gun=gunStation(b,-1,1,4),crew=b.crew
  if(shown)assert.ok(watchTargets(b).some(u=>u.gun===gun))
  const point=()=>new V(gun.portX,gun.portY+.35,gun.z+.3)
  assert.match(shoot(point()),/^Gunner/)
  assert.equal(gunManned(b,gun),false)
  assert.equal(b.crew,crew-1)
  assert.equal(watchTargets(b).some(u=>u.gun===gun),false)
  step(110)
  assert.equal(shoot(point()),'')
  assert.equal(b.crew,crew-1)
 }
})

test('The iron barrel, planking and a glancing line protect a gunner',()=>{
 for(const [y,z,yaw] of [[0,0,0],[.7,.3,0],[.35,.3,.54]]){
  const {b,shoot}=ships(),gun=gunStation(b,-1,1,4),crew=b.crew
  b.view.rotation.y=yaw
  assert.equal(shoot(new V(gun.portX,gun.portY+y,gun.z+z)),'')
  assert.equal(b.crew,crew)
  assert.equal(gunManned(b,gun),true)
 }
})

test('The shoulder camera cannot mark or shoot a gunner through our own rail',()=>{
 const {s,b,shoot,muzzle}=ships(),gun=gunStation(b,-1,1,4)
 muzzle.y=s.deck+.35
 assert.equal(shoot(new V(gun.portX,gun.portY+.35,gun.z+.3)),'')
 assert.equal(gunManned(b,gun),true)
})

test('Hired shots obey hold, shoot individually while grappled and can silence guns',t=>{
 t.mock.method(Math,'random',()=>.5)
 const {g,s,b,step}=ships({hires:10,shown:true})
 g.link=b.id
 step(64)
 assert.equal(g.powder.length,0)
 s.musketOrder='Ports'
 const fired=new Set()
 for(let i=0;i<78;i++){
  step(1)
  for(const shot of g.rounds)if(shot.shooter.specialist)fired.add(shot.shooter.index)
 }
 assert.ok(fired.size>=7)
 assert.ok(Object.keys(b.vacancies||{}).length>0)
 assert.ok(watchTargets(s).some(u=>u.specialist&&u.reloading))
})

test('A deck shot removes a hired musketeer without consuming a second sailor',()=>{
 const {b,shoot,step}=ships({shown:true})
 b.musketeers=6
 step(2)
 const marksman=watchTargets(b).find(u=>u.specialist&&Math.abs(u.z)<7)
 const crew=b.crew
 assert.match(shoot(new V(marksman.x,marksman.y+1.15,marksman.z)),/^Musketeer/)
 assert.equal(b.musketeers,5)
 assert.equal(b.crew,crew)
})

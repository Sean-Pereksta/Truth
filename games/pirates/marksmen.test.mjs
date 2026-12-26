import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3 as V} from '../stonefall/three.module.js'
import {newGame,flagship,spawn} from './voyage.js'
import {deckCrew,watchTargets} from './crew.js'
import {gunStation,gunManned} from './stations.js'
import {purchase} from './harbor.js'
import {gradeAt} from './volunteers.js'
import {firearms} from './firearms.js'

function ships({shown=false,hires=0,onHit}={}){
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
 const arms=firearms(g,world,{yaw:-Math.PI/2,pitch:.1},quiet,onHit||quiet,quiet)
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
 return {g,s,b,shoot,step,muzzle,eye}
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

test('A steady port sight survives muzzle parallax on a rolling hull',()=>{
 const missed=[]
 for(let i=0;i<36;i++){
  const {s,b,shoot,muzzle,eye}=ships(),gun=gunStation(b,-1,1,4)
  const x=2000+i*.17
  eye.x+=x;muzzle.x+=x
  for(const ship of [s,b])ship.view.position.x=ship.x+=x
  b.view.rotation.set(.06*Math.sin(i*.24),0,.054*Math.cos(.37*i),'YXZ')
  const role=shoot(new V(gun.portX,gun.portY+.354,gun.z+.263))
  if(!role.startsWith('Gunner')||gunManned(b,gun))missed.push(i)
 }
 assert.deepEqual(missed,[])
})

test('A high breach exposes a distant gunner above the iron. Repaired planks close that line',()=>{
 for(const patched of [true,false]){
  const {b,shoot}=ships()
  const gun=gunStation(b,-1,1,4),crew=b.crew
  b.holes=[{x:gun.portX,y:gun.portY+.7,z:gun.z,size:.64,patched}]
  const sight=shoot(new V(gun.x,gun.y+1.56,gun.z))
  if(patched)assert.equal(sight,'')
  else assert.match(sight,/Gunner/)
  assert.equal(b.crew,crew-(patched?0:1))
  assert.equal(gunManned(b,gun),patched)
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

test('Only elite marksmen can hit a sailor when the ships are 153 m apart',t=>{
 t.mock.method(Math,'random',()=>.5)
 for(const [distance,port,hit] of [[121,0,false],[121,1,true],[153,1,false],[153,11,true],[171,11,false]]){
  const fallen=[]
  const {g,s,b,step}=ships({hires:1,shown:true,onHit:(kind,v)=>{if(kind==='blood')fallen.push(v)}})
  s.musketeers=0
  if(port)purchase(g,g.ports[port],'volunteer')
  else s.musketeers=1
  b.x=distance;b.view.position.x=distance;b.musketeers=1
  s.musketOrder='Deck'
  step(105)
  assert.equal(g.powder.length>0,hit)
  assert.equal(b.musketeers,hit?0:1)
  assert.equal(fallen.length,hit?1:0)
  if(hit){
   assert.equal(fallen[0].host,b)
   assert.ok(fallen[0].watch&&fallen[0].specialist)
   assert.ok(Number.isFinite(fallen[0].y))
  }
 }
})

test('A dead rail volunteer loses only their own rank, including across a save',()=>{
 const {g,b,shoot,step}=ships({shown:true})
 b.musketeers=3;b.training={musketeers:[1,3,2]}
 step(2)
 const elite=watchTargets(b).find(u=>u.specialist&&u.grade===3)
 shoot(new V(elite.x,elite.y+1.15,elite.z))
 assert.equal(b.musketeers,2)
 const saved=JSON.parse(JSON.stringify(b.training))
 assert.deepEqual(saved.musketeers,[1,2])
 assert.equal(gradeAt(b,'musketeers',1),2)
})

test('Crowded firing lines scan on separate ticks, with every ship served each cycle',()=>{
 const g=Object.assign(newGame(),{ships:[],ports:[],serial:0,flag:1,t:10,engaged:true})
 const scene=new Group(),quiet=()=>{},checks=new Map()
 const arms=firearms(g,{}, {},quiet,quiet,quiet)
 for(let i=0;i<12;i++){
  const s=spawn(g,4,(i%4)*32,Math.floor(i/4)*48,i%2?3:0)
  s.musketeers=2
  s.view=new Group()
  s.view.position.set(s.x,0,s.z)
  scene.add(s.view)
  deckCrew(s.view,s,g.t,.01,1,Infinity,true)
  const times=new Set()
  checks.set(s,times)
  // Observe the ship-level decision without relying on CPU timings.
  Object.defineProperty(s,'musketOrder',{get(){times.add(g.t);return 'Hold'}})
 }
 scene.updateMatrixWorld()
 for(let i=0;i<=32;i++){
  g.t=10+i*.01
  arms.prepare(null,null)
  arms.update(.01)
  if(i===0)for(const times of checks.values())times.clear()
 }
 const load=new Map()
 for(const times of checks.values()){
  assert.equal(times.size,2)
  for(const time of times)load.set(time,(load.get(time)||0)+1)
 }
 assert.ok(Math.max(...load.values())<=3)
 assert.equal(g.rounds.length,0)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from '../stonefall/three.module.js'
import {newGame,flagship,spawn} from './voyage.js'
import {deckCrew,watchLine,watchTargets} from './crew.js'
import {firearms} from './firearms.js'
import {deckGuns} from './mounts.js'
import {createOrdnance,gunLine} from './ordnance.js'
import {setFireOrder} from './orders.js'
import {shots,fireMount} from './battle.js'
import {canRepel,approach,seatAim,railBlocked} from './boat-aim.js'
import {berthCrew,passengers} from './boat-combat.js'
import {safeLane} from './fire-lane.js'
import {hullHalf,mastLocations} from './ship.js'
const quiet=()=>{}
function scene(side=1,run=27,roll=0){
 const g=newGame(),s=flagship(g),root=new Group()
 Object.assign(s,{a:0,x:0,z:0,speed:0,musketeers:4,musketOrder:'Deck',order:'Battle',
  training:{musketeers:[3,3,3,3]},sideOrders:{port:'command',starboard:'hold'}})
 const boat=berthCrew({id:7,x:side*run,y:0,z:0,hp:80,a:0,speed:0,faction:3,rescue:true,
  team:{crew:6,musketeers:0,assault:0}})
 Object.assign(g,{ships:[s],t:12,war:[3],cuttings:[boat],engaged:true,ports:[],weather:0,balls:[],waterHeight:()=>0})
 s.view=new Group()
 s.view.rotation.z=roll
 root.add(s.view)
 const rounds=[],arms=firearms(g,{}, {},(type,point,dir)=>{
  if(type==='shot')rounds.push({point:point.clone(),dir:dir.clone()})
 },quiet,quiet)
 const gunner=createOrdnance(g,{},quiet,quiet)
 assert.ok(setFireOrder(s,'deck','boats'))
 const dt=.025
 function frame(h=null){
  g.t+=dt
  boat.z-=(boat.speed||0)*dt
  deckCrew(s.view,s,g.t,dt,2)
  root.updateMatrixWorld()
  arms.prepare(h,null)
  arms.update(dt)
 }
 return {g,s,boat,rounds,arms,gunner,frame}
}

test('Repel Boats trains actual barrels down, leads occupied seats from either rail and leaves side orders alone',t=>{
 t.mock.method(Math,'random',()=>.5)
 for(const side of [-1,1]){
  const {g,s,boat,rounds,frame}=scene(side,26,side*.048)
  boat.speed=2.4;boat.z=5.8
  for(let i=0;i<184;i++){
   frame()
   for(const round of g.rounds){
    assert.equal(Math.sign(round.vx),side)
    assert.ok(round.vy<0)
    const {dir}=watchLine(round.shooter.actor)
    if(!round.travel&&round.life> .905)assert.ok(dir.dot(new Vector3(round.vx,round.vy,round.vz).normalize())>.995)
   }
  }
  assert.ok(rounds.length>=2,'missed watch '+side)
  assert.ok(passengers(boat.team)<6,'no hit '+side)
  assert.ok(rounds.every(r=>side*r.point.x>2.9&&r.dir.y<-.2))
  assert.deepEqual(s.sideOrders,{port:'command',starboard:'hold'})
  assert.ok(watchTargets(s).some(x=>x.specialist&&x.x*side>3))
 }
})
test('Shared seat assignments ignore docked, abandoned, protected, beached and neutral craft',()=>{
 const {g,s,boat}=scene()
 for(const patch of [{dock:true},{abandonedAt:0},{protected:true},{beached:true},{hp:0},{team:{}},{faction:0},{faction:2}]){
  assert.equal(canRepel(g,s,{...boat,...patch}),false)
 }
 const field=approach(g,s)
 const from=new Vector3(hullHalf(s,0)-.42,s.deck+1.56,0)
 const first=seatAim(g,s,field,from,1,90,null,225)
 const second=seatAim(g,s,field,from,1,90,null,225)
 assert.ok(first&&second)
 assert.notEqual(first.key,second.key)
 assert.ok(first.host===boat&&second.host===boat)
})
test('The watch cancels an interrupted windup. No immediate shot after a hold or truce',t=>{
 t.mock.method(Math,'random',()=>.5)
 const {g,s,rounds,frame}=scene()
 for(let i=0;i<32;i++)frame()
 setFireOrder(s,'deck','hold')
 setFireOrder(s,'deck','boats')
 for(let i=0;i<30;i++)frame()
 assert.equal(rounds.length,0)
 g.war=[]
 for(let i=0;i<100;i++)frame()
 assert.equal(rounds.length,0)
 g.war=[3]
 for(let i=0;i<90;i++)frame()
 assert.ok(rounds.length)
})
test('A boat hard under the rail cannot be hit through the deck',()=>{
 const {g,s,rounds,frame}=scene(1,6.76)
 for(let i=0;i<145;i++)frame()
 assert.equal(rounds.length,0)
 assert.ok(railBlocked(s,g.t))
})
test('Swept check rejects rail, deck, mast, allied hull and even a friendly just inside the scatter cone',()=>{
 const {g,s}=scene()
 const x=hullHalf(s,0),y=s.deck
 const clear=(a,b,cone=0)=>safeLane(g,s,{...a,vx:b.x-a.x,vy:b.y-a.y,vz:b.z-a.z,gravity:0},1,{cone})
 const from=new Vector3(x-.6,y+1.55,0),to=new Vector3(36,1,0)
 assert.ok(clear(from,to))
 assert.equal(clear(from,new Vector3(x+.3,0,0)),false)
 assert.equal(clear(from,new Vector3(x-1,0,0)),false)
 const z=mag=>new Vector3(mag,y+2,s.length*mastLocations(s)[0])
 assert.equal(clear(z(-3),z(3)),false)
 const ally=spawn(g,4,22,0,0)
 assert.equal(clear(from,to),false)
 ally.z=48
 const b={...g.cuttings[0],faction:0,id:77,x:33,z:3.12,y:1.1}
 g.cuttings.push(b)
 assert.equal(clear(from,to),true)
 assert.equal(clear(from,to,.135),false)
 b.z=12;b.speed=12
 assert.equal(clear(from,to),false)
})
test('Every canister pellet is checked before discharge or reload begins',t=>{
 t.mock.method(Math,'random',()=>.95)
 const {g,s}=scene()
 const v=deckGuns(s).find(q=>q.type==='heavy')
 v.load=1
 const {muzzle,dir}=gunLine(s,v)
 let checked=0
 assert.equal(fireMount(g,s,v,muzzle,dir,quiet,false,()=>++checked<6),false)
 assert.equal(checked,6)
 assert.ok(!g.balls.length&&!v.empty&&v.fired==null)
})
test('An automatic gun tracks and hits a moving launch, and every follow-up respects Hold',t=>{
 t.mock.method(Math,'random',()=>.5)
 for(const side of [-1,1]){
  const {g,s,boat,gunner}=scene(side,38,.046)
  boat.speed=3;boat.z=6
  const guns=deckGuns(s)
  for(let i=0;i<90;i++){
   g.t+=.05;boat.z-=.15;s.view.updateMatrixWorld()
   gunner.update(null,.05,null)
   shots(g,.05,quiet)
  }
  assert.ok(guns.some(v=>v.fired&&v.x*side>0),'no fire '+side)
  assert.ok(boat.hp<80||boat.seats.some(a=>a.hp<70)||passengers(boat.team)<6,'no impact '+side)
  const last=guns.map(v=>v.fired)
  setFireOrder(s,'deck','hold')
  for(let i=0;i<60;i++){g.t+=.2;gunner.update(null,.2,null)}
  assert.deepEqual(guns.map(v=>v.fired),last)
 }
})

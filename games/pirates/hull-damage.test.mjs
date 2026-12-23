import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from '../stonefall/three.module.js'
import {spawn,damageControl,breach,point} from './voyage.js'
import {hullHalf,openBreach} from './ship.js'
import {douse,nearbyFire} from './hull-damage.js'
import {shots,flightTime} from './battle.js'
import {commands} from './controls.js'
import {burnWood,scenery,hitScenery} from './scenery.js'
import {hullBlock} from './sightline.js'
import {deckCrew} from './crew.js'
import {renderOrders} from './orders.js'
import {purchase} from './harbor.js'
import {catalog} from './armory.js'
import {firearms} from './firearms.js'

const noop=()=>{}
const z=2.27,y=4.88
function setup(){
 const g={ports:[],ships:[],t:2,serial:0,ammo:0,war:[3],weather:.1}
 const s=spawn(g,10,0,0)
 g.flag=s.id
 return {g,s}
}
function round(s,ammo,side=-1,level=y,at=z,rotary=false){
 const p=point(s,side*(hullHalf(s,at,level)+1),at)
 return {...p,y:level,vx:-side*80*Math.cos(s.a),vz:side*80*Math.sin(s.a),vy:0,
  ammo,life:2,gravity:9.81,source:-1,power:rotary?.01:1,faction:3,crewDamage:rotary?62:undefined}
}
function strike(g,s,...args){
 g.balls=[round(s,...args)]
 shots(g,.019)
}
function run(g,s,seconds,hands=0,wood=0){
 let cost=0
 for(let i=0;i<Math.round(seconds*20);i++){
  g.t+=.05
  cost+=damageControl(s,.05,hands,wood-cost,g)
 }
 return cost
}

test('A failed ignition leaves only a mark. Separate flames follow the local planks through a save and burn through',t=>{
 let roll=.96
 t.mock.method(Math,'random',()=>roll)
 const {g,s}=setup()
 Object.assign(s,{x:50,z:-41,a:1.24})
 strike(g,s,3)
 assert.equal(s.fire,0)
 assert.equal(s.scars.length,1)
 roll=.4
 strike(g,s,3,1)
 strike(g,s,3,-1,y,-7)
 assert.equal(s.fires.length,2)
 assert.ok(s.fires[0].x>0&&s.fires[1].x<0)
 run(g,s,4.2)
 assert.equal(s.holes.length,0)
 assert.ok(s.scars.filter(m=>m.charred).length===2)
 const saved=JSON.parse(JSON.stringify(s))
 saved.a=-.97;saved.x=0
 run(g,saved,4.1)
 assert.equal(saved.holes.length,2)
 assert.equal(saved.scars.length,1)
 assert.ok(saved.holes.every(h=>h.charred&&openBreach(saved,Math.sign(h.x),h.z,h.y)))
 assert.equal(saved.fire,0)
 assert.equal(saved.flood,0)
})

test('Repeated damage opens a passage for both small arms and cannonballs. Patches close it again',t=>{
 t.mock.method(Math,'random',()=>.9)
 const {g,s}=setup()
 const a=new Vector3(-9,y,z),b=new Vector3(-4,y,z)
 for(let i=0;i<2;i++)strike(g,s,0)
 assert.equal(s.scars.length,1)
 assert.equal(s.scars[0].wear,2)
 assert.ok(hullBlock(s,a,b)<1)
 strike(g,s,0)
 assert.equal(s.holes.length,1)
 assert.equal(s.scars.length,0)
 assert.equal(hullBlock(s,a,b),Infinity)
 const hp=s.hp,ball=round(s,0)
 const stop=flightTime(g,ball)
 assert.ok(ball.x+ball.vx*stop>5)
 g.balls=[ball];shots(g,.045)
 assert.equal(s.hp,hp)
 assert.equal(g.balls.length,1)
 shots(g,.16)
 assert.ok(s.hp<hp&&s.scars[0].x>0)
 s.order='Repair'
 assert.equal(run(g,s,4,3,1),1)
 assert.ok(hullBlock(s,a,b)<1)
 assert.ok(flightTime(g,round(s,0))<.03)
 assert.ok(!openBreach(s,-1,z,y))
})

test('Bucket crews need living hands but no timber. Pump duty alone does not douse a dry upper deck',t=>{
 t.mock.method(Math,'random',()=>.35)
 for(const job of ['crew','split','empty','pumps','flood','manual']){
  const {g,s}=setup()
  strike(g,s,3)
  const f=s.fires[0]
  if(job==='empty')s.crew=0
  if(job==='flood')s.water[1]=.8
  if(job==='manual'){
   const h={host:s,x:f.x+1,z:f.z,level:f.level}
   assert.equal(nearbyFire(s,h),f)
   assert.equal(nearbyFire(s,{...h,level:2}),undefined)
   assert.equal(commands({g,s,hero:h}).map[7].label,'Douse')
   assert.equal(douse(s,f,1),false)
   assert.equal(douse(s,f,1),true)
  }
  if(job==='split')s.assignments={repair:2,pumps:1}
  else s.order=job==='pumps'?'Pumps':job==='flood'?'Battle':'Repair'
  assert.equal(run(g,s,14,3,0),0)
  assert.equal(s.fire,0)
  assert.equal(s.holes.length,Number(['pumps','empty'].includes(job)),job)
 }
})

test('Visible hands reach the fire on deck, and downpours can quench exposed wood',t=>{
 t.mock.method(Math,'random',()=>.3)
 for(const mode of ['crew','rain','unattended']){
  const {g,s}=setup()
  const wood={x:-5,y:s.deck+.3,z}
  assert.ok(burnWood(s,wood,.6))
  if(mode==='rain')g.weather=.94
  if(mode==='crew')s.order='Repair'
  const group=new Group(),f=s.fires[0]
  let arrived=false
  for(let i=0;i<200;i++){
   g.t+=.1
   const hands=mode==='crew'?deckCrew(group,s,g.t,.1,2):0
   if(f.workers)arrived=true
   damageControl(s,.1,hands,0,g)
  }
  if(mode==='crew')assert.ok(arrived)
  assert.equal(s.fire,0)
  assert.equal(s.holes.length,Number(mode==='unattended'),mode)
 }
})

test('Waterline burn-through floods its compartment and consumes exactly one timber to patch',t=>{
 t.mock.method(Math,'random',()=>.42)
 const {g,s}=setup()
 strike(g,s,3,-1,1.9)
 run(g,s,10)
 assert.equal(s.holes.length,1)
 assert.ok(s.flood>0&&s.water[4]>0)
 s.order='Repair'
 assert.equal(run(g,s,5,3,2),1)
 assert.equal(s.holes[0].patched,true)
})

test('Gatlings cannot roll an instant hole, even at the waterline. Three solid drums pierce one plank',t=>{
 t.mock.method(Math,'random',()=>0)
 for(const level of [1.82,y]){
  const {g,s}=setup(),hp=s.hp
  for(let i=1;i<=144;i++){
   strike(g,s,0,-1,level,z,true)
   if(i===48)assert.ok(s.hp<hp&&hp-s.hp<4)
   assert.equal(s.holes.length,i===144?1:0,'shot '+i+' at '+level)
  }
  assert.equal(s.fire,0)
  assert.equal(s.fires?.length||0,0)
 }
})
test('Scatter cannot wear through planks. Ordinary Gatling hits cannot ignite wood or set off powder',t=>{
 t.mock.method(Math,'random',()=>0)
 const {g,s}=setup()
 s.parts={powder:.999}
 for(let i=0;i<48*8;i++)strike(g,s,2,-1,y,z,true)
 assert.equal(s.holes.length,0)
 assert.equal(s.scars?.length||0,0)
 const rail=scenery(s).find(v=>v.kind==='rail')
 const hit=ammo=>hitScenery(g,{s,prop:rail},{...round(s,ammo,-1,y,z,true),...point(s,rail.x,rail.z),y:s.deck+.4},noop)
 for(const ammo of [0,2]){
  strike(g,s,ammo,-1,y,s.length*.115,true)
  hit(ammo)
 }
 assert.equal(s.parts.powder,.999)
 assert.equal(s.fire,0)
 assert.equal(s.fires?.length||0,0)
 assert.ok(s.sceneryDamage[rail.id]<.03)
 hit(3)
 assert.ok(s.fire>0)
})
test('Incendiary Gatling hits can fail to ignite and have the same low direct wear as solid rounds',t=>{
 t.mock.method(Math,'random',()=>.04)
 const {g,s}=setup()
 for(let i=0;i<48;i++)strike(g,s,3,-1,y,z,true)
 assert.equal(s.fire,0)
 assert.equal(s.holes.length,0)
 assert.ok(Math.abs(s.scars[0].wear-1)<1e-6)
})
test('Incendiary Gatling and firearm rounds can light timber. A direct breach removes overlapping fire',t=>{
 t.mock.method(Math,'random',()=>.02)
 const {g,s}=setup()
 strike(g,s,3,-1,y,z,true)
 assert.ok(s.fires.length)
 breach(s,-6,y,z,.9)
 assert.equal(s.fires.length,0)
 const target=spawn(g,10,38,0,3)
 const scene=new Group()
 target.view=new Group()
 target.view.position.x=38
 scene.add(target.view);scene.updateMatrixWorld()
 const gun=firearms(g,{}, {},noop,noop,noop)
 const weapon=catalog.firebird
 gun.prepare(null,null)
 g.rounds.push({x:29,y,z,vx:420,vy:0,vz:0,shooter:{hero:true},weapon,owner:s,damage:71,life:1,against:()=>false})
 gun.update(.012)
 assert.ok(target.fire>0)
 assert.equal(target.fires.length,1)
 assert.ok(Math.abs(target.fires[0].x+6.1)<.1)
 run(g,target,13)
 assert.ok(openBreach(target,-1,z,y))
})

test('Orders locates each fire. Harbor repairs clear surviving heat and damage without reignition',t=>{
 t.mock.method(Math,'random',()=>.4)
 const {g,s}=setup()
 Object.assign(g,{gold:20000,wood:4,loot:[],visit:[],dock:0})
 const port={id:0,level:1,faction:0,prices:[]}
 g.ports=[port]
 strike(g,s,3,-1,y,-14)
 strike(g,s,3,1,2.1,15)
 const orders=renderOrders(g,s)
 assert.match(orders,/Gun deck 1 · port bow/)
 assert.match(orders,/Gun deck 2 · starboard stern/)
 run(g,s,5)
 purchase(g,port,'repair')
 assert.equal(s.fire,0)
 assert.deepEqual(s.scars,[])
 assert.deepEqual(s.fires,[])
 run(g,s,15)
 assert.deepEqual(s.holes,[])
})

test('A three-round grouping still cuts the target plank on a heavily breached capital ship',t=>{
 t.mock.method(Math,'random',()=>.93)
 const {g}=setup()
 const s=spawn(g,22,200,0)
 for(let i=0;i<14;i++)breach(s,14,y,i*3-20,.42)
 for(let i=0;i<3;i++)strike(g,s,0,-1,y,4)
 assert.ok(openBreach(s,-1,4,y))
 assert.ok(!s.scars.length)
})

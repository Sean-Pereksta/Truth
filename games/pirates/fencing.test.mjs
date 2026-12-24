import assert from 'node:assert/strict'
import test from 'node:test'
import {Vector3,Group,PerspectiveCamera,Matrix4} from '../stonefall/three.module.js'
import {newGame,flagship,spawn} from './voyage.js'
import {begin,captainAction,fightTick,musketHit,captainTick} from './brawl.js'
import {firearms,syncWeapon,firstBlock} from './firearms.js'
import {initArmory,catalog,selectSlot,acquire} from './armory.js'
import {chargePower} from './fencing.js'
import {makePirate,pose,muzzle,deckCrew,watchTargets} from './crew.js'
import {firstPersonWeapon} from './combat-pose.js'
import {mastLocations} from './ship.js'

const quiet=()=>{}
function duel(){
 const g=newGame(),host=spawn(g,14,0,0,3)
 host.a=0
 const h={x:3,z:3,y:host.deck,a:0,hp:100,move:0}
 const f=begin(host,flagship(g),h),enemy=f.units.find(u=>u.foe&&!u.marksman)
 const ally=f.units.find(u=>!u.foe)
 f.units=[enemy];f.foes=f.starting=1;f.allies=0
 Object.assign(enemy,{x:3,z:1.55,stun:99,hp:200,max:200})
 initArmory(g)
 syncWeapon(g,h)
 return {f,h,g,enemy,ally}
}
function swing(d,t){
 const {h,f,enemy}=d
 const health=enemy.hp
 assert.ok(captainAction(h,f,'press'))
 if(t)fightTick(f,t)
 assert.ok(captainAction(h,f,'release'))
 fightTick(f,.41)
 return health-enemy.hp
}
test('Charge tiers, alternate edges, recovery, thrust reach and multi-contact cuts',()=>{
 assert.deepEqual([.1,.25,.6,1,1.4].map(t=>chargePower(t)),[1,1.25,1.6,2,2.25])
 const d=duel(),{h,f,enemy}=d
 const second={...enemy,x:3.9,z:1.95}
 f.units.push(second)
 assert.equal(swing(d,0),27)
 assert.ok(second.hp<200)
 f.units.pop()
 fightTick(f,.1);enemy.z=1.55
 const side=h.lastSide
 assert.equal(swing(d,.25),34)
 assert.equal(h.lastSide,-side)
 const miss=duel()
 miss.enemy.z=0
 assert.equal(swing(miss,1.4),0)
 assert.ok(miss.h.recovery>.6)
 assert.equal(captainAction(miss.h,miss.f,'press'),false)
 const pike=duel();pike.h.weapon=catalog.pike;pike.enemy.z=.3
 assert.equal(swing(pike,.02),45)
})
test('A raised weapon hits a mast before the sailor behind it',()=>{
 const d=duel(),z=mastLocations(d.f.host)[1]*d.f.host.length
 Object.assign(d.h,{x:-.8,z,a:-Math.PI/2})
 Object.assign(d.enemy,{x:.8,z})
 assert.equal(swing(d,1.4),0)
 assert.ok(d.h.stun>0)
})
test('A meaningful hit, guard or dodge interrupts a charge, and a dodge cannot be chained',()=>{
 const {f,h,enemy}=duel()
 captainAction(h,f,'press')
 let ready=0
 for(let i=0;i<40;i++)fightTick(f,.05,kind=>{if(kind==='parry')ready++})
 assert.equal(ready,1);assert.equal(h.charge,1)
 musketHit(f,enemy,h,14)
 assert.ok(!h.charging)
 assert.equal(captainAction(h,f,'release'),false)
 fightTick(f,.3);captainAction(h,f,'press');captainAction(h,f,'guard')
 assert.ok(h.guarding&&!h.charging)
 captainAction(h,f,'unguard')
 captainAction(h,f,'press')
 h.strafe=-1
 const oldX=h.x
 assert.ok(captainAction(h,f,'dash'))
 assert.ok(!h.charging&&!h.guarding)
 fightTick(f,.1)
 assert.ok(h.x<oldX)
 assert.equal(musketHit(f,enemy,h,15),0)
 assert.equal(captainAction(h,f,'dash'),false)
 fightTick(f,.3)
 assert.equal(musketHit(f,enemy,h,15),15)
})
test('Front guard absorbs a swing, a fresh parry produces a riposte, rear attacks bypass guard',()=>{
 for(const mode of ['front','timed','rear','heavy']){
  const {h,f,enemy}=duel()
  if(mode==='rear')h.heading=Math.PI
  h.guardStrength=54
  captainAction(h,f,'guard')
  if(mode==='front'||mode==='heavy')fightTick(f,.34)
  const heading=Math.PI
  Object.assign(enemy,{stun:0,phase:.35,action:'slash',a:heading,
   attack:{time:.35,heading,duration:1,shot:false,power:18,heavy:mode==='heavy',struck:new Set()}})
  const events=[]
  fightTick(f,.135,(kind,target)=>{if(target===h)events.push(kind)})
  assert.deepEqual(events,mode==='rear'?['hit']:mode==='heavy'?['parry','hit']:['parry'])
  if(mode==='rear')assert.equal(h.hp,82)
  if(mode==='front'){assert.ok(h.hp>=96&&h.hp<100);assert.ok(h.guardStrength<54)}
  if(mode==='heavy'){assert.ok(h.hp<96);assert.ok(h.stun>.5&&!h.guarding)}
  if(mode==='timed'){
   assert.equal(h.hp,100);assert.ok(enemy.stun>.9)
   assert.ok(h.guardStrength>54&&h.riposte>0)
   captainAction(h,f,'unguard')
   captainAction(h,f,'press')
   captainAction(h,f,'release')
   assert.ok(h.attack.thrust&&h.attack.counter&&h.attack.power>39)
  }
 }
})
function targetRange(){
 const d=duel(),{h,g,f,enemy,ally}=d
 Object.assign(enemy,{z:-8})
 Object.assign(ally,{x:3,z:-1,hp:100,max:100,stun:99})
 let height=1.2
 const at=z=>new Vector3(3,h.y+height,z)
 const w={aim:()=>({...at(4),dir:new Vector3(0,0,-1)}),muzzleOf:()=>at(2.5)}
 const gun=firearms(g,w,{yaw:0,pitch:0},quiet,quiet,quiet)
 function advance(seconds){
  for(let i=0;i<Math.round(seconds*50);i++){
   gun.prepare(h,f);fightTick(f,.02);gun.pose(h,.02);gun.update(.02);g.t+=.02
  }
 }
 function draw(slot){
  assert.ok(selectSlot(g,slot));syncWeapon(g,h);h.aiming=true;h.aimTime=.6;h.steady=1
 }
 return {...d,gun,advance,draw,aim:y=>height=y}
}
test('Chambers belong to individual guns, partial reload cancels on a hit or weapon change',t=>{
 t.mock.method(Math,'random',()=>.5)
 const {h,g,f,enemy,gun,advance,draw}=targetRange()
 const double=acquire(g,'doublePistol')
 draw(4)
 assert.ok(gun.trigger(h));advance(.35)
 assert.equal(h.loaded,1);assert.equal(enemy.hp,150)
 assert.ok(gun.trigger(h));advance(.35)
 assert.equal(h.loaded,0);assert.equal(enemy.hp,100)
 assert.ok(!gun.trigger(h))
 assert.ok(gun.reload(h));advance(2)
 assert.ok(Math.abs(double.reloadLeft-2)<.05)
 draw(3);advance(1)
 assert.equal(double.reloadLeft,0);assert.equal(double.rounds,0)
 draw(4);assert.ok(!gun.trigger(h))
 assert.ok(gun.reload(h));advance(1)
 musketHit(f,enemy,h,6)
 assert.equal(double.reloadLeft,0);assert.equal(h.loaded,0)
 advance(.25);assert.ok(gun.reload(h));advance(4.1)
 assert.equal(h.loaded,2)
})
test('Point of contact changes bullet damage and an ally in the lane can be hit',t=>{
 t.mock.method(Math,'random',()=>.5)
 for(const [height,damage] of [[1.68,84],[1.2,40],[.4,26]]){
  const {h,enemy,ally,gun,advance,draw,aim,f}=targetRange()
  draw(3);aim(height);f.units.push(ally)
  assert.ok(gun.trigger(h));advance(.28)
  assert.equal(ally.hp,100-damage)
  assert.equal(enemy.hp,200)
 }
})
test('Scatter produces independent pellets and the bayonet retains the loaded cartridge',()=>{
 const {h,g,gun,advance,draw,f}=targetRange()
 acquire(g,'bayonetBlunder');draw(4)
 captainAction(h,f,'press');advance(.8)
 captainAction(h,f,'release')
 assert.ok(h.attack?.bayonet&&h.attack.thrust);assert.equal(h.loaded,1)
 advance(1);h.aiming=true;h.aimTime=.8
 assert.ok(gun.trigger(h));advance(.04)
 assert.equal(g.rounds.length,8);assert.equal(h.loaded,0)
 assert.ok(new Set(g.rounds.map(b=>b.vx)).size>1)
})
test('Anti-boarding fire checks friendly lanes but still wounds a friendly sailor on a manual shot',()=>{
 const {h,g,ally,gun,f}=targetRange()
 f.units.push(ally)
 for(let i=0;i<30;i++)f.units.push({...ally,x:30+i,z:12})
 gun.prepare(h,f)
 const start={x:ally.x-1,y:ally.y+1.2,z:ally.z},end={...start,x:ally.x+1}
 assert.equal(g.safeCannon(start,end,flagship(g)),false)
 assert.equal(g.hitCrew({...end,source:g.flag,manual:true,travel:3,vx:36,vz:0},start),true)
 assert.equal(ally.hp,0)
 assert.equal(g.safeCannon(start,end,flagship(g)),true)
})
test('Gun-deck bullets travel through the aisle and plank crossings require an open hatch',()=>{
 const {f}=duel(),cover=[{host:f.host,inverse:new Matrix4()}],y=f.host.deck
 assert.ok(!firstBlock(cover,new Vector3(3,y-1.35,3),new Vector3(3,y-1.35,1)))
 assert.ok(firstBlock(cover,new Vector3(3,y+1,3),new Vector3(3,y-1,3)))
 const stair=f.host.length*.22
 assert.ok(!firstBlock(cover,new Vector3(0,y+1,stair),new Vector3(0,y-1,stair)))
})
test('Articulated arms, held model and first-person weapon remain finite through a full charge and recoil',()=>{
 const {h,g}=duel()
 const actor=makePirate(0x122434,true),camera=new PerspectiveCamera(),scene=new Group()
 function sample(time){
  pose(actor,time,h.move,h.action,h.phase,h.pitch||0,h)
  actor.updateMatrixWorld(true)
  firstPersonWeapon(camera,scene,h,time);scene.updateMatrixWorld(true)
  for(const root of [actor,scene])root.traverse(node=>assert.ok(node.matrixWorld.elements.every(Number.isFinite)))
  return actor.children.find(o=>o.name===h.weapon.name)
 }
 captainAction(h,null,'press');captainTick(h,.3)
 const start=sample(.3).position.y
 captainTick(h,1.2)
 assert.ok(sample(1.5).position.y>start+.2)
 captainAction(h,null,'release');captainTick(h,.07)
 sample(1.57)
 selectSlot(g,3);syncWeapon(g,h)
 h.action='fire';h.phase=.09;sample(2)
 assert.ok(muzzle(actor).toArray().every(Number.isFinite))
 acquire(g,'wraps');selectSlot(g,2);syncWeapon(g,h);sample(2.5)
 let count=0
 scene.traverse(o=>{if(o.name===h.weapon.name)count++})
 assert.equal(count,2)
 acquire(g,'zenith');selectSlot(g,4);syncWeapon(g,h)
 h.action='reload'
 for(const phase of [0,.3,.65,1]){h.phase=phase;sample(3+phase)}
})

test('An officer pistol launches a ball on the committed heading, allowing a late sidestep',t=>{
 t.mock.method(Math,'random',()=>.5)
 for(const sidestep of [false,true]){
  const {g,h,f,enemy}=duel()
  Object.assign(enemy,{officer:true,pistol:0,stun:0,z:-8,marksman:false})
  const arms=firearms(g,{muzzleOf:()=>null},{},quiet,quiet,quiet)
  const emit=(kind,u,target)=>{if(kind==='musket')arms.crewFire(u,target)}
  for(let i=0;i<30&&!g.rounds.length;i++){
   arms.prepare(h,f);fightTick(f,.02,emit)
  }
  assert.equal(g.rounds.length,1)
  assert.equal(g.rounds[0].shooter,enemy)
  assert.equal(h.hp,100)
  if(sidestep)h.x+=1.5
  for(let i=0;i<14;i++){arms.prepare(h,f);arms.update(.02)}
  assert.equal(h.hp,sidestep?100:86)
 }
})

test('The full flagship firing line can deliver individual volleys and reload across a broadside',t=>{
 let seed=21021
 t.mock.method(Math,'random',()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296))
 const g=newGame(),s=spawn(g,19,0,0),b=spawn(g,19,75,0,3)
 Object.assign(g,{flag:s.id,ships:[s,b],t:10,engaged:true})
 Object.assign(s,{watchSide:1,musketeers:s.musketBerths,musketOrder:'Deck'})
 Object.assign(b,{watchSide:-1,musketeers:b.musketBerths,musketOrder:'Hold'})
 const scene=new Group(),arms=firearms(g,{}, {},quiet,quiet,quiet),fired=new Set()
 let peakReloading=0
 for(const v of g.ships){
  v.view=new Group()
  v.view.position.set(v.x,0,v.z)
  scene.add(v.view)
 }
 for(let i=0;i<100;i++){
  for(const v of g.ships)deckCrew(v.view,v,g.t,.04,2)
  scene.updateMatrixWorld()
  arms.prepare(null,null);arms.update(.04);g.t+=.04
  peakReloading=Math.max(peakReloading,watchTargets(s).filter(u=>u.specialist&&u.reloading).length)
  for(const r of g.rounds){
   assert.notEqual(r.owner,b)
   if(r.shooter.specialist)fired.add(r.shooter.actor)
  }
 }
 assert.ok(s.musketBerths>=40)
 assert.ok(fired.size>=s.musketBerths*.85)
 assert.ok(peakReloading>s.musketBerths*.7)
 assert.ok(b.musketeers>0&&b.musketeers<b.musketBerths)
})

test('A braced opponent takes chip without a second wound effect',()=>{
 for(const brace of [0,1]){
  const {h,f,enemy}=duel(),events=[]
  enemy.brace=brace
  captainAction(h,f,'press')
  captainAction(h,f,'release')
  fightTick(f,.41,(kind,target)=>{if(target===enemy)events.push(kind)})
  assert.ok(enemy.hp<200)
  assert.deepEqual(events,brace?['parry']:['hit'])
 }
})

test('Three confirmed quick strikes lead to a finisher, then reset on a miss',()=>{
 const d=duel(),{h,f,enemy}=d
 for(const damage of [27,30,46]){
  enemy.z=1.55
  assert.equal(swing(d,0),damage)
  fightTick(f,.12)
 }
 assert.equal(h.combo,0)
 enemy.z=1.55
 assert.equal(swing(d,0),27)
 fightTick(f,.1)
 enemy.z=-1
 assert.equal(swing(d,0),0)
 assert.equal(h.combo,0)
})
test('Knuckles alternate hands and a shove spends guard to break a brace at close range',()=>{
 const d=duel(),{g,h,f,enemy}=d
 acquire(g,'wraps');selectSlot(g,2);syncWeapon(g,h)
 enemy.z=2
 assert.equal(swing(d,0),25)
 const first=h.lastSide
 fightTick(f,.06);enemy.z=2
 assert.equal(swing(d,0),28)
 assert.notEqual(h.lastSide,first)
 fightTick(f,.06)
 Object.assign(enemy,{z:2,brace:2,stun:0,next:20,perfectUntil:-1})
 assert.ok(captainAction(h,f,'guard'))
 const guard=h.guardStrength
 assert.ok(captainAction(h,f,'press'))
 assert.equal(h.guardStrength,guard-26)
 assert.ok(h.attack.bash)
 fightTick(f,.19)
 assert.equal(enemy.brace,0)
 assert.ok(enemy.stun>0&&enemy.z<1)
})
test('Clip rounds survive switching and saving, and a reload restores the full clip',t=>{
 t.mock.method(Math,'random',()=>.5)
 const {g,h,gun,advance,draw,enemy}=targetRange()
 enemy.hp=enemy.max=3000
 const rifle=acquire(g,'zenith');draw(4)
 assert.equal(h.scopeZoom,12)
 for(let i=12;i>0;i--){
  assert.ok(gun.trigger(h))
  advance(.34)
  assert.equal(rifle.rounds,i-1)
  if(i===9){
   draw(3);draw(4)
   assert.equal(JSON.parse(JSON.stringify(g.armory)).items.at(-1).rounds,8)
  }
 }
 assert.ok(!gun.trigger(h))
 assert.ok(gun.reload(h));advance(6.36)
 assert.equal(h.loaded,12)
})
test('Incendiary hits apply three timed burns and stop',t=>{
 t.mock.method(Math,'random',()=>.5)
 const {g,h,gun,advance,draw,enemy}=targetRange()
 acquire(g,'brazier');draw(4)
 assert.ok(gun.trigger(h));advance(.16)
 assert.equal(enemy.hp,147)
 advance(1);assert.equal(enemy.hp,134)
 advance(2);assert.equal(enemy.hp,108)
 advance(1);assert.equal(enemy.hp,108)
})

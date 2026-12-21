import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from '../stonefall/three.module.js'
import {spawn,classes,dist} from './voyage.js'
import {boardingWatch,deckCrew,watchTargets} from './crew.js'
import {reserveHands} from './reserve.js'
import {muster,releaseParty,advanceParty,readyCount,standDown,awardPrize,crewLeft} from './boarding.js'
import {fightTick,musketHit} from './brawl.js'
import {assaultLimit} from './stations.js'
import {swingRoute,clearLine,landing,pathTo} from './traversal.js'

function setup(i,j){
 const g={serial:0,ships:[]}
 const a=spawn(g,i,0,0),b=spawn(g,j,0,0,3)
 a.assault=assaultLimit(a)
 b.x=(a.beam+b.beam)*.5+2.3
 for(const s of [a,b]){
  s.order='Board'
  const group=new Group()
  deckCrew(group,s,0,.05,2)
 }
 return {a,b}
}
test('Preparations borrow real berths, climb from below, and wait for the captain',()=>{
 const {a,b}=setup(10,5)
 const initial=new Map([...boardingWatch(a),...reserveHands(a)].map(u=>[u.id,u]))
 const f=muster(a,b,1)
 const party=f.members.filter(u=>!u.foe)
 assert.ok(party.length>10&&party.some(u=>u.level>0))
 for(const u of party){
  const station=initial.get(u.station.id)
  assert.deepEqual([u.x,u.y,u.z],[station.x,station.y,station.z])
 }
 assert.equal(a.detached.size,party.length)
 assert.ok(watchTargets(a).every(u=>!a.detached.has('watch:'+u.index)))
 let climbing=false
 for(let i=0;i<500;i++){
  advanceParty(f,.04)
  if(party.some(u=>u.y<a.deck-.3&&u.y>a.deck-2.3))climbing=true
 }
 assert.ok(climbing)
 assert.equal(readyCount(f),party.length+' / '+party.length)
 assert.equal(f.units.length,0)
 releaseParty(f)
 let airborne=0
 for(let i=0;i<130;i++){
  advanceParty(f,.035)
  airborne=Math.max(airborne,party.filter(u=>u.flight>0&&u.flight<1).length)
 }
 assert.ok(airborne>=4)
 assert.equal(f.units.length,f.members.length)
 for(const u of party){
  assert.equal(u.host,b)
  assert.equal(dist(u,u.lane.to),0)
  assert.equal(u.y,b.deck)
 }
 standDown(f)
 assert.ok(!a.detached&&!b.detached)
})
test('Large and small attacking and defending parties reach the actual fighting deck',()=>{
 for(const i of [0,2,5,9,10,14,17,19]){
  const {a,b}=setup(i,19-i)
  for(const defence of [false,true]){
   const f=muster(a,b,1,defence)
   releaseParty(f)
   for(let k=0;k<750&&f.units.length<f.members.length;k++)advanceParty(f,.05)
   const stuck=f.members.filter(u=>u.entering)
   assert.ok(!stuck.length,classes[i].name+' '+stuck.map(u=>[u.station.id,u.level,u.x,u.z].join(':')))
   assert.ok(f.units.every(u=>u.host===f.host&&u.y===f.host.deck))
   standDown(f)
  }
 }
})
test('Boarding from different clear rails preserves different landings',()=>{
 const {a,b}=setup(12,10)
 const bow=swingRoute(a,b,1,-12),stern=swingRoute(a,b,1,12)
 assert.ok(bow.to.z+10<stern.to.z)
})

test('The last defending musketeer clears the ship and the full-strength prize pays out only once',()=>{
 const {a,b}=setup(10,5)
 const g={target:b.id,gold:100,prizes:0}
 b.guard=4;b.raid=9
 const original=b.crew
 const f=muster(a,b,1)
 const foes=f.members.filter(u=>u.foe),last=foes.pop()
 assert.ok(last.specialist)
 assert.equal(f.foes,foes.length+1)
 assert.ok(watchTargets(b).every(u=>!u.specialist&&!u.musket))
 releaseParty(f)
 for(let i=0;i<250;i++)advanceParty(f,.05)
 // Kill the guards without scoring any zone progress or damaging the hull.
 for(const u of foes)musketHit(f,f.hero,u,200)
 assert.equal(f.foes,1)
 assert.equal(b.musketeers,1)
 assert.equal(b.assault,0)
 assert.equal(b.crew,original-foes.filter(u=>!u.specialist&&!u.assault).length)
 assert.equal(fightTick(f,.01),'')
 musketHit(f,f.hero,last,200)
 assert.equal(musketHit(f,f.hero,last,200),0)
 assert.equal(b.musketeers,0)
 assert.equal(crewLeft(b),b.crew)
 assert.equal(fightTick(f,.01),'win')
 assert.equal(b.hp,b.max)
 assert.equal(awardPrize(g,a,b),true)
 standDown(f)
 assert.equal(awardPrize(g,a,b),false)
 assert.deepEqual([b.faction,b.mission,b.order,b.guard,b.raid],[0,'Follow','Repair',undefined,undefined])
 assert.deepEqual([g.target,g.gold,g.prizes,a.xp],[null,340,1,1])
 assert.ok(!b.detachedMarks&&!b.detached)
})

test('An empty Dread Flagship takes four real sailors even on a simultaneous final hit',()=>{
 const {a,b}=setup(10,19)
 b.crew=0;b.assault=0;b.musketeers=1
 const before=a.crew,g={gold:0,prizes:0}
 const f=muster(a,b,1)
 const last=f.members.find(u=>u.foe)
 assert.equal(f.foes,1)
 musketHit(f,f.hero,last,200)
 f.hero.hp=0
 assert.equal(crewLeft(b),0)
 assert.equal(fightTick(f,.03),'win')
 assert.ok(awardPrize(g,a,b))
 standDown(f)
 assert.ok(g.bossDead)
 assert.deepEqual([a.crew,b.crew],[before-4,4])
 const wreck=setup(10,3).b
 wreck.sinking=.05
 assert.equal(awardPrize(g,a,wreck),false)
})

test('Every counted defender clears the stairs, spreads out and can reach the main deck on all hulls',()=>{
 for(const [i,k] of classes.entries()){
  const {a,b}=setup(10,i)
  const f=muster(a,b,i%2?-1:1)
  for(let n=0;n<260;n++)advanceParty(f,.05)
  releaseParty(f)
  advanceParty(f,.05)
  const foes=f.units.filter(u=>u.foe)
  assert.equal(foes.length,f.foes,k.name)
  for(const u of foes){
   assert.ok(u.host===b&&u.y===b.deck&&clearLine(b,0,u,u),k.name)
   assert.ok(foes.every(v=>u===v||dist(u,v)>.7),k.name)
   assert.ok(pathTo(b,0,u,landing(b,1)),k.name)
  }
  standDown(f)
 }
})

test('A moving watch gets clear of fittings, and a lone defender pursues around the hatch',t=>{
 t.mock.method(Math,'random',()=>.5)
 const {a,b}=setup(10,5)
 const group=new Group()
 b.order='Repair'
 for(let i=0;i<70;i++)deckCrew(group,b,i*.05,.05,2)
 const f=muster(a,b,1)
 releaseParty(f)
 for(let i=0;i<300;i++)advanceParty(f,.05)
 assert.ok(f.members.every(u=>!u.entering&&u.y===b.deck&&clearLine(b,0,u,u)))
 const last=f.units.find(u=>u.foe)
 for(const u of f.units)if(u!==last)musketHit(f,u.foe?f.hero:last,u,200)
 Object.assign(f.hero,swingRoute(a,b,1).to)
 Object.assign(last,{x:-1.262,z:7.43,marksman:true,musket:true})
 for(let i=0;i<450&&f.hero.hp===100;i++)fightTick(f,.05)
 assert.ok(f.hero.hp<100)
 standDown(f)
})
test('Every defending musketeer leaves the watch, becomes targetable, and counts once',()=>{
 const {a,b}=setup(10,5)
 const f=muster(a,b,1)
 assert.equal(f.members.filter(u=>u.foe).length,f.foes)
 assert.equal(f.members.filter(u=>u.specialist).length,b.musketeers)
 assert.equal(watchTargets(b).filter(u=>u.specialist).length,0)
 releaseParty(f)
 for(let i=0;i<500;i++)advanceParty(f,.04)
 assert.equal(f.foes,f.units.filter(u=>u.foe&&u.hp>0).length)
 standDown(f)
})
test('An empty enemy ship transfers once, with a prize crew drawn from the flagship',()=>{
 const {a,b}=setup(10,5),g={gold:0,prizes:0,target:b.id}
 const crew=a.crew
 b.crew=0;b.assault=0
 assert.ok(crewLeft(b)>0)
 b.musketeers=0
 assert.equal(crewLeft(b),0)
 assert.equal(awardPrize(g,a,b),true)
 assert.equal(b.faction,0)
 assert.equal(b.crew+a.crew,crew)
 assert.equal(awardPrize(g,a,b),false)
 assert.equal(g.prizes,1)
 assert.equal(g.target,null)
})

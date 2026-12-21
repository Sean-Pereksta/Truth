import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from '../stonefall/three.module.js'
import {spawn,classes,dist} from './voyage.js'
import {boardingWatch,deckCrew,watchTargets} from './crew.js'
import {reserveHands} from './reserve.js'
import {severBoarding,muster,releaseParty,advanceParty,readyCount,standDown,awardPrize,landCaptain,crewLeft,callRaiders,raidersReady} from './boarding.js'
import {fightTick,musketHit,begin} from './brawl.js'
import {dutyCounts} from './duties.js'
import {assaultLimit} from './stations.js'
import {swingRoute,clearLine,landing,pathTo,splash,swim} from './traversal.js'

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
function finishCrossing(f){
 const swing=swingRoute(f.flag,f.opponent,1)
 swing.p=1
 const h={host:f.flag,swing,hp:100,hero:true,foe:false,level:0,a:0,stun:0}
 assert.ok(landCaptain(f,h))
 assert.equal(f.hero,h)
 assert.equal(h.host,f.opponent)
 assert.equal(h.swing,null)
}
function voyage(a,b){
 return {flag:a.id,ships:[a,b],war:[b.faction],link:b.id,target:b.id,gold:0,prizes:0}
}
test('A frigate can send a large boarding party and call another wave of trained assault sailors',()=>{
 const {a,b}=setup(10,12)
 a.training={assault:Array.from({length:a.assault},(_,i)=>i===16?3:1)}
 const f=muster(a,b,1)
 assert.equal(f.allies,36)
 assert.equal(callRaiders(f),0)
 releaseParty(f);finishCrossing(f)
 const initial=f.members.length,crew=a.crew,assault=a.assault
 const dead=f.members.find(u=>u.assault&&!u.foe)
 musketHit(f,f.members.find(u=>u.foe),dead,999)
 assert.equal(a.assault,assault-1)
 assert.equal(raidersReady(f),10)
 assert.equal(callRaiders(f),10)
 const wave=f.members.slice(initial)
 assert.equal(wave[0].grade,3)
 assert.equal(f.allies,45)
 assert.equal(callRaiders(f),0)
 assert.equal(new Set(f.members.filter(u=>u.origin===a).map(u=>u.station.id)).size,46)
 assert.ok(wave.every(u=>u.host===a&&u.entering&&u.hp&&a.detached.has(u.station.id)))
 let crossed=false
 for(let i=0;i<650;i++){
  advanceParty(f,.04)
  if(wave.some(u=>u.flight>0&&u.flight<1))crossed=true
 }
 assert.ok(crossed&&wave.every(u=>!u.entering&&u.host===b&&f.units.includes(u)))
 assert.ok(raidersReady(f)>0)
 assert.equal(a.crew,crew)
 standDown(f)
 assert.equal(callRaiders(f),0)
 assert.ok(!a.detached)
})
test('Repeated calls draw real sailors, preserve damage control and leave four hands aboard after losses',()=>{
 const {a,b}=setup(5,14)
 a.assault=0
 a.assignments={repair:6,pumps:6}
 const f=muster(a,b,1)
 releaseParty(f);finishCrossing(f)
 const n=f.allies
 const hand=f.members.find(u=>!u.foe)
 const before=dutyCounts(a)
 musketHit(f,f.members.find(u=>u.foe),hand,999)
 assert.equal(a.crew,44)
 assert.deepEqual(dutyCounts(a),before)
 assert.equal(callRaiders(f),10)
 assert.equal(callRaiders(f),0)
 advanceParty(f,4.1)
 assert.equal(callRaiders(f),45-12-4-n-10)
 assert.deepEqual(dutyCounts(a),{repair:6,pumps:6,free:4,split:true})
 assert.equal(raidersReady(f),0)
 standDown(f)
 assert.equal(dutyCounts(a).free,44-12)
})
test('A solo landing, incoming attack, severed grapple or sinking source cannot summon a boarding party',()=>{
 const {a,b}=setup(10,10)
 const p={id:4,x:0,z:0,r:88,level:3,fort:20}
 const shore=begin(p,a,{x:0,z:66,hp:100,ashore:{boat:{}}},true)
 assert.equal(shore.allies,0)
 assert.ok(shore.units.every(u=>u.foe))
 for(const u of shore.units)musketHit(shore,shore.hero,u,999)
 assert.equal(fightTick(shore,.02),'win')
 for(const [defending,solo] of [[false,true],[true,false],[false,false]]){
  const f=muster(a,b,1,defending,solo)
  releaseParty(f)
  if(!defending&&!solo){
   a.parts={ropes:1}
   assert.equal(callRaiders(f),0)
   delete a.parts
   a.sinking=.1
  }
  assert.equal(callRaiders(f),0)
  standDown(f)
 }
})
test('Cutting the grapple keeps the landed party and bars recall, relief and surrender',()=>{
 const {a,b}=setup(10,11),g=voyage(a,b)
 a.musketeers=4;a.soldierOrder='board'
 const f=muster(a,b,1)
 assert.equal(severBoarding(g,f),false)
 for(let i=0;i<220;i++)advanceParty(f,.04)
 releaseParty(f)
 assert.equal(severBoarding(g,f),false)
 finishCrossing(f)
 for(let i=0;i<44;i++)advanceParty(f,.04)
 const aboard=f.members.filter(u=>u.host===b&&!u.foe)
 assert.ok(aboard.length>0&&aboard.length<f.allies)
 const victim=aboard[0],defenders=f.members.filter(u=>u.foe)
 musketHit(f,defenders[0],victim,999)
 const crew=a.crew,assault=a.assault
 f.hero.hp=62
 f.hero.route={onArrival(){throw Error('stale line')}}
 f.zones.forEach(z=>z.progress=1)
 assert.equal(severBoarding(g,f),true)
 assert.equal(severBoarding(g,f),false)
 assert.equal(f.hero.host,b)
 assert.equal(f.hero.hp,62)
 assert.equal(f.hero.route,null)
 assert.equal(g.cutOff,b.id)
 assert.equal(g.link,b.id)
 assert.equal(f.allies,aboard.length-1)
 assert.ok(f.members.every(u=>u.host===b))
 assert.ok(f.members.includes(victim))
 assert.equal(raidersReady(f),0)
 assert.equal(callRaiders(f),0)
 assert.deepEqual(f.zones,[])
 const last=defenders.pop()
 for(const v of defenders)musketHit(f,f.hero,v,999)
 // Even an exhausted crew with all three zones lost must fight on.
 f.zones=[{progress:1},{progress:1},{progress:1}]
 f.resolve=0
 assert.equal(fightTick(f,0),'')
 assert.equal(f.foes,1)
 assert.equal(awardPrize(g,{...f,result:'win',surrendered:true}),false)
 musketHit(f,f.hero,last,999)
 assert.equal(fightTick(f,.01),'win')
 assert.equal(awardPrize(g,f),true)
 assert.equal(awardPrize(g,f),false)
 standDown(f)
 assert.equal(g.prizes,1)
 assert.equal(a.crew,crew)
 assert.equal(a.assault,assault)
 assert.ok(!a.detached&&!a.detachedMarks&&!b.detached)
})

test('Cut-off raiders must survive to claim the prize, even after their flagship sinks',()=>{
 for(const alive of [true,false]){
  const {a,b}=setup(10,2),g=voyage(a,b),f=muster(a,b,1)
  releaseParty(f);finishCrossing(f)
  assert.ok(severBoarding(g,f))
  a.sinking=8
  for(const u of f.members)if(u.foe)musketHit(f,f.hero,u,999)
  if(!alive)f.hero.hp=0
  assert.equal(fightTick(f,.02),alive?'win':'lose')
  assert.equal(awardPrize(g,f),alive)
  assert.equal(g.flag,alive?b.id:a.id)
  standDown(f)
 }
})

test('Cutting an incoming assault strands only the enemies already on our deck',()=>{
 const {a,b}=setup(10,10),g=voyage(a,b),f=muster(a,b,1,true)
 releaseParty(f)
 assert.equal(severBoarding(g,f),false)
 for(let i=0;i<600&&!f.units.some(u=>u.foe);i++)advanceParty(f,.04)
 const landed=f.units.filter(u=>u.foe)
 assert.ok(landed.length&&landed.length<f.foes)
 assert.ok(severBoarding(g,f))
 assert.equal(f.foes,landed.length)
 assert.equal(fightTick(f,.01),'')
 for(const v of landed)musketHit(f,f.hero,v,999)
 assert.equal(fightTick(f,.01),'win')
 assert.equal(awardPrize(g,f),false)
 standDown(f)
})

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
 const g=voyage(a,b);g.gold=100;a.color=0x192442
 b.guard=4;b.raid=9
 const original=b.crew
 const f=muster(a,b,1)
 const foes=f.members.filter(u=>u.foe),last=foes.pop()
 assert.ok(last.specialist)
 assert.equal(f.foes,foes.length+1)
 assert.ok(watchTargets(b).every(u=>!u.specialist&&!u.musket))
 releaseParty(f)
 for(let i=0;i<250;i++)advanceParty(f,.05)
 finishCrossing(f)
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
 assert.equal(awardPrize(g,f),true)
 assert.equal(b.color,a.color)
 standDown(f)
 assert.equal(awardPrize(g,f),false)
 assert.deepEqual([b.faction,b.mission,b.order,b.guard,b.raid],[0,'Follow','Repair',undefined,undefined])
 assert.deepEqual([g.target,g.gold,g.prizes,a.xp],[null,340,1,1])
 assert.ok(!b.detachedMarks&&!b.detached)
})

test('A captain overboard must return to claim an empty ship and loses on drowning',()=>{
 const {a,b}=setup(10,5)
 b.crew=0;b.assault=0;b.musketeers=1
 const f=muster(a,b,1)
 releaseParty(f);finishCrossing(f)
 const ally=f.members.find(u=>!u.foe),last=f.members.find(u=>u.foe)
 splash(f.hero,1)
 musketHit(f,ally,last,200)
 assert.equal(f.foes,0)
 assert.equal(fightTick(f,.03),'')
 f.hero.swimming.y=0
 f.hero.swimming.air=.01
 assert.equal(swim(f.hero,[],.03,1),'lost')
 assert.equal(fightTick(f,.03),'lose')
 assert.equal(awardPrize(voyage(a,b),f),false)
 standDown(f)
})

test('An empty Dread Flagship takes four real sailors even on a simultaneous final hit',()=>{
 const {a,b}=setup(10,19)
 b.crew=0;b.assault=0;b.musketeers=1
 const before=a.crew,g=voyage(a,b)
 const f=muster(a,b,1)
 const last=f.members.find(u=>u.foe)
 assert.equal(f.foes,1)
 releaseParty(f);finishCrossing(f)
 musketHit(f,f.hero,last,200)
 f.hero.hp=0
 assert.equal(crewLeft(b),0)
 assert.equal(fightTick(f,.03),'win')
 assert.ok(awardPrize(g,f))
 standDown(f)
 assert.ok(g.bossDead)
 assert.deepEqual([a.crew,b.crew],[before-4,4])
 const {a:other,b:wreck}=setup(10,3)
 const raid=muster(other,wreck,1)
 releaseParty(raid);finishCrossing(raid)
 for(const u of raid.members)if(u.foe)musketHit(raid,raid.hero,u,200)
 assert.equal(fightTick(raid,.01),'win')
 wreck.sinking=.05
 assert.equal(awardPrize(voyage(other,wreck),raid),false)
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
 finishCrossing(f)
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
test('An abandoned vessel waits for the captain and transfers only after landing',()=>{
 const {a,b}=setup(10,5),g=voyage(a,b)
 const crew=a.crew
 b.crew=0;b.assault=0
 assert.ok(crewLeft(b)>0)
 b.musketeers=0
 assert.equal(crewLeft(b),0)
 const f=muster(a,b,1),swing=swingRoute(a,b,1)
 const h={hero:true,host:a,swing,hp:100,a:0}
 assert.equal(awardPrize(g,f),false)
 releaseParty(f)
 for(const fraction of [0,.5,.99]){
  swing.p=fraction
  assert.equal(landCaptain(f,h),false)
  assert.equal(fightTick(f,.05),'')
  assert.equal(awardPrize(g,f),false)
  assert.equal(g.prizes,0)
  assert.equal(b.faction,3)
 }
 swing.p=1
 assert.ok(landCaptain(f,h))
 assert.equal(fightTick(f,.01),'win')
 assert.equal(awardPrize(g,f),true)
 assert.equal(b.faction,0)
 assert.equal(b.crew+a.crew,crew)
 assert.equal(awardPrize(g,f),false)
 assert.equal(g.prizes,1)
 assert.equal(g.target,null)
})

test('No transfer during muster, while defenders live or after a recall, even with an empty crew counter',()=>{
 const {a,b}=setup(10,0),g=voyage(a,b),f=muster(a,b,1)
 const original=b.color
 b.hp=1
 b.crew=0;b.assault=0;b.musketeers=0
 assert.equal(crewLeft(b),0)
 assert.equal(awardPrize(g,f),false)
 releaseParty(f)
 finishCrossing(f)
 f.foes=0
 assert.equal(fightTick(f,.04),'')
 assert.equal(f.foes,f.members.filter(u=>u.foe&&u.hp>0).length)
 assert.ok(f.foes>0)
 assert.equal(awardPrize(g,f),false)
 standDown(f)
 assert.equal(awardPrize(g,f),false)
 assert.deepEqual([g.gold,g.prizes,b.faction,b.color],[0,0,3,original])
})

test('Only the linked deck can surrender and repelling an attack never awards its ship',()=>{
 const {a,b}=setup(10,5),g=voyage(a,b),f=muster(a,b,1)
 releaseParty(f);finishCrossing(f)
 const foes=f.members.filter(u=>u.foe)
 for(const u of foes.slice(1))musketHit(f,f.hero,u,200)
 for(const z of f.zones.slice(0,2))z.progress=1
 assert.equal(fightTick(f,0),'win')
 assert.equal(f.surrendered,true)
 g.link=null
 assert.equal(awardPrize(g,f),false)
 g.link=b.id
 f.zones[0].progress=.9
 assert.equal(awardPrize(g,f),false)
 f.zones[0].progress=1
 assert.equal(awardPrize(g,f),true)
 standDown(f)
 const {a:flag,b:attacker}=setup(10,0),incoming=muster(flag,attacker,1,true)
 releaseParty(incoming)
 for(const u of incoming.members)if(u.foe)musketHit(incoming,incoming.hero,u,200)
 assert.equal(fightTick(incoming,.01),'win')
 assert.equal(awardPrize(voyage(flag,attacker),incoming),false)
 assert.equal(attacker.faction,3)
})

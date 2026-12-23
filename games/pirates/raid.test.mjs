import assert from 'node:assert/strict'
import test from 'node:test'
import {Group} from '../stonefall/three.module.js'
import {spawn,classes,flagship,point,newGame} from './voyage.js'
import {hullHalf} from './ship.js'
import {deckCrew,watchTargets} from './crew.js'
import {lowerBoat,launchTick} from './launch.js'
import {raidTarget,startRaid,catchLadder,scaleLadder} from './raid.js'
import {advanceParty,awardPrize,reinforce,standDown} from './boarding.js'
import {fightTick,musketHit} from './brawl.js'
import {clearLine,landing,pathTo} from './traversal.js'
import {simulate} from './admiralty.js'
import {changeDeck,grappleFleet,towFleet,enlist,leaveNetwork,boardingHint} from './flotilla.js'

test('A captain climbs both rails of a moving hull before the raid begins',()=>{
 for(const side of [-1,1])for(const kind of [0,5,19,22]){
  const {g,s,h,approach}=setup(kind)
  approach(side)
  const ladder=catchLadder(g,h)
  assert.ok(ladder)
  assert.equal(catchLadder(g,h),null)
  s.a+=.08;s.x+=.42
  assert.equal(scaleLadder(g,h,ladder.duration*.5,()=>0),'')
  assert.equal(h.action,'climb')
  assert.ok(h.y>1&&h.y<s.deck)
  assert.equal(g.link,undefined)
  assert.equal(scaleLadder(g,h,ladder.duration*.5,()=>0),'landed')
  const pos=point(s,ladder.deck.x,ladder.deck.z)
  assert.ok(Math.hypot(h.x-pos.x,h.z-pos.z,h.y-s.deck)<.001)
  assert.ok(startRaid(g,h,s))
  assert.equal(h.host,s)
  assert.equal(h.boardClimb,undefined)
 }
})
test('Losing the target during the climb leaves the rider on the boat',()=>{
 const {g,h,s}=setup()
 assert.ok(catchLadder(g,h))
 s.sinking=.2
 assert.equal(scaleLadder(g,h,.1,()=>0),'lost')
 assert.ok(!h.boardClimb&&h.launch&&h.x===h.launch.x)
 assert.ok(!g.link)
})
function setup(kind=5){
 const g={serial:0,t:12,ships:[],ports:[],war:[3,5],gold:100,prizes:0}
 const flag=spawn(g,10,0,0),s=spawn(g,kind,380,245,3)
 g.flag=flag.id;g.target=s.id
 flag.soldierOrder='board';flag.assault=3;flag.musketeers=9
 const h={hero:true,host:flag,x:0,z:0,y:flag.deck,a:0,hp:87,level:0}
 assert.equal(lowerBoat(g,h),'')
 launchTick(g,h,1)
 s.a=1.3
 function approach(side=1,frac=.1,gap=1.3){
  const z=s.length*frac,p=point(s,side*(hullHalf(s,z)+gap),z)
  Object.assign(h,p);Object.assign(h.launch,p)
 }
 approach()
 return {g,flag,h,s,approach}
}

test('Launch raids require an unoccupied hostile rail in reach and a live captain',()=>{
 const {g,s,h,flag,approach}=setup()
 const boat=h.launch
 for(const [o,key,value] of [[s,'faction',0],[s,'faction',1],[s,'sinking',1],
  [s,'moored',new Set([2])],[s,'detached',new Set()],[h,'hp',0],
  [boat,'hp',0],[boat,'lowering',.2],[g,'link',flag.id],[g,'launchRaid',s.id]]){
  const old=o[key]
  o[key]=value
  assert.equal(raidTarget(g,h),null)
  assert.equal(startRaid(g,h,s),null)
  o[key]=old
 }
 approach(-1,0,5)
 assert.equal(startRaid(g,h),null)
 approach()
 assert.equal(startRaid(g,h,flag),null)
 assert.equal(h.launch,boat)
 assert.equal(h.host,flag)
 assert.equal(g.prizes,0)
 assert.equal(s.faction,3)
})

test('Both rails of each hull lead to a connected fighting deck',()=>{
 for(const k of classes.keys())for(const side of [-1,1]){
  const {g,h,s,approach}=setup(k)
  approach(side,k===1||k===10?-.26:-.437)
  const f=startRaid(g,h)
  assert.ok(f,classes[k].name)
  assert.equal(h.host,s)
  assert.equal(h.y,s.deck)
  assert.equal(Math.sign(h.x),side)
  assert.ok(clearLine(s,0,h,h)&&pathTo(s,0,h,landing(s,1)))
  assert.equal(awardPrize(g,f),false)
  standDown(f)
 }
})

test('An isolated captain faces the real watch with no party or reinforcements from home',()=>{
 const {g,h,s,flag}=setup()
 for(const ship of [s,flag])deckCrew(new Group(),ship,0,.05,2)
 const home=watchTargets(flag).length
 assert.equal(raidTarget(g,h),s)
 const f=startRaid(g,h,s)
 assert.ok(f.solo&&f.released&&f.landed)
 assert.equal(f.hero,h)
 assert.equal(h.hp,87)
 assert.ok(!h.launch)
 assert.equal(g.launchRaid,s.id)
 assert.equal(g.link,s.id)
 assert.equal(f.allies,0)
 assert.equal(f.members.filter(u=>u.specialist).length,s.musketeers)
 assert.ok(f.members.every(u=>u.foe&&u.origin===s&&!u.lane))
 assert.equal(reinforce(f,flag,[{}],false),false)
 assert.ok(!flag.detached&&!flag.detachedMarks)
 assert.equal(watchTargets(flag).length,home)
 assert.ok(watchTargets(s).every(u=>!u.specialist))
 assert.equal(awardPrize(g,f),false)
 for(let i=0;i<400&&!f.units.length;i++)advanceParty(f,.04)
 assert.ok(f.units.length)
 fightTick(f,.04)
 assert.equal(f.result,'')
 const foe=f.units[0]
 f.dodge=0
 const health=h.hp
 musketHit(f,foe,h,200)
 assert.ok(h.hp>0&&h.hp<health)
 f.t=3
 musketHit(f,foe,h,200)
 assert.equal(fightTick(f,.04),'lose')
 assert.equal(awardPrize(g,f),false)
 standDown(f)
 assert.ok(!s.detached&&!s.detachedMarks)
 assert.equal(flagship(g),flag)
 assert.equal(s.faction,3)
 assert.equal(g.gold,100)
})

test('Holding zones after defeating most defenders wins once without moving flagship hands',()=>{
 const {g,h,s,flag}=setup()
 const crew=flag.crew,f=startRaid(g,h)
 for(const u of f.members.slice(1))musketHit(f,h,u,200)
 for(const z of f.zones.slice(0,2))z.progress=1
 assert.equal(fightTick(f,0),'win')
 assert.ok(f.surrendered&&f.foes===1)
 g.launchRaid=null
 assert.equal(awardPrize(g,f),false)
 g.launchRaid=s.id
 assert.equal(awardPrize(g,f),true)
 assert.equal(awardPrize(g,f),false)
 assert.equal(flagship(g),flag)
 assert.equal(flag.crew,crew)
 assert.ok(s.prize)
 assert.equal(g.prizes,1)
 assert.equal(g.gold,340)
 standDown(f)
})

test('Defeating the last defender from a lost flagship promotes the prize and completes its hunt',()=>{
 const {g,h,s,flag}=setup(20)
 Object.assign(s,{legend:20,crew:0,assault:0,musketeers:1,sail:1,speed:8})
 Object.assign(g,{decks:2,swimmerUntil:51})
 Object.assign(flag,{hp:0,sinking:7})
 const crew=flag.crew,f=startRaid(g,h)
 assert.equal(f.foes,1)
 assert.equal(awardPrize(g,f),false)
 musketHit(f,h,f.members[0],200)
 assert.equal(fightTick(f,.02),'win')
 assert.ok(awardPrize(g,f))
 standDown(f)
 assert.equal(flagship(g),s)
 assert.equal(s.crew,1)
 assert.equal(flag.crew,crew)
 assert.ok(g.legends[20]&&s.prize)
 assert.equal(s.xp,1)
 assert.equal(g.decks,0)
 assert.equal(g.target,null)
 assert.equal(g.swimmerUntil,undefined)
 assert.equal(s.sail,0)
 assert.equal(s.speed,0)
})

const quiet=()=>{},sound={play:quiet}
function atSea(){
 const data=setup(),g=newGame()
 Object.assign(g,data.g,{ports:g.ports,emit:quiet,nextDispatch:Infinity})
 return {...data,g}
}

test('A launch raid has no tow line, deck crossing, ram damage or reinforcing grapnels',()=>{
 const {g,h,flag,s}=atSea()
 const f=startRaid(g,h)
 enlist(g,f)
 g.grappleAt=0
 const positions=()=>[flag.x,flag.z,flag.hp,s.x,s.z,s.a,s.hp]
 const before=positions()
 for(let i=0;i<60;i++)simulate(g,.034,quiet,sound)
 assert.deepEqual(positions(),before)
 assert.equal(changeDeck(g,h),null)
 assert.equal(boardingHint(g,h,f),'')
 const escort=spawn(g,2,s.x+24,s.z)
 assert.equal(grappleFleet(g,escort,s),false)
 // Ordinary AI boarding elsewhere in the same battle must still work.
 const distant=spawn(g,2,2000,0),prey=spawn(g,2,2020,0,3)
 assert.ok(grappleFleet(g,distant,prey))
 towFleet(g,.04)
 assert.equal(g.tethers.length,1)
 assert.equal(g.tethers[0].base,prey.id)
 leaveNetwork(g);standDown(f)
})

test('A launch and the raid that follows defer automatic rescue until the encounter ends',()=>{
 const {g,h,flag,s}=atSea()
 Object.assign(flag,{hp:0,sinking:10.99})
 g.launchAfloat=true
 g.invasion=s.id
 simulate(g,.04,quiet,sound)
 assert.equal(g.invasion,null)
 assert.equal(flagship(g),flag)
 assert.ok(flag.sinking>=11)
 const f=startRaid(g,h)
 delete g.launchAfloat
 simulate(g,.04,quiet,sound)
 assert.equal(flagship(g),flag)
 assert.equal(g.link,s.id)
 assert.equal(g.gold,100)
 standDown(f)
 g.link=null;delete g.launchRaid
 simulate(g,.04,quiet,sound)
 assert.notEqual(flagship(g),flag)
 assert.equal(g.gold,65)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn,point,dist,classes,newGame} from './voyage.js'
import {simulate} from './admiralty.js'
import {shots} from './battle.js'
import {muster,releaseParty,landCaptain,advanceParty,standDown} from './boarding.js'
import {grappleFleet,changeDeck,runningLeap,cutLine,linkedPair,enlist,towFleet,leaveNetwork,managePrize} from './flotilla.js'
import {swingRoute,climbRoute,climbStep,knockedOverboard,splash,swim,freePoint,clearLine,pathTo,landing} from './traversal.js'
import {mastPart,nestHeight,hullHalf} from './ship.js'
import {musketHit} from './brawl.js'
import {Group} from '../stonefall/three.module.js'
import {deckCrew} from './crew.js'

function scenario(kind=10){
 const g={serial:0,ships:[],war:[3],league:0,t:3,winched:2,grappleAt:0,side:1,gold:0,wood:0,cargo:Array(15).fill(0)}
 const flag=spawn(g,5,0,0),prize=spawn(g,kind,16,0,3)
 g.flag=flag.id;g.link=prize.id
 const support=spawn(g,5,-16,0),enemy=spawn(g,5,32,0,3)
 for(const s of g.ships)deckCrew(new Group(),s,0,.05,2)
 const f=muster(flag,prize,1)
 enlist(g,f);releaseParty(f)
 const hero={host:flag,hp:100,a:0,hero:true,level:0,swing:{...swingRoute(flag,prize,1),p:1}}
 assert.ok(landCaptain(f,hero))
 function tick(n){
  for(let i=0;i<n;i++){
   g.t+=.04
   towFleet(g,.04)
   advanceParty(f,.04)
  }
 }
 return {g,f,flag,prize,support,enemy,hero,tick}
}

test('Four ships share a connected fight, climb and swing through a friendly intermediate deck, and charge losses to home ships',()=>{
 const {g,f,flag,prize,support,enemy,hero,tick}=scenario()
 tick(50)
 assert.ok(linkedPair(support,flag)&&linkedPair(enemy,prize))
 assert.equal(g.tethers.length,2)
 assert.equal(grappleFleet(g,support,prize),false)
 tick(20)
 let traversed=false
 for(let i=0;i<540;i++){
  tick(1)
  traversed||=f.members.some(v=>v.origin===support&&v.host===flag)
 }
 assert.ok(traversed)
 const ally=f.units.find(v=>v.origin===support)
 const attacker=f.units.find(v=>v.origin===enemy)
 assert.equal(ally.host,prize)
 assert.equal(attacker.host,prize)
 const here=prize.crew+prize.assault,away=enemy.crew+enemy.assault
 musketHit(f,hero,attacker,999)
 assert.equal(prize.crew+prize.assault,here)
 assert.equal(enemy.crew+enemy.assault,away-1)
 Object.assign(hero,{x:4,z:0})
 assert.equal(changeDeck(g,hero).target,enemy)
 hero.x=-4;assert.equal(changeDeck(g,hero).target,flag)
 hero.host=flag;assert.equal(changeDeck(g,hero).target,support)
 assert.doesNotThrow(()=>JSON.stringify(g))
 leaveNetwork(g);standDown(f)
 for(const s of g.ships)assert.ok(!s.moored&&!s.detached)
})
test('Cutting the reinforcing rail stops its fresh wave without erasing the primary fight',()=>{
 const {g,f,hero,prize,enemy,tick}=scenario()
 tick(68)
 assert.ok(f.members.some(v=>v.origin===enemy))
 hero.x=prize.beam*.32
 assert.ok(cutLine(g,hero))
 assert.ok(!linkedPair(prize,enemy))
 assert.ok(!f.members.some(v=>v.origin===enemy))
 assert.equal(g.link,prize.id)
 assert.ok(f.members.some(v=>v.origin===prize))
 tick(100)
 assert.ok(!linkedPair(prize,enemy))
})
test('A severed main line keeps the landed fighters and blocks both new grapnels and crossings',()=>{
 const {g,f,flag,prize,hero,tick}=scenario()
 tick(520)
 const landed=f.units.filter(u=>u.hp&&u.host===prize)
 assert.ok(landed.some(u=>u.origin!==flag&&u.origin!==prize))
 assert.ok(g.tethers.length)
 g.cutOff=g.link;f.cutOff=true
 leaveNetwork(g)
 enlist(g,f)
 tick(30)
 assert.equal(g.boarding,undefined)
 assert.equal(g.link,prize.id)
 assert.ok(landed.every(u=>f.members.includes(u)&&u.host===prize))
 assert.equal(changeDeck(g,hero),null)
 assert.equal(cutLine(g,hero),false)
 const fresh=spawn(g,5,prize.x+18,prize.z)
 assert.equal(grappleFleet(g,fresh,prize),false)
 tick(400)
 assert.equal(g.tethers.length,0)
 assert.ok(!prize.moored&&!flag.moored)
 // Unrelated naval actions elsewhere remain possible.
 const escort=spawn(g,5,900,500),prey=spawn(g,5,920,500,3)
 assert.ok(grappleFleet(g,escort,prey))
 standDown(f)
})

test('Severed ships coast independently and losing the flagship cannot end the stranded fight',()=>{
 const quiet=()=>{},sound={play:quiet}
 for(const incoming of [false,true]){
  const g=newGame(),[flag,prize]=g.ships
  Object.assign(g,{ships:[flag,prize],t:6,emit:quiet,nextDispatch:Infinity,incoming,
   grappleAt:0,winched:2,link:prize.id,cutOff:prize.id,side:1})
  Object.assign(prize,{x:32,z:0,a:0,sail:1,speed:3})
  flag.sail=1
  for(let i=0;i<60;i++)simulate(g,.04,quiet,sound)
  assert.equal(flag.sail,0)
  assert.equal(prize.sail,0)
  assert.deepEqual([flag.x,flag.z,prize.x],[0,0,32])
  assert.ok(prize.z<0&&prize.z>-6)
  assert.equal(g.link,prize.id)
  if(incoming)continue
  Object.assign(flag,{hp:0,sinking:11})
  simulate(g,.04,quiet,sound)
  assert.equal(g.flag,flag.id)
  assert.equal(g.link,prize.id)
  delete g.cutOff;g.link=null
  simulate(g,.04,quiet,sound)
  assert.notEqual(g.flag,flag.id)
 }
})

test('Rail shots can still splinter the deck after a cut without damaging a nonexistent rope',()=>{
 for(const severed of [false,true]){
  const g=newGame(),[flag,prize]=g.ships
  g.ships=[flag,prize];g.link=prize.id
  if(severed)g.cutOff=g.link
  g.balls=[{x:hullHalf(flag,.7)+1,z:.7,y:flag.deck+.55,vx:-105,vy:0,vz:0,
   gravity:0,source:prize.id,faction:3,ammo:0,power:1,life:1}]
  shots(g,.02)
  assert.equal(flag.sceneryDamage['rail:1:8'],1)
  assert.equal(flag.parts?.ropes??0,severed?0:.26)
 }
})

test('A running leap requires a clear, nearby rail and a sprint toward the ship',()=>{
 const {g,flag,prize,hero}=scenario(5)
 prize.x=11.9
 const route=swingRoute(flag,prize,1)
 Object.assign(hero,route.from,{host:flag,a:-Math.PI/2})
 assert.equal(runningLeap(g,hero),null)
 hero.sprinting=true
 assert.equal(runningLeap(g,hero)?.target,prize)
 hero.a=Math.PI/2
 assert.equal(runningLeap(g,hero),null)
 hero.a=-Math.PI/2;prize.x=24
 assert.equal(runningLeap(g,hero),null)
})
test('A sinking support ship releases its own line and survivors can still fight',()=>{
 const {g,f,prize,enemy,tick}=scenario()
 tick(500)
 enemy.sinking=.1;tick(5)
 assert.ok(!linkedPair(enemy,prize))
 assert.ok(f.units.some(u=>u.hp&&u.origin===enemy&&u.host===prize))
 assert.ok(!g.tethers.some(t=>t.ship===enemy.id))
})
test('The captain can draw followers and pursuers through multiple stairways and return',()=>{
 const {f,hero,tick,prize}=scenario(15)
 hero.level=prize.rows;tick(650)
 assert.ok(f.units.some(u=>u.level===prize.rows&&u.foe))
 assert.ok(f.units.some(u=>u.level===prize.rows&&!u.foe))
 hero.level=0;tick(700)
 assert.ok(f.units.every(u=>u.level===0))
})
test('The crow’s nest is at its rendered height and a destroyed mast drops the lookout',()=>{
 for(const [i,k] of classes.entries()){
  const host=spawn({serial:0,ships:[]},i,0,0),h={host,...freePoint(host,0,host.beam*.17,host.length*.235)}
  const route=climbRoute(h)
  assert.ok(route,k.name)
  h.climb=route;Object.assign(h,route.base)
  for(let j=0;j<125;j++)climbStep(h,.05)
  assert.equal(h.y,host.deck+nestHeight(host,route.i))
  host.parts={[mastPart(host,route.i)]:1}
  climbStep(h,.05);assert.ok(!h.climb&&h.air)
 }
})
test('Knockback over clear rails leads to swimming, slower armor, ladder recovery and drowning when stranded',()=>{
 const s=spawn({serial:0,ships:[]},10,0,0)
 const z=s.length*.23,x=hullHalf(s,z)-.5
 const u={host:s,x,y:s.deck,z,hp:70}
 assert.ok(!knockedOverboard({},u,.4,0))
 assert.ok(knockedOverboard({},u,2,0))
 for(let i=0;i<240&&u.swimming;i++)swim(u,[s],.04,i*.04)
 assert.ok(!u.swimming&&u.y===s.deck&&clearLine(s,0,u,u))
 assert.ok(pathTo(s,0,u,landing(s,1)))
 const v={...u,armored:true}
 splash(u,1);splash(v,1)
 s.z=40
 for(let i=0;i<70;i++)for(const a of [u,v])swim(a,[s],.04,i*.04)
 assert.ok(dist(u.swimming,s)<dist(v.swimming,s))
 s.z=300
 for(let i=0;i<720;i++)swim(v,[s],.05,i*.05)
 assert.equal(v.hp,0)
})
test('A saved autonomous grapple restores mooring and settles without any player prize',()=>{
 const g={serial:0,ships:[],war:[3],league:0,t:3,prizes:0}
 g.flag=spawn(g,10,-300,0).id
 const a=spawn(g,12,0,0),b=spawn(g,2,24,0,3)
 assert.ok(grappleFleet(g,a,b))
 const restored=JSON.parse(JSON.stringify(g))
 for(let i=0;i<700;i++){restored.t+=.04;towFleet(restored,.04)}
 assert.equal(restored.tethers.length,0)
 assert.equal(restored.ships[2].faction,0)
 assert.equal(restored.prizes,0)
})
test('Prize transfers preserve crew total, cannot loot twice, and require docking before sale',()=>{
 const {g,flag,support}=scenario()
 g.link=null;support.prize=true;support.crew=12
 const total=flag.crew+support.crew
 managePrize(g,'add',support.id)
 assert.equal(support.crew,16)
 assert.equal(flag.crew+support.crew,total)
 managePrize(g,'loot',support.id);managePrize(g,'loot',support.id)
 assert.equal(g.wood,2)
 managePrize(g,'sell',support.id)
 assert.equal(g.gold,0)
 g.dock=0;managePrize(g,'sell',support.id)
 assert.ok(g.gold>0&&!g.ships.includes(support))
})

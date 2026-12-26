import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,spawn,flagship,dist} from './voyage.js'
import {simulate,checkTravel} from './admiralty.js'
import {issue} from './command.js'
import {battleReports,battleCourse,battleEnded} from './battle-reports.js'
import {stageBattle} from './conflicts.js'

const quiet=()=>{},sound={play:quiet}
function theatre(){
 const g=newGame(),f=flagship(g)
 Object.assign(f,{x:-5200,z:2800,a:0,sail:0,speed:0})
 Object.assign(g,{t:35,emit:quiet,ships:[f],nextDispatch:999,nextEncounter:999})
 return {g,f}
}
test('Dispatches count live ships once and selection never spawns forces or changes diplomacy',()=>{
 const {g}=theatre()
 assert.deepEqual(battleReports(g),[])
 const town=g.ports.find(p=>p.faction===1&&p.level>2)
 const a=stageBattle(g,36,undefined,town),b=stageBattle(g,60,{x:-4400,z:4300})
 const before=JSON.stringify(g)
 const reports=battleReports(g)
 assert.deepEqual(reports.map(r=>r.size),[60,36])
 assert.deepEqual(reports.map(r=>r.crew),[b.crew,a.crew])
 assert.equal(reports[1].port,town.id)
 assert.equal(JSON.stringify(g),before)
 g.ships.find(s=>s.id===b.ships[4]).sinking=.1
 assert.equal(battleReports(g)[0].size,59)
 a.ended=g.t
 assert.equal(battleReports(g).length,1)
 const goal=g.course={x:5,z:7}
 assert.match(issue(g,'intercept',a.id),/ended/)
 assert.equal(g.course,goal)
})
test('Intercept follows a moving engagement, slows near danger and releases the helm on a stale report',()=>{
 const {g,f}=theatre(),e=stageBattle(g,8,{x:f.x,z:f.z-1400})
 issue(g,'intercept',e.id)
 assert.equal(g.fast,true)
 e.x+=90
 simulate(g,.03,quiet,sound)
 assert.equal(g.course.x,e.x)
 const r=spawn(g,3,f.x+170,f.z-40,3)
 checkTravel(g,quiet)
 assert.ok(!g.fast&&g.course.conflict===e.id)
 r.hp=0
 e.ended=g.t
 simulate(g,.03,quiet,sound)
 assert.equal(g.course,null);assert.equal(f.sail,0)
})
test('An attack on island zero takes priority and the fleet stands down if ownership changes',()=>{
 const {g,f}=theatre(),p=g.ports[0]
 Object.assign(p,{owned:true,faction:0})
 const raid=spawn(g,1,p.x,p.z+p.r+85,3)
 raid.raid=0
 stageBattle(g,18,{x:f.x,z:f.z-980})
 const all=battleReports(g)
 assert.equal(all[0].key,'p0')
 assert.equal(all[0].home,true)
 issue(g,'relief',0)
 assert.equal(g.course.relief,0)
 assert.ok(g.fast&&dist(p,g.course)>p.r+90)
 const saved=JSON.parse(JSON.stringify(g.course))
 assert.equal(battleEnded(g,saved),false)
 p.owned=false;p.faction=3
 assert.equal(battleEnded(g,saved),true)
 assert.equal(battleCourse(g,'p0'),null)
})
test('A landing and its parent siege share one marker. Troops alone keep an active beach battle visible',()=>{
 const {g}=theatre(),p=g.ports.find(p=>p.faction===1)
 const e=stageBattle(g,8,undefined,p)
 p.battle={units:[{hp:1},{hp:0},{hp:4},{hp:5,swimming:true}]}
 assert.equal(battleReports(g).length,1)
 assert.equal(battleReports(g)[0].field,2)
 e.ended=g.t
 assert.equal(battleReports(g)[0].port,p.id)
 delete p.battle
 assert.equal(battleReports(g).length,0)
})

test('A dispatch inside the starting patrol waits for clear sea exactly once and gives up the helm under fire',()=>{
 const g=newGame(),f=flagship(g),notes=[]
 g.t=13
 const event=stageBattle(g,36,{x:f.x-1700,z:f.z+1400})
 issue(g,'intercept',event.id)
 const check=()=>checkTravel(g,t=>notes.push(t))
 check();check()
 assert.ok(!g.fast&&g.course.departing)
 assert.equal(notes.length,1)
 Object.assign(f,{x:-5200,z:2800})
 g.t+=.5;check()
 assert.ok(g.fast&&!g.course.departing)
 const nearby=spawn(g,4,f.x+265,f.z,3)
 check()
 assert.ok(!g.fast&&g.course.conflict===event.id)
 nearby.x+=500;g.t+=1;check()
 assert.ok(!g.fast,'No repeated acceleration on approach')
 nearby.x-=500
 issue(g,'intercept',event.id)
 check()
 assert.ok(g.course.departing&&!g.fast)
 f.struckAt=g.t
 check()
 assert.ok(!g.fast&&!g.course)
})

test('An intercept sails from open sea to the real fleet and returns to combat speed without a teleport',t=>{
 let seed=12431
 t.mock.method(Math,'random',()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296))
 const {g,f}=theatre()
 Object.assign(f,{x:2000,z:970,a:0,speed:9,sail:1})
 const e=stageBattle(g,18,{x:2000,z:0})
 const before=dist(f,e),clock=g.t
 issue(g,'intercept',e.id)
 assert.ok(g.fast)
 const closest=()=>Math.min(...g.ships.filter(s=>s.faction===3&&s.hp>0&&!s.sinking).map(s=>dist(f,s)))
 let slow,step=0
 for(let i=0;i<900;i++){
  const prev={x:f.x,z:f.z}
  simulate(g,1/30,quiet,sound)
  step=Math.max(step,dist(f,prev))
  if(!g.fast){slow??=g.t-clock}
  if(closest()<220)break
 }
 assert.ok(step<3&&before-dist(f,e)>400)
 assert.ok(slow>2&&slow<16)
 assert.ok(!g.fast&&closest()<220)
 assert.equal(g.conflicts.length,1)
 assert.equal(g.conflicts[0],e)
 assert.equal(g.serial,e.ships.at(-1))
})

test('An interrupted dispatch needs an explicit resume. It can neither rush through fire nor override a later attack',()=>{
 const {g,f}=theatre()
 const e=stageBattle(g,12,{x:f.x,z:f.z-1800})
 const n=g.ships.length
 issue(g,'intercept',e.id)
 f.underFireUntil=g.t+8
 checkTravel(g,quiet)
 assert.equal(g.course,null)
 assert.equal(g.fast,false)
 assert.equal(g.pausedBattle.key,'e'+e.id)
 // The battle is moving. Restoring a pointer to its first position would
 // send the flagship to an empty patch of sea after the player fights back.
 e.x+=128
 g.pausedBattle=JSON.parse(JSON.stringify(g.pausedBattle))
 checkTravel(g,quiet)
 assert.equal(g.course,null)
 assert.match(issue(g,'intercept',e.id),/Resuming/)
 assert.equal(g.pausedBattle,undefined)
 assert.equal(g.course.x,e.x)
 assert.ok(g.course.resuming)
 for(let i=0;i<12;i++){
  g.t+=.5
  checkTravel(g,quiet)
  assert.ok(g.course.resuming&&!g.fast)
 }
 g.t+=3
 f.holes=[{patched:false}]
 checkTravel(g,quiet)
 assert.ok(!g.fast)
 f.holes[0].patched=true
 g.t+=1;checkTravel(g,quiet)
 assert.ok(g.fast&&!g.course.resuming&&!g.course.departing)
 f.struckAt=g.t
 checkTravel(g,quiet)
 assert.ok(g.pausedBattle&&!g.fast&&!g.course)
 assert.equal(g.ships.length,n)
 e.ended=g.t
 assert.match(issue(g,'intercept',e.id),/ended/)
 assert.ok(!g.course&&!g.pausedBattle&&!g.fast)
})
test('A paused island defense cannot restart after loss of the port, boarding or a change of flagship',()=>{
 for(const why of ['port','grapple','captain','sinking','different course']){
  const {g,f}=theatre(),p=g.ports[0]
  Object.assign(p,{owned:true,faction:0})
  const raider=spawn(g,1,p.x,p.z+p.r+85,3)
  raider.raid=p.id
  issue(g,'relief',0)
  f.underFireUntil=g.t+7
  checkTravel(g,quiet)
  assert.equal(g.pausedBattle.key,'p0')
  if(why==='port'){p.owned=false;p.faction=3}
  if(why==='grapple')g.link=raider.id
  if(why==='captain')g.flag=spawn(g,1,f.x+40,f.z).id
  if(why==='sinking')f.sinking=.3
  if(why==='different course')g.course={portId:1}
  g.t+=.9;checkTravel(g,quiet)
  assert.equal(g.pausedBattle,undefined,why)
  assert.equal(g.fast,false)
  if(why==='different course')assert.equal(g.course.portId,1)
 }
})
test('A normal port course never acquires the battle resume action',()=>{
 const {g,f}=theatre()
 g.fast=true;g.course={name:'Port',portId:1}
 f.struckAt=g.t
 checkTravel(g,quiet)
 assert.ok(!g.fast&&!g.course&&!g.pausedBattle)
})

test('A slowed intercept pauses under fire and hands over at the near line of the chosen fleet',()=>{
 const {g,f}=theatre()
 const e=stageBattle(g,12,{x:f.x,z:f.z-630})
 const lead=g.ships.find(s=>s.conflict===e.id&&s.faction===1)
 assert.ok(lead)
 issue(g,'intercept',e.id)
 checkTravel(g,quiet)
 assert.ok(g.fast&&!g.course.departing)
 const other=spawn(g,1,f.x+180,f.z+40,3)
 checkTravel(g,quiet)
 assert.ok(!g.fast&&g.course&&!g.course.departing)
 simulate(g,.03,quiet,sound)
 assert.ok(g.course,'A different patrol does not count as the target fleet')
 f.underFireUntil=g.t+8
 checkTravel(g,quiet)
 assert.ok(!g.course&&g.pausedBattle)
 issue(g,'intercept',e.id)
 Object.assign(lead,{x:f.x,z:f.z-207})
 const notes=[]
 simulate(g,.03,msg=>notes.push(msg),sound)
 assert.ok(!g.course&&!g.fast&&!g.pausedBattle&&f.sail===0)
 assert.ok(dist(f,e)>500&&other.conflict!==e.id)
 assert.ok(notes.some(s=>s.includes('Arrived')))
})

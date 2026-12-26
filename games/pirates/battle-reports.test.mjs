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

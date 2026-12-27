import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,spawn,flagship,dist} from './voyage.js'
import {roster} from './flotillas.js'
import {signals,compassHTML,signalKeys,clearToTravel} from './fleet-call.js'
import {card,portWheel} from './chart-cards.js'
import {padNames} from './controls.js'
import {prepareOrder,sendOrder} from './expedition.js'
import {simulate} from './admiralty.js'

const quiet=()=>{},sound={play:quiet}
function setup(){
 const g=newGame(),f=flagship(g)
 Object.assign(g,{t:25,engaged:true,ships:[f],emit:quiet,war:[3],nextEncounter:1e6,nextDispatch:1e6,nextConflict:1e6})
 Object.assign(f,{x:40000,z:0,a:0})
 const escort=spawn(g,5,40000,95)
 const ship=spawn(g,4,40000,-995,3)
 ship.moored=true
 const group=roster(g)
 const lead=group.filter(r=>r.lead)
 return {g,f,escort,ship,group,lead}
}
const tick=g=>simulate(g,1/30,quiet,sound)

test('the chart adds travel to a hostile contact without dropping its actions or rebinding Raid',()=>{
 const {g,f,group,lead,ship}=setup()
 const actions=(rows,target=ship)=>card(g,rows,null,target,null,null,false,clearToTravel(g))
 for(const rows of [group,lead]){
  ship.consignment={from:0,to:1,crates:3,product:0,value:500}
  const html=actions(rows)
  for(const key of ['muster:Capture','signal','lock','muster:Raid','travel:normal','travel:fast'])
   assert.ok(html.includes('data-map="'+key+'"'),key)
  const wheel=signals(g,rows,null,ship)
  assert.deepEqual(wheel.map(o=>o[0]),['muster:Capture','muster:Starboard','muster:Raid','lock','muster:Attack','muster:Port','travel:fast'])
  assert.equal(signalKeys[2],7)
  assert.equal(new Set(signalKeys).size,7)
  assert.match(compassHTML(wheel,ship.name,1,padNames('DualSense')),/↑ · 7/)
 }
 const escorts=group.filter(r=>!r.lead)
 assert.doesNotMatch(actions(escorts),/travel:fast/)
 assert.equal(signals(g,escorts,null,ship).length,6)
 ship.faction=2
 assert.doesNotMatch(actions(lead),/travel:fast/)
 ship.faction=3;f.underFireUntil=g.t+1
 assert.match(actions(lead),/data-map="travel:fast" disabled/)
 assert.equal(signals(g,group,null,ship).length,6)
})

test('fast travel coexists with siege, defense and management across island allegiances',()=>{
 const {g,group,lead}=setup(),p=g.ports[0]
 for(const faction of [0,1,3]){
  Object.assign(p,{owned:!faction,faction})
  for(const rows of [group,lead]){
   const html=card(g,rows,p,null,null,null,false,true)
   assert.equal(html.match(/travel:fast/g).length,1)
   assert.ok(html.includes(faction===3?'muster:Siege':'muster:Defend'))
   const wheel=signals(g,rows,p)
   assert.equal(wheel[2][0],'travel:fast')
   assert.ok(wheel.some(o=>o[0]==='post'))
   assert.ok(wheel.some(o=>o[0]===(faction===3?'muster:Siege':'muster:Defend')))
  }
 }
 const base=portWheel(p,false)
 const expanded=portWheel(p,false,true)
 for(const [,code] of base.matchAll(/data-(?:map|do)="([^"]+)"/g))assert.ok(expanded.includes('"'+code+'"'))
 assert.doesNotMatch(base,/travel:fast/)
 assert.match(expanded,/travel:fast/)
})

test('a moving contact guides the flagship and its selected escort until the player takes over',()=>{
 const {g,group,f,ship,escort}=setup()
 const plan=prepareOrder(g,group,'Move',{target:ship,fast:true})
 assert.ok(!plan.error,plan.error)
 assert.equal(g.course,null)
 assert.ok(Math.abs(dist(ship,plan.mark)-195)<.01)
 assert.ok(dist(ship,plan.paths[escort.id].at(-1))>200)
 ship.x+=30
 assert.match(sendOrder(g,group,plan,quiet),/Fast travel/)
 assert.equal(g.course.name,ship.name)
 assert.equal(g.course.hunt,ship.id)
 assert.equal(g.course.x,ship.x)
 assert.ok(g.fast&&escort.fastPassage)
 assert.notEqual(g.target,ship.id)
 const x=escort.station.x
 ship.x+=70
 tick(g)
 assert.equal(g.course.x,ship.x)
 assert.equal(escort.station.x,x+70)
 assert.equal(g.course.z,ship.z)
 Object.assign(f,{x:ship.x,z:ship.z+328})
 tick(g)
 assert.ok(!g.fast&&g.course)
 Object.assign(f,{z:ship.z+205})
 tick(g);tick(g)
 assert.ok(!g.course&&!g.fast&&!escort.fastPassage&&!escort.passage)
 assert.equal(escort.mission,'Follow')
 assert.equal(f.sail,0)
})

test('travel rechecks the ship before departure and drops a lost or friendly contact en route',()=>{
 for(const lose of [(g,s)=>{s.sinking=.1},(g,s)=>{s.faction=2},(g,s)=>{g.ships.splice(g.ships.indexOf(s),1)}]){
  for(const arriving of [false,true]){
   const {g,group,ship,escort}=setup()
   const plan=prepareOrder(g,group,'Move',{target:ship,fast:true})
   if(arriving)sendOrder(g,group,plan,quiet)
   lose(g,ship)
   if(arriving){tick(g);tick(g)}
   else assert.equal(sendOrder(g,group,plan,quiet),'Target lost')
   assert.ok(!g.course&&!g.fast&&!escort.passage&&!escort.fastPassage)
  }
 }
})

test('a hostile guard moored behind a headland has a safe offshore approach',()=>{
 const {g,ship,f,lead}=setup(),p=g.ports[0]
 Object.assign(p,{x:f.x,z:f.z-800,r:160})
 Object.assign(ship,{x:p.x,z:p.z-p.r-25})
 const plan=prepareOrder(g,lead,'Move',{target:ship,fast:true})
 assert.ok(!plan.error,plan.error)
 assert.ok(dist(plan.mark,p)>p.r+60)
 assert.ok(plan.paths[f.id].length>1)
 assert.ok(Math.abs(dist(plan.mark,ship)-195)<.01)
 sendOrder(g,lead,plan,quiet)
 for(let i=0;i<1500&&g.course;i++)tick(g)
 assert.ok(!g.course&&!g.fast&&!f.groundLock)
 assert.ok(dist(f,ship)>190&&dist(f,ship)<211)
})

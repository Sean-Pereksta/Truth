import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,spawn,flagship,dist} from './voyage.js'
import {attach,recruit} from './campaign.js'
import {roster,selection} from './flotillas.js'
import {prepareOrder,sendOrder,followNearby} from './expedition.js'
import {simulate} from './admiralty.js'
import {chartKeys,combineSelection,inBox} from './chart-input.js'
import {card} from './chart-cards.js'

const quiet=()=>{},sound={play:quiet}
const step=(g,n)=>{for(let i=0;i<n;i++)simulate(g,.033,quiet,sound)}
function setup(){
 const g=newGame(),f=flagship(g),p=g.ports[0]
 Object.assign(g,{ships:[f],gold:10000,t:15,emit:quiet,engaged:true,nextDispatch:1e6,nextConflict:1e6,nextEncounter:1e6})
 Object.assign(p,{x:40000,z:-1050,owned:true,faction:0})
 Object.assign(f,{x:40000,z:0,a:0})
 const ships=[-170,-80,80,170].map((x,i)=>spawn(g,i+2,f.x+x,0))
 for(let i=0;i<2;i++){
  recruit(g,i)
  for(const s of ships.slice(2*i,2*i+2))attach(g,g.council.captains[i],s.id)
 }
 return {g,f,p,ships}
}
function send(g,rows,kind,opts){
 const plan=prepareOrder(g,rows,kind,opts)
 assert.ok(!plan.error,plan.error)
 const message=sendOrder(g,rows,plan,quiet)
 assert.ok(message)
 return plan
}

test('Drag in either direction selects visible friendly hulls, respecting individual and collapsed markers',()=>{
 const {g,ships:[a,b,c,d]}=setup()
 const rows=roster(g)
 const marks=[{x:12,y:15,row:rows[0],s:a},{x:35,y:17,row:rows[0],s:b},
  {x:18,y:18,row:rows[1],s:c,group:true},{x:10,y:10,target:{id:987}},{x:14,y:16,report:{}}]
 const left={x:10,y:10},right={x:20,y:20}
 const ids=inBox(marks,right,left)
 assert.deepEqual(ids,new Set([a.id,c.id,d.id]))
 assert.deepEqual(inBox(marks,left,right),ids)
 const selected=selection(rows,new Set(rows.map(r=>r.key)),ids)
 assert.deepEqual(selected[0].ships,[a])
 assert.equal(selected[0].partial,rows[0].captain)
 assert.equal(selected[1].captain,rows[1].captain)
 assert.deepEqual(combineSelection(ids,[b.id],'add'),new Set([a.id,b.id,c.id,d.id]))
 assert.deepEqual(combineSelection(ids,[a.id],'toggle'),new Set([c.id,d.id]))
 assert.deepEqual(inBox([{x:17,y:16,rows:rows.slice(0,2)}],left,right),new Set([a.id,b.id,c.id,d.id]))
})

test('Chart pans on WASD and arrows, ignores typing, and releases listeners and held keys on close',t=>{
 const host=new EventTarget(),movement=[]
 let frame
 globalThis.requestAnimationFrame=fn=>{frame=fn;return 1}
 globalThis.cancelAnimationFrame=()=>{frame=null}
 t.after(()=>{delete globalThis.requestAnimationFrame;delete globalThis.cancelAnimationFrame})
 const close=chartKeys(host,(x,z)=>movement.push([x,z]))
 const key=(name,type='keydown')=>host.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{key:name}))
 for(const k of ['w','ArrowUp','a','ArrowLeft','S','ArrowDown','d','ArrowRight']){
  assert.equal(key(k),false);key(k,'keyup')
 }
 assert.deepEqual(movement,[[0,-12],[0,-12],[-12,0],[-12,0],[0,12],[0,12],[12,0],[12,0]])
 host.closest=()=>true
 assert.equal(key('d'),true)
 delete host.closest
 key('a');assert.ok(frame)
 host.dispatchEvent(new Event('blur'));assert.equal(frame,null)
 close();assert.equal(key('w'),true)
})

test('Two captains and an independent escort arrive, stay beyond 90 seconds, intercept a raid and recall separately',()=>{
 const {g,p,ships}=setup()
 const escort=spawn(g,5,p.x+260,20)
 const group=roster(g).filter(r=>!r.lead)
 const plan=send(g,group,'Defend',{port:p,fast:true})
 const [a,b]=g.council.captains
 assert.equal(plan.roster.length,5)
 assert.equal(new Set(Object.values(plan.paths).map(v=>JSON.stringify(v.at(-1)))).size,5)
 assert.notEqual(a.mission.token,b.mission.token)
 assert.equal(ships[0].campaignOrder,a.mission.token)
 assert.equal(ships[2].campaignOrder,b.mission.token)
 assert.equal(escort.guardStation.port,0)
 step(g,3700)
 for(const s of [...ships,escort]){
  assert.ok(!s.passage&&!s.fastPassage&&s.guardStation?.port===p.id,s.name+' must be on station')
  assert.ok(dist(s,p)<380)
 }
 assert.deepEqual([a.mission.phase,b.mission.phase],['On station','On station'])
 const raider=spawn(g,1,p.x,p.z+215,3)
 raider.raid=p.id
 step(g,25)
 assert.ok(ships.some(s=>s.guardStation.target===raider.id))
 send(g,[roster(g)[0]],'Recall')
 assert.ok(!a.mission&&!ships[0].guardStation)
 assert.equal(b.mission.kind,'Defend')
 assert.equal(ships[2].guardStation.port,0)
})

test('Follow me recalls nearby members without resetting distant ships, other crews or the flagship',()=>{
 const {g,f,p,ships:[a,b,c,d]}=setup()
 send(g,roster(g).filter(r=>r.captain),'Defend',{port:p})
 b.x=f.x+501;c.x=f.x+500;d.moored=true
 const independent=spawn(g,2,f.x+90,10)
 independent.task='Hold'
 const enemy=spawn(g,2,f.x-40,10,3)
 const course=g.course={x:40000,z:400}
 assert.match(followNearby(g,quiet),/3 escorts/)
 for(const s of [a,c,independent]){
  assert.equal(s.task,'Follow')
  assert.ok(!s.guardStation&&!s.passage&&!s.campaignOrder)
 }
 assert.ok(b.guardStation&&d.guardStation)
 assert.deepEqual(g.council.captains.map(a=>a.mission.ships),[[b.id],[d.id]])
 assert.equal(g.course,course)
 assert.equal(enemy.task,undefined)
})

test('Travel and fast travel move the flagship and selected ships without advancing combat time',()=>{
 const runs=[false,true].map(fast=>{
  const {g,f,ships}=setup()
  g.ships=[f,ships[0],ships[1]]
  const rows=roster(g).filter(r=>r.ships.length)
  const mark={x:f.x,z:-610}
  const plan=prepareOrder(g,rows,'Move',{mark,fast})
  const text=card(g,rows,null,null,mark,plan)
  assert.match(text,/confirm:normal/);assert.match(text,/confirm:fast/)
  assert.equal(g.course,null)
  sendOrder(g,rows,plan,quiet)
  assert.equal(g.fast,fast)
  assert.ok(g.ships.every(s=>s===f||!!s.fastPassage===fast))
  step(g,200)
  return {g,f,mark}
 })
 const [slow,fast]=runs
 assert.equal(slow.g.t,fast.g.t)
 for(const [i,s] of fast.g.ships.entries())assert.ok(-s.z>2*-slow.g.ships[i].z)
 step(fast.g,1600)
 assert.equal(fast.g.course,null)
 assert.ok(dist(fast.f,fast.mark)<28)
 for(const s of fast.g.ships.slice(1)){
  assert.ok(!s.fastPassage&&!s.passage)
  assert.equal(s.task,'Hold')
  assert.ok(dist(s,s.station)<20)
 }
})

test('The flagship has its own berth with both odd and even widths of escort formation',()=>{
 const {g,f}=setup()
 for(let i=4;i<=16;i++){
  const plan=prepareOrder(g,roster(g),'Move',{mark:{x:f.x,z:-540}})
  assert.ok(!plan.error,plan.error)
  const ends=Object.values(plan.paths).map(path=>path.at(-1))
  assert.equal(ends.length,i+1)
  for(const a of ends)for(const b of ends)if(a!==b)assert.ok(dist(a,b)>f.length)
  spawn(g,4,f.x+65*i,0)
 }
})

test('Mixed movement respects partial captain selection and stops accelerating under fire',()=>{
 const {g,ships:[s,b]}=setup()
 const rows=roster(g),picked=selection(rows,new Set([rows[0].key]),new Set([s.id]))
 const plan=send(g,picked,'Move',{mark:{x:40000,z:-525},fast:true})
 assert.deepEqual(plan.roster,[s.id])
 assert.equal(g.course,null);assert.equal(b.task,undefined)
 s.underFireUntil=g.t+8;step(g,1)
 assert.ok(!s.fastPassage&&s.passage.length)
 assert.equal(b.passage,undefined)
})

test('Island actions keep the flagship at the helm for defense and use separate offshore travel stations',()=>{
 const {g,p,f}=setup(),rows=roster(g)
 assert.match(card(g,rows,p),/order:Defend/)
 assert.match(card(g,rows.filter(r=>r.lead),p),/defendAll/)
 const defend=prepareOrder(g,rows,'Defend',{port:p})
 assert.ok(!defend.roster.includes(f.id))
 send(g,rows,'Move',{port:p,fast:true})
 assert.equal(g.course.portId,0)
 assert.equal(g.fast,true)
 assert.ok(g.ships.slice(1).every(s=>dist(s.station,p)>p.r+95))
 p.faction=3;p.owned=false
 assert.match(prepareOrder(g,rows,'Defend',{port:p}).error,/friendly or neutral/)
})

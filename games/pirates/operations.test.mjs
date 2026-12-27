import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,spawn,flagship,local,hostile} from './voyage.js'
import {recruit,attach} from './campaign.js'
import {simulate} from './admiralty.js'
import {callOrders,switchSiege,updateOperations,termsPrice} from './operations.js'
import {clearToTravel,beginCall,changeCall,signals,compassHTML} from './fleet-call.js'
import {roster} from './flotillas.js'
import {generalAttack,followNearby} from './expedition.js'
import {padNames} from './controls.js'

const quiet=()=>{}
function setup(){
 const g=newGame(),f=flagship(g),p=g.ports[1]
 Object.assign(g,{ships:[f],gold:60000,t:15,emit:quiet,engaged:true,nextDispatch:1e6,nextConflict:1e6,nextEncounter:1e6})
 Object.assign(p,{x:40000,z:-1050,owned:false,faction:3})
 Object.assign(f,{x:40000,z:0,a:0})
 const ships=[-160,-80,80,160].map(x=>spawn(g,5,f.x+x,0))
 for(let i=0;i<2;i++){
  recruit(g,i)
  for(const s of ships.slice(2*i,2*i+2))attach(g,g.council.captains[i],s.id)
 }
 return {g,f,p,ships}
}
const run=(g,t)=>{for(let i=0;i<t*30;i++)simulate(g,1/30,quiet,{play:quiet})}
const call=(g,kind,ships,p,b,approach)=>callOrders(g,{kind,ids:new Set(ships.map(s=>s.id)),approach},p,b)
for(const [kind,sign] of [['Port',-1],['Starboard',1]])test(kind+' turns selected hulls including flagship to present the specified broadside',()=>{
 const {g,f,ships}=setup()
 const b=spawn(g,16,f.x,-137,3)
 b.moored=true
 const units=[f,ships[1],ships[2]]
 assert.ok(call(g,kind,units,null,b).sailing)
 run(g,7)
 for(const s of units){
  const localTarget=local(s,b)
  assert.ok(localTarget.x*sign>100&&Math.abs(localTarget.z)<18,JSON.stringify(localTarget))
 }
 assert.equal(ships[0].task,undefined)
 b.faction=0;run(g,.1)
 assert.equal(g.course,null)
 assert.equal(ships[1].orderTarget,undefined)
})
test('picker commits a whole commander, a division and no unselected ships',()=>{
 const {g,p,ships}=setup(),rows=roster(g)
 const order=beginCall(g,'Siege',[])
 changeCall(g,order,rows,'c0');changeCall(g,order,rows,'h'+ships[2].id)
 assert.ok(!callOrders(g,order,p).error)
 assert.deepEqual(g.operations[0].ships,ships.slice(0,3).map(s=>s.id))
 assert.equal(ships[3].siegeCall,undefined)
 assert.ok(ships[0].assaultPlan)
 assert.equal(switchSiege(g,g.operations[0],'Blockade',quiet).error,undefined)
 updateOperations(g,.1,quiet)
 assert.equal(g.operations.length,1)
 assert.equal(ships[0].task,'Blockade')
 assert.ok(!switchSiege(g,g.operations[0],'Recall',quiet).error)
 assert.equal(ships[0].task,'Follow')
})
test('general attack breaks formation locally or by exact selection, then follow reforms',()=>{
 const {g,ships:[a,b,c,d]}=setup()
 const flag=roster(g).filter(r=>r.lead)
 d.z=900
 c.guardStation={port:1}
 generalAttack(g,flag,quiet)
 assert.deepEqual([a.task,b.task,c.task,d.task],['Free','Free',undefined,undefined])
 const group=roster(g).filter(r=>r.ships.includes(d))
 generalAttack(g,group,quiet)
 assert.equal(d.task,'Free')
 followNearby(g,quiet)
 assert.equal(a.task,'Follow')
 assert.equal(d.task,'Free')
})
test('terms pay the actual rival, preserve ships and stores and cannot be paid twice',()=>{
 const {g,p,f}=setup(),s=spawn(g,7,p.x+210,p.z,3)
 s.guard=p.id
 const before=g.gold,price=termsPrice(p),cargo=p.stock.slice()
 assert.ok(!call(g,'Siege',[f],p,null,'Terms').error)
 assert.equal(g.gold,before-price)
 assert.equal(g.council.reserves[3],price)
 assert.equal(p.owned,true);assert.deepEqual(p.stock,cargo)
 assert.equal(s.hp,s.max);assert.equal(s.faction,3);assert.equal(hostile(g,s),false)
 assert.ok(call(g,'Siege',[f],p,null,'Terms').error)
 assert.equal(g.gold,before-price)
})
test('blockade requires ships on station and withdraws without conquest loot',()=>{
 const {g,p,f}=setup(),cash=g.gold
 assert.ok(!call(g,'Siege',[f],p,null,'Blockade').error)
 updateOperations(g,150,quiet)
 assert.equal(p.owned,false)
 f.z=p.z+p.r+141
 updateOperations(g,90,quiet)
 assert.equal(p.owned,true)
 assert.equal(g.gold,cash)
 assert.equal(g.operations.length,0)
})
test('target capture and stale checks do not redirect the flagship or remaining squadron',()=>{
 const {g,f,ships}=setup(),b=spawn(g,6,f.x,-200,3)
 assert.ok(!call(g,'Capture',ships.slice(0,3),null,b).error)
 for(const s of ships.slice(0,3)){assert.equal(s.task,'Capture');assert.equal(s.orderTarget,b.id)}
 assert.equal(ships[3].task,undefined)
 assert.equal(g.course,null)
 ships[1].moored=true
 assert.ok(call(g,'Port',ships,null,b).error)
 assert.equal(ships[0].task,'Capture')
})
test('fast travel requires a selected flagship and a clear approach, with real layout labels',()=>{
 const {g,f,p}=setup(),rows=roster(g)
 assert.equal(clearToTravel(g),true)
 const hasFast=group=>signals(g,group,p).some(([k])=>k==='travel:fast')
 assert.ok(hasFast(rows));assert.ok(!hasFast(rows.filter(r=>!r.lead)))
 assert.match(compassHTML(signals(g,rows,p),p.name,2,padNames('DualSense')),/R2 · 3/)
 spawn(g,5,f.x+100,f.z,3)
 assert.equal(hasFast(rows),false)
})

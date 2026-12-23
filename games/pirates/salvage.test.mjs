import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,spawn,flagship} from './voyage.js'
import {assignLoot,targetChest} from './salvage.js'
import {salvage,upgradeVoyage} from './empire.js'
import {simulate} from './admiralty.js'
import {issue,command} from './command.js'
import {launchTick,launchSeats,spareDavits} from './launch.js'
import {sendBoats,updateLandings} from './shore-war.js'

const noop=()=>{},sound={play:noop}
const chest=(id,x,z)=>({id,x,z,coins:117,wood:3,drop:'wreck',age:2,collected:null})
function setup(){
 const g=newGame(),f=flagship(g)
 g.ships=[f];g.emit=noop;g.t=36;g.nextDispatch=9999
 Object.assign(f,{x:2100,z:1400,sail:0,a:0})
 const run=n=>{for(let i=0;i<n*20;i++)simulate(g,.05,noop,sound)}
 return {g,f,run}
}
test('Only afloat friendly launches collect and overlapping crews are paid once',()=>{
 const {g,f}=setup(),gold=g.gold,wood=g.wood
 let drops=0
 g.reward=()=>{drops++}
 g.loot=[chest(1,2200,1440)]
 const b={x:2201,z:1440,hp:65,faction:0}
 g.cuttings=[{...b,faction:3},{...b,hp:0},{...b,lower:.5},{...b,dock:true}]
 salvage(g,.1,noop,sound,{...b,lowering:.5})
 assert.equal(g.gold,gold)
 g.cuttings.push(b)
 salvage(g,.1,noop,sound,b)
 salvage(g,.1,noop,sound,b)
 assert.equal(g.gold,gold+117)
 assert.equal(g.wood,wood+3)
 assert.equal(drops,1)
 assert.equal(g.loot[0].pickup.x,b.x)
 assert.notEqual(f.x,b.x)
})
test('The captain can row to a marked chest or take back manual steering',()=>{
 const {g}=setup(),gold=g.gold
 const b={x:2220,z:1450,hp:65,a:0,steer:0,hitLock:0,speed:0},h={launch:b,hp:100}
 g.loot=[chest(1,2310,1480)]
 assert.ok(targetChest(g,b,1))
 launchTick(g,h,.03,.8,0)
 assert.equal(b.chest,undefined)
 assert.ok(targetChest(g,b))
 for(let i=0;i<300;i++){
  g.t+=.05;launchTick(g,h,.05)
  salvage(g,.05,noop,sound,b)
 }
 assert.equal(g.gold,gold+117)
 assert.equal(b.chest,undefined)
})
test('Individual and fleet searches reserve distinct crates and preserve existing assignments',()=>{
 const {g}=setup(),a=spawn(g,5,2230,1400),b=spawn(g,6,2320,1400)
 a.mission='Patrol'
 g.loot=[chest(1,2230,1300),chest(2,2320,1300)]
 assert.match(command(g,'Fleet'),/cmd:Loot:/)
 issue(g,'Loot',a.id);assignLoot(g)
 assert.equal(a.search.chest,1)
 assert.equal(b.search,undefined)
 issue(g,'Loot');assignLoot(g)
 assert.equal(b.search.chest,2)
 assert.equal(a.search.chest,1)
 issue(g,'StopLoot',a.id)
 assert.equal(a.search,undefined)
 assert.equal(a.mission,'Patrol')
 issue(g,'Defend',b.id)
 assert.equal(b.search,undefined)
})
test('Escorts physically sail to loot, clear their order and resume formation',()=>{
 const {g,run}=setup(),s=spawn(g,5,2190,1400),gold=g.gold
 g.loot=[chest(1,s.x,s.z-95)]
 issue(g,'Loot')
 assert.equal(g.gold,gold)
 run(24)
 assert.equal(g.gold,gold+117)
 assert.equal(s.search,undefined)
 assert.equal(s.mission,'Follow')
})
test('Dispatched boats collect separate piles and return the same rowers',()=>{
 const {g,f,run}=setup(),gold=g.gold,crew=f.crew
 g.loot=[chest(1,2210,1400),chest(2,1990,1410)]
 issue(g,'LootBoats')
 assert.equal(g.cuttings.length,2)
 assert.equal(f.crew,crew-4)
 assert.equal(g.gold,gold)
 run(32)
 assert.equal(g.gold,gold+234)
 assert.equal(g.cuttings.length,0)
 assert.equal(f.crew,crew)
})
test('Recall and sinking end boat searches without awarding untouched treasure',()=>{
 const {g,f,run}=setup(),gold=g.gold,crew=f.crew
 g.loot=[chest(1,2430,1440),chest(2,1830,1500)]
 issue(g,'LootBoats')
 g.cuttings[0].hp=0
 issue(g,'RecallLoot')
 run(8)
 assert.equal(g.gold,gold)
 assert.equal(g.cuttings.length,0)
 assert.equal(f.crew,crew-2)
})
test('Troop boats can pick up a passing chest without leaving the invasion',()=>{
 const {g,f,run}=setup(),p=g.ports[2],gold=g.gold
 Object.assign(f,{x:p.x,z:p.z+p.r+130})
 sendBoats(g,p,false,false,8)
 run(5)
 const b=g.cuttings[0]
 g.loot=[chest(1,b.x,b.z)]
 salvage(g,.01,noop,sound)
 assert.equal(g.gold,gold+117)
 assert.equal(b.goal,p.id)
 assert.ok(!b.returning)
})

test('A single available port boat rows around its own ship to retrieve starboard loot',()=>{
 const {g,f,run}=setup(),gold=g.gold
 f.boatsLost=3
 g.loot=[chest(2,f.x+89,f.z)]
 issue(g,'LootBoats')
 const b=g.cuttings[0]
 assert.ok(b.x<f.x)
 for(let i=0;i<600&&g.cuttings.length;i++){
  run(.05)
  assert.ok(Math.abs(b.x-f.x)>f.beam*.46||Math.abs(b.z-f.z)>f.length*.49)
 }
 assert.equal(g.gold,gold+117)
 assert.equal(g.cuttings.length,0)
})


test('Each loot boat occupies a real davit, carries one manifest and pays only on return',()=>{
 const {g,f,run}=setup(),gold=g.gold,wood=g.wood
 const one={...chest(1,f.x+75,f.z),materials:{silk:3}}
 g.loot=[one,chest(2,f.x-85,f.z),chest(3,f.x+130,f.z)]
 issue(g,'LootBoats')
 assert.equal(g.cuttings.length,2)
 assert.equal(launchSeats(f).length,0)
 assert.equal(spareDavits(f).length,0)
 const b=g.cuttings.find(b=>b.search.chest===1)
 Object.assign(b,{x:one.x,z:one.z,lower:0})
 salvage(g,.01,noop,sound)
 assert.equal(g.gold,gold)
 assert.equal(b.cargo.coins,117)
 assert.equal(g.stores,undefined)
 const lost=g.cuttings.find(v=>v!==b)
 lost.hp=0
 run(15)
 assert.equal(launchSeats(f).length,1)
 assert.equal(spareDavits(f).length,1)
 assert.equal(f.boatsLost||0,0)
 assert.equal(g.gold,gold+117)
 assert.equal(g.wood,wood+3)
 assert.deepEqual(g.stores,{silk:3})
 assert.equal(g.loot.length,2)
})
test('A saved laden launch that sinks loses the cargo, rowers and its original boat',()=>{
 const {g,f}=setup(),gold=g.gold,crew=f.crew
 g.loot=[chest(1,f.x+75,f.z)]
 issue(g,'LootBoats')
 const b=g.cuttings[0]
 Object.assign(b,{x:g.loot[0].x,z:f.z,lower:0})
 salvage(g,.01,noop,sound)
 const save=upgradeVoyage(JSON.parse(JSON.stringify(g)))
 assert.equal(save.cuttings[0].cargo.coins,117)
 save.cuttings[0].hp=0
 updateLandings(save,.05)
 const s=flagship(save)
 assert.equal(save.gold,gold)
 assert.equal(s.crew,crew-2)
 assert.equal(launchSeats(s).length,1)
 assert.equal(spareDavits(s).length,1)
 assert.equal(save.cuttings.length,0)
})

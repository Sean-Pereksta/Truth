import test from 'node:test'
import assert from 'node:assert/strict'
import {classes,flagship,newGame,pier,spawn,dist,income,point} from './voyage.js'
import {guards,upgradeVoyage,surrender,siegeTarget,territoryIncome,wreck,salvage,recover,safePassage} from './empire.js'
import {issue} from './command.js'
import {simulate} from './admiralty.js'

const note=()=>{}, sound={play(){}}
test('An intact fort yields only after every guard has sunk or changed sides',()=>{
 const g=newGame(),p=g.ports[2],gold=g.gold,[a,b]=guards(g,p)
 assert.equal(surrender(g,p,note),false)
 a.faction=0
 assert.equal(surrender(g,p,note),false)
 b.sinking=1
 assert.equal(surrender(g,p,note),true)
 assert.equal(p.faction,0)
 assert.ok(p.owned&&p.fort>0)
 assert.equal(surrender(g,p,note),false)
 assert.equal(surrender(g,g.ports[0],note),false)
 assert.equal(g.gold,gold+550)
})
test('A siege dispatches troops when escorts reach the cleared harbor',()=>{
 const g=newGame(),p=g.ports[2],s=spawn(g,12,0,0)
 issue(g,'besiege',p.id)
 assert.equal(s.mission,'Siege')
 assert.equal(siegeTarget(g,s,note).guard,p.id)
 for(const b of guards(g,p))b.hp=0
 siegeTarget(g,s,note)
 assert.equal(p.owned,false)
 Object.assign(s,pier(p))
 g.emit=note
 simulate(g,.03,note,sound)
 assert.equal(p.owned,false)
 assert.ok(g.cuttings?.some(b=>b.source===s.id))
 assert.equal(s.mission,'Siege')
 assert.equal(s.patrol,p.id)
})
test('Wreck cargo survives reload, requires physical contact and pays exactly once',()=>{
 let g=newGame(),gold=g.gold,wood=g.wood
 let b=spawn(g,15,210,40,3)
 b.lastHit=0
 wreck(g,b,note)
 assert.equal(g.kills,1)
 assert.equal(g.gold,gold)
 assert.equal(g.loot.length,3)
 assert.ok(recover(g))
 g=upgradeVoyage(JSON.parse(JSON.stringify(g)))
 const c=g.loot.find(o=>o.id===g.course.chest)
 const s=spawn(g,0,c.x,c.z)
 salvage(g,.5,note,sound)
 assert.equal(g.gold,gold)
 salvage(g,1.1,note,sound)
 assert.equal(g.course,null)
 assert.equal(g.gold,gold+c.coins)
 assert.equal(g.wood,wood+c.wood)
 Object.assign(s,{x:0,z:0})
 salvage(g,1,note,sound)
 assert.equal(g.loot.length,2)
 salvage(g,300,note,sound)
 assert.equal(g.gold,gold+c.coins)
 assert.equal(g.loot.length,0)
})
test('Each of eight regions pays a majority and a full-control bonus',()=>{
 const g=newGame()
 assert.equal(new Set(g.ports.map(p=>p.name)).size,96)
 assert.equal(g.regions.length,8)
 assert.equal(new Set(g.ships.filter(s=>s.guard!=null).map(s=>s.kind)).size,classes.length-3) // The three hunt targets spawn only when challenged.
 for(const r of g.regions){
  const ports=g.ports.filter(p=>p.region===r.id),p=ports[0]
  assert.equal(ports.length,12)
  for(let [i,o] of ports.entries()){
   o.owned=true
   assert.equal(territoryIncome(g,p),Math.round(income(p)*(i===11?1.5:i>=6?1.25:1)))
  }
 }
})
test('Fast sailing requires clean water, an active course and a sound hull',()=>{
 const g=newGame(),s=flagship(g)
 g.course=pier(g.ports[8])
 assert.equal(safePassage(g),false)
 Object.assign(s,{x:18000,z:0})
 assert.ok(safePassage(g))
 s.holes.push({patched:false})
 assert.equal(safePassage(g),false)
 s.holes[0].patched=true
 assert.ok(safePassage(g))
 g.course=null
 assert.equal(safePassage(g),false)
})
test('Legacy port holdings, offsets, guards and course migrate once',()=>{
 const g=newGame(),s=flagship(g)
 g.ports=g.ports.slice(0,32)
 g.ships=g.ships.filter(s=>s.guard==null||s.guard<32)
 for(let s of g.ships)delete s.guard
 for(let p of g.ports){delete p.region;delete p.biome}
 delete g.worldVersion;delete g.loot;delete g.regions
 const home=g.ports[1]
 Object.assign(home,{owned:true,faction:0,x:995,z:900})
 Object.assign(s,point({...home,a:0},18,160))
 g.course={...pier(g.ports[31]),name:'Tempest Reach'}
 upgradeVoyage(g)
 assert.equal(g.ports.length,96)
 assert.ok(g.ports[1].owned)
 assert.equal(s.x-g.ports[1].x,18)
 assert.equal(s.z-g.ports[1].z,160)
 assert.ok(guards(g,g.ports[95]).length)
 assert.equal(dist(g.course,pier(g.ports[31])),0)
 const serial=g.serial
 upgradeVoyage(g)
 assert.equal(g.serial,serial)
})

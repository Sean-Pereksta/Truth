import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn,point} from './voyage.js'
import {sendRaid,recallRaid,raidReady,sendGrapplers,raidActors,raidsOn} from './raid-boats.js'
import {updateLandings} from './shore-war.js'
import {boatContact,strikeBoat} from './boat-combat.js'
import {launchSeats,restockBoats} from './launch.js'
import {muster,advanceParty,releaseParty,standDown} from './boarding.js'
import {fightTick} from './brawl.js'

function battle(kind=5){
 const g={war:[3],ships:[],ports:[],serial:0,t:0,prizes:0,gold:0,flag:1}
 const s=spawn(g,10,0,0),t=spawn(g,kind,90,0,3)
 s.assault=20;t.musketOrder='Hold'
 return {g,s,t}
}
function step(g,seconds){
 for(let i=0;i<Math.round(seconds*20);i++){
  g.t+=.05
  updateLandings(g,.05)
 }
}
test('Repeated dispatch respects the guard, preserves grades and reserves deployed davits across a save',()=>{
 const {g,s,t}=battle()
 s.crew=4;s.keepGuard=.6;s.training={assault:Array(20).fill(3)}
 s.squads={assault:Array(20).fill('axe')}
 assert.equal(raidReady(g,s),6)
 assert.equal(sendRaid(g,s,t),1)
 assert.equal(raidReady(g,s),2)
 assert.equal(sendRaid(g,s,t,true),1)
 assert.equal(s.assault,12)
 assert.equal(launchSeats(s).length,0)
 assert.equal(restockBoats(s),0)
 step(g,1.7)
 const saved=JSON.parse(JSON.stringify(g)),source=saved.ships[0]
 assert.equal(recallRaid(saved,source),2)
 step(saved,10)
 assert.equal(source.assault,20)
 assert.equal(source.training.assault.filter(v=>v===3).length,20)
 assert.equal(source.squads.assault.filter(v=>v==='axe').length,20)
 assert.equal(saved.cuttings.length,0)
 assert.equal(launchSeats(source).length,2)
})
test('A shot intercepts a rising climber, the remaining passengers are lost with their launch',()=>{
 const {g,s,t}=battle()
 sendRaid(g,s,t)
 const boat=g.cuttings[0]
 for(let i=0;i<200&&!boat.along?.raiding?.units[0];i++)step(g,.05)
 step(g,.85)
 const u=t.raiding.units[0]
 assert.ok(u.entry&&u.y>1)
 assert.ok(raidActors(g,s).includes(u))
 const hit=boatContact(g,{...point(t,u.x-4,u.z),y:u.y+.8},{...point(t,u.x+4,u.z),y:u.y+.8})
 assert.equal(hit.climber,u)
 strikeBoat(g,hit,{shooter:{},damage:400},point(t,u.x,u.z),()=>{})
 assert.equal(u.hp,0)
 boat.hp=0;step(g,.05)
 assert.equal(launchSeats(s).length,1)
 assert.equal(restockBoats(s),1)
 assert.equal(s.assault,14)
 assert.equal(g.cuttings.length,0)
})
test('Two naval parties seize one target, resolve hunt once and keep the prize damage',()=>{
 const {g,s,t}=battle(32)
 t.legend=32;t.hp-=730;t.musketeers=2;t.assault=4;t.crew=16
 const escort=spawn(g,28,195,0)
 escort.assault=74;escort.raidBoat=2
 assert.equal(sendRaid(g,s,t,true),2)
 assert.equal(sendRaid(g,escort,t,true),6)
 assert.equal(raidsOn(g,t),8)
 step(g,9)
 assert.equal(t.faction,3)
 assert.ok(new Set(t.raiding.units.map(u=>u.source)).size===2)
 const saved=JSON.parse(JSON.stringify(g)),prize=saved.ships[1]
 step(saved,65)
 assert.equal(prize.faction,0)
 assert.equal(prize.hp,prize.max-730)
 assert.equal(saved.legends[32],true)
 assert.equal(saved.prizes,1)
 assert.equal(saved.gold,240)
 assert.equal(prize.order,'Repair')
 assert.ok(prize.assault>0)
 assert.equal(saved.cuttings.length,0)
 assert.equal(raidsOn(saved,prize),0)
})
test('A fresh citadel repels a lone assault, including a full galley reinforcement',()=>{
 const {g,t}=battle(34)
 const a=spawn(g,28,140,0)
 a.assault=130
 assert.equal(sendGrapplers(g,a,t,1),14)
 step(g,30)
 assert.equal(t.faction,3)
 assert.equal(a.assault,116)
 assert.equal(raidsOn(g,t),0)
 assert.equal(g.prizes,0)
})
test('A captain joining by grapple brings in the same live soldiers, with no second debit',()=>{
 const {g,s,t}=battle()
 const a=spawn(g,28,125,0)
 a.assault=130
 assert.equal(sendGrapplers(g,a,t,1),14)
 step(g,3.2)
 assert.ok(t.raiding?.units.length)
 g.link=t.id
 const f=muster(s,t,1)
 releaseParty(f)
 f.hero.host=t;f.landed=true
 const before=s.crew
 advanceParty(f,.04)
 const raiders=f.units.filter(u=>u.raidRecord)
 assert.equal(raiders.length,t.raiding.units.length)
 assert.ok(raiders.every(u=>u.host===t))
 assert.equal(raidActors(g,s).length,0)
 for(let i=0;i<5;i++){fightTick(f,.04);advanceParty(f,.04)}
 raiders[0].hp=0
 standDown(f)
 assert.equal(s.crew,before)
 assert.equal(a.assault,116)
 assert.equal(raiders[0].raidRecord.hp,0)
 assert.doesNotThrow(()=>JSON.stringify(g))
})
test('Friendly ships, excessive range and detached watches cannot send a new wave',()=>{
 const {g,s,t}=battle()
 assert.equal(sendRaid(g,s,s),0)
 t.x=351
 assert.equal(sendRaid(g,s,t),0)
 t.x=200;s.detached=new Set()
 assert.equal(sendRaid(g,s,t),0)
 assert.equal(s.assault,20)
})


import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn,newGame,flagship,classes} from './voyage.js'
import {simulate} from './admiralty.js'
import {issueBoarding,command} from './command.js'
import {renderOrders} from './orders.js'
import {grappleFleet} from './flotilla.js'
import {clearAdvantage,watchGrapples,hookRange} from './grapple-watch.js'
import {autoBroadsides} from './captains.js'

const quiet=()=>{}
function setup(){
 const g=newGame(),f=flagship(g)
 Object.assign(f,{x:2000,z:1100})
 Object.assign(g,{t:40,nextDispatch:9999,ships:[f],emit:quiet,war:[3,5]})
 return {g,f}
}
function advance(g,seconds){
 for(let i=0;i<seconds*20;i++)simulate(g,.05,quiet,{play:quiet})
}
test('A marked citadel needs an invasion. Two selected crews winch opposite rails, persist and commission only one prize',()=>{
 let {g,f}=setup()
 const b=spawn(g,32,2000,910,3),right=spawn(g,28,2045,910),left=spawn(g,28,1955,910)
 const idle=spawn(g,25,2150,1130)
 Object.assign(b,{rig:0,crew:24,musketeers:0,assault:22,sideOrders:{port:'hold',starboard:'hold'}})
 right.assault=left.assault=100
 assert.equal(grappleFleet(g,right,b),false)
 g.fleetIds=[right.id,left.id]
 issueBoarding(g,'mark',b.id)
 assert.match(command(g,'Fleet'),/boarding:capture:2/)
 assert.match(issueBoarding(g,'capture',2),/2 escorts/)
 assert.equal(idle.task,undefined)
 assert.equal(f.task,undefined)
 advance(g,5)
 assert.deepEqual(new Set(g.tethers.map(t=>t.side)),new Set([-1,1]))
 assert.deepEqual(new Set(b.raiding.units.map(u=>u.source)),new Set(g.fleetIds))
 assert.equal(b.faction,3)
 g=JSON.parse(JSON.stringify(g))
 advance(g,22)
 const prize=g.ships.find(v=>v.id===b.id)
 assert.ok(prize.prize&&prize.assault>0&&prize.faction===0)
 assert.equal(g.prizes,1)
 assert.equal(g.flag,f.id)
 assert.equal(g.tethers.length,0)
 assert.ok(!prize.moored&&!prize.raiding&&!g.link)
})
test('Nearby capture launches raiders while gunships cover, leaving distant and contract ships alone',()=>{
 const {g,f}=setup()
 const b=spawn(g,18,2000,905,3),r=spawn(g,24,2080,1040),cover=spawn(g,30,1920,1040)
 const far=spawn(g,27,2410,1100),mission=spawn(g,5,2160,1140)
 mission.campaignOrder='guard'
 r.assault=40;cover.musketeers=16
 assert.match(issueBoarding(g,'capture',1),/Select/)
 issueBoarding(g,'mark',b.id)
 assert.match(renderOrders(g,f),/Send raiders/)
 assert.match(issueBoarding(g,'capture',1),/2 escorts/)
 assert.equal(cover.orderTarget,b.id)
 assert.ok(!mission.task&&!far.task)
 advance(g,.1)
 assert.ok(g.cuttings.length>=2&&g.cuttings.every(v=>v.source===r.id&&v.raid===b.id))
 assert.ok(!f.moored&&!cover.moored)
 issueBoarding(g,'withdraw',1)
 assert.ok(g.cuttings.every(v=>v.returning))
 assert.equal(r.task,'Disengage')
 assert.equal(f.mission,'Follow')
})
test('A live grapple can request reinforcements without launching the captain or changing the target',()=>{
 const {g,f}=setup()
 const prize=spawn(g,11,2020,1100,3),r=spawn(g,24,2130,1060)
 g.link=prize.id;g.side=1;g.winched=g.t+1;g.grappleAt=g.t
 r.assault=24
 assert.match(renderOrders(g,f),/Reinforce this attack/)
 assert.match(issueBoarding(g,'supportFleet',1),/1 escorts?/)
 advance(g,.1)
 assert.equal(g.link,prize.id)
 assert.equal(g.flag,f.id)
 assert.ok(g.cuttings.some(v=>v.source===r.id&&v.raid===prize.id))
 assert.ok(!f.raidDavits)
})
test('Captain fire control protects a contested prize and preserves independent guard orders',()=>{
 const {g,f}=setup(),b=spawn(g,12,2100,1100,3)
 f.sideOrders={starboard:'auto'}
 g.balls=[];g.target=b.id
 issueBoarding(g,'stance',2);issueBoarding(g,'keep',60)
 assert.equal(f.defense,'repel');assert.equal(f.keepGuard,.6)
 assert.match(issueBoarding(g,'send',0),/attacking/)
 autoBroadsides(g,f,g.ships)
 assert.equal(g.balls.length,0)
 issueBoarding(g,'recall',0)
 g.t++
 autoBroadsides(g,f,g.ships)
 assert.ok(g.balls.length)
})
test('Hostile hooks need a clear advantage for six uninterrupted seconds. Reinforcements cancel and start protection',()=>{
 const {g,f}=setup(),a=spawn(g,28,2050,1100,3)
 assert.equal(hookRange(a,true),85)
 f.crew=classes[f.kind].crew;f.musketeers=12
 assert.equal(clearAdvantage(g,a,f),false)
 Object.assign(f,{crew:6,musketeers:0,rig:.25})
 assert.equal(clearAdvantage(g,a,f),true)
 watchGrapples(g,g.ships,quiet)
 assert.equal(g.hookWarning.id,a.id)
 g.t+=5.95;watchGrapples(g,g.ships,quiet)
 assert.equal(g.invasion,null)
 const relief=spawn(g,5,1900,1100)
 g.t+=.1;watchGrapples(g,g.ships,quiet)
 assert.ok(!g.invasion&&!g.hookWarning)
 relief.x=1500;g.t+=89
 watchGrapples(g,g.ships,quiet)
 assert.ok(!g.hookWarning)
 g.t+=2;watchGrapples(g,g.ships,quiet)
 g.t+=6.1;watchGrapples(g,g.ships,quiet)
 assert.equal(g.invasion,a.id)
 a.hp=a.max*.5
 assert.equal(clearAdvantage(g,a,f),false)
})

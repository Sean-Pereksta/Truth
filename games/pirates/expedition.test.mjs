import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,flagship,spawn,dist} from './voyage.js'
import {attach,recruit,tickCampaign} from './campaign.js'
import {roster,selection} from './flotillas.js'
import {simulate} from './admiralty.js'
import {passage} from './passage.js'
import {chartHelm} from './sea-orders.js'
import {archive,joinBattle} from './shore-war.js'
import {prepareOrder,sendOrder} from './expedition.js'

const quiet=()=>{},sound={play:quiet}
function setup(){
 const g=newGame(),f=flagship(g),p=g.ports[3],home=g.ports[0]
 Object.assign(g,{ships:[f],gold:80000,emit:quiet,nextDispatch:1e6,nextConflict:1e6,
  engaged:true,t:60,war:[3,4]})
 Object.assign(home,{owned:true,faction:0})
 const s=spawn(g,11,p.x-100,p.z+340),u=spawn(g,10,home.x-100,home.z+210)
 s.assault=30;s.musketeers=15;s.a=0
 for(const [i,b] of [s,u].entries()){
  recruit(g,i);attach(g,g.council.captains[i],b.id)
 }
 return {g,f,p,home,s,u}
}
function send(g,which,kind,port,opts={}){
 const rows=[roster(g)[which]]
 const plan=prepareOrder(g,rows,kind,{port,...opts})
 assert.ok(!plan.error,plan.error)
 const message=sendOrder(g,rows,plan,quiet)
 assert.ok(message)
 return plan
}
function step(g,n,note=quiet){for(let i=0;i<n;i++)simulate(g,.05,note,sound)}
const restore=g=>Object.assign(JSON.parse(JSON.stringify({...g,ports:archive(g)})),{emit:quiet})

test('Capture and Defend run concurrently, survive a landing save, and pay a single conquest',t=>{
 let seed=1234
 t.mock.method(Math,'random',()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296))
 const initial=setup(),{s,p,u,home}=initial
 let g=initial.g
 const raider=spawn(g,2,home.x-160,home.z+115,3)
 raider.raid=home.id
 const assault=send(g,0,'Invade',p,{flank:true}),guard=send(g,1,'Defend',home,{radius:320,pursuit:500})
 assert.equal(assault.beach,'Ash beach')
 assert.equal(guard.radius,320)
 const tokens=[s.campaignOrder,u.campaignOrder]
 assert.notEqual(...tokens)
 const notes=[],report=x=>notes.push(x)
 step(g,610,report)
 assert.equal(u.guardStation.target,raider.id)
 assert.ok(!s.passage?.length&&s.assaultPlan.covered)
 assert.ok(g.cuttings.some(b=>b.source===s.id&&b.flank&&b.beach.x<0))
 step(g,210,report)
 const hands=()=>g.ports[3].battle.units.filter(v=>!v.foe&&v.hp>0).length
 const manifest=()=>g.ports[3].battle.units.filter(v=>!v.foe&&v.hp>0).map(v=>[v.x,v.z,v.originId,v.hp])
 const saved=manifest(),alive=hands()
 assert.ok(alive>0)
 g=restore(g)
 const battle=joinBattle(g,g.ports[3])
 assert.equal(joinBattle(g,g.ports[3]),battle)
 assert.equal(hands(),alive)
 assert.deepEqual(manifest(),saved)
 assert.deepEqual(g.council.captains.map(a=>a.mission.token),tokens)
 for(let i=0;i<3400&&!g.ports[3].owned;i++)step(g,1,report)
 assert.ok(g.ports[3].owned,'surviving attackers should secure Red Bay')
 step(g,60,report)
 const ship=id=>g.ships.find(v=>v.id===id)
 const [a,b]=g.council.captains
 assert.equal(notes.filter(x=>x.startsWith('Red Bay captured')).length,1)
 assert.equal(a.mission,undefined)
 assert.equal(a.wins,1)
 assert.equal(ship(s.id).guardStation.port,3)
 assert.equal(b.mission.token,tokens[1])
 assert.equal(ship(u.id).guardStation.port,0)
 assert.ok(home.owned&&g.ports[0].owned)
 assert.ok(g.council.reports.some(r=>r.title.includes('Contact')))
})
test('A defender breaks off across the pursuit circle, returns, and ignores unrelated alarms',()=>{
 const {g,f,home,u}=setup(),raider=spawn(g,5,home.x,home.z+236,3)
 send(g,1,'Defend',home,{radius:300,pursuit:380})
 delete u.passage
 const run=()=>chartHelm(g,u,f,.1,g.ships,quiet,{ranks:new Map(),events:new Map(),byId:new Map(g.ships.map(s=>[s.id,s]))})
 run();assert.equal(u.guardStation.target,raider.id)
 raider.z=home.z+367;g.t++;run();assert.equal(u.guardStation.target,raider.id)
 raider.z=home.z+401;u.x=home.x;u.z=home.z+344;g.t++;run()
 assert.ok(!u.guardStation.target&&u.guardStation.returning)
 u.z=home.z+244;g.t++;run()
 assert.ok(!u.guardStation.returning&&!u.guardStation.target)
 g.ports[3].alarm={source:raider.id,until:g.t+30}
 step(g,6)
 assert.equal(u.patrol,home.id)
 home.owned=false;home.faction=3;g.t+=1;tickCampaign(g,quiet)
 assert.ok(!u.campaignOrder&&!u.guardStation)
})
test('A division can move without double booking the other ships. A stale selection cannot launch',()=>{
 const {g,p,s}=setup(),a=g.council.captains[0]
 const reserve=spawn(g,10,s.x-80,s.z+100)
 attach(g,a,reserve.id)
 const preview=prepareOrder(g,[roster(g)[0]],'Invade',{port:p})
 const first=roster(g)[0]
 delete reserve.commodore
 assert.match(sendOrder(g,[first],preview,quiet),/changed|review/i)
 assert.equal(a.mission,undefined)
 attach(g,a,reserve.id)
 send(g,0,'Invade',p)
 const token=a.mission.token
 const rows=roster(g),subset=selection(rows,new Set([rows[0].key]),new Set([reserve.id]))
 const mark={x:s.x-310,z:s.z+50}
 const part=prepareOrder(g,subset,'Move',{mark})
 assert.ok(!part.error,part.error)
 sendOrder(g,subset,part,quiet)
 assert.equal(reserve.task,'Move')
 assert.ok(reserve.passage&&!reserve.campaignOrder)
 assert.equal(s.campaignOrder,token)
 assert.deepEqual(a.mission.ships,[s.id])
 assert.match(prepareOrder(g,[rows[0],rows[0]],'Invade',{port:p}).error,/only take one/)
})
test('Truce, absent troops, missing boats, no safe route, retreat and captain loss all stop an attack',()=>{
 const {g,s,p}=setup(),rows=[roster(g)[0]],a=rows[0].captain
 const plan=()=>prepareOrder(g,rows,'Invade',{port:p})
 const seen=plan()
 g.war=[]
 assert.match(sendOrder(g,rows,seen,quiet),/hostile port/)
 assert.ok(!a.mission&&!s.passage)
 g.war=[4]
 const crew=s.crew
 Object.assign(s,{crew:4,assault:0,musketeers:0})
 assert.match(plan().error,/troops/)
 s.crew=crew;s.boatsLost=99
 assert.match(plan().error,/boats/)
 s.boatsLost=0
 assert.equal(passage(g.ports,s,p),undefined)
 send(g,0,'Invade',p)
 s.hp=s.max*.1;tickCampaign(g,quiet)
 assert.ok(!a.mission&&!s.passage&&s.mission==='Follow')
 s.hp=s.max
 send(g,0,'Invade',p)
 g.council.captains.shift()
 step(g,1)
 assert.ok(!s.campaignOrder&&!s.assaultPlan&&!s.passage)
})
test('A successful captain can rejoin the flagship. A recalled ship never launches the pending wave',()=>{
 const {g,p,s}=setup(),a=g.council.captains[0]
 send(g,0,'Invade',p,{hold:false})
 a.mission.landed=true;p.owned=true;p.faction=0
 tickCampaign(g,quiet)
 assert.equal(s.mission,'Follow')
 assert.ok(!s.guardStation&&!s.passage)
 p.faction=4;p.owned=false
 send(g,0,'Invade',p)
 send(g,0,'Recall')
 assert.ok(!a.mission&&!s.passage&&!s.landing&&!s.assaultPlan)
 step(g,5)
 assert.ok(!g.cuttings?.length)
})

test('A changed mission token invalidates the confirmation even with an identical roster',()=>{
 const {g,s,p,home}=setup(),rows=[roster(g)[0]]
 const seen=prepareOrder(g,rows,'Invade',{port:p})
 send(g,0,'Defend',home)
 const token=s.campaignOrder
 assert.match(sendOrder(g,rows,seen,quiet),/changed/i)
 assert.equal(s.campaignOrder,token)
 assert.equal(s.guardStation.port,home.id)
})
test('Approaching an active fort with orders for both batteries to hold does not stall the captain',()=>{
 const {g,s,p}=setup()
 s.sideOrders={port:'hold',starboard:'hold'}
 send(g,0,'Invade',p)
 Object.assign(s,s.assaultPlan.stage)
 delete s.passage
 step(g,40)
 assert.equal(s.mission,'Follow')
 assert.ok(!s.assaultPlan&&!s.landing&&!s.campaignOrder)
 assert.equal(g.council.captains[0].mission,undefined)
})

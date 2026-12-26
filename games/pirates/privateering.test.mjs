import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,spawn,flagship,shipRank} from './voyage.js'
import {recruit,attach,huntForGold,dispatch,conclude,tickCampaign} from './campaign.js'
import {shareSea} from './local.js'
import {simulate} from './admiralty.js'
import {followNearby} from './expedition.js'

const quiet=()=>{},sound={play:quiet}
const step=g=>simulate(g,.05,quiet,sound)
const scan=(g,seconds=1)=>{g.t+=seconds;tickCampaign(g,quiet)}
function squadron(){
 const g=newGame(),f=flagship(g)
 Object.assign(g,{ships:[f],t:15,engaged:true,emit:quiet,nextDispatch:1e6,nextEncounter:1e6})
 const s=spawn(g,12,14000,11000)
 recruit(g,0)
 const a=g.council.captains[0]
 attach(g,a,s.id)
 return {g,f,s,a}
}

test('Privateers seek a favorable isolated opponent and withdraw when support arrives',()=>{
 const {g,s,a}=squadron()
 spawn(g,0,s.x+50,s.z,2) // neutral
 spawn(g,34,s.x+500,s.z,3)
 spawn(g,2,s.x-480,s.z,3)
 spawn(g,3,s.x-500,s.z,3)
 const target=spawn(g,4,s.x,s.z-850,3)
 assert.match(huntForGold(g,a),/Hunt for gold/)
 assert.equal(a.mission.target,target.id)
 assert.equal(s.orderTarget,target.id)
 assert.equal(a.mission.phase,'Pursuing')
 spawn(g,15,target.x+120,target.z,3)
 scan(g)
 assert.equal(s.orderTarget,undefined)
 assert.equal(s.task,'Disengage')
 assert.equal(a.mission.phase,'Withdrawing')
 scan(g,14)
 assert.equal(a.mission.phase,'Searching')
 const wounded=spawn(g,11,s.x,s.z+620,3)
 wounded.hp*=.3
 spawn(g,0,wounded.x+55,wounded.z,3)
 scan(g,5)
 assert.equal(s.orderTarget,wounded.id)
 const gold=g.gold
 g.war=[];scan(g)
 assert.equal(g.gold,gold)
 assert.ok(!s.campaignOrder&&!a.mission&&!s.orderTarget)
})

test('Real volleys sink a retreating merchant, recover only the dropped gold after save and resume hunting',t=>{
 let seed=7412
 t.mock.method(Math,'random',()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296))
 const {g,s,a}=squadron()
 const b=spawn(g,8,s.x-160,s.z,3)
 b.merchant=true;b.personality='Coward'
 const gold=g.gold
 huntForGold(g,a)
 for(let i=0;i<4000&&!b.sinking;i++)step(g)
 assert.ok(b.sinking)
 assert.equal(a.mission.kills,1)
 assert.equal(g.gold,gold)
 assert.equal(g.loot.length,2)
 assert.ok(g.loot.every(c=>c.wreckId===b.id))
 const dropped=g.loot.reduce((sum,c)=>sum+c.coins,0)
 assert.equal(dropped,165+43*shipRank(b))
 const saved=Object.assign(JSON.parse(JSON.stringify(g)),{emit:quiet})
 const captain=saved.council.captains[0],m=captain.mission
 for(let i=0;i<2100&&m.phase!=='Searching';i++)step(saved)
 assert.equal(m.phase,'Searching')
 assert.equal(m.crates,2)
 assert.equal(m.recovered,dropped)
 assert.equal(saved.gold,gold+dropped)
 assert.ok(saved.council.reports.some(r=>r.title.includes('+'+dropped+' g recovered')))
 const next=spawn(saved,2,s.x+1300,s.z,3)
 scan(saved,3)
 assert.equal(m.target,next.id)
 conclude(saved,captain,'Recalled',quiet)
 assert.equal(saved.gold,gold+dropped)
 assert.ok(!captain.mission&&!saved.ships.some(v=>v.campaignOrder||v.orderTarget===next.id))
})

test('Search does not double-book a prize or pay for a despawn. Recall and hull thresholds release the squadron',()=>{
 const {g,s,a}=squadron(),b=spawn(g,3,s.x+510,s.z,3)
 const other=spawn(g,11,s.x-80,s.z)
 recruit(g,1)
 const c=g.council.captains[1]
 attach(g,c,other.id)
 const gold=g.gold
 huntForGold(g,a);huntForGold(g,c)
 assert.equal(a.mission.target,b.id)
 assert.equal(c.mission.target,undefined)
 g.ships=g.ships.filter(v=>v!==b);scan(g)
 assert.equal(a.mission.target,undefined)
 assert.equal(a.mission.recovered,0)
 assert.equal(g.gold,gold)
 s.hp=s.max*.2;scan(g)
 assert.ok(!a.mission&&!s.campaignOrder)
 assert.equal(s.task,'Disengage')
 assert.equal(other.campaignOrder,c.mission.token)
})

test('A nearby follow signal can pull off only one hunter and the survivor reassesses its odds',()=>{
 const {g,f,s,a}=squadron()
 const light=spawn(g,1,s.x+160,s.z)
 attach(g,a,light.id)
 const target=spawn(g,9,s.x+530,s.z,3)
 huntForGold(g,a)
 assert.equal(light.orderTarget,target.id)
 Object.assign(f,{x:s.x-480,z:s.z})
 followNearby(g,quiet)
 assert.ok(!s.orderTarget&&!s.campaignOrder)
 assert.equal(s.task,'Follow')
 assert.deepEqual(a.mission.ships,[light.id])
 scan(g)
 assert.equal(light.task,'Disengage')
 assert.equal(light.orderTarget,undefined)
})

test('Invalid hunting orders leave standing orders intact, including another local player’s fleet',()=>{
 const {g,s,a}=squadron()
 dispatch(g,a,'Defend',0)
 const token=a.mission.token
 s.moored=true
 assert.match(huntForGold(g,a),/available squadron/)
 delete s.moored
 s.sideOrders={port:'hold',starboard:'hold'}
 assert.match(huntForGold(g,a),/gun batteries/)
 delete s.sideOrders
 const peer=newGame()
 shareSea(g,peer)
 s.owner=0
 assert.match(huntForGold(peer,a),/available squadron/)
 assert.equal(a.mission.token,token)
 assert.equal(s.guardStation.port,0)
 huntForGold(g,a)
 assert.equal(a.mission.kind,'Privateer')
 assert.ok(!s.guardStation&&s.campaignOrder!==token)
})

test('The second helm hunts only its enemies even when the first player runs the shared simulation',()=>{
 const {g,s,a}=squadron(),peer=newGame()
 shareSea(g,peer)
 s.owner=1
 const b=spawn(peer,2,s.x+240,s.z,4)
 g.war=[3];peer.war=[4]
 huntForGold(peer,a)
 assert.equal(s.orderTarget,b.id)
 scan(g)
 assert.equal(s.orderTarget,b.id)
 peer.war=[];scan(g)
 assert.ok(!a.mission&&!s.orderTarget)
})

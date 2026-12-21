import test from 'node:test'
import assert from 'node:assert/strict'
import {flagship,newGame,damageControl,breach} from './voyage.js'
import {dutyCounts,assignHands,allHands} from './duties.js'
import {mendParts} from './mounts.js'
import {gunsOnSide,gunManned} from './stations.js'
import {boardingHands} from './brawl.js'
import {renderOrders} from './orders.js'

test('Reserves leave gun and boarding duty and scale down together after losses',()=>{
 const s=flagship(newGame())
 s.crew=20
 assignHands(s,'damage')
 assignHands(s,'pumps',1)
 allHands(s,'Board')
 assert.deepEqual(dutyCounts(s),{repair:6,pumps:7,free:7,split:true})
 assert.equal(boardingHands(s),3)
 assert.deepEqual(dutyCounts(JSON.parse(JSON.stringify(s))),dutyCounts(s))
 s.crew=10
 s.detached=new Set(['watch:2','reserve:1','assault:3'])
 assert.deepEqual(dutyCounts(s),{repair:4,pumps:4,free:0,split:true})
 assert.equal(boardingHands(s),0)
 assert.equal(gunsOnSide(s,1).some(v=>gunManned(s,v)),false)
 assignHands(s,'pumps',5)
 assert.equal(dutyCounts(s).pumps,4)
 allHands(s,'Repair')
 assert.equal(dutyCounts(s).split,false)
})

test('Flooding falls while repair teams patch two leaks and subsequently rebuild broken cover',()=>{
 const g=newGame(),s=flagship(g)
 s.flood=.42
 s.sceneryDamage={'rail:1:8':1}
 breach(s,5,1.92,-3,.53);breach(s,-5,2.4,4,.5)
 assignHands(s,'damage')
 assert.match(renderOrders(g,s),/6 repairing · 6 pumping/)
 const wood=g.wood
 for(let i=0;i<10;i++){
  g.wood-=damageControl(s,.1,6,g.wood)
  mendParts(g,s,.1)
 }
 assert.ok(s.flood<.42)
 assert.ok(s.holes.every(h=>h.progress>.4&&!h.patched))
 assert.ok(s.sceneryDamage)
 for(let i=0;i<95;i++){
  g.wood-=damageControl(s,.1,6,g.wood)
  mendParts(g,s,.1)
 }
 assert.ok(s.holes.every(h=>h.patched))
 assert.equal(s.sceneryDamage,undefined)
 assert.equal(g.wood,wood-3)
 assignHands(s,'reset')
 assert.deepEqual(dutyCounts(s),{repair:0,pumps:0,free:s.crew,split:false})
})

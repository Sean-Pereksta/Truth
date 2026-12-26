import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,spawn,flagship} from './voyage.js'
import {simulate} from './admiralty.js'
import {assignLoot,lootNearby} from './salvage.js'
import {wreck,salvage} from './empire.js'
import {shareSea} from './local.js'
import {collideShips} from './collisions.js'

const quiet=()=>{},sound={play:quiet}
const chest=(id,x,z)=>({id,x,z,coins:100,wood:2,age:2,collected:null})
function setup(){
 const g=newGame(),f=flagship(g)
 Object.assign(g,{ships:[f],t:12,emit:quiet,nextDispatch:1e6,nextEncounter:1e6})
 Object.assign(f,{x:24000,z:20000})
 return {g,f}
}

test('Nearby loot reaches the 500 m boundary, leaves existing orders alone and pays only when ships arrive',()=>{
 const {g,f}=setup(),before=g.gold
 const a=spawn(g,5,f.x-130,f.z),b=spawn(g,6,f.x+500,f.z)
 a.mission='Line';b.task='Follow'
 const unavailable=[spawn(g,5,f.x+501,f.z+100),spawn(g,5,f.x+250,f.z,3)]
 for(const state of [{guardStation:{port:0}},{campaignOrder:18},{passage:[{x:5,z:5}]},
  {task:'Grapple'},{crew:0},{detached:true},{moored:true},{mission:'Trade'},{landing:{port:0}}]){
  unavailable.push(Object.assign(spawn(g,1,f.x+120,f.z),state))
 }
 g.loot=[chest(4,a.x,a.z-93),chest(5,b.x,b.z-97),chest(6,f.x+100,f.z+120)]
 assert.match(lootNearby(g),/2 nearby escorts/)
 assert.deepEqual([a.search.chest,b.search.chest],[4,5])
 assert.ok([f,...unavailable].every(s=>!s.search))
 assert.equal(g.gold,before)
 g.ships=[f,a,b];g.loot.pop()
 for(let i=0;i<360;i++)simulate(g,.05,quiet,sound)
 assert.equal(g.gold,before+200)
 assert.ok(!a.search&&!b.search)
 assert.equal(a.mission,'Line');assert.equal(b.task,'Follow')
})

test('Signals respect both players, manual courses, launches and prior reservations',()=>{
 const {g,f}=setup(),[,other]=shareSea(g,newGame())
 const own=spawn(g,3,f.x+90,f.z),peer=spawn(other,3,f.x-90,f.z)
 const busy=spawn(g,2,f.x-120,f.z)
 busy.search={x:busy.x,z:busy.z,until:80,chest:3,deadline:64}
 g.course={chest:1};other.launchBoat={chest:2}
 g.loot=[1,2,3,4].map(id=>chest(id,f.x+id,f.z-80))
 assert.match(lootNearby(other),/1 nearby escort/)
 assert.equal(peer.search.chest,4)
 assert.match(lootNearby(g),/No unclaimed/)
 assignLoot(g)
 assert.equal(own.search,undefined)
 assert.equal(peer.search.chest,4)
 assert.equal(busy.search.chest,3)
 assert.ok(!f.search&&!flagship(other).search)
})

test('Offshore hunters collect only their wreck, credited to the striking helm even if the other helm is neutral',()=>{
 const {g,f}=setup(),[,other]=shareSea(g,newGame())
 g.war=[];other.war=[3]
 const hunter=spawn(other,6,26000,20000),target=spawn(g,2,26000,19870,3)
 const mission={token:17},gold=g.gold,xp=flagship(other).xp
 g.council={captains:[{mission}]}
 hunter.campaignOrder=mission.token
 Object.assign(target,{lastStriker:hunter.id,lastHit:g.t,hp:0})
 wreck(g,target,quiet)
 assert.equal(g.loot.length,1)
 const prize=g.loot[0]
 assert.equal(prize.wreckId,target.id)
 assert.equal(flagship(other).xp,xp+1)
 assert.equal(f.xp,0)
 g.loot.push(chest(9,hunter.x+2,hunter.z))
 hunter.search={x:target.x,z:target.z,until:g.t+90,wreckId:target.id}
 assignLoot(g)
 assert.equal(hunter.search.chest,prize.id)
 assert.equal(g.gold,gold)
 Object.assign(hunter,{x:prize.x,z:prize.z})
 salvage(g,2,quiet,sound);salvage(g,.1,quiet,sound)
 assert.equal(g.gold,gold+prize.coins)
 assert.equal(mission.recovered,prize.coins)
 assert.equal(mission.crates,1)
 assignLoot(g)
 assert.equal(hunter.search,undefined)
})

test('Automated loot runs cannot ram friendly ships to pieces',()=>{
 const {g,f}=setup()
 const ship=spawn(g,18,f.x+180,f.z),cutter=spawn(g,0,ship.x,ship.z-64)
 g.loot=[chest(8,ship.x,ship.z-130)]
 cutter.moored=true
 ship.speed=14;cutter.a=Math.PI/2
 lootNearby(g)
 assert.equal(ship.search.chest,8)
 assert.ok(collideShips(g,cutter,ship,.16))
 assert.equal(cutter.hp,cutter.max);assert.equal(ship.hp,ship.max)
})

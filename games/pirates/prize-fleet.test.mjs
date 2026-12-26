import test from 'node:test'
import assert from 'node:assert/strict'
import {admirals,admiral} from './prize-fleet.js'
import {patrolRigs} from './admiral-art.js'
import {newGame,classes,flagship,dist} from './voyage.js'
import {challenge,patrolPanel} from './legends.js'
import {upgradeVoyage} from './empire.js'
import {awardPrize} from './boarding.js'
import {charterQuote,harbor,purchase} from './harbor.js'
import {gunLine,deckGuns} from './mounts.js'
import {mastLocations,openGunport} from './ship.js'
import {gunsOnSide} from './stations.js'
import {capital} from './grapple-watch.js'
import {shipPlate} from './ship-plate.js'
const reload=g=>upgradeVoyage(JSON.parse(JSON.stringify(g)))
const roster=g=>g.ships.filter(s=>s.major)

test('The twelve roaming admirals have real, distinct armaments, stations and rigs. No yard or blueprint can buy one',()=>{
 const g=newGame(),p=g.ports[0],ships=roster(g)
 p.level=5;p.owned=true;g.gold=1e6
 const yard=harbor(g,p,'Shipyard'),ledger=patrolPanel(g)
 assert.equal(admirals.length,12)
 assert.equal(patrolRigs.length,admirals.length)
 assert.equal(ships.length,admirals.length)
 assert.equal(new Set(ships.map(s=>s.patrol)).size,ships.length)
 assert.equal(new Set(ships.map(s=>s.name)).size,ships.length)
 assert.equal(new Set(ships.map(s=>s.faction)).size,5)
 assert.equal(new Set(ships.map(s=>admiral(s).type)).size,ships.length)
 for(const s of ships){
  const entry=admiral(s)
  assert.equal(s.name,classes[s.kind].name)
  assert.ok(s.guard===entry.post&&s.prizeOnly&&capital(s))
  assert.ok(g.ports.every(p=>dist(s,p)>p.r+s.length*.5+70))
  assert.ok(ledger.includes(s.name)&&shipPlate(s.kind).includes('admiral'))
  assert.ok(!yard.includes(s.name))
  assert.equal(charterQuote(g,p,[2,s.kind]),undefined)
  purchase(g,p,'launch',s.kind)
  assert.equal(p.yard.length,0)
  assert.equal(g.gold,1e6)
  assert.ok(mastLocations(s).length>=2)
  const guns=deckGuns(s)
  assert.equal(guns.length,entry.battery+entry.swivels)
  for(const mount of guns)assert.ok(Number.isFinite(gunLine(s,mount).muzzle.length()))
  for(const side of [-1,1]){
   assert.equal(gunsOnSide(s,side).length,s.guns/2)
   for(const v of gunsOnSide(s,side))assert.ok(openGunport(s,v.z,v.portY))
  }
 }
 assert.equal(deckGuns(ships[5]).filter(v=>v.type==='mortar').length,6)
 assert.equal(deckGuns(ships[9]).filter(v=>v.type==='fire').length,8)
})

test('A truce prevents pursuit. A captured flagship and an admiral lost at sea stay resolved on reload',()=>{
 let g=newGame()
 const [s,r]=roster(g),f=flagship(g)
 g.war=[]
 assert.match(challenge(g,s.kind),/peace/)
 assert.equal(g.course,null)
 g.war=[s.faction]
 assert.match(challenge(g,s.kind),/Approaching/)
 assert.equal(g.target,s.id)
 assert.equal(g.course.hunt,s.id)
 g.link=s.id
 const fight={host:s,opponent:s,flag:f,landed:true,released:true,hero:{host:s},members:[],result:'win'}
 assert.ok(awardPrize(g,fight))
 g.link=null
 g.ships=g.ships.filter(v=>v!==r)
 g=reload(reload(g))
 assert.equal(g.target,null)
 assert.equal(g.course,null)
 assert.equal(roster(g).length,11)
 assert.match(challenge(g,s.kind),/Already in your fleet/)
 assert.match(challenge(g,r.kind),/Lost at sea/)
 const prize=g.ships.find(v=>v.id===s.id)
 assert.ok(prize.prize&&!prize.faction&&prize.major&&!prize.lair&&prize.guard==null)
 assert.match(patrolPanel(g),/1 \/ 12 taken/)
})

test('Existing saves receive the patrols once, without duplicating holdings or adding enemy garrisons to owned ports',()=>{
 let g=newGame()
 const all=roster(g)
 g.ships=g.ships.filter(s=>!s.major||s===all[1])
 delete g.admiralsDeployed
 const p=g.ports[all[0].guard]
 Object.assign(p,{owned:true,faction:0})
 g=reload(reload(g))
 assert.equal(roster(g).length,12)
 assert.equal(roster(g).find(s=>s.kind===all[1].kind).id,all[1].id)
 assert.equal(roster(g).find(s=>s.kind===all[0].kind).guard,undefined)
 assert.ok(g.ports[p.id].owned)
})

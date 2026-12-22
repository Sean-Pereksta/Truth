import test from 'node:test'
import assert from 'node:assert/strict'
import {flagship,newGame,orders,ammo} from './voyage.js'
import {gunManned,gunsOnSide,killGunner} from './stations.js'
import {renderOrders} from './orders.js'
import {muster,standDown} from './boarding.js'
import {boardingHands,boardingAssault} from './brawl.js'

test('Orders counts silent guns from the firing stations and identifies their deck and side',()=>{
 const g=newGame(),s=flagship(g)
 assert.ok(killGunner(s,gunsOnSide(s,-1)[0],g.t))
 const html=renderOrders(g,s,null,'decks')
 assert.match(html,/Port silent<\/em> · 1 from bow/)
 assert.doesNotMatch(html,/Starboard silent/)
 for(const order of orders){
  s.order=order
  const summary=renderOrders(g,s)
  for(const side of [-1,1]){
   const all=gunsOnSide(s,side),staffed=all.filter(v=>gunManned(s,v))
   assert.ok(summary.includes((side===1?'Starboard':'Port')+'<b>'+staffed.length+' / '+all.length+' guns'))
  }
 }
})

test('Boarding readiness predicts the party when grappling and switches to live muster progress',()=>{
 const g=newGame(),s=flagship(g)
 s.assault=6
 const summary=renderOrders(g,s)
 s.order='Board'
 const party=muster(s,g.ships[1],1)
 const count=boardingHands(s)+6
 assert.equal(party.allies,count)
 assert.ok(summary.includes(party.allies+' ready to board'))
 assert.ok(renderOrders(g,s,party).includes('0 / '+count+' at rail'))
 party.members.find(u=>!u.foe).readyToJump=true
 assert.ok(renderOrders(g,s,party).includes('1 / '+count+' at rail'))
 standDown(party)
 s.assault=36
 const full=renderOrders(g,s)
 assert.ok(full.includes((boardingHands(s)+boardingAssault(s))+' ready to board'))
 assert.match(full,/20 assault in reserve/)
 s.crew=4
 assert.match(renderOrders(g,s),/Need 5 crew/)
})

test('Orders keeps advanced controls within reach and hides musket orders until recruitment',()=>{
 const g=newGame(),s=flagship(g)
 const summary=renderOrders(g,s)
 assert.doesNotMatch(summary,/data-do="marks:|data-do="ammo:|data-do="deck:/)
 assert.match(summary,/data-do="detail:decks"/)
 assert.match(summary,/data-do="detail:loads"/)
 s.musketeers=1
 const loads=renderOrders(g,s,null,'loads')
 for(const key of ['Deck','Ports','Hold'])assert.ok(loads.includes('data-do="marks:'+key+'"'))
 for(const i of ammo.keys())assert.equal(loads.includes('data-do="ammo:'+i+'"'),[0,1,2].includes(i))
})

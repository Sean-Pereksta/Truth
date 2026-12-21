import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,flagship,spawn,pier,fleet} from './voyage.js'
import {launchSeats,lowerBoat} from './launch.js'
import {harbor,purchase,tickYards} from './harbor.js'

function alongside(){
  const g=newGame(),p=g.ports[0],s=flagship(g)
  Object.assign(s,{x:p.x,z:p.z+p.r+29+s.beam*.5,a:-Math.PI/2})
  g.dock=p.id
  return {g,p,s}
}

test('A lost lifeboat can be replaced once at a friendly yard without repairing the hull',()=>{
  let {g,p,s}=alongside()
  const h={host:s,hp:100,x:0,z:0}
  assert.equal(lowerBoat(g,h),'')
  s.hp-=35
  g=JSON.parse(JSON.stringify(g));p=g.ports[g.dock];s=flagship(g)
  assert.equal(launchSeats(s).length,1)
  assert.match(harbor(g,p,'Shipyard'),/Replace 1 &middot; 40 g/)
  g.gold=39
  assert.match(purchase(g,p,'boats',s.id),/Not enough/)
  assert.equal(launchSeats(s).length,1)
  g.gold=100
  purchase(g,p,'boats',s.id)
  assert.equal(launchSeats(s).length,2)
  assert.equal(s.hp,s.max-35)
  assert.equal(s.boatDrop,undefined)
  purchase(g,p,'boats',s.id)
  assert.equal(g.gold,60)
  assert.match(harbor(g,p,'Shipyard'),/Fully stocked/)
})

test('Only a docked captain can stock active nearby friendly ships, at 40 gold per empty davit',()=>{
  const {g,p,s}=alongside(),pos=pier(p)
  const escort=spawn(g,10,pos.x+90,pos.z),foe=spawn(g,10,pos.x-90,pos.z,3)
  escort.emptyDavits=foe.emptyDavits=3
  const buy=()=>purchase(g,p,'boats',escort.id)
  const funds=g.gold
  g.dock=null;buy()
  g.dock=p.id;s.x+=500;buy();s.x-=500
  g.link=foe.id;buy();g.link=null
  escort.x+=500;buy();escort.x-=500
  escort.sinking=1;buy();escort.sinking=0
  escort.moored=new Set([foe.id]);buy();delete escort.moored
  purchase(g,p,'boats',foe.id)
  purchase(g,g.ports[1],'boats',escort.id)
  assert.equal(g.gold,funds)
  assert.equal(launchSeats(escort).length,0)
  assert.equal(launchSeats(foe).length,0)
  assert.match(harbor(g,p,'Shipyard'),/Replace 2 &middot; 80 g/)
  buy()
  assert.equal(g.gold,funds-80)
  assert.equal(launchSeats(escort).length,2)
})

test('New builds have all the lifeboats their hull can carry without an additional charge',()=>{
  const {g,p}=alongside()
  g.gold=50000
  for(const [kind,count] of [[0,0],[5,1],[10,2]]){
    purchase(g,p,'launch',kind)
    const funds=g.gold
    tickYards(g,500)
    const ship=fleet(g).at(-1)
    assert.equal(ship.kind,kind)
    assert.equal(launchSeats(ship).length,count)
    purchase(g,p,'boats',ship.id)
    assert.equal(g.gold,funds)
  }
})

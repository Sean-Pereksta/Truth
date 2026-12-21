import test from 'node:test'
import assert from 'node:assert/strict'
import {flagship,newGame} from './voyage.js'
import {simulate} from './admiralty.js'
import {begin,musketHit} from './brawl.js'
import {awardPrize} from './boarding.js'
import {bountyPanel,bountyAction,bountyTick,bountyOfficer} from './bounties.js'
import {catalog,initArmory} from './armory.js'

function start(){
 const g=newGame()
 initArmory(g)
 g.dock=0;g.t=30
 const s=g.ships.find(ship=>ship.name==='Red Jack')
 assert.ok(bountyPanel(g,g.ports[0]).includes('data-do="bounty:accept:'+s.id+'"'))
 bountyAction(g,'accept',s.id)
 assert.equal(g.target,s.id)
 assert.equal(g.course.bounty,s.id)
 return {g,s}
}
test('accept only a posted hostile hunt in a friendly tavern',()=>{
 const g=newGame(),boss=g.ships.find(s=>s.kind===19)
 bountyAction(g,'accept',boss.id)
 assert.ok(!g.bounty)
 g.dock=0
 bountyAction(g,'accept',g.flag)
 assert.ok(!g.bounty)
 const board=bountyPanel(g,g.ports[0])
 assert.match(board,/Jack Redway/)
 assert.match(board,/Admiral Vale/)
 bountyAction(g,'accept',boss.id)
 assert.equal(g.bounty.id,boss.id)
 assert.equal(catalog[g.bounty.weapon].rarity,4)
 bountyAction(g,'accept',2)
 assert.equal(g.bounty.id,boss.id)
 bountyAction(g,'abandon',boss.id)
 assert.ok(!g.bounty&&!g.course&&!g.target)
})
test('hunt follows the real hull, respects new courses and stops short of a ram',()=>{
 const {g,s}=start()
 g.dock=null;s.x=320
 bountyTick(g)
 assert.equal(g.course.x,320)
 const course=g.course={x:0,z:110,name:'Other waypoint'}
 bountyTick(g)
 assert.equal(g.course,course)
 assert.ok(bountyPanel(g,null).includes('bounty:track:'+s.id))
 bountyAction(g,'track',s.id)
 s.x=0;s.z=-90
 bountyTick(g)
 assert.equal(g.course,null)
 assert.equal(g.target,s.id)
 assert.equal(flagship(g).sail,0)
})
test('a credited simulated sinking earns its posted weapon and gold only once after resume',()=>{
 const session=start(),g=JSON.parse(JSON.stringify(session.g))
 const s=g.ships.find(v=>v.id===g.bounty.id),b=g.bounty
 g.dock=null;g.emit=()=>{};s.lastHit=g.t;s.hp=0
 simulate(g,.025,()=>{},{play(){}})
 assert.ok(s.sinking)
 assert.equal(g.kills,1)
 const gold=g.gold,n=g.armory.items.length
 bountyTick(g)
 assert.equal(g.gold,gold+b.coins)
 assert.equal(g.armory.items.length,n+1)
 assert.equal(g.armory.items.at(-1).id,b.weapon)
 assert.ok(g.lastBounty.includes(catalog[b.weapon].name))
 g.bounty=b
 bountyTick(g)
 assert.equal(g.gold,gold+b.coins)
 assert.equal(g.armory.items.length,n+1)
})
test('diplomacy, pre-contract hits, uncredited sinkings and disappeared targets pay nothing',()=>{
 for(const condition of ['peace','old','other','gone','converted']){
  const {g,s}=start()
  const gold=g.gold,n=g.armory.items.length
  if(condition==='peace')g.war=[]
  if(condition==='old'){s.sinking=.01;s.lastHit=g.bounty.accepted-1}
  if(condition==='other')s.sinking=.01
  if(condition==='gone')g.ships=g.ships.filter(v=>v!==s)
  if(condition==='converted')s.faction=0
  bountyTick(g)
  assert.ok(!g.bounty&&!g.course)
  assert.equal(g.gold,gold);assert.equal(g.armory.items.length,n)
 }
})
test('one officer drop per crew and a separate payment for a real prize',()=>{
 const {g,s}=start(),flag=flagship(g),hero={host:s,hp:100,x:0,y:s.deck,z:0}
 g.dock=null;g.link=s.id
 const f=begin(s,flag,hero),officer=f.units.find(u=>u.foe&&u.officer)
 const b=g.bounty,n=g.armory.items.length
 assert.ok(officer)
 assert.equal(bountyOfficer(g,officer),'')
 musketHit(f,hero,officer,500,(kind,u)=>{if(kind==='blood')assert.match(bountyOfficer(g,u),/officer/)})
 assert.equal(g.armory.items.length,n+1)
 assert.equal(bountyOfficer(g,officer),'')
 assert.equal(bountyOfficer(g,{...officer,foe:false}),'')
 bountyTick(g)
 assert.equal(g.bounty,b)
 for(const u of f.units)if(u.foe&&u.hp>0)musketHit(f,hero,u,500)
 assert.equal(f.foes,0)
 Object.assign(f,{members:f.units,landed:true,released:true,result:'win'})
 assert.equal(awardPrize(g,f),true)
 const gold=g.gold
 bountyTick(g)
 assert.equal(g.gold,gold+b.coins)
 assert.equal(g.armory.items.length,n+2)
 assert.equal(g.armory.items.at(-1).id,b.weapon)
 assert.ok(!g.bounty)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from '../stonefall/three.module.js'
import {capacity,classes,flagship,newGame,spawn} from './voyage.js'
import {harbor,purchase} from './harbor.js'
import {assaultLimit} from './stations.js'
import {assaultBoat,climbTime,cutSpeed,defensePower} from './defenses.js'
import {renderReserve,reserveHands,nextQuarters} from './reserve.js'
import {dutyCounts} from './duties.js'
import {marksProfile} from './volunteers.js'
import {specialties} from './soldiers.js'
import {muster,releaseParty,advanceParty,standDown} from './boarding.js'
import {fightTick,musketHit} from './brawl.js'

test('Quarters add real berths, use cargo room, and survive a save without overwriting named hires',()=>{
 const g=newGame(),s=flagship(g),p=g.ports[0],group=new Group()
 const base=assaultLimit(s),hold=capacity(s)
 g.gold=20000
 group.userData.detail=2
 s.assault=1;s.squads={assault:['shield']}
 renderReserve(group,s)
 assert.match(harbor(g,p,'Refit'),/Basic quarters/)
 g.cargo[0]=hold
 assert.match(purchase(g,p,'quarters',1),/Unload/)
 assert.equal(g.gold,20000)
 g.cargo.fill(0)
 purchase(g,p,'quarters',1)
 purchase(g,p,'quarters',1)
 assert.equal(g.gold,19200)
 assert.equal(assaultLimit(s),base+8)
 assert.equal(capacity(s),hold-4)
 for(let i=0;i<8;i++)purchase(g,p,'marines',s.id)
 assert.equal(s.assault,base+8)
 assert.equal(s.squads.assault[0],'shield')
 renderReserve(group,s)
 assert.equal(group.children[0].children.reduce((n,b)=>n+b.count,0),s.crew+s.assault)
 assert.equal(assaultLimit(flagship(JSON.parse(JSON.stringify(g)))),base+8)
})

test('Every purchasable barracks tier has enough physical stations for a full crew',()=>{
 const g={serial:0,ships:[]}
 for(const [i,c] of classes.entries()){
  const s=spawn(g,i,0,0)
  while(nextQuarters(s))s.barracks=(s.barracks||0)+1
  s.assault=assaultLimit(s)
  assert.equal(reserveHands(s).length,s.crew+s.assault,c.name)
 }
})

test('Defense gear slows climbs, improves cutting, and trades working hands for protection',()=>{
 const g=newGame(),s=flagship(g),p=g.ports[0]
 const free=dutyCounts(s).free,base=defensePower(s)
 g.gold=20000
 for(let i=0;i<6;i++)purchase(g,p,'fitting',i)
 s.defense='all'
 assert.ok(defensePower(s)>base)
 assert.ok(dutyCounts(s).free<free)
 assert.equal(climbTime(s),1.6)
 assert.equal(cutSpeed(s),1.5)
 s.defense='balanced'
 assert.equal(dutyCounts(s).free,free)
 purchase(g,p,'raidBoat',2)
 const paid=g.gold
 assert.equal(assaultBoat(s).seats,12)
 purchase(g,p,'raidBoat',0)
 assert.equal(assaultBoat(s).seats,6)
 purchase(g,p,'raidBoat',2)
 assert.equal(g.gold,paid)
})

test('Gunship bonuses are per ship and preserve the individual weapon',()=>{
 const u={grade:1,role:specialties.find(r=>r.id==='elite')}
 const base=marksProfile({},u)
 for(const i of [29,30,31]){
  const ship=classes[i],profile=marksProfile(ship,u)
  assert.equal(profile.range,166*(1+ship.rangeBonus))
  assert.ok(profile.ports>base.ports&&profile.spread<base.spread)
 }
 assert.deepEqual(marksProfile({},u),base)
})

test('A solo raid cannot rush the fortress zones or win between defending watches',()=>{
 const g=newGame(),flag=flagship(g),b=spawn(g,34,0,0,3)
 const f=muster(flag,b,1,false,true)
 releaseParty(f);f.landed=true
 for(const z of f.zones)z.progress=1
 assert.ok(f.guardReserve.length>200)
 assert.ok(f.members.length<=74)
 for(const u of f.members)musketHit(f,f.hero,u,1000)
 assert.equal(f.foes,0)
 assert.equal(fightTick(f,0),'')
 const reserve=f.guardReserve.length
 advanceParty(f,.05)
 assert.ok(f.foes>0&&f.guardReserve.length<reserve)
 assert.ok(f.members.some(u=>u.hp&&u.level&&u.entering&&b.detached.has(u.station.id)))
 standDown(f)
 assert.ok(!b.detached)
})

test('Fortify brings up extra real reserves during an enemy boarding',()=>{
 const g=newGame(),s=flagship(g),b=spawn(g,24,0,0,3)
 s.assault=38;s.barracks=1;s.defense='fortify'
 const f=muster(s,b,1,true),initial=f.allies
 releaseParty(f)
 advanceParty(f,.04)
 assert.equal(f.allies,initial+6)
 assert.equal(s.assault,38)
 standDown(f)
 assert.equal(s.assault,38)
})

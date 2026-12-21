import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from '../stonefall/three.module.js'
import {flagship,newGame,spawn,pier} from './voyage.js'
import {purchase,harbor} from './harbor.js'
import {specialties,roleAt,transferSoldier,orderSoldiers,decorateSoldier} from './soldiers.js'
import {deckCrew,watchTargets,dropWatch,makePirate,pose,muzzle,firingLine} from './crew.js'
import {musketLimit,assaultLimit} from './stations.js'
import {clearLine} from './traversal.js'
import {begin,fightTick,musketHit} from './brawl.js'
import {muster,standDown} from './boarding.js'
import {marksmanSkill} from './volunteers.js'
import {firearms} from './firearms.js'

const hire=(g,id)=>purchase(g,g.ports[0],'specialist',specialties.findIndex(r=>r.id===id))

test('Tavern specialties respect money, nearby assignments, and berth limits',()=>{
 const g=newGame(),s=flagship(g),p=g.ports[0],at=pier(p)
 const escort=spawn(g,0,at.x+25,at.z)
 assert.match(harbor(g,p,'Tavern'),/Sharpshooter/)
 purchase(g,p,'recruitShip',escort.id)
 purchase(g,p,'recruitTab',1)
 assert.match(harbor(g,p,'Tavern'),/Pikeman/)
 const gold=g.gold
 hire(g,'pike');hire(g,'axe')
 assert.equal(escort.assault,2)
 assert.equal(g.gold,gold-85-108)
 assert.equal(s.assault,0)
 assert.deepEqual(escort.squads.assault,['pike','axe'])
 for(let i=2;i<assaultLimit(escort);i++)hire(g,'guard')
 assert.equal(escort.assault,12)
 assert.match(hire(g,'guard'),/full/)
 g.gold=1
 assert.match(hire(g,'naval'),/gold/)
 escort.x+=600
 assert.match(hire(g,'militia'),/pier/)
 assert.equal(escort.musketeers,0)
})

test('Frigates and ships of the line muster separate, unobstructed stations across both rails',()=>{
 const g=newGame()
 for(const [kind,min] of [[10,20],[11,30],[16,40],[19,50]]){
  const s=spawn(g,kind,0,0)
  s.musketeers=musketLimit(s)
  assert.ok(s.musketeers>=min)
  const line=firingLine(s)
  assert.equal(line.length,s.musketeers)
  assert.equal(line,firingLine(spawn(g,kind,0,0)))
  for(const [i,p] of line.entries()){
   assert.ok(clearLine(s,0,p,{x:-p.x,z:p.z}))
   for(const q of line.slice(0,i))assert.ok(Math.abs(p.z-q.z)>=.9)
  }
  const group=new Group()
  s.watchSide=-1
  deckCrew(group,s,0,.02,2)
  assert.equal(watchTargets(s).filter(u=>u.specialist&&u.musket&&u.x<0).length,s.musketeers)
 }
})

test('A full firing watch can be hired in lots without losing named recruits or overspending',()=>{
 const g=newGame(),s=flagship(g),p=g.ports[0]
 const crew=s.crew,id=specialties.findIndex(r=>r.id==='marine')
 g.gold=4*specialties[id].cost-1
 purchase(g,p,'squad',id)
 assert.equal(s.musketeers,0)
 g.gold=4*specialties[id].cost+70*(musketLimit(s)-4)
 purchase(g,p,'squad',id)
 assert.equal(s.musketeers,4)
 const quote=harbor(g,p,'Tavern').match(/harbor:fillWatch:([0-9]+)/)
 assert.equal(+quote[1],musketLimit(s)-4)
 purchase(g,p,'fillWatch',+quote[1])
 assert.equal(s.musketeers,musketLimit(s))
 assert.equal(g.gold,0)
 assert.equal(s.crew,crew)
 assert.deepEqual(s.squads.musketeers.slice(0,4),['marine','marine','marine','marine'])
})

test('Buy assault squads, fill the remaining berths, reload the voyage and transfer beyond six',()=>{
 const g=newGame(),p=g.ports[0],s=flagship(g)
 const id=specialties.findIndex(r=>r.id==='pike'),crew=s.crew
 assert.equal(assaultLimit(s),36)
 assert.match(harbor(g,p,'Shipyard'),/Berths for 40 raiders and 31 musketeers/)
 purchase(g,p,'recruitTab',1)
 assert.ok(harbor(g,p,'Tavern').includes('harbor:squad:'+id))
 g.gold=specialties[id].cost*4-1
 purchase(g,p,'squad',id)
 assert.equal(s.assault,0)
 g.gold=specialties[id].cost*4+32*55
 purchase(g,p,'squad',id)
 assert.equal(s.assault,4)
 const quote=harbor(g,p,'Tavern').match(/harbor:fillAssault:([0-9]+)/)
 assert.equal(+quote[1],32)
 g.gold--
 assert.match(purchase(g,p,'fillAssault',32),/quote/)
 assert.equal(s.assault,4)
 g.gold++
 purchase(g,p,'fillAssault',32)
 assert.equal(s.crew,crew)
 assert.equal(g.gold,0)
 assert.equal(s.assault,36)
 assert.equal(s.squads.assault.length,36)
 assert.deepEqual(s.squads.assault.slice(0,4),Array(4).fill('pike'))
 const old=JSON.parse(JSON.stringify(s))
 delete old.assaultBerths
 assert.equal(assaultLimit(old),36)
 const cutter=spawn(g,0,0,0)
 for(let i=0;i<12;i++)assert.ok(transferSoldier(old,cutter,'assault'))
 assert.ok(!transferSoldier(old,cutter,'assault'))
 assert.deepEqual(cutter.squads.assault.slice(0,4),Array(4).fill('pike'))
 assert.equal(old.assault,24)
})

test('A dead guard vacates their own berth. Transfer preserves rank and equipment through save/load',()=>{
 const g=newGame(),s=flagship(g),b=g.ships[1]
 hire(g,'duelist');hire(g,'guard');hire(g,'officer')
 const fight=begin(b,s,{x:2,z:2})
 const guard=fight.units.find(u=>!u.foe&&u.role?.id==='guard')
 assert.equal(guard.armored,true)
 musketHit(fight,fight.units.find(u=>u.foe),guard,240)
 assert.deepEqual(s.squads.assault,['duelist','officer'])
 s.training.assault[1]=3
 const other=spawn(g,0,0,0)
 assert.equal(transferSoldier(s,other,'assault',1),true)
 assert.equal(transferSoldier(s,other,'assault',1),false)
 assert.equal(s.assault,1)
 assert.equal(other.assault,1)
 assert.equal(other.training.assault[0],3)
 assert.equal(roleAt(JSON.parse(JSON.stringify(other)),'assault',0).id,'officer')
})

test('Hired riflemen occupy intact nests and take shelter. A damaged nest sends its rifleman down',()=>{
 const g=newGame(),s=flagship(g),group=new Group()
 hire(g,'naval');hire(g,'elite');hire(g,'scout')
 function render(t,budget=Infinity){
  deckCrew(group,s,t,.1,2,budget)
  return watchTargets(s).filter(u=>u.specialist)
 }
 const team=render(0)
 assert.ok(team[1].y>s.deck+4)
 assert.ok(team[1].role.range>marksmanSkill(3).range)
 assert.ok(team[2].role.load<team[0].role.load)
 s.parts={fore:1,main:1,rear:1}
 orderSoldiers(s,'cover')
 assert.ok(render(.2).every(u=>u.y===s.deck&&!u.musket))
 orderSoldiers(s,'free')
 const line=render(.4)
 assert.ok(dropWatch(s,line[1]))
 assert.deepEqual(s.squads.musketeers,['naval','scout'])
 render(.6,3)
 assert.equal(watchTargets(s).length,3)
})

test('Board Enemy commits the assigned musket line. Other orders leave them on the flagship',()=>{
 const g=newGame(),s=flagship(g),b=g.ships[1]
 hire(g,'royal');hire(g,'blunder')
 s.order='Board'
 const first=muster(s,b,1),allies=first.allies
 assert.ok(!first.members.some(u=>!u.foe&&u.specialist))
 standDown(first)
 orderSoldiers(s,'board')
 const second=muster(s,b,1)
 assert.equal(second.allies,allies+2)
 assert.deepEqual(second.members.filter(u=>!u.foe&&u.specialist).map(u=>u.role.id),['royal','blunder'])
 assert.equal(s.detachedMarks,true)
 standDown(second)
 assert.equal(s.detachedMarks,undefined)
})

function duel(id,d){
 const g=newGame(),s=flagship(g),b=spawn(g,14,0,0,3)
 hire(g,id)
 const f=begin(b,s,{x:-4,z:-5,hp:100})
 const v=f.units.find(m=>m.foe&&!m.marksman),u=f.units.find(m=>!m.foe&&m.marksman)
 const specialist=specialties.find(r=>r.id===id)
 decorateSoldier(u,s,specialist.roster,0)
 Object.assign(u,{x:3,z:6,marksman:!!specialist.range,musket:!!specialist.range,next:0})
 Object.assign(v,{x:3,z:6-d,stun:100})
 f.units=[u,v];f.foes=f.allies=f.starting=1
 let count=0
 function advance(n){
  for(let i=0;i<n;i++)fightTick(f,.025,kind=>{if(kind==='musket')count++})
  return count
 }
 return {f,s,u,v,advance}
}

test('A pike actually strikes outside sword range. It cannot hit across decks',()=>{
 for(const [id,level,hit] of [['pike',0,true],['pike',1,false],['swordsman',0,false]]){
  const {s,u,v,advance}=duel(id,2.36)
  orderSoldiers(s,'stay')
  v.level=level
  advance(22)
  assert.equal(v.hp<v.max,hit,id)
  assert.equal(u.z,6)
 }
})

test('Officers are prioritized, hold fire stops shots, and carbine scouts reload before heavy guns',()=>{
 const {s,f,u,v,advance}=duel('scout',11)
 const officer={...v,officer:true,z:v.z-3,x:3.9}
 f.units.push(officer)
 orderSoldiers(s,'officers');advance(4)
 assert.equal(u.target,officer)
 orderSoldiers(s,'hold')
 assert.equal(advance(85),0)
 assert.equal(s.deckOrder,'Hold')
 orderSoldiers(s,'free')
 assert.ok(advance(200)>=2)
 const heavy=duel('heavy',11)
 assert.equal(heavy.advance(200),1)
})

test('Lookouts dodge an incoming cannonball without giving a permanent speed bonus',()=>{
 const {u,f,advance}=duel('naval',11)
 const host=f.host
 f.hero.voyage={balls:[{x:host.x+3,y:host.deck+1.2,z:host.z-14,vx:0,vy:1,vz:60,life:1,gravity:9.81}]}
 advance(7)
 assert.ok(Math.abs(u.x-3)>.75)
 assert.ok(u.evadeAgain>f.t)
 advance(10)
 assert.equal(u.evading,0)
})

test('Gunner orders put part of the musket line on loading duty and keep the other shooters active',()=>{
 const g=newGame(),s=flagship(g),group=new Group()
 hire(g,'pirate');hire(g,'marine');hire(g,'heavy');hire(g,'elite')
 const advance=(t)=>deckCrew(group,s,t,.05,2)
 const shooters=()=>watchTargets(s).filter(u=>u.specialist&&u.musket)
 advance(0)
 assert.equal(shooters().length,4)
 orderSoldiers(s,'guns')
 advance(.05)
 assert.equal(shooters().length,2)
 orderSoldiers(s,'free')
 for(let i=2;i<480;i++)advance(.05*i)
 assert.equal(shooters().length,4)
})

test('Every specialty has valid skinned geometry and finite hand, recoil, swim and climb poses',()=>{
 for(const role of specialties){
  const m=makePirate(0xb52116,false,2,false,!!role.range,1,role)
  for(const action of ['aim','reload','fire','swim','climb','slash']){
   pose(m,1,.7,action,.42,-.1,{role})
   m.updateMatrixWorld()
   assert.ok(m.children[0].skeleton.bones.every(b=>b.matrixWorld.elements.every(Number.isFinite)))
   assert.ok(muzzle(m,new Vector3()).toArray().every(Number.isFinite))
  }
 }
})

test('A blunderbuss fires a physical spread at close range and holds the shot at 55 m',()=>{
 for(const distance of [17,55]){
  const g=newGame(),s=flagship(g),b=spawn(g,10,distance,0,3)
  Object.assign(g,{ships:[s,b],engaged:true,t:10})
  hire(g,'blunder')
  s.watchSide=1;b.watchSide=-1;b.musketOrder='Hold'
  const scene=new Group()
  for(const vessel of g.ships){
   vessel.view=new Group()
   vessel.view.position.x=vessel.x
   scene.add(vessel.view)
  }
  const quiet=()=>{},arms=firearms(g,{}, {},quiet,quiet,quiet)
  let volley=0
  for(let i=0;i<120;i++){
   for(const vessel of g.ships)deckCrew(vessel.view,vessel,g.t,.015,2)
   scene.updateMatrixWorld()
   arms.prepare(null,null);arms.update(.015);g.t+=.015
   volley=Math.max(volley,g.rounds.filter(b=>b.shooter.role?.id==='blunder').length)
  }
  assert.equal(volley,distance===17?7:0)
 }
})

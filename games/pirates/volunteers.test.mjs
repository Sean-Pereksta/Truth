import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,flagship,spawn,hostile} from './voyage.js'
import {harbor,purchase} from './harbor.js'
import {renderOrders} from './orders.js'
import {assaultLimit} from './stations.js'
import {begin,musketHit,fightTick} from './brawl.js'
import {volunteerOffer,veteranSummary,gradeAt} from './volunteers.js'
const tavern=(g,p)=>harbor(g,p,'Tavern')
const recruit=(g,p)=>purchase(g,p,'volunteer')

test('Free tavern volunteers update Orders, deplete locally and return after ten minutes',()=>{
 const g=newGame(),s=flagship(g)
 g.gold=0
 for(const [p,role] of [[g.ports[0],'assault'],[g.ports[1],'musketeers']]){
  g.dock=p.id
  const offer=volunteerOffer(g,p)
  assert.equal(offer.role,role)
  assert.ok(tavern(g,p).includes(offer.title+' · Level 2'))
  assert.ok(tavern(g,p).includes(offer.benefit))
  assert.match(tavern(g,p),/2 available · Free/)
  recruit(g,p)
  assert.match(tavern(g,p),/1 available · Free/)
  recruit(g,p)
  recruit(g,p)
  assert.equal(s[role],2)
  assert.equal(g.gold,0)
  assert.match(tavern(g,p),/harbor:volunteer:0" disabled/)
  assert.match(tavern(g,p),/More in 10:00 at sea/)
  const summary=veteranSummary(s,role)
  assert.ok(summary&&renderOrders(g,s).includes(summary))
  if(role==='musketeers')assert.match(summary,/128 m/)
 }
 const save=JSON.parse(JSON.stringify(g))
 assert.equal(volunteerOffer(save,save.ports[0]).available,0)
 assert.equal(gradeAt(flagship(save),'musketeers',1),2)
 save.t+=600
 assert.match(tavern(save,save.ports[1]),/2 available · Free/)
})

test('A full cutter can only replace a weaker specialist',()=>{
 const g=newGame(),p=g.ports[0],bay=g.ports[3],s=spawn(g,0,0,0)
 g.flag=s.id;g.dock=p.id
 const cash=g.gold
 const limit=assaultLimit(s)
 purchase(g,p,'fillAssault',limit);purchase(g,p,'musketeer',1)
 assert.match(tavern(g,p),/Replace Lv 1/)
 for(let i=0;i<limit;i+=2){recruit(g,p);recruit(g,p);g.t+=600}
 assert.match(tavern(g,p),/harbor:volunteer:0" disabled[^>]*>Berths full/)
 recruit(g,p)
 assert.equal(volunteerOffer(g,p).available,2)
 g.dock=bay.id
 assert.match(tavern(g,bay),/Replace Lv 2/)
 recruit(g,bay)
 assert.equal(s.assault,limit)
 assert.equal(cash-g.gold,55*limit+70)
 assert.match(veteranSummary(s,'assault'),/elite/i)
 g.flag=g.ships[0].id
 assert.equal(veteranSummary(flagship(g),'assault'),'')
})

test('Taverns point to friendly ports with the other specialty, even from a port without volunteers',()=>{
 const g=newGame()
 for(const p of [g.ports[0],g.ports[4]]){
  g.dock=p.id
  const role=volunteerOffer(g,p)?.role
  const html=tavern(g,p),to=g.ports[+html.match(/crewRoute:([0-9]+)/)[1]]
  assert.ok(!hostile(g,to)&&html.includes(to.name))
  assert.notEqual(volunteerOffer(g,to).role,role)
  if(!role)assert.doesNotMatch(html,/harbor:volunteer:/)
 }
 const s=flagship(g)
 recruit(g,g.ports[6])
 assert.equal(s.musketeers,0)
})

test('Veteran and elite boarding fighters use stronger cuts, stay with their berth and can be lost',()=>{
 const g=newGame(),s=flagship(g),b=g.ships[1]
 purchase(g,g.ports[0],'assault',1)
 recruit(g,g.ports[0]);recruit(g,g.ports[3])
 const start=()=>begin(b,s,{x:0,z:6,y:b.deck,a:0})
 const f=start(),team=f.units.filter(u=>!u.foe&&u.assault),target=f.units.find(u=>u.foe)
 assert.deepEqual(team.map(u=>u.max),[94,112,132])
 for(let i=0;i<3;i++){
  const u=team[i]
  Object.assign(u,{x:1.3,z:2,next:0,turn:0,variant:1})
  Object.assign(target,{x:1.3,z:.6,stun:5})
  f.units=[u,target]
  fightTick(f,.03)
  assert.equal(u.attack.power,[17,21,25][i])
 }
 musketHit(f,target,team[2],108)
 assert.equal(team[2].hp,24)
 musketHit(f,target,team[1],180)
 assert.equal(s.assault,2)
 assert.deepEqual(start().units.filter(u=>!u.foe&&u.assault).map(u=>u.grade),[1,3])
})

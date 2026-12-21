import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,spawn,rival} from './voyage.js'
import {initDiplomacy,tickDiplomacy,diplomaticOrder,raidPlan,relations} from './diplomacy.js'

function advance(g,s,log=[]){
  initDiplomacy(g)
  g.t+=s
  tickDiplomacy(g,s,message=>log.push(message))
}
function expansion(){
  const g=newGame()
  for(let i=0;i<4;i++)Object.assign(g.ports[i],{owned:true,faction:0})
  return g
}

test('Peaceful opening, rising demands, single notification and refusal',()=>{
  const g=newGame(),log=[]
  advance(g,200,log)
  assert.equal(g.treaties.pending,null)
  for(let i=0;i<7;i++)spawn(g,10,200+i*50,0)
  advance(g,25,log)
  const {flag}=g.treaties.pending
  advance(g,20,log)
  assert.equal(log.length,1)
  assert.match(relations(g),/Answer within/)
  diplomaticOrder(g,'refuse',flag)
  assert.ok(g.war.includes(flag))
  assert.equal(g.treaties.pending,null)
  advance(g,600,log)
  assert.equal(g.treaties.pending,null)
})

test('Payment buys protection, persists over reload, and cannot be charged twice',()=>{
  let g=expansion()
  advance(g,50)
  const {flag,cost}=g.treaties.pending,initial=g.gold
  diplomaticOrder(g,'accept',flag)
  diplomaticOrder(g,'accept',flag)
  assert.equal(g.gold,initial-cost)
  g=JSON.parse(JSON.stringify(g))
  advance(g,180)
  assert.notEqual(g.treaties.pending?.flag,flag)
  assert.ok(!g.war.includes(flag))
  assert.ok(g.treaties.until[flag]>g.t)
})

test('Docking prevents surprise war, but ignoring the ultimatum at sea starts one',()=>{
  const g=expansion()
  advance(g,55)
  const {flag}=g.treaties.pending
  g.dock=0
  advance(g,100)
  assert.ok(!g.war.includes(flag))
  g.dock=null
  advance(g,16)
  assert.ok(g.war.includes(flag))
  assert.equal(g.treaties.pending,null)
  diplomaticOrder(g,'peace',flag)
  assert.ok(!g.war.includes(flag))
  assert.equal(g.treaties.until[flag],g.t+300)
})

test('Membership resolves a dispute and names an immediate rival',()=>{
  const g=expansion()
  advance(g,50)
  const {flag}=g.treaties.pending
  diplomaticOrder(g,'join',flag)
  assert.equal(g.league,flag)
  assert.ok(g.war.includes(rival[flag]))
  assert.equal(g.treaties.pending,null)
  assert.ok(!g.war.includes(flag))
  assert.equal(diplomaticOrder(g,'Follow',0),null)
  diplomaticOrder(g,'war',flag)
  assert.equal(g.league,0)
  assert.ok(g.war.includes(flag))
  assert.match(diplomaticOrder(g,'join',flag),/negotiate/)
  diplomaticOrder(g,'peace',5)
  assert.ok(g.war.includes(5))
})

test('Raid targets are owned, scale with power and require a hostile port',()=>{
  const g=expansion()
  assert.equal(raidPlan(newGame()),null)
  const r=raidPlan(g)
  assert.ok(g.war.includes(r.flag))
  assert.ok(r.port.owned)
  for(let i=0;i<80;i++)spawn(g,0,0,0)
  assert.equal(raidPlan(g).count,5)
  for(const p of g.ports)if(g.war.includes(p.faction))p.faction=0
  assert.equal(raidPlan(g),null)
})

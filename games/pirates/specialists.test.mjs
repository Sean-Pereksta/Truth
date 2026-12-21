import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,flagship,spawn,classes,dist} from './voyage.js'
import {clearLine} from './traversal.js'
import {harbor,purchase} from './harbor.js'
import {assaultLimit,musketLimit} from './stations.js'
import {begin,musketHit} from './brawl.js'

test('Captain buys a musket once, even after reloading and switching ships',()=>{
  const g=newGame(),p=g.ports[0]
  g.gold=159
  purchase(g,p,'musket')
  assert.ok(!g.hasMusket)
  assert.equal(g.gold,159)
  g.gold=400
  assert.match(harbor(g,p,'Tavern'),/harbor:musket:0"/)
  purchase(g,p,'musket')
  assert.equal(g.hasMusket,true)
  g.flag=spawn(g,0,0,0).id
  const save=JSON.parse(JSON.stringify(g))
  purchase(save,save.ports[0],'musket')
  assert.equal(save.gold,240)
  assert.match(harbor(save,save.ports[0],'Tavern'),/harbor:musket:0" disabled>Owned/)
})

test('Specialists have their own ship-specific berths, prices and hire limits',()=>{
  const g=newGame(),p=g.ports[0],s=flagship(g)
  delete s.assault
  delete s.musketeers
  const menu=harbor(g,p,'Tavern')
  assert.equal(s.crew,classes[s.kind].crew)
  for(const [action,field,price,limit] of [
    ['assault','assault',55,assaultLimit(s)],
    ['musketeer','musketeers',70,musketLimit(s)]
  ]){
    assert.ok(menu.includes('harbor:'+action+':4'))
    g.gold=price*4-1
    purchase(g,p,action,4)
    assert.equal(g.gold,price*4-1)
    g.gold=price*(limit+5)
    for(const n of [-1,0,1.5,3,5])purchase(g,p,action,n)
    purchase(g,p,action,4)
    assert.equal(s[field],4)
    for(let i=4;i<limit+1;i++)purchase(g,p,action,1)
    assert.equal(s[field],limit)
    assert.equal(g.gold,price*5)
  }
  assert.equal(s.crew,classes[s.kind].crew)
  assert.equal(g.reserve,0)
  g.flag=spawn(g,0,0,0).id
  const save=JSON.parse(JSON.stringify(g))
  assert.equal(flagship(save).assault??0,0)
  assert.equal(flagship(save).musketeers??0,0)
  assert.equal(save.ships[0].assault,assaultLimit(s))
  assert.equal(save.ships[0].musketeers,musketLimit(s))
})

test('Assault parties deploy on attacks, defense and landings with separate casualties',()=>{
  for(const mode of ['boarding','defense','landing']){
    const g=newGame(),s=flagship(g),other=g.ships[1],island=mode==='landing'
    const host=island?g.ports[2]:mode==='defense'?s:other
    const hero=()=>({x:0,z:island?host.r*.75:host.length*.25,y:host.deck||1,a:0,hp:100})
    const start=()=>begin(host,s,hero(),island,island?host:other)
    other.assault=0
    const base=start()
    purchase(g,g.ports[0],'assault',4)
    purchase(g,g.ports[0],'musketeer',4)
    other.assault=1
    const fight=start(),ally=fight.units.find(u=>u.assault&&!u.foe)
    const foe=fight.units.find(u=>u.foe&&(island||u.assault))
    const crew=s.crew,enemyCrew=other.crew
    assert.equal(fight.allies,base.allies+4)
    assert.equal(fight.foes,base.foes+(island?0:1))
    assert.ok(ally&&!ally.musket&&ally.hp>fight.units.find(u=>!u.foe&&!u.assault).hp)
    assert.equal(musketHit(fight,foe,ally,108),ally.max)
    assert.equal(musketHit(fight,foe,ally,108),0)
    assert.equal(fight.allies,base.allies+3)
    assert.equal(s.assault,3)
    assert.equal(s.musketeers,4)
    assert.equal(s.crew,crew)
    musketHit(fight,fight.hero,foe,150)
    assert.equal(other.assault,island?1:0)
    assert.equal(other.crew,enemyCrew)
    assert.equal(start().allies,base.allies+3)
  }
})

test('Full boarding parties on every hull start clear of the hatch and each other',()=>{
  const g=newGame(),s=spawn(g,18,0,0)
  s.order='Board'
  s.assault=assaultLimit(s)
  for(const [kind,k] of classes.entries()){
    const host=spawn(g,kind,0,0,3)
    host.assault=assaultLimit(host)
    const captain={x:0,y:host.deck,z:host.length*.235}
    const party=begin(host,s,captain)
    const everyone=[captain,...party.units]
    for(const u of everyone){
      assert.ok(clearLine(host,0,u,u),k.name)
      assert.ok(everyone.every(v=>v===u||dist(u,v)>.7),k.name)
    }
  }
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {actions,quickBattle} from './quick-battle.js'
import {newGame,commission,flagship,active,dist,hostile} from './voyage.js'
import {simulate} from './admiralty.js'
import {battleReports} from './battle-reports.js'

const none=()=>{}
for(const a of actions)test(a.label+' opens within cannon range, with one live force per side and no extra fleet',t=>{
 let seed=12431
 t.mock.method(Math,'random',()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296))
 const g=newGame(),f=flagship(g)
 commission(g);g.emit=none
 assert.equal(quickBattle(g,a.id),true)
 assert.equal(g.ships.length,1+a.ships)
 assert.equal(g.conflicts.length,1)
 assert.equal(g.conflicts[0].count,a.ships)
 assert.equal(g.course.conflict,g.conflicts[0].id)
 assert.equal(g.fast,false)
 const report=battleReports(g)
 assert.equal(report.length,1)
 assert.equal(report[0].port,a.island)
 assert.equal(report[0].size,a.ships)
 assert.ok(g.ports.every(p=>dist(f,p)>p.r+75))
 const gap=Math.min(...g.ships.filter(s=>hostile(g,s)&&active(s)).map(s=>dist(f,s)))
 assert.ok(gap>100&&gap<220)
 assert.ok(g.armory.items.some(w=>w.id==='osprey'))
 assert.equal(quickBattle(g,a.id),false)
 const initial=dist(f,report[0])
 let peak=0
 for(let i=0;i<126;i++){
  simulate(g,.033,none,{play:none})
  peak=Math.max(peak,g.balls?.length||0)
 }
 assert.ok(peak>0)
 assert.ok(dist(f,report[0])<initial-20)
 assert.equal(g.conflicts.length,1)
 assert.equal(g.chapter,0)
})
test('Practice cannot replace an underway game or split screen',()=>{
 const g=newGame()
 assert.equal(quickBattle(g,'unlisted'),false)
 g.t=19
 assert.equal(quickBattle(g,'siege'),false)
 g.t=0;g.captains=[{},{}]
 assert.equal(quickBattle(g,'grand'),false)
 assert.ok(g.ships.length>100&&!g.quickBattle)
})

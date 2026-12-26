import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,flagship,spawn} from './voyage.js'
import {attach,dispatch,recruit} from './campaign.js'
import {councilAction,councilPanel} from './council.js'
import {card} from './chart-cards.js'
import {roster,selection} from './flotillas.js'

function setup(){
 const g=newGame(),f=flagship(g)
 Object.assign(f,{x:13000,z:14000})
 Object.assign(g,{ships:[f],t:25,gold:5000,war:[3],emit:()=>{}})
 recruit(g,0);recruit(g,1)
 const [a,b]=g.council.captains
 const lead=spawn(g,11,f.x-120,f.z),second=spawn(g,9,f.x+120,f.z)
 attach(g,a,lead.id);attach(g,a,second.id)
 const enemy=spawn(g,2,f.x,f.z-520,3)
 councilAction(g,'officer',a.id)
 return {g,a,b,f,lead,second,enemy}
}

test('Quick orders belong to a whole captain, never a selected division or an empty command',()=>{
 const {g,a,b,lead}=setup()
 const rows=roster(g),row=rows.find(r=>r.captain===a)
 const text=card(g,[row])
 assert.match(text,/data-map="huntGold"[^>]*>Hunt for gold/)
 assert.match(text,/data-map="lootNearby"[^>]*>Loot nearby/)
 assert.match(text,/500 m of your flagship/)
 assert.match(text,/data-map="order:Follow"/)
 const partial=selection(rows,new Set([row.key]),new Set([lead.id]))
 assert.doesNotMatch(card(g,partial),/data-map="huntGold"/)
 assert.doesNotMatch(card(g,[rows.find(r=>r.captain===b)]),/data-map="huntGold"/)
 for(const tab of ['captains','missions']){
  councilAction(g,'tab',tab)
  assert.match(councilPanel(g),/data-do="council:huntGold:0"/)
  assert.match(councilPanel(g),/data-do="council:lootNearby:0"/)
 }
 dispatch(g,a,'Defend',0)
 assert.match(councilPanel(g),/Hunting replaces Defend/)
 assert.match(card(g,[row]),/Hunting replaces Defend/)
})

test('A gold hunt tracks the quarry, then its wreck, reports collected gold and can be recalled',()=>{
 const {g,a,lead,enemy}=setup()
 councilAction(g,'huntGold','0')
 assert.equal(a.mission?.kind,'Privateer')
 Object.assign(a.mission,{phase:'Pursuing',target:enemy.id,name:enemy.name})
 const current=()=>roster(g).find(r=>r.captain===a)
 assert.equal(current().end,enemy)
 assert.equal(current().order,'Hunt for gold')
 enemy.sinking=.1
 const chest={id:9,wreckId:enemy.id,x:enemy.x,z:enemy.z,age:0,coins:90}
 g.loot.push(chest)
 Object.assign(a.mission,{phase:'Recovering gold',kills:1,recovered:1234})
 assert.equal(current().end,chest)
 lead.search={chest:chest.id}
 assert.equal(current().end,chest)
 councilAction(g,'tab','missions')
 for(const html of [card(g,[current()]),councilPanel(g)]){
  assert.match(html,/Recovering gold/)
  assert.match(html,/1 sunk · 1,234 g recovered/)
  assert.match(html,/Recall squadron/)
  assert.doesNotMatch(html,/undefined|NaN/)
 }
 councilAction(g,'recall',a.id)
 assert.ok(!a.mission&&!lead.campaignOrder&&!lead.search)
})

test('Nearby loot reaches a free escort and leaves the selected captain on defense',()=>{
 const {g,a,f,lead}=setup()
 dispatch(g,a,'Defend',0)
 const token=a.mission.token,other=spawn(g,3,f.x+50,f.z+20)
 g.loot.push({id:25,x:other.x,z:other.z+60,coins:30,age:0})
 councilAction(g,'lootNearby','0')
 assert.equal(other.search?.chest,25)
 assert.equal(lead.campaignOrder,token)
 assert.equal(a.mission.token,token)
 assert.ok(!lead.search)
})

test('Stale, absent, boarding and other-seat captain requests cannot redirect a squadron',()=>{
 const {g,a,b,lead}=setup()
 for(const cmd of ['huntGold','lootNearby']){
  for(const id of [b.id,undefined,''])assert.match(councilAction(g,cmd,id),/captain again/)
  g.link=302
  assert.match(councilAction(g,cmd,a.id),/boarding/)
  g.link=null
 }
 g.seat=0;g.captains=[g,{}];lead.owner=1
 for(const cmd of ['huntGold','lootNearby','recall'])assert.match(councilAction(g,cmd,a.id),/Another player/)
 assert.ok(!a.mission&&!b.mission)
})

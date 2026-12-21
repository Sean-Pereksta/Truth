import test from 'node:test'
import assert from 'node:assert/strict'
import {initPreferences,changeGraphics} from './preferences.js'
import {detailAt,crewRadius} from './horizon.js'
import {classes,commission,flagship,gunWatch,newGame} from './voyage.js'
import {upgradeVoyage} from './empire.js'

test('Crowding never strips nearby ships of sails, visible hands and armaments, even on Low',()=>{
 const g=newGame()
 initPreferences(g)
 for(const preset of ['Low','Medium','High','Ultra']){
  changeGraphics(g,'preset',preset)
  const q=g.graphics
  for(const s of g.ships)for(const d of [62,88,97,185]){
   assert.ok(detailAt(d,s,q,false,0)>=1)
   assert.ok(d<=q.crewRange)
  }
  assert.equal(detailAt(500,classes[0],q,true,0),2)
  assert.equal(detailAt(q.shipDetail+11,classes[0],q,false,1),1)
  assert.equal(detailAt(q.shipDetail+26,classes[0],q,false,1),0)
  assert.ok(crewRadius(q)>=375)
 }
})
test('New commissions carry a full fighting line while saved crews and losses survive migration',()=>{
 const g=newGame(),s=flagship(g)
 commission(g)
 assert.equal(s.musketeers,12)
 assert.ok(gunWatch(16,1)>=32&&gunWatch(19,1)>40)
 delete s.musketBerths
 s.musketeers=2;s.squads.musketeers.length=2
 const before=JSON.stringify(s.squads)
 upgradeVoyage(g);upgradeVoyage(g)
 assert.equal(s.musketeers,2)
 assert.equal(s.musketBerths,27)
 assert.equal(JSON.stringify(s.squads),before)
})

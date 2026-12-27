import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,spawn,flagship} from './voyage.js'
import {sendRaid,raidActors} from './raid-boats.js'
import {updateLandings} from './shore-war.js'
import {colorsAt} from './colors.js'
import {tagLayout,seaTags} from './sea-tags.js'

test('A victorious boat party finishes climbing without a second simulation or another payout',()=>{
 const g={war:[3],ships:[],ports:[],serial:0,t:18,prizes:0,gold:0,flag:1}
 const s=spawn(g,10,0,0),t=spawn(g,10,44,0,3)
 const old=t.color
 s.assault=18;s.raidBoat=2;t.crew=4;t.assault=1;t.musketeers=0;t.musketOrder='Hold'
 assert.equal(sendRaid(g,s,t,true),2)
 for(let i=0;i<600&&t.faction;i++){
  g.t+=.05
  updateLandings(g,.05)
 }
 assert.equal(t.faction,0)
 assert.ok(!t.raiding)
 assert.ok(!colorsAt(t,0))
 assert.equal(colorsAt(t,g.t).old,old)
 const crew=raidActors(g,s)
 assert.ok(crew.length)
 const save=JSON.stringify(g)
 assert.ok(raidActors(g,s).length)
 assert.equal(JSON.stringify(g),save)
 const loaded=JSON.parse(save)
 assert.equal(raidActors(loaded,loaded.ships[0]).length,0)
 const count=t.crew+t.assault
 g.t+=3.99
 assert.ok(raidActors(g,s).every(u=>!u.entry&&u.action==='cheer'))
 g.t+=.05
 assert.equal(raidActors(g,s).length,0)
 assert.equal(t.crew+t.assault,count)
 assert.equal(g.prizes,1)
 assert.equal(g.gold,240)
})

test('Taking a merchant by launch pays the manifest once and reports the full prize',()=>{
 const g={war:[3],ships:[],ports:[],serial:0,t:18,prizes:0,gold:70,flag:1}
 const s=spawn(g,10,0,0),t=spawn(g,10,44,0,3),events=[]
 Object.assign(s,{assault:18,raidBoat:2})
 Object.assign(t,{crew:4,assault:1,musketeers:0,musketOrder:'Hold',merchant:true,consignment:{value:465}})
 assert.equal(sendRaid(g,s,t,true),2)
 for(let i=0;i<600;i++){
  g.t+=.05
  updateLandings(g,.05,message=>events.push(message))
 }
 assert.equal(t.faction,0)
 assert.ok(!t.consignment&&!t.merchant)
 assert.equal(g.gold,70+240+465)
 assert.equal(g.prizes,1)
 assert.equal(events.filter(s=>s.includes('+705 gold with cargo')).length,1)
})

test('An aimed ship wins a contested marker slot and never overlaps a salvage button',()=>{
 for(const [w,h] of [[390,844],[844,390],[1440,810]]){
  const place=tagLayout(w,h,true),point={x:w/2,y:h*.51}
  const result=['selected','enemy','salvage','salvage'].map((key,i)=>place(point,'Le Vengeur  ·  173 m',key,!i)).filter(Boolean)
  assert.equal(result[0].key,'selected')
  assert.ok(result.length>=2)
  for(const [i,b] of result.entries()){
   assert.ok(b.x>b.w/2&&b.x<w-b.w/2&&b.y>b.h&&b.y<h)
   for(const a of result.slice(0,i))assert.ok(Math.abs(b.y-a.y)>=b.h)
  }
 }
 const g=newGame(),s=flagship(g),b=spawn(g,2,s.x+60,s.z,3)
 b.name='Hull <b>'
 g.loot=[{id:9876,x:s.x-65,z:s.z,coins:58}]
 const tags=seaTags(g,s,b,s,true,()=>({x:566,y:330}),1280,720,false)
 assert.ok(tags.indexOf('target:'+b.id)<tags.indexOf('salvage:9876'))
 assert.match(tags,/Hull &lt;b&gt;/)
 assert.match(tags,/salvage:9876/)
})

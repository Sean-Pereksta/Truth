// Run with Node 22+ from games/pirates. Includes the repo's Three.js module.
import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,classes,flagship,active,spawn,fleet,dist,pier,navigate,move,breach,damageControl} from './voyage.js'
import {issue,tradeAim} from './command.js'
import {purchase,tickYards} from './harbor.js'
import {fire,shots} from './battle.js'
import {simulate} from './admiralty.js'
import {begin,fightTick,strike} from './brawl.js'

test('Every port has a reachable approach',()=>{
 let g=newGame()
 for(let p of g.ports){
  let s=structuredClone(flagship(g)),target=pier(p)
  for(let i=0;i<22000&&dist(s,target)>21;i++){
   navigate(g,s,target,.08,10);move(g,s,.08)
  }
  assert.ok(dist(s,target)<=21,p.name)
 }
})
test('Purchases, transfers, rivalries, trade and save round trip',()=>{
 let g=newGame(),p=g.ports[0],initial=g.gold
 purchase(g,p,'buy',2);purchase(g,p,'sell',2)
 assert.ok(g.gold<=initial)
 purchase(g,p,'launch',2);tickYards(g,120);assert.equal(fleet(g).length,2)
 let escort=fleet(g)[1]
 issue(g,'post',1);issue(g,'Trade',escort.id)
 assert.equal(escort.mission,'Trade')
 let start=g.gold
 for(let j=0;j<2400&&g.gold===start;j++){
  navigate(g,escort,tradeAim(g,escort),.08,16);move(g,escort,.08)
 }
 assert.ok(g.gold>start)
 issue(g,'join',4);assert.ok(g.war.includes(2)&&!g.war.includes(4))
 assert.equal(escort.mission,'Follow')
 issue(g,'peace',2);assert.ok(!g.war.includes(2))
 issue(g,'war',4);assert.equal(g.league,0)
 let restored=JSON.parse(JSON.stringify(g))
 assert.equal(restored.gold,g.gold);assert.equal(fleet(restored).length,2)
})
test('Every battery reloads and obeys treaties',()=>{
 for(let i=0;i<classes.length;i++){
  let g=newGame(),f=spawn(g,i,0,0),e=g.ships[1];g.flag=f.id
  e.x=75;e.z=0
  if(i===20)f.a=-Math.PI/2
  assert.equal(fire(g,f,1,e),'')
  assert.match(fire(g,f,1,e),/Reload/)
  issue(g,'join',3)
  shots(g,2)
  assert.equal(e.hp,e.max)
 }
})
test('Flooding, repair and salvage',()=>{
 let g=newGame(),s=flagship(g)
 breach(s,6,1.75,-1,.78)
 for(let i=0;i<100;i++)damageControl(s,.05,0,20)
 assert.ok(s.flood>0);assert.ok(s.water[4]>0)
 s.order='Repair';let cost=0
 for(let i=0;i<120;i++)cost+=damageControl(s,.05,3,20)
 assert.ok(s.holes[0].patched);assert.equal(cost,1)
 s.order='Pumps'
 for(let i=0;i<500;i++)damageControl(s,.05,0,20)
 assert.equal(s.flood,0)
 let escort=spawn(g,2,-55,20);s.flood=1;g.emit=()=>{}
 for(let i=0;i<115;i++)simulate(g,.05,()=>{},{play(){}})
 assert.equal(g.flag,escort.id);assert.ok(!active(s))
})
test('Boarders and island defenders resolve, with real casualties',()=>{
 for(let island of [false,true]){
  let g=newGame(),s=flagship(g);s.order='Board'
  let host=island?g.ports[2]:g.ships[1]
  let h={x:0,z:island?host.r*.74:host.length*.25,y:host.deck||1,a:0,hp:100}
  let f=begin(host,s,h,island)
  for(let i=0;i<1800&&!f.result;i++){
   if(i%12===0)strike(f,'slash')
   if(i%110===0)strike(f,'shoot')
   if(i%350===0)strike(f,'rally')
   fightTick(f,.05)
  }
  assert.ok(f.result);assert.ok(f.foes<f.starting||s.crew<classes[s.kind].crew)
 }
})
test('Squadron commands reach every escort',()=>{
 let g=newGame()
 for(let i=1;i<=300;i++)spawn(g,i%19,i*50,400)
 issue(g,'Line',0);assert.equal(fleet(g).filter(s=>s.mission==='Line').length,300)
})

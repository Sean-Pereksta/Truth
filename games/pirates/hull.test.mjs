import test from 'node:test'
import assert from 'node:assert/strict'
import {classes,flagship,newGame,hullStrength,damageControl,spawn} from './voyage.js'
import {fire,shots} from './battle.js'
import {upgradeVoyage} from './empire.js'
import {purchase} from './harbor.js'

function seeded(t){
 let state=74804
 t.mock.method(Math,'random',()=>(state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
}
function salvo(ammo,d=70,kind=10,angle=0){
 const g={t:1,serial:0,ships:[],ports:[],war:[3,5],weather:.15,ammo,decks:0}
 const a=spawn(g,kind,0,0),b=spawn(g,kind,d,0,3)
 g.flag=a.id;b.a=angle;a.gunRange=Math.round(d/25)*25
 assert.equal(fire(g,a,1,b),'')
 shots(g,4)
 return b
}
test('Every class can withstand several ordinary full broadsides from a peer',t=>{
 seeded(t)
 for(const [i,k] of classes.entries()){
  const s=salvo(0,70,i)
  assert.ok(s.hp>=s.max*.84&&s.hp<s.max,k.name)
  assert.ok(!s.heavyUntil)
 }
})
test('Close square heavy fire is substantially stronger than glancing or distant hits',t=>{
 seeded(t)
 for(const i of [5,10,17]){
  let losses=[0,0,0,0]
  for(let j=0;j<24;j++){
   const line=[salvo(0,70,i),salvo(4,70,i),salvo(4,155,i),salvo(4,70,i,Math.PI/2)]
   assert.ok(line[1].heavyUntil>1)
   assert.ok(!line[2].heavyUntil&&!line[3].heavyUntil)
   line.forEach((s,k)=>losses[k]+=1-s.hp/s.max)
  }
  assert.ok(losses[1]>losses[0]*2.7)
  assert.ok(losses[1]>losses[2]*1.5)
  assert.ok(losses[1]>losses[3]*1.5)
 }
})
test('Waterline fire leaves time for damage control, and unattended breaches remain dangerous',t=>{
 seeded(t)
 let lost=0
 for(let i=0;i<30;i++){
  const s=salvo(7),unattended=structuredClone(s)
  for(let j=0;j<600;j++){
   if(j===35)s.order='Repair'
   damageControl(s,.1,3,32);damageControl(unattended,.1,0,0)
   assert.ok(s.flood<1)
  }
  if(unattended.flood>=1)lost++
 }
 assert.ok(lost>15)
})
test('Older saves keep their damage percentage, upgrades and repair prices',()=>{
 const g=newGame(),s=flagship(g)
 s.max=690;s.hp=345;s.refit[0]=2
 upgradeVoyage(g)
 assert.equal(s.max,hullStrength(s.kind,2));assert.equal(s.hp,s.max/2)
 const gold=g.gold
 purchase(g,g.ports[0],'repair')
 assert.equal(gold-g.gold,207)
 assert.equal(s.hp,s.max)
 purchase(g,g.ports[0],'refit',0)
 assert.equal(s.max,hullStrength(s.kind,3))
 const hp=s.hp
 upgradeVoyage(g)
 assert.equal(hp,s.hp);assert.equal(s.hp,s.max)
})
test('Large AI ships mix in heavy shot only after two close broadsides',()=>{
 const g=newGame(),s=flagship(g),b=spawn(g,13,-65,0,3)
 for(const a of [0,0,4,0]){
  assert.equal(fire(g,b,1,s),'')
  assert.ok(g.balls.length&&g.balls.every(v=>v.ammo===a))
  g.balls=[];g.t+=8
 }
})

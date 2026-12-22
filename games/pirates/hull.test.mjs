import {gunsOnSide} from './stations.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {classes,flagship,newGame,hullStrength,damageControl,spawn,point,breach,nearestBreach} from './voyage.js'
import {fire,shots} from './battle.js'
import {hullHalf} from './ship.js'
import {upgradeVoyage} from './empire.js'
import {purchase} from './harbor.js'

function seeded(t){
 let state=74804
 t.mock.method(Math,'random',()=>(state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
}
function salvo(ammo,d=70,kind=10,angle=0){
 const g={t:1,serial:0,ships:[],ports:[],war:[3,5],weather:.15,ammo,decks:0}
 const a=spawn(g,kind,0,0),b=spawn(g,kind,d,0,3)
 // Equip the battery under test before measuring its damage curve.
 if(ammo===4||ammo===7)a.artillery=Object.fromEntries(gunsOnSide(a,1).map(v=>[v.id,ammo===4?3:6]))
 g.flag=a.id;b.a=angle;a.gunRange=Math.round(d/25)*25
 assert.equal(fire(g,a,1,b),'')
 shots(g,4)
 return b
}
test('Every broadside class can withstand several ordinary full broadsides from a peer',t=>{
 seeded(t)
 for(const [i,k] of classes.entries()){
  if(!k.guns)continue // The bow-only Sea Kraken has a separate siege test.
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

// Aim a hostile ball into a known spot on either side of a moving hull.
function strikeHull(g,side,z,ammo=0,y=2.1){
 const s=flagship(g),p=point(s,side*(hullHalf(s,z,y)+.6),z)
 g.balls=[{...p,y,vx:-side*60*Math.cos(s.a),vz:side*60*Math.sin(s.a),vy:0,
   life:1,gravity:0,power:1,faction:3,source:-1,ammo}]
 shots(g,.02)
 assert.equal(g.balls.length,0)
}
test('Solid hits leave local marks on both sides without rolling extra damage or causing leaks',t=>{
 const random=t.mock.method(Math,'random',()=>.72)
 const g=newGame(),s=flagship(g)
 delete s.scars // Older saves do not have surface damage yet.
 Object.assign(s,{a:1.25,x:43,z:-92})
 const calls=random.mock.callCount()
 strikeHull(g,-1,7)
 strikeHull(g,1,7,4)
 assert.equal(random.mock.callCount()-calls,6)
 assert.equal(s.holes.length,0)
 assert.equal(s.scars.length,2)
 for(const [i,h] of s.scars.entries()){
  assert.equal(h.x,(i?1:-1)*hullHalf(s,h.z,h.y))
  assert.ok(Math.abs(h.z-7)<.001)
  assert.equal(h.y,2.1)
 }
 assert.ok(s.scars[1].size>s.scars[0].size)
 s.order='Repair'
 assert.equal(damageControl(s,20,3,20),0)
 assert.equal(s.flood,0)
 assert.deepEqual(s.scars,JSON.parse(JSON.stringify(s)).scars)
 for(const ammo of [1,2,6])strikeHull(g,1,-7,ammo)
 strikeHull(g,1,-7,0,s.deck+1)
 assert.equal(s.scars.length,2)
})

test('Openings and patches replace overlapping marks, and a full repair clears both sides',t=>{
 let roll=.72
 t.mock.method(Math,'random',()=>roll)
 const g=newGame(),s=flagship(g)
 strikeHull(g,-1,0)
 strikeHull(g,1,0)
 strikeHull(g,-1,0)
 assert.equal(s.scars.length,2)
 roll=.01
 strikeHull(g,-1,0)
 assert.equal(s.holes.length,1)
 assert.equal(s.scars.length,1)
 assert.ok(s.scars[0].x>0)
 roll=.72
 strikeHull(g,-1,0)
 s.holes[0].patched=true
 strikeHull(g,-1,0)
 assert.equal(s.scars.length,1)
 breach(s,4,2.1,s.scars[0].z,.42)
 assert.equal(s.scars.length,0)
 for(let i=-14;i<=14;i++)strikeHull(g,-1,i*1.5)
 assert.equal(s.scars.length,24)
 assert.equal(s.scars.at(-1).z,21)
 g.gold=0
 purchase(g,g.ports[0],'repair')
 assert.equal(s.scars.length,24)
 g.gold=10000
 purchase(g,g.ports[0],'repair')
 assert.deepEqual(s.scars,[])
 assert.deepEqual(s.holes,[])
 assert.equal(s.hp,s.max)
})

test('A ball in an open port hits timber and the repair prompt targets that same deck',t=>{
 t.mock.method(Math,'random',()=>.01)
 const g=newGame(),s=flagship(g)
 strikeHull(g,1,0)
 const hit=s.holes[0]
 assert.ok(Math.abs(hit.z)>.5)
 const sailor={x:hit.x-1,z:hit.z,level:s.rows}
 const upper=breach(s,hit.x,hit.y+2.65,hit.z,.4)
 assert.equal(nearestBreach(s,sailor),hit)
 const other=breach(s,-hit.x,hit.y,hit.z,.4)
 hit.patched=true
 assert.equal(nearestBreach(s,sailor),other)
 other.patched=true
 assert.equal(nearestBreach(s,sailor),null)
 sailor.level--
 assert.equal(nearestBreach(s,sailor),upper)
})

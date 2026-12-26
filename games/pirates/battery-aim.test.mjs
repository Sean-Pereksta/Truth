import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from '../stonefall/three.module.js'
import {spawn,dist} from './voyage.js'
import {batteryInfo,batteryKey,setAngle,waterline,plotBattery} from './battery-aim.js'
import {fire,shots,manualBattery} from './battle.js'
import {gunsOnSide} from './stations.js'
import {autoBroadsides} from './captains.js'
import {commands} from './controls.js'
import {logicalKey,remap,keyLabel} from './preferences.js'

function setup(){
 const g={ships:[],ports:[],weather:.24,t:21,serial:0,ammo:0,war:[3],bindings:{},loot:[]}
 const s=spawn(g,10,-12,63)
 g.flag=s.id;s.speed=6.3;s.a=.62
 const view=new Group()
 view.position.set(s.x,.31,s.z);view.rotation.set(.031,s.a,-.042,'YXZ')
 view.updateMatrixWorld(true)
 Object.defineProperty(s,'view',{value:view})
 return {s,g}
}

test('The nominal guide and the next live gun intersect the same swell on both beams',t=>{
 t.mock.method(Math,'random',()=>.5)
 for(const side of [-1,1])for(const elevation of [-2,0,3,6]){
  const {s,g}=setup(),yaw=-side*1.55
  let previous=null
  for(let i=0;i<2;i++){
   const info=batteryInfo(g,s,yaw)
   setAngle(s,info,elevation)
   const a=batteryInfo(g,s,yaw),{ball,end}=plotBattery(g,s,a)
   assert.equal(a.side,side);assert.equal(a.angle,elevation)
   assert.notEqual(previous,a.gun.id)
   previous=a.gun.id
   assert.equal(fire(g,s,side,null,undefined,'single',undefined,a.angle),'')
   assert.equal(g.balls.length,1)
   const b=g.balls[0]
   for(const key of ['x','y','z','vx','vy','vz','gun'])assert.equal(b[key],ball[key])
   const local=s.view.worldToLocal(new Vector3(b.x,b.y,b.z))
   assert.ok(Math.abs(local.y-a.gun.portY-1.663*Math.sin(elevation*Math.PI/180))<.00001)
   const pt={x:ball.x+ball.vx*end,z:ball.z+ball.vz*end}
   let hit
   for(let j=0;j<250&&g.balls.length;j++){
    g.t+=1/60
    shots(g,1/60,(name,p)=>{if(name==='water')hit={...p}})
   }
   assert.ok(hit,'live shot must splash')
   assert.ok(dist(pt,hit)<.12,'distance between guide and splash '+dist(pt,hit))
  }
 }
})
test('Waterline reset compensates for roll, remembers each deck and side and respects the fitted carriage',()=>{
 const {s,g}=setup()
 for(const side of [-1,1]){
  const a=batteryInfo(g,s,-side*1.55)
  assert.ok(Math.abs(waterline(s,a.gun,g.ammo))<10)
  const {ball}=plotBattery(g,s,a)
  const t=(100-Math.abs(a.gun.portX)-.8)/(side*(ball.vx*Math.cos(s.a)-ball.vz*Math.sin(s.a)))
  assert.ok(Math.abs(ball.y+t*(ball.vy-.5*ball.gravity*t))<.14)
  setAngle(s,a,350*side)
  assert.equal(batteryInfo(g,s,-side*1.55).angle,side<0?a.low:a.high)
 }
 const saved=JSON.stringify(s.elevations)
 g.decks=1
 const gun=batteryInfo(g,s,1.55).gun
 s.artillery={[gun.id]:4};g.ammo=4
 const a=batteryInfo(g,s,1.55)
 assert.equal(a.gun.id,gun.id)
 setAngle(s,a,89)
 assert.equal(s.elevations[batteryKey(-1,1)],9)
 assert.deepEqual(JSON.parse(saved),{'-1/0':-7,'1/0':11})
 g.ammo=8
 assert.equal(batteryInfo(g,s,1.55).reason,'Wrong shot')
})
test('Out of arc, held, obstructed and reloading batteries have distinct states',()=>{
 const {s,g}=setup()
 assert.equal(batteryInfo(g,s,Math.PI).reason,'Out of arc')
 s.sideOrders={port:'hold'}
 const a=batteryInfo(g,s,1.55)
 assert.equal(a.reason,'Holding fire')
 assert.equal(plotBattery(g,s,a),undefined)
 assert.match(fire(g,s,-1,null,undefined,'full',0,0),/holding/)
 s.flood=1
 assert.equal(batteryInfo(g,s,-1.55).reason,'Ports blocked')
 s.flood=0
 assert.equal(fire(g,s,1,null,undefined,'full',0,0),'')
 assert.equal(batteryInfo(g,s,-1.55).reason,'Loading')
})
test('Rolling fire locks elevation at the order, including through a save, independent of later input',()=>{
 const {g,s}=setup()
 const a=batteryInfo(g,s,-1.55)
 assert.equal(fire(g,s,1,null,undefined,'rolling',undefined,5.5),'')
 assert.ok(s.roll.length)
 setAngle(s,a,-6)
 const copy=JSON.parse(JSON.stringify(g))
 copy.t+=4;shots(copy,0)
 const gun=copy.ships[0]
 for(const v of gunsOnSide(gun,1))if(gun.batteries[v.id]?.fired!=null)assert.equal(gun.batteries[v.id].elevation,5.5)
 assert.equal(gun.roll,undefined)
 assert.equal(copy.balls.length,a.ready)
})
test('Controller and key remaps expose the same contextual actions and restore helm controls',()=>{
 const {s,g}=setup(),p={x:300,z:150,r:70,faction:0}
 const map=aiming=>commands({g,s,p,aiming}).map
 assert.equal(map(false)[6].key,'guard')
 assert.equal(map(false)[7].key,'r')
 const keys=map(true)
 for(const [id,k] of [[6,'guard'],[7,'attack'],[12,']'],[13,'['],[15,'\\'],[3,'j'],[0,' ']])assert.equal(keys[id].key,k)
 assert.ok(keys[6].held&&keys[12].held&&keys[13].held)
 assert.ok(remap(g,'guard',';')&&remap(g,']','/'))
 assert.equal(logicalKey(g,';'),'guard')
 assert.equal(logicalKey(g,'/'),']')
 assert.equal(keyLabel(g,'guard'),';')
 assert.notEqual(logicalKey(g,'mouse2'),'guard')
})
test('A manually trained battery pauses its own automatic order until released',()=>{
 const {s,g}=setup()
 s.a=0;s.sideOrders={port:'auto',starboard:'auto'}
 const b=spawn(g,5,s.x+128,s.z,3)
 manualBattery.set(g,1)
 autoBroadsides(g,s,[b])
 assert.equal(g.balls?.length||0,0)
 manualBattery.delete(g);g.t+=.5
 autoBroadsides(g,s,[b])
 assert.ok(g.balls?.length)
})

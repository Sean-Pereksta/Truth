import test from 'node:test'
import assert from 'node:assert/strict'
import {shots,flightTime} from './battle.js'
import {height,wetAt,sprayScale} from './swell.js'
import {createFX} from './fx.js'
import {Scene,Vector3} from '../stonefall/three.module.js'

test('A ballistic preview hits the same moving crest as the next live shot',()=>{
 for(const weather of [0,.37,1])for(const side of [-1,1])for(const dt of [1/120,.025,.08]){
  const g={ships:[],ports:[],weather,t:3.41}
  const ball={x:-45.17,z:28,y:5.3,vx:side*79,vy:5.71,vz:7.1,gravity:9.81,power:1,life:4,ammo:4}
  const time=flightTime(g,ball)
  const hit={x:ball.x+time*ball.vx,z:ball.z+time*ball.vz}
  const y=height(hit.x,hit.z,g.t+time,weather)
  const splashes=[]
  g.balls=[ball]
  while(g.balls.length){
   g.t+=dt
   shots(g,dt,(name,p,d,scale)=>splashes.push({name,p,d,scale}))
  }
  assert.equal(splashes.length,1)
  assert.equal(splashes[0].name,'water')
  assert.equal(splashes[0].d.ammo,4)
  assert.ok(splashes[0].scale>1)
  assert.ok(Math.abs(hit.x-ball.x)<.037)
  assert.ok(Math.abs(y-ball.y)<.027)
 }
})
test('Swept water catches a crest between the two dry endpoints of a rifle step',()=>{
 const wave={waterHeight:x=>Math.cos(x*.55)}
 const a={x:-5,y:.53,z:0},b={x:5,y:.53,z:0}
 assert.ok(wave.waterHeight(-5)<a.y&&wave.waterHeight(5)<b.y)
 const t=wetAt(wave,a,b,0,.016)
 assert.ok(t>.2&&t<.5)
 assert.ok(sprayScale({crewDamage:1,ammo:0})<sprayScale({ammo:0}))
 assert.ok(sprayScale({ammo:9})<sprayScale({ammo:5}))
})
test('Busy water effects retain a visible low-quality impact and release their pooled slots',()=>{
 const scene=new Scene(),g={graphics:{particles:0,smoke:0},weather:.61}
 const fx=createFX(scene,g)
 const sheets=scene.getObjectByName('Wave crests and shot wakes')
 for(let i=0;i<300;i++)fx.burst('water',new Vector3(i,0,0),new Vector3(1,1,0),1)
 fx.update(.05,.05,[])
 assert.ok(sheets.visible&&sheets.geometry.instanceCount>0&&sheets.geometry.instanceCount<=26)
 for(let t=0;t<48;t++)fx.update(.09,t*.09,[])
 assert.equal(sheets.visible,false)
})

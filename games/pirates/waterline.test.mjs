import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from '../stonefall/three.module.js'
import {spawn} from './voyage.js'
import {dryHolds} from './waterline.js'
import {updateBilge,waterDepth} from './bilge.js'
import {hullHalf} from './ship.js'
import {sightCone} from './horizon.js'

test('A rolling ship outside the wake selection keeps its own ocean exclusion volume',()=>{
 const g={ships:[],serial:0}
 for(let j=0;j<60;j++){
  const s=spawn(g,5,(j%10-5)*42,(Math.floor(j/10)-3)*87,3)
  s.a=j*.19
  s.view=new Group()
  s.view.position.set(s.x,-.61,s.z)
  s.view.rotation.set(.045,s.a,-.187,'YXZ')
 }
 const {update,uniforms:u}=dryHolds()
 update(g.ships,{x:0,z:0})
 const {data:a}=u.holdCells.value.image,{data:d}=u.holdData.value.image
 for(const s of g.ships){
  const {x,y}=u.holdOrigin.value
  const i=(Math.floor((s.x-x)/8)+Math.floor((s.z-y)/8)*128)*4
  assert.ok(a.slice(i,i+4).includes(s.id))
  const p=new Vector3(2.34,.1,5.7).applyMatrix4(s.view.matrix)
  const local=k=>{const n=s.id*20+4+4*k;return d[n]*p.x+d[n+1]*p.y+d[n+2]*p.z+d[n+3]}
  assert.ok(Math.hypot(local(0)-2.34,local(1)-.1,local(2)-5.7)<.0001)
 }
 update([],{x:0,z:0})
 assert.equal(a.some(Boolean),false)
})

test('Open water skips the hull grid until a nearby ship returns',()=>{
 const g={serial:0,ships:[]}
 const s=spawn(g,4,-7,19,2)
 s.a=-1.24
 const {uniforms:u,update}=dryHolds(),center={x:0,z:0}
 update([s],center)
 const box=u.holdBounds.value
 assert.ok(box.x<s.x&&box.z>s.x&&box.y<s.z&&box.w>s.z)
 const version=u.holdCells.value.version
 update([s],{x:7000,z:3500})
 assert.ok(box.x>box.z)
 assert.equal(u.holdCells.value.version,version)
 update([s],center)
 assert.ok(u.holdCells.value.version>version&&box.x<box.z)
})

test('The hold remains dry. One flooded compartment uses one animated draw, then pumps dry',()=>{
 const ship=spawn({ships:[],serial:0},10,0,0)
 const root=new Group(),update=()=>updateBilge(root,ship,4,z=>hullHalf(ship,z))
 update()
 assert.equal(root.children.length,0)
 ship.water[3]=.31
 update()
 assert.equal(root.children.length,1)
 assert.ok(root.userData.bilge.visible)
 assert.ok(waterDepth(ship,3)>.75)
 assert.equal(waterDepth(ship,4),0)
 ship.flood=.82
 update()
 for(let i=0;i<6;i++)assert.ok(waterDepth(ship,i)<=2.51)
 assert.equal(root.children.length,1)
 ship.water.fill(0);ship.flood=0
 update()
 assert.equal(root.userData.bilge.visible,false)
})

test('Sight cone follows a scoped shot even while the captain turns away',()=>{
 const sight=sightCone({x:0,z:0},0,1.66,8,430,[{x:6,z:0,vx:300,vz:0,life:1.15,weapon:{scope:8},shooter:{hero:true}}])
 assert.ok(sight({x:0,z:-380,length:40},380))
 assert.ok(sight({x:300,z:0,length:40},300))
 assert.ok(!sight({x:-300,z:0,length:40},300))
 assert.ok(!sight({x:0,z:350,length:40},350))
})

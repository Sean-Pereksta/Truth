import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame} from './voyage.js'
import {makeIsland,ramparts,refreshIsland,refreshRamparts,townLots,frameIsland,buildingAt,ground} from './islands.js'
import {works} from './fort.js'
import {startBuilding,buildingStep} from './development.js'
import {harborKey,harborStream} from './harbor-stream.js'

function shore(){
 const g=newGame(),p=g.ports[0]
 p.owned=true;g.gold=12000
 return {g,p}
}
const part=(root,name)=>root.getObjectByName(name)
function normals(mesh){
 const geometry=mesh.geometry,copy=geometry.clone()
 copy.computeVertexNormals()
 const expected=copy.attributes.normal.array,actual=geometry.attributes.normal.array
 let worst=0
 for(let i=0;i<actual.length;i++)worst=Math.max(worst,Math.abs(expected[i]-actual[i]))
 assert.ok(worst<.0001,'normals disagree by '+worst)
 assert.equal(geometry.attributes.position.count,geometry.attributes.uv.count)
}
test('Harbor work updates just the relevant meshes and keeps collision lots current',()=>{
 const {g,p}=shore()
 const root=makeIsland(p,1),ground=root.children[0],houses=part(root,'Harbor district')
 // At full detail rock deliberately blends smooth and face normals.
 assert.ok(ground.geometry.attributes.normal.array.every(Number.isFinite))
 normals(makeIsland(p,0).children[0]);normals(houses)
 p.yard=[{kind:4,duration:60,left:54}]
 refreshIsland(root,p)
 const dock=part(root,'Shipyard')
 assert.ok(dock)
 refreshIsland(root,p)
 assert.equal(part(root,'Shipyard'),dock)
 p.yard[0].left=43
 refreshIsland(root,p)
 assert.notEqual(part(root,'Shipyard'),dock)
 p.yard=[]
 startBuilding(g,p,2);refreshIsland(root,p)
 const site=part(root,'Waterfront works'),old=townLots(p).find(a=>a.site===2)
 assert.ok(site&&!part(root,'Shipyard'))
 buildingStep(p,35);refreshIsland(root,p)
 assert.notEqual(part(root,'Waterfront works'),site)
 assert.ok(townLots(p).find(a=>a.site===2).h>old.h)
 assert.equal(root.children[0],ground)
 assert.equal(part(root,'Harbor district'),houses)
 const house=townLots(p).find(a=>a.kind==='timber')
 p.buildingDamage={[house.key]:house.hp};p.townRevision++
 refreshIsland(root,p)
 assert.notEqual(part(root,'Harbor district'),houses)
 assert.equal(root.children[0],ground)
})
test('Fine edges return on zoom, approach and a second view without rebuilding the port',()=>{
 const {p}=shore(),root=makeIsland(p,1)
 const camera={position:{x:p.x,z:p.z+p.r+290},fov:56}
 const town=root.children.filter(m=>m.geometry?.userData.coarse!=null)
 assert.equal(town.length,2)
 const initial=town.map(m=>m.geometry.index)
 for(const [fov,d,far] of [[56,290,true],[7,290,false],[56,290,true],[56,18,false]]){
  camera.fov=fov;camera.position.z=p.z+p.r+d
  frameIsland(root,p,camera,720)
  for(const [i,m] of town.entries()){
   const g=m.geometry,count=g.drawRange.count
   assert.equal(g.index,initial[i])
   assert.ok(g.userData.coarse>0&&g.userData.coarse<g.index.count)
   assert.equal(count,far?g.userData.coarse:Infinity)
   assert.equal(g.userData.coarse%3,0)
  }
 }
 const house=townLots(p).find(l=>l.kind==='timber')
 p.buildingDamage={[house.key]:house.hp};p.townRevision++
 refreshIsland(root,p)
 camera.position.z=p.z+p.r+290
 frameIsland(root,p,camera)
 const changed=part(root,'Harbor district').geometry
 assert.ok(changed.drawRange.count<changed.index.count)
 frameIsland(root,p,camera,2160)
 assert.equal(changed.drawRange.count,Infinity)
})
function triangles(group){
 let count=0
 for(const mesh of group.children){
  const a=mesh.geometry.index.array
  for(let j=0;j<a.length;j+=3)if(a[j]!==a[j+1])count++
 }
 return count
}
test('Successive hits, collapse and repairs match the intact wall builder in at most two draws',()=>{
 const {p}=shore(),wall=ramparts(p,1),original=wall.children[0]
 normals(original)
 const originalIndices=original.geometry.index.array.slice()
 p.masonry={}
 for(const c of works(p).slice(0,5)){
  p.masonry[c.key+'/0']=42
  p.masonry[c.key+'/'+(c.rows-1)]=0
  p.wallRevision=(p.wallRevision||0)+1
  refreshRamparts(wall,p)
  assert.ok(wall.children.length<=2)
  assert.equal(original,wall.children[0])
 }
 assert.equal(triangles(wall),triangles(ramparts(p,1)))
 normals(wall.children[1])
 delete p.masonry;p.wallRevision++
 refreshRamparts(wall,p)
 assert.equal(triangles(wall),triangles(ramparts(p,1)))
 assert.equal(wall.children.length,1)
 assert.deepEqual(original.geometry.index.array,originalIndices)
 // Disable every battery and restore it without touching masonry.
 const hp=p.fort
 p.fort=0;refreshRamparts(wall,p)
 assert.equal(triangles(wall),triangles(ramparts(p,1)))
 p.fort=hp;refreshRamparts(wall,p)
 assert.equal(wall.children.length,1)
 assert.deepEqual(original.geometry.index.array,originalIndices)
})
test('Falling, repaired and captured forts change the keep, batteries, collision and cloth in place',()=>{
 const {p}=shore()
 const root=makeIsland(p,1),wall=ramparts(p,1),key=harborKey(p,1)
 const original=root.children.slice(),originalWall=wall.children[0]
 const flags=p.color,defence=p.fort,ids=originalWall.geometry.index.array.slice()
 const z=p.r*.28-7.1
 assert.equal(buildingAt(p,2,z,8),'stone')
 assert.equal(ground(p,2,z),null)
 const cloth=r=>r.children.filter(m=>m.geometry?.userData.flags).map(m=>{
  const {userData,attributes}=m.geometry
  return userData.flags.flatMap(([start,n])=>Array.from(attributes.color.array.slice(start*3,(start+n)*3)))
 })
 assert.ok(cloth(root).length>=2)
 for(const [fort,color] of [[0,p.color],[35,0x267148],[100,0x922513],[0,0x9018ae]]){
  // No wallRevision bump on a policy repair or a change of allegiance.
  Object.assign(p,{fort,color})
  refreshIsland(root,p);refreshRamparts(wall,p)
  assert.equal(harborKey(p,1),key)
  assert.equal(root.children.length,original.length)
  assert.ok(original.every(m=>m.parent===root))
  assert.equal(originalWall,wall.children[0])
  assert.ok(wall.children.length<=2)
  assert.equal(buildingAt(p,2,z,8),fort?'stone':undefined)
  if(!fort)assert.ok(ground(p,2,z)!=null)
  assert.equal(root.userData.colors.material.color.getHex(),color)
  assert.deepEqual(cloth(root),cloth(makeIsland({...p},1)))
  assert.equal(triangles(wall),triangles(ramparts(p,1)))
  const patch=wall.children[1]
  refreshIsland(root,p);refreshRamparts(wall,p)
  assert.equal(wall.children[1],patch)
 }
 Object.assign(p,{fort:defence,color:flags})
 refreshRamparts(wall,p)
 assert.equal(wall.children.length,1)
 assert.deepEqual(originalWall.geometry.index.array,ids)
})
test('Approach builds stay private, apply late shipyard and wall changes, and reject a stale island',()=>{
 const {p}=shore(),stream=harborStream()
 const approach=d=>{stream.begin({x:p.x,z:p.z+d});stream.plan(p,d,0,960)}
 const initial=JSON.stringify(p)
 approach(545);approach(525);stream.advance(0)
 assert.ok(!stream.ready(p,1))
 stream.advance(Infinity)
 assert.ok(stream.ready(p,1))
 assert.equal(JSON.stringify(p),initial)
 p.yard=[{kind:4,duration:60,left:14}]
 p.masonry={'0/0':26};p.wallRevision=1
 p.fort=0;p.color=0x34a28b
 const {root,wall}=stream.take(p,1)
 refreshIsland(root,p);refreshRamparts(wall,p)
 assert.ok(part(root,'Shipyard'))
 assert.equal(root.userData.colors.material.color.getHex(),p.color)
 assert.equal(buildingAt(p,2,p.r*.28-7.1,8),undefined)
 assert.equal(triangles(wall),triangles(ramparts(p,1)))
 approach(510);stream.advance(Infinity)
 p.level++
 assert.ok(!stream.take(p,1))
})

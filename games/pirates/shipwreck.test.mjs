import test from 'node:test'
import assert from 'node:assert/strict'
import {frameBattery,renderOrdnance} from './gunview.js'
import {Group,Vector3,Raycaster,PerspectiveCamera} from '../stonefall/three.module.js'
import {fleetHulls} from './fleet-hulls.js'
import {spawn} from './voyage.js'
import {makeShip,updateShip,fleetColours,deckObstacles,openGunport,openBreach,mastLocations} from './ship.js'
import {clearLine,knockedOverboard,walkDeck,landing,pathTo} from './traversal.js'
import {deckGuns,gunnerPost} from './mounts.js'
import {scenery,hitScenery,repairScenery,repairSection} from './scenery.js'
import {awardPrize} from './boarding.js'

// Node has no drawing surface. Keep the real ship builder, mesh transforms
// and material maps, substituting only the offscreen texture paint calls.
function canvasStub(){
 const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})})
 return {getContext:()=>ctx}
}
test('Kraken, Emperor and God have distinct rigs, crests, playable batteries and finite geometry',()=>{
 const previous=globalThis.document
 globalThis.document={createElement:canvasStub}
 try{
  const g={serial:0,ships:[]},crests=new Set()
  for(const [kind,masts,count] of [[20,3,0],[21,5,196],[22,6,240]]){
   const s=spawn(g,kind,0,0,5)
   assert.equal(mastLocations(s).length,masts)
   assert.equal(s.guns,count)
   for(const detail of [0,1,2]){
    const model=makeShip(s,detail)
    updateShip(model,s,1,1)
    model.traverse(m=>{
     if(m.isMesh)assert.ok(m.geometry.attributes.position.array.every(Number.isFinite),s.name)
    })
    if(!detail)assert.equal(model.children.length,1)
    else{
     const {flag,sternFlag,guns}=model.userData
     assert.equal(flag.material.map,sternFlag.material.map)
     crests.add(flag.material.map)
     if(detail===2)assert.equal(guns.reduce((n,g)=>n+g.segments.length,0),count)
    }
   }
   if(kind===20){
    const guns=deckGuns(s)
    assert.equal(guns.length,1)
    const v=guns[0]
    assert.equal(v.type,'siege')
    assert.ok(!clearLine(s,0,v,v))
    assert.ok(pathTo(s,0,landing(s,1),gunnerPost(v)))
    assert.ok(!openGunport(s,0,s.deck-1.73))
   }
  }
  assert.equal(crests.size,3)
 }finally{
  if(previous===undefined)delete globalThis.document
  else globalThis.document=previous
 }
})
test('A siege breach follows its hull side and its patch independently of open gunports',()=>{
 const s=spawn({serial:0,ships:[]},22,0,0,5)
 const z=-s.length*.74/40,y=s.deck-1.73
 assert.ok(openGunport(s,z,y))
 assert.ok(!openGunport(s,0,y)&&!openGunport(s,z,y+.7))
 const wound={x:1,y:y-4,z:10,size:2.5,patched:false}
 s.holes=[wound]
 assert.ok(openBreach(s,1,wound.z+1.45,wound.y))
 assert.ok(!openBreach(s,-1,wound.z,wound.y))
 assert.ok(!openBreach(s,1,wound.z+3,wound.y))
 wound.patched=true
 assert.ok(!openBreach(s,1,wound.z,wound.y))
})
test('Chase views omit hidden carriage detail and restore it for deck, scope, breach and split views',()=>{
 const previous=globalThis.document
 globalThis.document={createElement:canvasStub}
 try{
  const s=spawn({ships:[],serial:0},10,0,0,3),model=makeShip(s,2)
  renderOrdnance(model,s,1,2,true,true)
  const cam=new PerspectiveCamera(56,1,.06,2500)
  cam.position.set(0,52,80)
  frameBattery(model,cam)
  const rows=model.userData.guns
  assert.ok(rows.length>=2)
  for(const {bank,segments} of rows){
   const g=bank.geometry,n=g.attributes.position.count
   assert.equal(g.index.count,n)
   assert.equal(new Set(g.index.array).size,n)
   assert.equal(g.drawRange.count,segments.reduce((a,b)=>a+b.exteriorEnd-b.first,0))
   assert.ok(g.drawRange.count>0&&g.drawRange.count<n)
  }
  const {bank,segments}=rows[0],g=bank.geometry,attr=g.attributes.position
  const a=segments[2],b=segments[0],x=attr.getX(a.first)
  s.batteries={[a.id]:{fired:1,ready:5}}
  updateShip(model,s,1,0)
  assert.notEqual(attr.getX(a.first),x)
  assert.deepEqual(attr.updateRanges,[{start:a.first*3,count:3*(a.end-a.first)}])
  s.batteries[b.id]={damage:1}
  updateShip(model,s,1.1,0)
  assert.deepEqual(attr.updateRanges,[{start:b.first*3,count:3*(a.end-b.first)}])
  cam.fov=6
  frameBattery(model,cam)
  assert.equal(g.drawRange.count,Infinity)
  cam.fov=56
  frameBattery(model,cam)
  assert.ok(Number.isFinite(g.drawRange.count))
  cam.position.y=s.deck-1
  frameBattery(model,cam)
  assert.equal(g.drawRange.count,Infinity)
  cam.position.y=52
  frameBattery(model,cam)
  cam.position.set(0,38,68)
  s.holes=[{x:1,y:1,z:1,size:1}]
  frameBattery(model,cam)
  assert.equal(g.drawRange.count,Infinity)
  s.holes[0].patched=true
  frameBattery(model,cam)
  assert.ok(Number.isFinite(g.drawRange.count))
  s.split=true;s.sinking=.2
  updateShip(model,s,1.2,0)
  assert.ok(model.userData.wreck)
  assert.equal(g.drawRange.count,Infinity)
 }finally{
  if(previous===undefined)delete globalThis.document
  else globalThis.document=previous
 }
})
function breakFitting(g,s,id){
 const prop=scenery(s).find(v=>v.id===id)
 hitScenery(g,{s,prop},{ammo:0,power:1,vx:3,vz:0},()=>{})
 return prop
}
test('Only hit rails lose triangles, through capture, save and detail switches, until repaired',()=>{
 const previous=globalThis.document
 globalThis.document={createElement:canvasStub}
 try{
  const g={ships:[],serial:0,t:0,war:[3],league:0,gold:0,prizes:0}
  const flag=spawn(g,5,0,0),s=spawn(g,10,24,0,3)
  g.flag=flag.id;g.link=s.id
  const group=makeShip(s,2)
  const at=id=>scenery(s).find(p=>p.id===id)
  const starboard=at('rail:1:11'),stern=at('rail:0:3')
  const hits=(ship,p)=>{
   const n=new Vector3(p.side,0,p.side?0:1)
   const origin=new Vector3(p.x,p.y+.27,p.z).add(n)
   const ray=new Raycaster(origin,n.negate(),0,1.35)
   return ray.intersectObject(ship.userData.fittings.mesh,false).length>0
  }
  const shove=()=>knockedOverboard({},{
   host:s,x:starboard.x-.5,y:s.deck,z:starboard.z,hp:65
  },.97,0)
  const crosses=sprinting=>{
   const h={host:s,x:starboard.x-.5,y:s.deck,z:starboard.z,hp:100,sprinting,hero:true}
   walkDeck(s,h,.22,0,.03)
   return !!h.swimming
  }
  assert.ok(hits(group,starboard)&&hits(group,stern))
  assert.equal(shove(),false)
  assert.ok(!crosses(true))
  breakFitting(g,s,starboard.id)
  breakFitting(g,s,stern.id)
  updateShip(group,s,1,0)
  assert.ok(!hits(group,starboard)&&!hits(group,stern))
  assert.ok(shove())
  assert.ok(!crosses(false)&&crosses(true))
  assert.ok(group.getObjectByName('Shattered timbers'))
  assert.ok(awardPrize(g,{flag,opponent:s,hero:{host:s},host:s,
   landed:true,released:true,result:'win',members:[]}))
  const restored=JSON.parse(JSON.stringify(s))
  for(const detail of [0,1,2]){
   const copy=makeShip(restored,detail)
   assert.ok(!hits(copy,starboard)&&!hits(copy,stern))
   assert.ok(hits(copy,at('rail:1:12'))&&hits(copy,at('rail:-1:11'))&&hits(copy,at('rail:0:2')))
   if(!detail)assert.equal(copy.children.length,1)
  }
  repairSection(s)
  updateShip(group,s,2,0)
  assert.ok(hits(group,starboard)&&!hits(group,stern))
  assert.equal(shove(),false)
  assert.ok(!crosses(true))
  repairScenery(s)
  updateShip(group,s,3,0)
  assert.ok(hits(group,stern)&&!group.getObjectByName('Shattered timbers'))
 }finally{
  if(previous===undefined)delete globalThis.document
  else globalThis.document=previous
 }
})
test('Destroying chests and barrels opens walking and cover on the correct deck only',()=>{
 const g={ships:[],serial:0,t:0},s=spawn(g,18,0,0,3)
 const props=scenery(s).filter(p=>p.kind!=='rail'&&p.side===1)
 for(const p of props){
  assert.ok(!clearLine(s,p.level,p,p),p.id)
  breakFitting(g,s,p.id)
  assert.ok(clearLine(s,p.level,p,p),p.id)
  assert.ok(!deckObstacles(s,p.level).includes(p))
  const other={x:-p.x,z:p.z}
  assert.ok(!clearLine(s,p.level,other,other))
 }
 repairScenery(s)
 for(const p of props)assert.ok(!clearLine(s,p.level,p,p),p.id)
})
test('A cask can break or be rebuilt under a sailor without trapping them',()=>{
 const g={ships:[],serial:0,t:4},s=spawn(g,10,0,0)
 const p=breakFitting(g,s,'barrel:1:0:1')
 const h={x:p.x,y:s.deck,z:p.z,level:0}
 repairScenery(s)
 walkDeck(s,h,0,0,.02)
 assert.equal(h.y,s.deck+p.h)
 breakFitting(g,s,p.id)
 for(let i=0;i<35;i++)walkDeck(s,h,0,0,.02)
 assert.equal(h.y,s.deck)
 repairScenery(s)
 for(let i=0;i<35;i++)walkDeck(s,h,-.05,0,.02)
 assert.ok(h.x<p.x-1.5)
 assert.equal(h.y,s.deck)
})
test('Close sails move and cast the same shadow without rewriting their vertices, then bake on a split',()=>{
 const previous=globalThis.document
 globalThis.document={createElement:canvasStub}
 try{
  const s=spawn({ships:[],serial:0},10,0,0),group=makeShip(s,2)
  const sails=group.userData.sails.slice()
  assert.ok(sails.length)
  const originals=sails.map(c=>c.attr.array.slice())
  s.sail=.8
  updateShip(group,s,4,.1)
  let disposed=0
  for(const [i,{mesh,attr,billow}] of sails.entries()){
   assert.equal(mesh.customDepthMaterial.onBeforeCompile,mesh.material.onBeforeCompile)
   mesh.customDepthMaterial.addEventListener('dispose',()=>disposed++)
   assert.equal(billow.x,4)
   assert.ok(billow.y>.75)
   assert.deepEqual(attr.array,originals[i])
   assert.equal(attr.version,0)
  }
  s.split=1;s.sinking=.4
  updateShip(group,s,4.1,.1)
  assert.equal(disposed,sails.length)
  for(const [i,{mesh,attr}] of sails.entries()){
   assert.equal(mesh.customDepthMaterial,undefined)
   assert.ok(attr.array.some((v,j)=>Math.abs(v-originals[i][j])>.001))
   assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
  }
 }finally{
  if(previous===undefined)delete globalThis.document
  else globalThis.document=previous
 }
})

test('Rigging damage tears holes in the canvas and repairs restore the full cloth in place',()=>{
 const previous=globalThis.document
 globalThis.document={createElement:canvasStub}
 try{
  const s=spawn({ships:[],serial:0},16,0,0)
  const group=makeShip(s,2),{sails}=group.userData
  s.parts={rigging:1}
  updateShip(group,s,1,0)
  assert.ok(sails.some(({mesh,attr})=>mesh.geometry.drawRange.count<attr.count))
  const indices=sails.map(({mesh})=>mesh.geometry.index)
  s.parts.rigging=0
  updateShip(group,s,2,0)
  sails.forEach(({mesh,attr},i)=>{
   assert.equal(mesh.geometry.index,indices[i])
   assert.equal(mesh.geometry.drawRange.count,attr.count)
   assert.ok(indices[i].array.every((value,i)=>value===i))
  })
 }finally{
  if(previous===undefined)delete globalThis.document
  else globalThis.document=previous
 }
})
test('Fresh planks hinge inward in stages, scatter and disappear without changing the aperture',()=>{
 const previous=globalThis.document
 globalThis.document={createElement:canvasStub}
 try{
  for(const side of [-1,1])for(const detail of [1,2]){
   const s=spawn({ships:[],serial:0},20,0,0),group=makeShip(s,detail)
   const h={x:7.5*side,y:2.8,z:2,size:1.82}
   Object.defineProperties(h,{burstAt:{value:7},burstSize:{value:h.size}})
   s.holes=[h]
   const draw=t=>updateShip(group,s,t,0)
   draw(7)
   const {mesh}=group.userData.fracture
   const mask=group.userData.masks.find(m=>m.side===side).m.material.alphaMap
   const initial=mesh.count,version=mask.version
   assert.ok(mesh.isInstancedMesh&&initial>4&&mesh.visible)
   assert.ok(openBreach(s,side,h.z,h.y))
   const column=j=>Array.from({length:mesh.count},(_,i)=>side*mesh.instanceMatrix.array[i*16+j])
   draw(7.05)
   // A board's local Z axis runs from its attached end to its broken tip.
   assert.ok(column(8).some(x=>x<-.1)&&column(8).some(x=>Math.abs(x)<.025))
   draw(7.32)
   assert.ok(column(12).some(x=>x<7.2))
   draw(7.65)
   assert.ok(mesh.count>0&&mesh.count<initial)
   draw(8)
   assert.equal(mesh.count,0)
   assert.equal(mesh.visible,false)
   assert.equal(mask.version,version)
   assert.ok(openBreach(s,side,h.z,h.y))
   const saved=JSON.parse(JSON.stringify(s)),restored=makeShip(saved,detail)
   updateShip(restored,saved,7.05,0)
   assert.equal(restored.userData.fracture,undefined)
   const next={...h,z:-5,burstAt:9,burstSize:h.size}
   s.holes.push(next);draw(9.03)
   assert.equal(group.userData.fracture.mesh,mesh)
   assert.ok(mesh.visible)
   next.size+=.2;draw(9.06)
   assert.equal(mesh.visible,false)
   next.size=h.size;next.patched=true;draw(9.09)
   assert.equal(mesh.visible,false)
   assert.ok(!openBreach(s,side,next.z,next.y))
  }
 }finally{
  if(previous===undefined)delete globalThis.document
  else globalThis.document=previous
 }
})
test('Sister ships share intact hulls without sharing casualties, tears, colour changes or wrecks',()=>{
 const previous=globalThis.document
 globalThis.document={createElement:canvasStub}
 try{
  for(const level of [0,1]){
   const pool=fleetHulls(),g={ships:[],serial:0}
   const spawnOne=()=>spawn(g,4,0,0,3)
   const s=spawnOne(),t=spawnOne()
   const make=s=>makeShip(s,level,undefined,pool)
   const a=make(s),b=make(t),scene=new Group()
   scene.add(a,b)
   const timber=node=>node.userData.fittings.mesh.geometry
   const shared=timber(a)
   assert.equal(shared,timber(b))
   let disposed=0
   shared.addEventListener('dispose',()=>disposed++)
   const altered=spawnOne()
   altered.refit[0]++
   const plated=make(altered)
   assert.notEqual(timber(plated),shared)
   pool.release(plated)
   const rail=scenery(s).find(v=>v.kind==='rail')
   s.sceneryDamage={[rail.id]:1};s.sceneryRevision=1
   s.parts={fore:.75,rigging:.6}
   s.holes=[{x:-4,z:1,y:1.98,size:.64,patched:false,progress:0}]
   s.hoisted=0xafa132
   const clean=b.userData.jib?.geometry.attributes.position.array.slice()
   updateShip(a,s,2,1)
   updateShip(b,t,2,1)
   assert.notEqual(timber(a),shared)
   assert.ok(timber(a).drawRange.count<shared.attributes.position.count)
   assert.equal(shared.index,null)
   assert.equal(b.userData.fittings.fragments,undefined)
   if(level){
    const A=a.userData,B=b.userData
    assert.equal(A.masks[0].m.geometry,B.masks[0].m.geometry)
    assert.ok(A.masks[0].m.material.alphaMap)
    assert.equal(B.masks[0].m.material.alphaMap,null)
    assert.notEqual(A.jib.geometry,B.jib.geometry)
    assert.deepEqual(B.jib.geometry.attributes.position.array,clean)
    assert.notEqual(A.flag.geometry,B.flag.geometry)
    assert.notEqual(A.flag.userData.tint,B.flag.userData.tint)
    assert.ok(A.sails[0].mesh.geometry.index)
    assert.equal(B.sails[0].mesh.geometry.index,null)
   }
   s.split=true;s.sinking=.2
   updateShip(a,s,3,1)
   assert.ok(a.userData.wreck&&!b.userData.wreck)
   pool.release(a)
   assert.equal(disposed,0)
   assert.equal(timber(b),shared)
   const c=make(spawnOne())
   assert.equal(timber(c),shared)
   pool.release(c);pool.release(b);pool.release(b)
   assert.equal(disposed,1)
  }
 }finally{
  if(previous===undefined)delete globalThis.document
  else globalThis.document=previous
 }
})

test('Fleet flags keep individual cloth sizes, halyards and tints and skip fallen masts and special crests',()=>{
 const previous=globalThis.document
 globalThis.document={createElement:canvasStub}
 try{
  const g={serial:0,ships:[]},scene=new Group(),flags=fleetColours(scene)
  const fleet=[5,10,22].map((kind,i)=>{
   const s=spawn(g,kind,0,-52,3),root=makeShip(s,1)
   root.position.set(i*17,.3,-52);root.rotation.y=1.3
   s.hoisted=[0xaa3116,0x26a5f1,0x785559][i];s.lowerColors=.4
   updateShip(root,s,5,1.4)
   scene.add(root)
   return {root,s}
  })
  const batch=scene.getObjectByName('Fleet colours')
  const a=fleet[0].root.userData,b=fleet[1].root.userData
  a.flag.parent.visible=false
  scene.updateMatrixWorld()
  const hidden=[]
  flags.prepare(fleet,{intersectsObject:()=>true},hidden)
  assert.equal(batch.count,3)
  assert.deepEqual(hidden,[a.sternFlag,b.flag,b.sternFlag])
  assert.ok(fleet[2].root.userData.flag.visible)
  for(const [i,m] of hidden.entries()){
   const actual=m.matrixWorld.clone()
   batch.getMatrixAt(i,actual)
   assert.ok(actual.elements.every((n,k)=>Math.abs(n-m.matrixWorld.elements[k])<1e-5))
   const p=batch.geometry.attributes.pennant
   assert.ok(Math.abs(p.getX(i)-m.userData.flagWidth)<1e-5)
   assert.equal(p.getY(i),Math.fround(m.userData.breeze.value))
   const dye=m.geometry.attributes.color
   assert.equal(batch.instanceColor.getX(i),dye.getX(0))
   assert.equal(batch.instanceColor.getZ(i),dye.getZ(0))
  }
  flags.finish()
  for(const m of hidden)m.visible=true
  flags.prepare(fleet,{intersectsObject:()=>false},[])
  assert.ok(!batch.visible&&batch.count===0)
 }finally{
  if(previous===undefined)delete globalThis.document
  else globalThis.document=previous
 }
})

test('Shared hull draws use the current viewport, roll and damage and release the last batch',()=>{
 const previous=globalThis.document
 globalThis.document={createElement:canvasStub}
 try{
  const scene=new Group(),pool=fleetHulls(scene),g={ships:[],serial:0}
  const a=spawn(g,4,55,0,3),b=spawn(g,4,50,0,3)
  const x=makeShip(a,1,undefined,pool),y=makeShip(b,1,undefined,pool)
  x.position.set(a.x,.31,-102);x.rotation.set(.071,1.54,.21)
  y.position.set(b.x,.45,-30);y.rotation.set(-.031,-1.23,-.09)
  scene.add(x,y)
  const draw=onlyOne=>{
   const view={intersectsSphere:s=>!onlyOne||s.center.z<-70}
   pool.collect(x,view);pool.collect(y,view)
   const hidden=[]
   pool.draw(hidden)
   const batch=scene.children.filter(n=>n.isInstancedMesh&&n.visible)
   for(const mesh of batch){
    assert.equal(mesh.count,2)
    for(const [i,ship] of [x,y].entries()){
     const actual=ship.matrix.clone()
     mesh.getMatrixAt(i,actual)
     assert.ok(actual.elements.every((n,k)=>Math.abs(n-ship.matrix.elements[k])<1e-5))
    }
   }
   pool.finish()
   for(const m of hidden)m.visible=true
   return batch.map(m=>m.geometry)
  }
  const all=draw(false)
  assert.ok(all.includes(y.userData.fittings.mesh.geometry))
  assert.equal(draw(true).length,0)
  a.sceneryDamage={[scenery(a)[0].id]:1};a.sceneryRevision=1
  updateShip(x,a,2,1)
  const remaining=draw(false)
  assert.equal(remaining.length,all.length-1)
  assert.ok(!remaining.includes(y.userData.fittings.mesh.geometry))
  pool.release(x);pool.release(y)
  assert.equal(scene.children.length,2)
 }finally{
  if(previous===undefined)delete globalThis.document
  else globalThis.document=previous
 }
})

test('A ram splits both detailed and distant geometry once in the rolling ship frame',()=>{
 const previous=globalThis.document
 globalThis.document={createElement:canvasStub}
 try{
  for(const level of [0,1,2]){
   const s=spawn({ships:[],serial:0},0,20,40,3)
   const group=makeShip(s,level),scene=new Group()
   scene.add(group)
   group.position.set(20,0,40);group.rotation.set(.08,.83,-.11)
   s.sinking=.1
   updateShip(group,s,10,1)
   assert.equal(group.userData.wreck,undefined)
   s.split=true;s.splitSide=1
   updateShip(group,s,10,1)
   const {bow,stern,debris}=group.userData.wreck
   assert.ok(debris.visible)
   for(const [half,dir] of [[bow,-1],[stern,1]]){
    assert.ok(half.getObjectByName('Broken frames'))
    let masks=0
    for(const m of half.children){
     if(m.name==='Broken frames')continue
     const {position,uv,uv1}=m.geometry.attributes
     if(uv1){masks++;assert.equal(position.count,uv1.count)}
     assert.equal(position.count,uv.count)
     for(let i=0;i<position.count;i++)assert.ok(dir*position.getZ(i)>-1e-6)
    }
    if(level)assert.equal(masks,2)
   }
   const first=bow.position.distanceTo(stern.position)
   s.sinking=3
   group.position.set(65,-2,48);group.rotation.y=-1.14
   updateShip(group,s,13,1)
   assert.equal(group.userData.wreck.bow,bow)
   assert.ok(bow.position.distanceTo(stern.position)>first+4)
   assert.ok(bow.rotation.x*stern.rotation.x<0)
   const local=group.worldToLocal(bow.getWorldPosition(new Vector3()))
   assert.ok(local.distanceTo(bow.position)<1e-6)
   assert.equal(debris.visible,false)
   let released=false
   debris.addEventListener('dispose',()=>{released=true})
   group.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}})
   assert.ok(released)
  }
 }finally{
  if(previous===undefined)delete globalThis.document
  else globalThis.document=previous
 }
})

test('Shot marks, cutouts and timber patches update independently on either side',()=>{
 const previous=globalThis.document
 globalThis.document={createElement:canvasStub}
 try{
  for(const detail of [1,2]){
   const s=spawn({ships:[],serial:0},10,0,0,0)
   const group=makeShip(s,detail),{wounds,masks}=group.userData
   const mask=side=>masks.find(v=>v.side===side).m.material.alphaMap
   const update=()=>updateShip(group,s,1,0)
   const mark={x:6,y:2.1,z:2,size:.4}
   s.scars=[mark]
   update()
   assert.equal(wounds.children.length,1)
   assert.equal(mask(1),null)
   const starboard=wounds.children[0]
   update()
   assert.equal(wounds.children[0],starboard)
   mark.x=-6
   update()
   assert.notEqual(wounds.children[0],starboard)
   const xs=wounds.children[0].geometry.attributes.position
   for(let i=0;i<xs.count;i++)assert.ok(xs.getX(i)<0)
   s.scars=[]
   s.holes=[{...mark,patched:false,progress:0}]
   update()
   assert.equal(mask(-1).channel,1)
   assert.equal(mask(1),null)
   const cut=mask(-1).version,opening=wounds.children[0]
   s.holes[0].progress=.75
   update()
   assert.equal(mask(-1).version,cut)
   s.holes[0].patched=true
   update()
   assert.ok(mask(-1).version>cut)
   assert.notEqual(wounds.children[0],opening)
   s.holes=[]
   update()
   assert.equal(wounds.children.length,0)
  }
 }finally{
  if(previous===undefined)delete globalThis.document
  else globalThis.document=previous
 }
})

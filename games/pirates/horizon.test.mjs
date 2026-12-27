import test from 'node:test'
import assert from 'node:assert/strict'
import {initPreferences,changeGraphics} from './preferences.js'
import {detailAt,crewRadius,drawFleet,distantWatch} from './horizon.js'
import {classes,commission,flagship,gunWatch,newGame,spawn} from './voyage.js'
import {Group,Scene,PerspectiveCamera,Vector3} from '../stonefall/three.module.js'
import {makeShip} from './ship.js'
import {deckCrew,watchTargets,aimWatch,muzzle} from './crew.js'
import {deckLocal} from './scenery.js'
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

test('A culled ship keeps its rolling hit frame and returns on the next camera turn',()=>{
 const scene=new Scene(),camera=new PerspectiveCamera(56,1,.06,2500)
 const s=spawn({ships:[],serial:0},2,0,0),root=makeShip(s,0)
 s.view=root
 scene.add(root)
 const child=root.children[0],horizon=distantWatch(scene)
 const shown=[]
 const renderer={render(){
  scene.updateMatrixWorld()
  shown.push(root.visible)
 }}
 function draw(){
  horizon.begin()
  drawFleet(renderer,scene,camera,[{s,root,distant:true,pending:8}],horizon,.7,.12)
  assert.ok(root.visible)
 }
 root.position.set(12,3,300)
 root.rotation.set(.14,.8,-.2)
 draw()
 assert.equal(root.userData.detailTick,undefined)
 assert.equal(root.matrixWorld.elements[14],300)
 assert.equal(child.matrixWorld.elements[14],0)
 const local=new Vector3(2,4,1)
 const hit=deckLocal(s,local.clone().applyMatrix4(root.matrix))
 assert.ok(local.distanceTo(hit)<1e-9)
 assert.equal(scene.getObjectByName('Distant sailors').count,0)
 assert.equal(scene.getObjectByName('Distant sailors').visible,false)
 camera.rotation.y=Math.PI
 draw()
 assert.deepEqual(shown,[false,true])
 assert.equal(root.userData.detailTick,8)
 assert.equal(child.matrixWorld.elements[14],300)
 assert.ok(scene.getObjectByName('Distant sailors').count>0)
 assert.equal(scene.getObjectByName('Distant sailors').visible,true)
 assert.equal(scene.getObjectByName('Distant rowers').visible,false)
})

test('Batched ship faces retain the lighting normals of the original triangles',()=>{
 const s=spawn({ships:[],serial:0},10,0,0)
 const geometry=makeShip(s,0).userData.fittings.mesh.geometry
 const original=geometry.attributes.normal.array.slice()
 geometry.computeVertexNormals()
 const reference=geometry.attributes.normal.array
 assert.ok(original.every((n,i)=>Math.abs(n-reference[i])<1e-6))
})

test('A distant watch builds only the shooting skeleton and keeps the same aim on promotion',()=>{
 const make=batch=>{
  const s=spawn({ships:[],serial:0},10,0,0),root=new Group()
  root.userData.detail=1
  root.position.set(41,.3,150)
  root.rotation.set(.12,-.7,.09)
  s.musketeers=6
  const line=()=>watchTargets(s).filter(v=>v.specialist)
  for(let j=0;j<8;j++){
   deckCrew(root,s,1+j*.05,.05,1,Infinity,batch)
   assert.ok(aimWatch(s,line()[0],'aim',-.15,1.4,true))
  }
  return {s,root,line}
 }
 const far=make(true),near=make(false)
 const initial=far.line()
 assert.equal(initial.length,6)
 assert.ok(watchTargets(far.s).every(v=>!v.actor.children.length))
 for(const {s,line} of [far,near])assert.ok(aimWatch(s,line()[0],'aim',-.15,1.4))
 assert.equal(watchTargets(far.s).filter(v=>v.actor.children.length).length,1)
 const tip=w=>muzzle(w.line()[0].actor)
 assert.ok(tip(far).distanceTo(tip(near))<1e-8)
 for(const {s,line} of [far,near])assert.ok(aimWatch(s,line()[0],'fire',-.15,1.4))
 for(const {s,root} of [far,near])deckCrew(root,s,1.43,.08,1,Infinity,false)
 assert.ok(tip(far).distanceTo(tip(near))<1e-8)
 assert.ok(far.line()[0].reloading)
 assert.ok(far.line().every((v,i)=>v.actor===initial[i].actor&&v.actor.children[0].isSkinnedMesh))
})

test('Losing distant hands can retire an entire watch before it ever needs bones',()=>{
 const s=spawn({ships:[],serial:0},10,0,0),root=new Group()
 s.musketeers=7
 deckCrew(root,s,1,.05,1,Infinity,true)
 assert.ok(watchTargets(s).length>7)
 s.musketeers=0;s.crew=0
 deckCrew(root,s,1.05,.05,1,Infinity,true)
 assert.equal(watchTargets(s).length,0)
 assert.equal(root.userData.watchNode.children.length,0)
})

test('Batched sailors skip bone traversal but retain live muzzles, aim and reload',()=>{
 const scene=new Scene(),camera=new PerspectiveCamera(56,1,.06,2500)
 const s=spawn({ships:[],serial:0},10,0,0),root=new Group()
 root.userData.detail=1
 root.position.z=-160
 scene.add(root)
 s.musketeers=3
 deckCrew(root,s,1,.05,1)
 const horizon=distantWatch(scene),entry={s,root,batch:true}
 const marksmen=()=>watchTargets(s).filter(v=>v.specialist)
 const [rifle]=marksmen()
 assert.ok(aimWatch(s,rifle,'aim'))
 const original=muzzle(rifle.actor)
 const renderer={render(){scene.updateMatrixWorld()}}
 const draw=()=>{horizon.begin();drawFleet(renderer,scene,camera,[entry],horizon,1)}
 root.position.x=8
 draw()
 assert.equal(rifle.actor.matrixWorld.elements[12],rifle.x)
 assert.ok(scene.getObjectByName('Distant musketeers').count>=3)
 assert.ok(Math.abs(muzzle(rifle.actor).x-original.x-8)<1e-9)
 assert.equal(marksmen().length,3)
 assert.ok(aimWatch(s,rifle,'fire'))
 assert.ok(marksmen()[0].reloading)
 entry.batch=false
 root.position.x=10
 draw()
 assert.equal(rifle.actor.matrixWorld.elements[12],rifle.x+10)
 assert.equal(scene.getObjectByName('Distant musketeers').count,0)
 entry.batch=true
 renderer.render=()=>{throw Error('renderer interrupted')}
 assert.throws(draw,/renderer interrupted/)
 assert.equal(marksmen().length,3)
})

test('A second viewport can see the exact reloading marksman culled by a magnified camera',()=>{
 const scene=new Scene(),root=new Group(),s=spawn({ships:[],serial:0},10,0,0)
 root.userData.detail=2;scene.add(root);root.position.z=-65
 const camera=new PerspectiveCamera(8,1,.06,2000),horizon=distantWatch(scene)
 s.musketeers=4
 deckCrew(root,s,2,.05,2)
 const marks=()=>watchTargets(s).filter(v=>v.specialist)
 const [a]=marks()
 assert.ok(aimWatch(s,a,'fire'))
 const seen=[]
 const renderer={render(){scene.updateMatrixWorld();seen.push(a.actor.visible)}}
 camera.rotation.y=Math.PI
 drawFleet(renderer,scene,camera,[{s,root}],horizon,2)
 assert.ok(marks().find(u=>u.actor===a.actor).reloading)
 camera.rotation.y=0;camera.position.x=a.x;camera.position.y=a.y+1
 drawFleet(renderer,scene,camera,[{s,root}],horizon,2)
 assert.deepEqual(seen,[false,true])
 assert.ok(marks().find(u=>u.actor===a.actor).reloading)
 assert.equal(marks().length,4)
})

test('Switching from a distant silhouette to a scope keeps the skeletal muzzle and duty assignment',()=>{
 const scene=new Scene(),root=new Group(),s=spawn({ships:[],serial:0},10,0,0)
 root.userData.detail=2;scene.add(root);root.position.z=-70;s.view=root
 const camera=new PerspectiveCamera(56,1.6,.06,2000),horizon=distantWatch(scene)
 const renderer={render(){scene.updateMatrixWorld()}}
 s.musketeers=4
 deckCrew(root,s,2,.04,2)
 const post=()=>watchTargets(s).find(v=>v.specialist)
 const u=post()
 assert.ok(aimWatch(s,u,'fire'))
 camera.position.set(u.x,u.y+1,0)
 function inspect(fov,z=0){
  camera.fov=fov;camera.position.z=z;camera.updateProjectionMatrix()
  drawFleet(renderer,scene,camera,[{s,root}],horizon,2)
  assert.equal(post().actor,u.actor)
  assert.ok(post().reloading)
  return {geo:u.actor.children[0].geometry,tip:muzzle(u.actor)}
 }
 const far=inspect(56),zoom=inspect(7),wide=inspect(56)
 assert.equal(far.geo,wide.geo)
 assert.ok(far.geo.index.count*3<zoom.geo.index.count)
 assert.ok(far.tip.distanceTo(zoom.tip)<1e-8&&wide.tip.distanceTo(zoom.tip)<1e-8)
 assert.equal(inspect(56,-29).geo,far.geo)
 assert.notEqual(inspect(56,-36).geo,far.geo)
 assert.ok(Number.isFinite(zoom.tip.y))
})

test('A distant firing line gets the same real trigger and mid-reload pose the instant a scope returns',t=>{
 t.mock.method(Math,'random',()=>.5)
 function sample(batched){
  const root=new Group(),s=spawn({ships:[],serial:0},10,0,0)
  root.userData.detail=1
  root.position.set(44,1,-142);root.rotation.set(.17,.92,.13,'YXZ')
  s.musketeers=4
  const step=(t,coarse)=>deckCrew(root,s,t,.05,1,Infinity,coarse)
  const post=()=>watchTargets(s).find(u=>u.specialist)
  step(1,batched)
  const u=post()
  assert.ok(aimWatch(s,u,'aim',.1,1.25,true))
  step(1.13,batched)
  assert.ok(aimWatch(s,u,'aim',.19,1.19))
  const tip=muzzle(u.actor)
  assert.ok(aimWatch(s,u,'fire',.19,1.19))
  step(1.67,batched)
  step(1.73,false)
  assert.equal(post().actor,u.actor)
  assert.ok(post().reloading)
  return [tip,muzzle(u.actor)]
 }
 const [a,b]=sample(false),[c,d]=sample(true)
 assert.ok(a.distanceTo(c)<1e-8&&b.distanceTo(d)<1e-8,JSON.stringify({a,b,c,d}))
 assert.ok(a.distanceTo(b)>.1)
})

test('A wide mast at the edge of a scope never clears real posts when the deck moves off-screen',()=>{
 const scene=new Scene(),root=new Group(),s=spawn({ships:[],serial:0},4,0,0)
 const camera=new PerspectiveCamera(6,1,.06,2500),horizon=distantWatch(scene)
 s.musketeers=3
 root.userData.detail=1
 scene.add(root)
 deckCrew(root,s,1,.05,1,Infinity,true)
 const at=watchTargets(s).filter(v=>v.specialist)
 const renderer={render(){scene.updateMatrixWorld()}}
 const count=x=>{
  root.position.set(x,-s.deck,-135)
  horizon.begin()
  drawFleet(renderer,scene,camera,[{s,root,batch:true}],horizon,1)
  assert.deepEqual(watchTargets(s).filter(v=>v.specialist).map(v=>v.actor),at.map(v=>v.actor))
  return scene.getObjectByName('Distant musketeers').count
 }
 assert.ok(count(0)>=at.length)
 assert.equal(count(24),0)
 assert.ok(count(0)>=at.length)
})

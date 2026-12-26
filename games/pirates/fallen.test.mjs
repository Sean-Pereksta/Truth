import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from '../stonefall/three.module.js'
import {makePirate,pose,poseFallen,watchTargets} from './crew.js'
import {fallenCrew} from './fallen.js'
import {newGame,flagship} from './voyage.js'
import {fightTick,musketHit} from './brawl.js'
import {swingRoute} from './traversal.js'
import {muster,advanceParty,releaseParty,landCaptain,awardPrize} from './boarding.js'

test('All six fall poses settle on deck with weapons down and feet planted',()=>{
 const poses=new Set(),p=new Vector3()
 for(const captain of [false,true])for(let i=0;i<6;i++){
  const m=makePirate(0x12767b,captain,i)
  m.position.set(8,5,-7)
  m.rotation.y=.73
  pose(m,1,0,'fire',.08)
  const body=m.children[0],bones=body.skeleton.bones
  const {position,skinIndex}=body.geometry.attributes
  let rest
  for(const t of [0,.28,.5,.63,.82,1.1,1.4,60]){
   poseFallen(m,t,i)
   m.updateMatrixWorld(true)
   assert.equal(m.rotation.y,.73)
   assert.deepEqual(m.position.toArray(),[8,5,-7])
   // The prop bones end at the cartridge. Ankles, eyes and eyebrows
   // follow it and must remain attached to the fallen sailor.
   assert.ok(bones.slice(13,20).every(b=>b.scale.x<.001))
   assert.ok(bones.slice(20).every(b=>b.scale.x===1))
   let low=Infinity,high=-Infinity
   for(let j=0;j<position.count;j++){
    if(skinIndex.getX(j)>=13&&skinIndex.getX(j)<20)continue
    body.applyBoneTransform(j,p.fromBufferAttribute(position,j))
    low=Math.min(low,p.y)
    high=Math.max(high,p.y)
   }
   assert.ok(low>-.025&&low<.03,'boots or torso should meet deck')
   if(!t)assert.ok(high>1.8)
   if(t>=1.4)assert.ok(high<.62)
   if(t===1.4){
    rest=bones.slice(0,13).flatMap(b=>b.matrix.elements)
    if(!captain)poses.add(JSON.stringify(rest))
   }else if(t===60)assert.deepEqual(bones.slice(0,13).flatMap(b=>b.matrix.elements),rest)
  }
 }
 assert.equal(poses.size,6)
})

test('A body follows the hull through capture without joining a watch or blocking victory',()=>{
 const g=newGame(),flag=flagship(g),s=g.ships[1],scene=new Group(),fallen=fallenCrew()
 s.crew=1;s.assault=0;s.musketeers=0
 Object.defineProperty(s,'view',{value:new Group(),writable:true})
 scene.add(s.view)
 g.link=s.id
 const f=muster(flag,s,1),victim=f.members.find(u=>u.foe)
 const swing=swingRoute(flag,s,1)
 releaseParty(f);swing.p=1
 assert.ok(landCaptain(f,{host:flag,hero:true,hp:100,a:0,swing}))
 for(let i=0;i<500&&victim.entering;i++)advanceParty(f,.04)
 assert.equal(victim.level,0)
 const die=(kind,u)=>{if(kind==='blood')fallen.fall(u,10)}
 musketHit(f,f.hero,victim,180,die)
 musketHit(f,f.hero,victim,180,die)
 assert.equal(f.foes,0)
 fallen.draw(10,flag,s)
 assert.equal(s.view.children.length,1)
 const body=s.view.children[0]
 fallen.draw(12,flag,s)
 assert.equal(body.position.y,s.deck)
 assert.equal(watchTargets(s).length,0)
 assert.equal(fightTick(f,.01),'win')
 assert.ok(awardPrize(g,f))
 s.view=new Group()
 scene.add(s.view)
 s.view.position.set(30,1,-5)
 s.view.rotation.set(.1,.5,.2)
 fallen.draw(13,flag,null)
 assert.equal(body.parent,s.view)
 assert.ok(body.getWorldPosition(new Vector3()).distanceTo(s.view.localToWorld(body.position.clone()))<.0001)
 assert.ok(!JSON.stringify(s).includes('Fallen sailor'))
 fallen.draw(71,flag,null)
 assert.equal(body.parent,null)
})

test('Repeated volleys have a bounded body count and a split hull releases all models',()=>{
 const g=newGame(),s=flagship(g),scene=new Group(),fallen=fallenCrew()
 s.view=new Group()
 scene.add(s.view)
 for(let i=0;i<48;i++)fallen.fall({x:1,z:2,y:s.deck,host:s},i)
 fallen.draw(49,s,null)
 assert.equal(s.view.children.length,40)
 s.split=true
 fallen.draw(50,s,null)
 assert.equal(s.view.children.length,0)
})

test('A weapon leaves a live hand, hits the deck, settles flat and fades with its owner',()=>{
 const g=newGame(),s=flagship(g),scene=new Group()
 s.view=new Group()
 scene.add(s.view)
 for(const [action,held] of [['musket','musket'],['idle','blade']]){
  const fallen=fallenCrew(),actor=makePirate(s.color,false,2)
  actor.rotation.y=.86
  actor.scale.setScalar(.946)
  const u={x:1.38,y:s.deck,z:3.1,actor,a:.86,host:s,musket:action==='musket'}
  actor.position.copy(u)
  pose(actor,2,0,action,.23)
  s.view.add(actor);scene.updateMatrixWorld()
  const bone=actor.children[0].skeleton.bones[u.musket?16:13]
  const grip=bone.getWorldPosition(new Vector3())
  actor.removeFromParent()
  fallen.fall(u,5,{vx:1,vz:.1})
  fallen.draw(5,s,null)
  const dead=s.view.children[0],weapon=dead.getObjectByName('Dropped '+held)
  assert.ok(weapon)
  assert.ok(weapon.getWorldPosition(new Vector3()).distanceTo(grip)<1e-5,'starts in the hand')
  assert.equal(dead.children[0].skeleton.bones[13].scale.x<.001,true)
  fallen.draw(6.45,s,null)
  const {position}=weapon.geometry.attributes,p=new Vector3()
  let low=Infinity,high=-Infinity
  for(let i=0;i<position.count;i++){
   weapon.localToWorld(p.fromBufferAttribute(position,i))
   low=Math.min(low,p.y);high=Math.max(high,p.y)
  }
  assert.ok(low>s.deck&&low<s.deck+.01&&high<s.deck+.26,'lies flat on the planks')
  fallen.draw(64.5,s,null)
  assert.equal(weapon.material.opacity,.5)
  assert.equal(weapon.material.opacity,dead.children[0].material.opacity)
  fallen.draw(65,s,null)
  assert.equal(s.view.children.length,0)
 }
})

test('A fall between moving ships makes one splash at the wave, independent of frame spacing',()=>{
 const g=newGame(),s=flagship(g),b=g.ships[1],scene=new Group(),hits=[]
 s.view=new Group();b.view=new Group();scene.add(s.view,b.view)
 const height=(x,z,t)=>.45*Math.cos(t*2)+.05*z
 const fallen=fallenCrew({height,splash:p=>hits.push(p)})
 s.view.position.set(1,.08,0);b.view.position.set(32,0,0);s.speed=0;s.a=0
 const u={host:s,flight:.5,lane:{target:b},x:14,z:1,y:s.deck+2,a:.9}
 fallen.fall(u,4)
 fallen.draw(4,s,null)
 const dead=scene.getObjectByName('Fallen sailor')
 assert.equal(dead.parent,scene)
 s.view.position.x=-10
 fallen.draw(4.3,s,null)
 assert.equal(dead.position.x,15)
 assert.equal(hits.length,0)
 for(const t of [5.45,5.46,6,7,10])fallen.draw(t,s,null)
 assert.equal(hits.length,1)
 assert.ok(Math.abs(hits[0].x-15)<.001)
 const flight=Math.sqrt((u.y+.08-hits[0].y)/4.905)
 assert.ok(Math.abs(hits[0].y-height(15,1,4+flight))<.01)
 assert.equal(dead.parent,null)
 // The same animation above the receiving ship should finish on its deck.
 u.x=43;u.flight=.98
 fallen.fall(u,11);fallen.draw(12.6,s,null)
 const landed=b.view.getObjectByName('Fallen sailor')
 assert.equal(landed.position.y,b.deck)
 assert.equal(hits.length,1)
})

test('Strong outward impacts can clear the rail, but a gunner below deck never falls through the hull',()=>{
 const g=newGame(),s=flagship(g),scene=new Group(),hits=[]
 s.view=new Group();scene.add(s.view)
 s.speed=0;s.a=0
 const fallen=fallenCrew({splash:p=>hits.push(p)})
 const victim={x:s.beam*.5-.61,z:1,y:s.deck,a:1.4,host:s}
 const force={vx:80,vz:1,heavy:true}
 fallen.fall(victim,1,force)
 fallen.fall({...victim,level:1,y:s.deck-2.65},1,force)
 fallen.draw(1,s,null)
 assert.equal(s.view.children.length,1)
 fallen.draw(4,s,null)
 assert.equal(hits.length,1)
 assert.ok(hits[0].x>s.beam*.5)
 assert.equal(s.view.children[0].position.y,s.deck-2.65)
})

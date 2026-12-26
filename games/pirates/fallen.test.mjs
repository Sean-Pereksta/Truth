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

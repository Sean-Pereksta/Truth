import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Matrix4} from '../stonefall/three.module.js'
import {classes,spawn} from './voyage.js'
import {deckCrew,boardingWatch} from './crew.js'
import {clearLine,landing,pathTo} from './traversal.js'
import {assaultLimit,gunsOnSide,gunManned,killGunner,relieveGunners} from './stations.js'
import {reserveHands,renderReserve,renderGunRoom} from './reserve.js'

test('The scoped gun room shows the staffed broadside and clears a hit station until real relief',()=>{
 const s=crewed(10),root=new Group(),at={x:-55,z:0}
 root.userData.detail=1
 const guns=gunsOnSide(s,-1).filter(g=>gunManned(s,g)),gun=guns[4]
 const batch=renderGunRoom(root,s,2,at)
 assert.equal(batch.count,guns.length)
 const pose=(i)=>{const m=new Matrix4();batch.getMatrixAt(i,m);return m.elements.slice(12,15)}
 for(let i=0;i<guns.length;i++){
  const {x,y,z}=guns[i]
  assert.ok(pose(i).every((v,j)=>Math.abs([x,y,z][j]-v)<.00001))
 }
 assert.ok(killGunner(s,gun,2))
 renderGunRoom(root,s,2.1,at)
 assert.equal(batch.count,guns.length-1)
 assert.ok(Math.abs(pose(4)[2]-gun.z)>.12)
 relieveGunners(s,19.999)
 renderGunRoom(root,s,19.999,at)
 assert.equal(batch.count,guns.length-1)
 relieveGunners(s,20.02)
 renderGunRoom(root,s,20.02,at)
 assert.equal(batch.count,guns.length)
 renderGunRoom(root,s,20.2,{x:50,z:0})
 assert.ok(pose(0)[0]>0)
 s.sinking=1
 renderGunRoom(root,s,21,at)
 assert.ok(!batch.visible)
})

function crewed(kind){
 const s=spawn({ships:[],serial:0},kind,0,0)
 s.assault=assaultLimit(s)
 return s
}
function model(){
 const group=new Group()
 group.userData.detail=2
 return group
}
function visible(group){
 const matrices=[]
 group.traverseVisible(m=>{
  if(!m.isInstancedMesh)return
  for(let i=0;i<m.count;i++){
   const mat=new Matrix4()
   m.getMatrixAt(i,mat)
   matrices.push(mat.elements.slice(12,15))
  }
 })
 return matrices
}
test('Every full roster fits below deck clear of carriages, working gunners, stairs and masts',()=>{
 for(const [kind,k] of classes.entries()){
  const s=crewed(kind),hands=reserveHands(s)
  assert.equal(hands.length,s.crew+s.assault,k.name)
  assert.equal(new Set(hands.map(p=>p.id)).size,hands.length)
  assert.equal(new Set(hands.map(p=>p.level)).size,s.rows)
  assert.equal(hands.filter(p=>p.assault).length,s.assault)
  assert.deepEqual(hands,reserveHands(crewed(kind)))
  for(const [i,p] of hands.entries()){
   assert.equal(p.id,(p.assault?'assault:':'reserve:')+p.index)
   assert.equal(p.y,s.deck-p.level*2.65)
   assert.ok(Math.abs(p.x)>1&&clearLine(s,p.level,p,p),k.name)
   const guns=gunsOnSide(s,Math.sign(p.x))
   assert.ok(guns.every(g=>p.level!==g.level||Math.hypot(p.x-g.x,p.z-g.z)>.74))
   for(let j=0;j<i;j++){
    const q=hands[j]
    assert.ok(p.level!==q.level||Math.hypot(p.x-q.x,p.z-q.z)>.9)
   }
  }
 }
})

test('Hands on all single-deck hulls can walk past the casks to the stairs',()=>{
 for(const [kind,ship] of classes.entries()){
  if(ship.rows!==1)continue
  const s=crewed(kind),stairs=landing(s,-1)
  for(const hand of reserveHands(s))assert.ok(pathTo(s,hand.level,hand,stairs),ship.name+' '+hand.id)
 }
})

test('Every ordinary sailor has one station and assault berths stay separate from musketeers',()=>{
 const s=crewed(10),group=model()
 s.musketeers=8
 deckCrew(group,s,0,.02,2)
 const active=boardingWatch(s),hands=reserveHands(s)
 assert.ok(active.length)
 assert.equal(active.length+hands.length,s.crew+s.assault)
 assert.equal(hands.filter(p=>p.assault).length,s.assault)
 const stable=hands.find(p=>p.id==='reserve:0')
 s.assault--;s.crew--
 assert.deepEqual(reserveHands(s).find(p=>p.id===stable.id),stable)
})

test('Only the detached sailors leave their berths, including swaps of the same party size',()=>{
 const s=crewed(19),group=model()
 const hands=reserveHands(s),first=hands[0],last=hands.at(-1)
 const at=p=>visible(group).some(([x,y,z])=>Math.hypot(p.x-x,p.y-y,p.z-z)<.0001)
 renderReserve(group,s)
 assert.equal(visible(group).length,hands.length)
 const batches=group.children[0].children
 assert.ok(batches.length<=4&&batches.every(b=>b.isInstancedMesh))
 const versions=batches.map(b=>b.instanceMatrix.version)
 renderReserve(group,s)
 assert.deepEqual(batches.map(b=>b.instanceMatrix.version),versions)
 s.detached=new Set([first.id])
 renderReserve(group,s)
 assert.equal(visible(group).length,hands.length-1)
 assert.ok(!at(first)&&at(last))
 s.detached.clear();s.detached.add(last.id)
 renderReserve(group,s)
 assert.ok(at(first)&&!at(last))
 assert.equal(reserveHands(s),hands)
 delete s.detached
 renderReserve(group,s)
 assert.ok(at(first)&&at(last))
 s.crew=0;s.assault=0
 renderReserve(group,s)
 assert.equal(visible(group).length,0)
})

test('Casualties among the first wave keep uncalled assault and regular berths visible',()=>{
 const s=crewed(11),group=model(),hands=reserveHands(s)
 assert.equal(s.assault,40)
 s.detached=new Set(['assault:1','reserve:1'])
 s.crew--;s.assault--
 renderReserve(group,s)
 assert.equal(reserveHands(s),hands)
 assert.equal(visible(group).length,hands.length-2)
 s.detached.add('assault:39')
 renderReserve(group,s)
 assert.equal(visible(group).length,hands.length-3)
 delete s.detached
 assert.equal(reserveHands(s).length,s.crew+s.assault)
})

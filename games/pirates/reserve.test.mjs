import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Matrix4} from '../stonefall/three.module.js'
import {classes,spawn} from './voyage.js'
import {deckCrew,boardingWatch} from './crew.js'
import {clearLine,landing,pathTo} from './traversal.js'
import {assaultLimit,gunsOnSide} from './stations.js'
import {reserveHands,renderReserve} from './reserve.js'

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
test('All 20 full rosters fit below deck clear of carriages, working gunners, stairs and masts',()=>{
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

test('Hands on narrow brigs and corvettes can walk past the casks to the stairs',()=>{
 for(const kind of [5,9]){
  const s=crewed(kind),stairs=landing(s,-1)
  for(const hand of reserveHands(s))assert.ok(pathTo(s,hand.level,hand,stairs),hand.id)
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

test('Lower decks share the new resting uniforms without animating hundreds of skeletons',()=>{
 const a=crewed(19),b=crewed(19),left=model(),right=model()
 renderReserve(left,a)
 renderReserve(right,b)
 const batches=left.children[0].children
 assert.equal(batches.length,4)
 for(const [index,batch] of batches.entries()){
  const geometry=batch.geometry
  assert.equal(geometry,right.children[0].children[index].geometry)
  assert.equal(geometry.attributes.skinIndex,undefined)
  assert.ok(geometry.userData.shared)
  geometry.computeBoundingBox()
  assert.ok(Math.abs(geometry.boundingBox.min.y)<.035)
  assert.ok(geometry.boundingBox.max.y>1.64&&geometry.boundingBox.max.y<2.05)
  assert.ok(geometry.boundingBox.max.x<.55&&geometry.boundingBox.min.x>-.55)
 }
})

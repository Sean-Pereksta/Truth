import * as T from '../stonefall/three.module.js'
import {classes} from './voyage.js'
import {deckObstacles,hullHalf} from './ship.js'
import {assaultLimit,gunsOnSide} from './stations.js'
import {boardingWatch,restingUniform} from './crew.js'
import {crewProfile} from './opposition.js'

// Home stations stay fixed when a sailor joins a party, dies or changes watch.
// The muster and renderer share these exact ship-local coordinates.
const berths=new WeakMap(),views=new WeakMap()
function layout(s){
 const spaces=[],hatch=s.length*.22,step=s.rows===1?1:1.45
 for(let level=1;level<=s.rows;level++){
  const y=s.deck-2.65*level,boxes=deckObstacles(s,level)
  const guns=gunsOnSide(s,1).filter(g=>g.level===level)
  // Both sides mirror each other. Keep a central passage around the masts
  // and clear of the companionway, working gun crews and pump stations.
  for(let row=Math.ceil(-.43*s.length/step);row<=.396*s.length/step;row++){
   const z=row*step,half=hullHalf(s,z+.4*Math.sign(z),y)
   for(let x=1.12;x+.5<=half;x+=step){
    if(Math.abs(z-hatch)<2&&x<half*.2+.72)continue
    // Each berth needs an exit into the aisle. A gap behind a barrel can
    // fit a standing model while leaving it trapped between two carriages.
    if(boxes.some(b=>Math.abs(z-b.z)<b.d*.5+.4&&b.x+b.w*.5+.4>1.12&&x>b.x-b.w*.5-.4))continue
    if(guns.some(g=>Math.abs(z-g.z)<.76&&Math.abs(x-g.x)<.76))continue
    if(level===s.rows&&z>=-.23*s.length-.67&&z<=.115*s.length+.67&&
       Math.abs(x-Math.min(1.22,s.beam*.128))<.71)continue
    for(const side of [-1,1]){
     const seed=Math.sin(x*31.7+z*47.3+level*11.5+side)*812.29
     const order=seed-Math.floor(seed)
     const a=side*Math.PI*.5+Math.sin(seed)*.83
     spaces.push({x:side*x,y,z,level,a,order})
    }
   }
  }
 }
 // Cutlasses muster near the upper stairs. Spread the other hands across
 // decks in a repeatable order, independent of crew size and camera distance.
 const climb=p=>p.level*100+Math.abs(p.z-hatch)+Math.abs(p.x)
 spaces.sort((a,b)=>climb(a)-climb(b))
 const assign=assault=>({order,...p},index)=>Object.freeze({
  ...p,id:(assault?'assault:':'reserve:')+index,index,assault,variant:assault?3:index%3
 })
 const assault=spaces.splice(0,assaultLimit(s)).map(assign(true))
 spaces.sort((a,b)=>a.order-b.order)
 const reserve=spaces.slice(0,classes[s.kind].crew).map(assign(false))
 return {assault,reserve}
}

export function reserveHands(s){
 let plan=berths.get(s)
 if(!plan)berths.set(s,plan=layout(s))
 const n=Math.max(0,s.crew-boardingWatch(s).length),k=s.assault||0
 if(n!==plan.n||k!==plan.k){
  plan.n=n;plan.k=k
  plan.list=Object.freeze(plan.assault.slice(0,k).concat(plan.reserve.slice(0,n)))
 }
 return plan.list
}

// Bake each uniform once per ship model. The four batches have no skeletons
// or per-frame pose work. A boarding actor takes over when its berth empties.
const cloth=new T.MeshLambertMaterial({vertexColors:true})
cloth.userData.shared=true
export function renderReserve(group,s){
 let view=views.get(group)
 if(group.userData.detail!==2||s.sinking||!s.crew&&!s.assault){
  if(view)view.node.visible=false
  return
 }
 const hands=reserveHands(s),away=s.detached
 if(!view){
  const node=new T.Group()
  node.name='Lower deck hands'
  group.add(node)
  views.set(group,view={node,batches:[],hidden:new Set()})
 }
 view.node.visible=true
 if(view.hands===hands&&view.hidden.size===(away?.size||0)){
  let same=true
  for(const id of view.hidden)if(!away.has(id)){same=false;break}
  if(same)return
 }
 view.hands=hands
 view.hidden=new Set(away)
 for(const batch of view.batches)if(batch)batch.count=0
 const matrix=new T.Matrix4(),scale=new T.Vector3()
 for(const hand of hands){
  if(away?.has(hand.id))continue
  const v=hand.variant
  let batch=view.batches[v]
  if(!batch){
   const limit=hand.assault?assaultLimit(s):Math.ceil(classes[s.kind].crew/3)
   const tier=Math.max(crewProfile(s).tier,hand.assault?2:1)
   batch=new T.InstancedMesh(restingUniform(s.color,v,tier),cloth,limit)
   batch.count=0
   batch.receiveShadow=true
   view.node.add(batch)
   view.batches[v]=batch
  }
  const size=.94+.022*(hand.index%5)
  matrix.makeRotationY(hand.a).scale(scale.set(1,size,1)).setPosition(hand.x,hand.y,hand.z)
  batch.setMatrixAt(batch.count++,matrix)
 }
 for(const batch of view.batches)if(batch){
  batch.visible=batch.count>0
  batch.instanceMatrix.needsUpdate=true
  if(batch.visible)batch.computeBoundingSphere()
 }
}

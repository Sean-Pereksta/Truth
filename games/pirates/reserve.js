import * as T from '../stonefall/three.module.js'
import {classes} from './voyage.js'
import {deckObstacles,hullHalf} from './ship.js'
import {assaultLimit,gunsOnSide,gunManned} from './stations.js'
import {boardingWatch,makePirate,pose} from './crew.js'
import {barracks,quarters} from './defenses.js'

// Home stations stay fixed when a sailor joins a party, dies or changes watch.
// The muster and renderer share these exact ship-local coordinates.
const berths=new WeakMap(),views=new WeakMap()
function layout(s){
 // Leave a continuous route between the new assault berths and the hatch.
 // The narrowest gun decks align files with gaps between their carriages.
 const tight=[2,4,6,7].includes(s.kind)
 const spaces=[],hatch=s.length*.22,step=tight?.915:s.kind===9?.95:s.rows===1?1:1.45
 const stride=tight?.95:s.kind===9?1.075:step
 for(let level=1;level<=s.rows;level++){
  const y=s.deck-2.65*level,boxes=deckObstacles(s,level)
  const guns=gunsOnSide(s,1).filter(g=>g.level===level)
  // Both sides mirror each other. Keep a central passage around the masts
  // and clear of the companionway, working gun crews and pump stations.
  for(let row=Math.ceil(-.43*s.length/stride);row<=.404*s.length/stride;row++){
   const z=(row-(s.kind===6?.5:0))*stride,half=hullHalf(s,z+.4*Math.sign(z),y)
   for(let x=step<1?1.01:1.12;x+.5<=half;x+=step){
    if(Math.abs(z-hatch)<2&&x<half*.2+.72)continue
    // Each berth needs an exit into the aisle. A gap behind a barrel can
    // fit a standing model while leaving it trapped between two carriages.
    if(boxes.some(b=>Math.abs(z-b.z)<b.d*.5+.4&&b.x+b.w*.5+.4>(step<1?1.01:1.12)&&x>b.x-b.w*.5-.4))continue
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
 const extra=spaces.length-classes[s.kind].crew+barracks(s).extra
 return {assault,reserve,extra,barracks:s.barracks}
}

function berthingPlan(s){
 let plan=berths.get(s)
 if(!plan||plan.barracks!==s.barracks&&!s.detached)berths.set(s,plan=layout(s))
 return plan
}
// Do not sell a bunk unless both the new soldier and every regular sailor
// have distinct, reachable stations on this particular hull.
export function nextQuarters(s){
 const next=quarters[(s.barracks||0)+1]
 if(!next||next.extra>berthingPlan(s).extra)return null
 return next.extra<=(s.role==='gunship'?18:s.length>=75?80:s.length>=60?50:s.length>=45?32:18)?next:null
}

export function reserveHands(s){
 const plan=berthingPlan(s)
 // Muster snapshots these exact stations before creating the detachment.
 // Its set hides both departing hands and casualties until stand-down.
 // Truncating the list after each loss would also erase a living reserve.
 if(s.detached&&plan.list)return plan.list
 // Visible swivel crews already have a station above and must not also
 // appear as idle hands on the gun deck.
 const n=Math.max(0,s.crew-boardingWatch(s).length-(s.gunWatch?.length||0)),k=s.assault||0
 if(n!==plan.n||k!==plan.k){
  plan.n=n;plan.k=k
  plan.list=Object.freeze(plan.assault.slice(0,k).concat(plan.reserve.slice(0,n)))
 }
 return plan.list
}

// Reserve berths use the same clothing and proportions as the watch.
 // Bake a relaxed pose once, discarding stowed props and skin weights.
 // The shader shifts each person's gaze and shoulders independently.
const clock={value:0},impact={value:new T.Vector4(0,0,0,-50)},cloth=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
export {cloth as reserveCloth}
cloth.userData.shared=true
cloth.onBeforeCompile=program=>{
 program.uniforms.watchTime=clock
 program.uniforms.shock=impact
 program.vertexShader='uniform float watchTime; uniform vec4 shock;\n'+program.vertexShader.replace('#include <begin_vertex>',`
  #include <begin_vertex>
  float phase=dot(instanceMatrix[3].xz,vec2(4.316,2.637));
  float timer=watchTime+phase;
  float breathe=sin(2.33*timer);
  float lean=smoothstep(.32,1.33,position.y);
  float gaze=smoothstep(1.43,1.55,position.y);
  float wag=(.1*lean+.38*gaze)*sin(timer*.96)+.17*gaze*cos(timer*1.83);
  transformed.xz=mat2(cos(wag),sin(wag),-sin(wag),cos(wag))*transformed.xz;
  transformed.z-=lean*.024*breathe;
  transformed.x+=lean*(.026*sin(1.23*timer)+.009*breathe);
  transformed.y+=lean*.011*breathe;
  vec3 toHit=shock.xyz-instanceMatrix[3].xyz-vec3(0.,1.,0.);
  float d=length(toHit);
  float t=max(0.,watchTime-shock.w-.019*d-.017*cos(phase));
  float startle=step(0.,shock.w)*min(1.,13.*t)*pow(max(0.,1.-t*1.26),2.)*max(0.,1.-d/6.);
  transformed.y-=lean*startle*(.33+gaze*.15);
  transformed.xz-=lean*startle*.47*(toHit*mat3(instanceMatrix)).xz/max(.01,d);
  transformed.z-=gaze*.116*startle;
 `)
}
const outfits=new Map()
function outfit(color,v,near,gunner=false){
 const key=color+'/'+v+'/'+near+'/'+gunner
 if(outfits.has(key))return outfits.get(key)
 const sailor=makePirate(color,false,[5,4,2,1][v],true,false,v===3?2:1,null,near||'profile')
 if(gunner)pose(sailor,1.05,0,'swab',0,0,{distance:.63,loading:.42})
 else pose(sailor,[2.6,4.8,8.1,1.5][v],0,v===3?'guard':'idle')
 sailor.updateMatrixWorld()
 const mesh=sailor.children[0],source=mesh.geometry,{position,skinIndex,color:ink}=source.attributes
 const p=new T.Vector3(),xyz=[],rgb=[],faces=[],remap=new Int32Array(position.count).fill(-1)
 const count=source.userData.colorCount||source.index.count
 for(let i=0;i<count;i++){
  const j=source.index.getX(i),bone=skinIndex.getX(j)
  if(bone>=13&&bone<20)continue
  if(remap[j]<0){
   mesh.applyBoneTransform(j,p.fromBufferAttribute(position,j))
   remap[j]=xyz.length/3
   xyz.push(p.x,p.y,p.z)
   rgb.push(ink.getX(j),ink.getY(j),ink.getZ(j))
  }
  faces.push(remap[j])
 }
 mesh.skeleton.dispose()
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geo.setIndex(faces)
 geo.computeVertexNormals()
 geo.userData.shared=true
 outfits.set(key,geo)
 return geo
}

export function renderReserve(group,s,time=0,eye=null,covered=false){
 clock.value=time
 let view=views.get(group)
 if(covered||group.userData.detail!==2||s.sinking||!s.crew&&!s.assault){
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
 // Only hands within a few metres of the observer need the detailed
 // outfit. Other berths stay in the shared four batches.
 const cell=eye?[eye.level,Math.round(eye.x/3),Math.round(eye.z/3)].join('/'):null
 if(view.cell===cell&&view.hands===hands&&view.hidden.size===(away?.size||0)){
  let same=true
  for(const id of view.hidden)if(!away.has(id)){same=false;break}
  if(same)return
 }
 view.cell=cell
 view.hands=hands
 view.hidden=new Set(away)
 for(const batch of view.batches)if(batch)batch.count=0
 const matrix=new T.Matrix4(),scale=new T.Vector3()
 for(const hand of hands){
  if(away?.has(hand.id))continue
  const near=!!(eye&&eye.level===hand.level&&(hand.x-eye.x)**2+(hand.z-eye.z)**2<45)
  const v=hand.variant+(near?4:0)
  let batch=view.batches[v]
  if(batch&&hand.assault&&batch.instanceMatrix.count<assaultLimit(s)){
   view.node.remove(batch)
   batch.dispose()
   batch=null
  }
  if(!batch){
   const limit=hand.assault?assaultLimit(s):Math.ceil(classes[s.kind].crew/3)
   batch=new T.InstancedMesh(outfit(s.color,hand.variant,near),cloth,limit)
   batch.count=0
   batch.onBeforeRender=()=>{
    const c=s.impactCue
    if(c)impact.value.set(c.x,c.y,c.z,c.t)
    else impact.value.w=-50
    cloth.uniformsNeedUpdate=true
   }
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

// A fleet model has only the weather watch. Each open gunport still leads
// to an actual duty station. Show the working half of the battery in one
// draw, using the same occupancy rule as a shot through that opening.
const gunRooms=new WeakMap(),gunPose=new T.Matrix4(),gunScale=new T.Vector3()
export function renderGunRoom(root,s,time,eye){
 let batch=gunRooms.get(root)
 if(!eye||!s.crew||s.sinking||s.split||root.userData.detail!==1||s.detached?.size){
  if(batch)batch.visible=false
  return
 }
 // Keep these visual hands separate from the boarding roster. The close
 // model already owns complete actor rigs, reserve berths and watch poses.
 const side=(eye.x-s.x)*Math.cos(s.a)-(eye.z-s.z)*Math.sin(s.a)<0?-1:1
 const guns=gunsOnSide(s,side)
 if(!guns.length)return
 if(!batch){
  batch=new T.InstancedMesh(outfit(s.color,2,false,true),cloth,guns.length)
  batch.name='Gun room watch'
  batch.receiveShadow=true
  batch.onBeforeRender=()=>{
   const c=s.impactCue
   if(c)impact.value.set(c.x,c.y,c.z,c.t)
   else impact.value.w=-50
  }
  batch.frustumCulled=false
  gunRooms.set(root,batch)
  root.add(batch)
 }
 batch.count=0
 clock.value=time
 for(const gun of guns){
  if(!gunManned(s,gun))continue
  const stroke=time-(s.batteries?.[gun.id]?.fired??-100)
  const recoil=stroke>=0&&stroke<.7?Math.sin(Math.PI*stroke/.7):0
  const h=.97+.026*((gun.index+gun.level)%3)
  gunPose.makeRotationY(-side*Math.PI/2).scale(gunScale.set(1,h-.075*recoil,1))
  gunPose.setPosition(gun.x-side*recoil*.29,gun.y,gun.z)
  batch.setMatrixAt(batch.count++,gunPose)
 }
 batch.visible=batch.count>0
 if(batch.visible)batch.instanceMatrix.needsUpdate=true
 return batch
}

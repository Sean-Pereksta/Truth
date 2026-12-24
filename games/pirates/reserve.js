import * as T from '../stonefall/three.module.js'
import {classes} from './voyage.js'
import {deckObstacles,hullHalf} from './ship.js'
import {assaultLimit,gunsOnSide} from './stations.js'
import {boardingWatch} from './crew.js'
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

// Bake each uniform once per ship model. The four batches have no skeletons
// or per-frame pose work. A boarding actor takes over when its berth empties.
const cloth=new T.MeshLambertMaterial({vertexColors:true})
cloth.userData.shared=true
function outfit(color,v){
 const assault=v===3,skin=[0xf1b17b,0x9f5737,0xcd8250,0x78452d][v]
 const shirt=[0xe8d9b5,color,0xdecaa6,0x192941][v],pants=v===1?0x91704b:0x233443
 const trim=assault?0xf0bb55:color,leather=0x422c27,brass=0xe6ac4e
 const hair=[0x583725,0x241718,0x382325,0x20161c][v]
 const pos=[],rgb=[],faces=[]
 // Each cross-section is height, radius across, radius fore/aft and
 // optional offsets for the centre. The figure faces local -Z.
 function loft(ink,rings,n=6){
  const c=new T.Color(ink),base=pos.length/3
  for(const [y,w,d,x=0,z=0] of rings){
   for(let j=0;j<n;j++){
    const a=(j+.5)*Math.PI*2/n
    pos.push(x+w*Math.sin(a),y,z+d*Math.cos(a))
    rgb.push(c.r,c.g,c.b)
   }
  }
  for(let i=base;i<pos.length/3-n;i+=n)for(let j=0;j<n;j++){
   const p=i+j,q=i+(j+1)%n
   faces.push(p,q,p+n,p+n,q,q+n)
  }
  const top=pos.length/3-n
  for(let j=1;j<n-1;j++)faces.push(base,base+j+1,base+j,top,top+j,top+j+1)
 }
 for(const side of [-1,1]){
  const leg=side*.108,arm=side*.22,dz=side*.038
  loft(leather,[[0,.11,.18,leg,dz-.04],[.105,.108,.17,leg,dz-.04],[.32,.09,.09,leg,dz]],5)
  loft(pants,[[.29,.085,.09,leg,dz],[.64,.11,.12,leg],[.91,.115,.139,leg*.85]],5)
  loft(shirt,[[.98,.074,.084,arm,-.09],[1.12,.081,.087,arm*1.16],[1.39,.105,.119,arm*.9]],5)
  loft(skin,[[.856,.05,.063,arm,-.115],[.991,.061,.071,arm,-.094]],5)
  loft(trim,[[.967,.079,.087,arm,-.094],[1.03,.079,.09,arm,-.07]],5)
 }
 loft(shirt,[[.8,.233,.165],[.99,.185,.15],[1.34,.238,.16],[1.415,.18,.12]],8)
 loft(assault?0xc44a2d:leather,[[.973,.042,.021,-.151,-.113],[1.174,.043,.019,0,-.154],[1.39,.041,.022,.155,-.102]],4)
 loft(leather,[[.921,.213,.166],[1.006,.209,.167]],8)
 loft(brass,[[.937,.056,.026,0,-.155],[.99,.056,.026,0,-.155]],4)
 loft(trim,[[1.36,.185,.154],[1.465,.107,.11]],7)
 loft(skin,[[1.43,.079,.09],[1.51,.107,.133,0,-.022],[1.67,.134,.146],[1.73,.106,.114]],7)
 loft(hair,[[1.486,.084,.065,0,.049],[1.596,.138,.132,0,.041],[1.678,.13,.12,0,.022]],7)
 for(const side of [-1,1]){
  loft(hair,[[1.569,.014,.012,side*.045,-.125],[1.59,.02,.015,side*.045,-.125]],4)
 }
 loft(skin,[[1.531,.024,.022,0,-.155],[1.59,.013,.013,0,-.143]],4)
 if(v===1||v===3)loft(hair,[[1.419,.047,.049,0,-.041],[1.494,.115,.139,0,-.027]],7)
 loft(assault?0xb52c24:color,[[1.635,.144,.156],[1.704,.155,.157],[1.77,.104,.113,.031,.015]],8)
 if(assault){
  // Gold epaulettes and a sheathed blade distinguish the assault party.
  for(const side of [-1,1])loft(brass,[[1.361,.106,.125,side*.206],[1.424,.079,.089,side*.193]],6)
  loft(leather,[[.38,.026,.035,-.247,.181],[1.02,.045,.049,-.212,-.101]],5)
  loft(brass,[[.99,.069,.071,-.212,-.1],[1.04,.069,.071,-.212,-.1]],5)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geo.setIndex(faces)
 geo.computeVertexNormals()
 return geo
}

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
  if(batch&&hand.assault&&batch.instanceMatrix.count<assaultLimit(s)){
   view.node.remove(batch)
   batch.geometry.dispose()
   batch.dispose()
   batch=null
  }
  if(!batch){
   const limit=hand.assault?assaultLimit(s):Math.ceil(classes[s.kind].crew/3)
   batch=new T.InstancedMesh(outfit(s.color,v),cloth,limit)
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

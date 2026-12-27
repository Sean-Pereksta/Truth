import * as T from '../stonefall/three.module.js'
import {plotBattery} from './battery-aim.js'
import {approachGun} from './relief-path.js'
import {watchHand,pose} from './crew.js'
import {assigned,deckGuns,gunLine,gunnerPost,patterns} from './mounts.js'
import {freePoint} from './traversal.js'
import {broadPath,mountPath,flightTime,gunRange,siegeAim,siegeTarget} from './battle.js'
import {gunsOnSide,gunManned} from './stations.js'
import {flagship} from './voyage.js'

const iron=0x3d495c,oak=0x72351b,honey=0xc06a2c,gold=0xefad43,black=0x101325
const geometry=new Map(),steel=new T.MeshStandardMaterial({vertexColors:true,roughness:.36,metalness:.32})
steel.userData.shared=true
// Coloured barrels, plain carriages and solid rotary guns use distinct
// shader variants. Let the renderer keep their bindings across volleys.
const barrelSteel=steel.clone(),rotarySteel=steel.clone()

// Merge castings and brass details once. Three instanced draws per ship
// regardless of armament, with independent barrel pitch and loading motion.
function casting(type){
 if(geometry.has(type))return geometry.get(type)
 const pos=[],normal=[],rgb=[],indices=[]
 function part(g,x,y,z,col,rx=0){
  const base=pos.length/3
  for(const i of g.index.array)indices.push(base+i)
  g.rotateX(rx);g.translate(x,y,z)
  const c=new T.Color(col)
  for(let i=0;i<g.attributes.position.count;i++)rgb.push(c.r,c.g,c.b)
  pos.push(...g.attributes.position.array);normal.push(...g.attributes.normal.array)
  g.dispose()
 }
 const box=(x,y,z,w,h,d,col)=>part(new T.BoxGeometry(w,h,d),x,y,z,col)
 const cylinder=(x,y,z,r1,r2,h,col,horizontal=false)=>
  part(new T.CylinderGeometry(r1,r2,h,type==='barrel'?24:type.startsWith('far')?7:type.startsWith('rail')?10:14),x,y,z,col,horizontal?-Math.PI/2:0)
 if(type==='farTruck'){
  box(0,.377,0,.64,.46,.8,oak)
  box(0,.792,0,.571,.449,.68,honey)
  box(0,1.087,0,.49,.316,.45,oak)
  cylinder(0,1.203,0,.31,.31,.062,gold)
  for(const d of [-1,1])for(const z of [-.26,.26])part(new T.CylinderGeometry(.195,.195,.119,7).rotateZ(Math.PI/2),d*.32,.201,z,iron)
 }else if(type==='farBarrel'){
  cylinder(0,0,-.202,.145,.216,1.547,iron,true)
  cylinder(0,0,-.962,.17,.17,.075,0x56677a,true)
  cylinder(0,0,-1,.119,.119,.01,black,true)
  for(const z of [-.25,.364])cylinder(0,0,z,.221,.221,.057,gold,true)
 }else if(type==='railTruck'){
  // Preserve the working silhouette, tires and yoke. At this distance a
  // wheel bolt is less than a pixel across.
  const band=0x273040
  const axle=(x,y,z,r,len,c)=>part(new T.CylinderGeometry(r,r,len,8).rotateZ(Math.PI/2),x,y,z,c)
  cylinder(0,.05,0,.41,.425,.1,band)
  cylinder(0,.119,0,.367,.394,.051,gold)
  box(0,.335,0,.64,.27,.89,oak)
  box(0,.485,0,.67,.068,.91,honey)
  for(const d of [-1,1]){
   for(const z of [-.29,.29]){
    axle(d*.318,.211,z,.203,.126,band)
    axle(d*.39,.211,z,.164,.02,0x92502c)
    axle(d*.415,.211,z,.066,.036,gold)
    box(d*.302,.721,z*.866,.022,.39,.062,band)
   }
   box(d*.217,.681,0,.161,.398,.76,0x87421e)
   box(d*.217,.941,0,.147,.21,.607,honey)
   box(d*.217,1.115,0,.141,.233,.454,0x9f4f25)
   box(d*.217,1.232,0,.154,.07,.456,gold)
   box(d*.217,1.32,0,.135,.166,.311,band)
   axle(d*.242,1.36,0,.116,.171,iron)
   axle(d*.342,1.36,0,.063,.036,gold)
  }
  box(0,1.057,0,.438,.118,.47,oak)
  box(0,.411,.456,.66,.081,.023,band)
 }else if(type==='railBarrel'){
  cylinder(0,0,-.214,.141,.208,1.39,iron,true)
  cylinder(0,0,.126,.203,.22,.613,0x303849,true)
  cylinder(0,0,.43,.219,.167,.15,iron,true)
  for(const [z,r] of [[-.854,.158],[-.383,.174],[-.19,.212],[.21,.225],[.413,.23]]){
   cylinder(0,0,z,r,r,.049,0x67778d,true)
   cylinder(0,0,z+.024,r+.002,r+.002,.012,gold,true)
  }
  cylinder(0,0,-.924,.182,.146,.081,iron,true)
  cylinder(0,0,-.972,.181,.183,.05,0x67778d,true)
  cylinder(0,0,-1,.125,.125,.009,0x06060a,true)
  cylinder(0,0,.504,.145,.159,.068,black,true)
  cylinder(0,0,.604,.075,.084,.16,gold,true)
  box(0,.15,-.74,.026,.069,.031,gold)
  box(0,.212,.33,.074,.029,.047,0x92602a)
 }else if(type==='rotor'){
  // Six dark bores, separated by three drilled brass spiders.
  cylinder(0,0,-.92,.048,.048,1.4,iron,true)
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3,x=.134*Math.cos(a),y=.134*Math.sin(a)
   cylinder(x,y,-.939,.052,.059,1.47,0x263443,true)
   cylinder(x,y,-1.64,.057,.057,.085,gold,true)
   cylinder(x,y,-1.686,.041,.041,.012,black,true)
   cylinder(x,y,-.32,.062,.062,.15,0xbc6e32,true)
  }
  for(const z of [-.48,-1.14,-1.52]){
   cylinder(0,0,z,.208,.208,.079,gold,true)
   cylinder(0,0,z-.046,.189,.19,.022,iron,true)
  }
 }else if(type==='cradle'){
  cylinder(0,-.239,0,.203,.242,.18,iron)
  cylinder(0,-.298,0,.252,.252,.045,gold)
  cylinder(0,0,.055,.249,.28,.64,0x172b33,true)
  for(const z of [-.247,.25,.369])cylinder(0,0,z,.279,.279,.038,gold,true)
  for(const x of [-.21,.21]){
   box(x,.036,.52,.075,.09,.29,honey)
   cylinder(x,0,.665,.055,.055,.28,oak)
   for(const y of [-.14,.14])cylinder(x,y,.665,.061,.061,.03,gold)
  }
  box(0,.368,.016,.18,.31,.3,0xa95524)
  for(let i=0;i<7;i++)cylinder(0,.27+.038*i,0,.019,.019,.35,gold,true)
  box(0,.536,.02,.226,.053,.37,gold)
  box(.311,0,.04,.16,.05,.054,gold)
  box(.401,-.11,.04,.054,.255,.054,gold)
  box(.483,-.234,.04,.208,.063,.069,oak)
  for(const side of [-1,1])for(let j=0;j<5;j++)cylinder(side*.261,.04,-.17+j*.083,.02,.02,.05,gold)
 }else if(type==='siegeBed'){
  // The heavy carriage sits on runners, with iron pinions beneath the
  // trunnions and a gilded traverse ring bolted straight to the bow.
  box(0,.18,0,2.78,.36,5.26,oak)
  cylinder(0,.48,0,1.26,1.39,.24,iron)
  cylinder(0,.63,0,1.27,1.27,.09,gold)
  for(const side of [-1,1]){
   box(side*1.21,.4,0,.29,.2,5.21,iron)
   box(side*.99,1.31,0,.45,1.42,2.65,0x15545a)
   box(side*.99,2.03,0,.47,.16,2.67,gold)
   box(side*.99,2.2,0,.41,.22,.66,black)
   for(const z of [-2.1,-1.6,1.6,2.1])cylinder(side*1.21,.53,z,.075,.085,.09,gold)
   for(const z of [-1.18,0,1.18])box(side*1.2,1.36,z,.1,1.4,.15,gold)
  }
 }else if(type==='siegeBore'){
  const verdigris=0x138784
  cylinder(0,0,-1.94,.58,.86,6.91,0x243744,true)
  cylinder(0,0,1.63,.84,.54,.53,iron,true)
  cylinder(0,0,1.99,.35,.24,.38,gold,true)
  cylinder(0,0,-5.59,.79,.58,.82,iron,true)
  cylinder(0,0,-5.98,.83,.83,.14,gold,true)
  cylinder(0,0,-6.055,.57,.57,.017,black,true)
  for(const [z,r] of [[-5.18,.66],[-3.75,.71],[-2.31,.78],[-1.15,.81],[.47,.9],[1.36,.93]]){
   cylinder(0,0,z,r,r,.12,gold,true)
   cylinder(0,0,z+.13,r-.015,r-.015,.08,verdigris,true)
  }
  // Two coiling bronze arms and a pair of slit pupils flank the breech.
  for(const side of [-1,1]){
   for(let i=0;i<23;i++){
    const t=i/22,a=t*6.9+.21,r=.84-.25*t
    const x=side*Math.cos(a)*r,y=Math.sin(a)*r,z=1.17-t*6.16
    cylinder(x,y,z,.156-.078*t,.162-.078*t,.34,verdigris,true)
    if(i%2===0)cylinder(x*1.12,y*1.12,z,.084,.084,.11,gold,true)
   }
   cylinder(side*.48,.52,1.78,.211,.211,.15,gold,true)
   cylinder(side*.48,.52,1.87,.139,.139,.11,0xf44816,true)
   box(side*.48,.53,1.94,.049,.23,.035,black)
  }
  box(0,.81,-5.82,.078,.21,.09,gold)
 }else if(type==='pedestal'){
  // A short oak truck, iron tires and a bolted swivel yoke share a
  // narrow footprint. The carriage turns with the gun on its race.
  const band=0x273040
  const axle=(x,y,z,r,len,c)=>part(new T.CylinderGeometry(r,r,len,10).rotateZ(Math.PI/2),x,y,z,c)
  cylinder(0,.05,0,.41,.425,.1,band)
  cylinder(0,.119,0,.367,.394,.051,gold)
  box(0,.335,0,.64,.27,.89,oak)
  box(0,.485,0,.67,.068,.91,honey)
  for(const d of [-1,1]){
   for(const z of [-.29,.29]){
    const x=d*.318
    axle(x,.211,z,.203,.126,band)
    axle(x+d*.069,.211,z,.164,.019,0x92502c)
    axle(x+d*.084,.211,z,.095,.04,iron)
    axle(x+d*.105,.211,z,.052,.015,gold)
    for(let i=0;i<6;i++){
     const a=i*Math.PI/3
     axle(x+d*.087,.211+.128*Math.sin(a),z+.128*Math.cos(a),.014,.015,0xe7ac65)
    }
   }
   box(d*.217,.681,0,.161,.398,.76,0x87421e)
   box(d*.217,.941,0,.147,.21,.607,honey)
   box(d*.217,1.115,0,.141,.233,.454,0x9f4f25)
   for(const z of [-.251,.251]){
    box(d*.302,.721,z,.022,.39,.062,band)
    for(const y of [.59,.807])axle(d*.316,y,z,.022,.023,gold)
   }
   for(const y of [.393,.551,.757,.88,1.024]){
    const x=y<.5?.321:y<.94?.3:.291
    const w=y<.5?.87:y<.94?.72:.54
    box(d*x,y,0,.007,.013,w,0x502a1f)
    box(d*x,y+.014,0,.008,.011,w,0xd38845)
   }
   for(const z of [-.267,.267])axle(d*.302,.648,z,.023,.051,gold)
   box(d*.217,1.232,0,.154,.07,.456,gold)
   box(d*.217,1.32,0,.135,.166,.311,band)
   axle(d*.242,1.36,0,.116,.171,iron)
   axle(d*.342,1.36,0,.063,.036,gold)
   axle(d*.36,1.36,0,.037,.022,black)
   part(new T.TorusGeometry(.067,.013,5,10),d*.216,.658,.407,iron)
  }
  box(0,1.057,0,.438,.118,.47,oak)
  box(0,.411,.456,.66,.081,.023,band)
  for(const d of [-1,1])box(d*.221,.411,.47,.041,.041,.03,gold)
 }else if(type==='barrel'){
  const lip=0x67778d
  cylinder(0,0,-.214,.141,.208,1.39,iron,true)
  cylinder(0,0,.126,.203,.22,.613,0x303849,true)
  cylinder(0,0,.43,.219,.167,.15,iron,true)
  for(const [z,r] of [[-.854,.158],[-.383,.174],[-.19,.212],[.21,.225],[.413,.23]]){
   cylinder(0,0,z,r,r,.029,lip,true)
   cylinder(0,0,z-.023,r+.002,r,.015,black,true)
   cylinder(0,0,z+.024,r,r,.012,gold,true)
  }
  cylinder(0,0,-.924,.182,.146,.081,iron,true)
  cylinder(0,0,-.972,.181,.183,.05,lip,true)
  cylinder(0,0,-.997,.148,.148,.005,0x161b2b,true)
  cylinder(0,0,-1,.125,.125,.009,0x06060a,true)
  for(const d of [-1,1]){
   for(let i=0;i<7;i++){
    const a=(i-3)*.076
    box(d*.204,.018+.045*Math.cos(a*8),a*.67,.006,.011,.058,0xbc914f)
   }
   box(.078*d,.186,.026,.011,.013,.261,gold)
  }
  cylinder(0,0,.504,.145,.159,.068,black,true)
  cylinder(0,0,.552,.059,.076,.08,gold,true)
  cylinder(0,0,.61,.089,.085,.085,iron,true)
  cylinder(0,0,.662,.045,.07,.045,gold,true)
  box(0,.15,-.74,.026,.069,.031,gold)
  box(0,.212,.33,.074,.029,.047,0x92602a)
  for(const side of [-1,1])box(side*.028,.237,.33,.018,.034,.021,gold)
  for(const d of [-1,1]){
   box(.105*d,-.042,.541,.04,.049,.283,oak)
   cylinder(.105*d,-.042,.689,.03,.031,.028,gold,true)
  }
 }else{
  cylinder(0,0,-.05,.026,.026,1.58,honey,true)
  cylinder(0,0,.67,.084,.084,.26,black,true)
 }
 const g=new T.BufferGeometry()
 for(const [k,a] of [['position',pos],['normal',normal],['color',rgb]])g.setAttribute(k,new T.Float32BufferAttribute(a,3))
 g.setIndex(indices)
 g.userData.shared=true
 geometry.set(type,g)
 return g
}
const built=new WeakMap()
function install(root,s,level,batched){
 const guns=deckGuns(s),group=new T.Group()
 root.add(group);group.name='Upper battery'
 function set(type,material=steel){
  const mesh=new T.InstancedMesh(casting(type),material,guns.length)
  mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.castShadow=level===2
  group.add(mesh)
  return mesh
 }
 const siege=s.kind===20
 const carriage=set(siege?'siegeBed':level===2?'pedestal':'farTruck'),barrels=set(siege?'siegeBore':level===2?'barrel':'farBarrel',barrelSteel),staff=set('rammer')
 const helper=new T.Object3D(),operators=[]
 for(const [i,v] of guns.entries()){
  helper.position.set(v.x,s.deck,v.z)
  helper.rotation.y=v.base
  helper.updateMatrix()
  carriage.setMatrixAt(i,helper.matrix)
  if(level===2||s.faction&&level===1){
   const actor=watchHand(s.color,false,3+i,level,batched)
   group.add(actor)
   operators.push({actor,mount:v,level:0,index:60+i,hp:100,variant:i})
  }
 }
 const watch=root.userData.gunners=[]
 Object.defineProperty(s,'gunWatch',{value:watch,configurable:true})
 const state={ship:s,guns,group,siege,carriage,barrels,staff,operators,helper,watch,rotaries:new Map()}
 built.set(root,state)
 return state
}
const copper=new T.Color(0xffaf71),charcoal=new T.Color(0x332419),unworn=new T.Color(0xffffff)
function barrelScale(type){
 return type==='mortar'?1.58:type==='light'||type==='repeater'?.78:type==='carronade'?1.29:1
}
export function renderOrdnance(root,s,time,level,compact=false,batched=false){
 const state=built.get(root)||install(root,s,level,batched)
 const {guns,group,barrels,staff,operators,helper,watch}=state
 group.visible=!s.split
 if(level===2&&s.kind!==20&&compact!==state.compact){
  state.carriage.geometry=casting(compact?'farTruck':'pedestal')
  state.barrels.geometry=casting(compact?'farBarrel':'barrel')
  if(state.groups)for(const pair of state.groups)for(const mesh of pair)mesh.visible=false
  state.carriage.visible=state.barrels.visible=true
  state.compact=compact
 }
 if(level<2&&time-state.updated<.12&&group.visible&&state.batched===batched)return
 state.batched=batched
 watch.length=0
 if(!group.visible)return
 state.updated=time
 staff.count=0
 const poses=state.poses??=[]
 let dirty=false
 for(let i=0;i<guns.length;i++){
  const v=guns[i],spec=patterns[v.type],broken=v.damage>=1
  const recoil=v.fired==null?0:Math.max(0,1-(time-v.fired)/.62)**2
  const girth=barrelScale(v.type)
  const siege=v.type==='siege'
  if(state.headings?.[i]!==v.yaw){
   helper.position.set(v.x,s.deck,v.z);helper.rotation.set(0,v.yaw,0)
   helper.scale.setScalar(1);helper.updateMatrix()
   state.carriage.setMatrixAt(i,helper.matrix);state.carriage.instanceMatrix.needsUpdate=true
   ;(state.headings??=[])[i]=v.yaw
  }
  // Idle barrels stay in ship space as the hull pitches and rolls.
  // Upload only when a mount changed, recoiled or is being swabbed.
  const loading=v.ready>time&&!broken&&v.loading!=null&&time-v.loading>.38
  const prior=poses[i]??={}
  if(!spec.drum&&!loading&&prior.type===v.type&&prior.yaw===v.yaw&&prior.elevation===v.elevation&&
    prior.broken===broken&&prior.recoil===recoil&&prior.height===v.height)continue
  prior.type=v.type;prior.yaw=v.yaw;prior.elevation=v.elevation
  prior.broken=broken;prior.recoil=recoil;prior.height=v.height
  dirty=true
  helper.position.set(v.x,s.deck+(broken?(siege?1.51:.66):v.height||1.36),v.z)
  helper.rotation.set(broken?(siege?-.13:-.82):v.elevation,v.yaw,0,'YXZ')
  if(spec.drum){
   let mount=state.rotaries.get(v)
   if(!mount){
    const base=new T.Mesh(casting('cradle'),rotarySteel),rotor=new T.Mesh(casting('rotor'),rotarySteel)
    base.name='Tempest Gatling';rotor.name='Six rotating barrels'
    base.add(rotor);group.add(base)
    mount={base,rotor};state.rotaries.set(v,mount)
   }
   mount.base.position.copy(helper.position);mount.base.rotation.copy(helper.rotation)
   const kick=Math.max(0,1-(time-(v.fired??-1))/spec.cycle)
   mount.rotor.rotation.z=((v.volley||0)-kick*kick)*Math.PI/3
   mount.rotor.position.z=.05*kick
   // Only replace this barrel. Each fitting keeps its pedestal and operator.
   helper.scale.setScalar(0);helper.updateMatrix();barrels.setMatrixAt(i,helper.matrix)
   continue
  }
  helper.translateZ((siege?1.08:.31)*recoil)
  if(siege)helper.scale.setScalar(1)
  else helper.scale.set(girth,girth,spec.length)
  helper.updateMatrix()
  barrels.setMatrixAt(i,helper.matrix)
  barrels.setColorAt(i,broken?charcoal:v.type==='fire'||v.type==='repeater'?copper:unworn)
  if(loading){
   helper.scale.setScalar(siege?2.24:1)
   helper.translateZ(-spec.length-.46-.37*Math.sin(time*6.25))
   helper.updateMatrix()
   staff.setMatrixAt(staff.count++,helper.matrix)
  }
 }
 if(dirty){
  barrels.instanceMatrix.needsUpdate=true
  if(barrels.instanceColor)barrels.instanceColor.needsUpdate=true
 }
 if(staff.count)staff.instanceMatrix.needsUpdate=true
 for(const u of operators){
  const {mount:v,actor}=u
  actor.visible=assigned(s,v,time)
  if(!actor.visible){
   if(v.relief>time&&assigned(s,v,v.relief)){
    const at=gunnerPost(v),post=freePoint(s,0,at.x,at.z)
    if(post&&approachGun(actor,s,0,post,v.relief,time)){
     actor.visible=true;u.relieving=v.id;u.a=undefined
     u.x=actor.position.x;u.y=s.deck;u.z=actor.position.z
     if(!batched)pose(actor,time,1,'idle')
     watch.push(u)
    }
   }
   continue
  }
  u.relieving=null
  if(v.yaw!==u.a){
   const {x,z}=gunnerPost(v)
   const p=freePoint(s,0,x,z)
   if(!p){actor.visible=false;u.a=undefined;continue}
   u.x=p.x;u.y=s.deck;u.z=p.z;u.a=v.yaw
   u.distance=Math.hypot(v.x-p.x,v.z-p.z)
   actor.position.set(u.x,u.y,u.z)
   actor.rotation.y=u.a
  }
  u.loading=v.ready>time?1:0
  u.kick=Math.max(0,1-(time-(v.fired??-1))/.5)
  if(!batched)pose(actor,time,0,'train',0,0,u)
  watch.push(u)
 }
}

// From high above a closed deck only the outer barrels can be seen.
// Reorder the index once so recoil, elevation and damage still animate
// the original vertex ranges. The close-up reopens all carriage detail.
function framePorts(data,s,eye,scale){
 if(!data.guns?.length||data.wreck)return
 const dx=Math.max(0,Math.abs(eye.x)-s.beam*.5-1)
 const dz=Math.max(0,Math.abs(eye.z)-s.length*.5)
 const dy=eye.y-s.deck
 // Leave room to see inside an open breach even from the next deck.
 const torn=s.holes?.some(h=>!h.patched)
 const range=torn?(data.outer?64:76):(data.outer?22:29)
 const outside=dy>2&&dx*dx+dy*dy+dz*dz>(range*scale)**2&&!s.sinking&&!s.split
 if(!!data.outer===outside)return
 data.outer=outside
 for(const row of data.guns){
  if(!row.bank)continue
  const g=row.bank.geometry
  if(!g.index){
   const n=g.attributes.position.count
   const order=n>=65535?new Uint32Array(n):new Uint16Array(n)
   let k=0
   for(const seg of row.segments)for(let i=seg.first;i<seg.exteriorEnd;i++)order[k++]=i
   row.exposed=k
   for(const seg of row.segments)for(let i=seg.exteriorEnd;i<seg.end;i++)order[k++]=i
   g.setIndex(new T.BufferAttribute(order,1))
  }
  g.setDrawRange(0,outside?row.exposed:Infinity)
 }
}

// Upper guns are instanced in mounting order. Keep those matrices as the
// authoritative set and split their draws only when a camera is on deck.
// Each viewport chooses independently after zoom, aim and ship roll.
const eye=new T.Vector3(),copy=new T.Matrix4(),paint=new T.Color()
export function frameBattery(root,camera,pixels=720){
 const state=built.get(root)
 if(!state?.group.visible)return
 root.worldToLocal(eye.copy(camera.position))
 const scale=Math.max(1,pixels/800)*Math.max(1,56/camera.fov)
 framePorts(root.userData,state.ship,eye,scale)
 if(state.compact||state.siege||!state.guns.length)return
 const {carriage,barrels,guns}=state
 const tiers=state.tiers??=new Uint8Array(guns.length)
 let near=0
 for(let i=0;i<guns.length;i++){
  const {x,z}=guns[i],height=carriage.instanceMatrix.array[16*i+13]+1.36
  const distance=(eye.x-x)**2+(eye.y-height)**2+(eye.z-z)**2
  tiers[i]=+(distance>((tiers[i]?16:20)*scale)**2)
  near+=1-tiers[i]
 }
 const mixed=near>0&&near<guns.length
 carriage.visible=barrels.visible=!mixed
 if(state.groups)for(const pair of state.groups)for(const mesh of pair)mesh.visible=mixed
 if(!mixed){
  carriage.geometry=casting(near?'pedestal':'railTruck')
  barrels.geometry=casting(near?'barrel':'railBarrel')
  return
 }
 const groups=state.groups??=[['pedestal','barrel'],['railTruck','railBarrel']].map(pair=>pair.map((type,i)=>{
  const m=new T.InstancedMesh(casting(type),i?barrelSteel:steel,guns.length)
  m.name=type;m.receiveShadow=m.castShadow=true;m.frustumCulled=false
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  state.group.add(m)
  return m
 }))
 for(const [a,b] of groups)a.count=b.count=0
 for(let i=0;i<guns.length;i++){
  const [a,b]=groups[tiers[i]]
  carriage.getMatrixAt(i,copy)
  a.setMatrixAt(a.count++,copy)
  barrels.getMatrixAt(i,copy)
  b.setMatrixAt(b.count,copy)
  if(barrels.instanceColor){barrels.getColorAt(i,paint);b.setColorAt(b.count,paint)}
  b.count++
 }
 for(const [a,b] of groups){
  a.instanceMatrix.needsUpdate=b.instanceMatrix.needsUpdate=true
  if(b.instanceColor)b.instanceColor.needsUpdate=true
 }
}

// Merge visible medium-range gun decks across ships for this viewport.
// Only copy matrices. The real weapon, gunner, reload and recoil stay on
// the ship so a close camera or the other player can use the same post.
export function batteryBatch(scene){
 const batches=new Map(),frame=new T.Matrix4(),ink=new T.Color()
 const bounds=new T.Sphere()
 function collect(node,world,hidden,view){
  if(!node.visible)return
  const geo=node.geometry
  let group=batches.get(geo)
  if(node.count&&!group){
   group=new T.InstancedMesh(geo,node.material,1536)
   group.name='Fleet battery'
   group.count=0;group.frustumCulled=false;group.receiveShadow=true
   group.instanceMatrix.setUsage(T.DynamicDrawUsage)
   if(node.instanceColor){
    group.setColorAt(0,ink)
    group.instanceColor.setUsage(T.DynamicDrawUsage)
   }
   batches.set(geo,group)
   scene.add(group)
  }
  if(node.count&&group.count+node.count>group.instanceMatrix.count)return
  for(let i=0;i<node.count;i++){
   node.getMatrixAt(i,frame)
   frame.premultiply(world)
   if(view){
    if(!geo.boundingSphere)geo.computeBoundingSphere()
    if(!view.intersectsSphere(bounds.copy(geo.boundingSphere).applyMatrix4(frame)))continue
   }
   group.setMatrixAt(group.count,frame)
   if(node.instanceColor){node.getColorAt(i,ink);group.setColorAt(group.count,ink)}
   group.count++
  }
  node.visible=false;hidden.push(node)
 }
 return {
  begin(){for(const group of batches.values())group.count=0},
  draw(root,hidden,view){
   const state=built.get(root)
   if(!state?.group.visible)return
   root.updateWorldMatrix(true,false)
   const {matrixWorld}=root
   collect(state.carriage,matrixWorld,hidden,view)
   collect(state.barrels,matrixWorld,hidden,view)
   collect(state.staff,matrixWorld,hidden,view)
  },
  finish(){
   for(const group of batches.values()){
    group.visible=group.count>0
    if(!group.visible)continue
    for(const attr of [group.instanceMatrix,group.instanceColor])if(attr){
     attr.clearUpdateRanges?.()
     attr.addUpdateRange?.(0,attr.itemSize*group.count)
     attr.needsUpdate=true
    }
   }
  }
 }
}
const up=new T.Vector3(0,1,0)
export function gunCamera(camera,hero,c){
 const v=hero.mount
 hero.host.view.updateWorldMatrix(true,false)
 const {pivot,dir}=gunLine(hero.host,v)
 const aligned=c.first||c.precision
 const right=new T.Vector3().crossVectors(dir,up).normalize()
 // Offset normal to the pitched bore. A vertical lift alone vanishes
 // at high mortar angles and lets wide barrels cover the firing ray.
 const siege=v.type==='siege',rotary=v.type==='gatling'
 if(aligned){
  const lift=siege?1.24:rotary?.72:Math.max(.29,.286*barrelScale(v.type))
  const normal=new T.Vector3().crossVectors(right,dir)
  camera.position.copy(pivot).addScaledVector(dir,siege?-.65:-.39).addScaledVector(normal,lift)
 }else{
  camera.position.copy(pivot).addScaledVector(dir,siege?-5.41:-2.95).addScaledVector(right,.71)
  camera.position.y=Math.max(camera.position.y+(siege?2.24:1.04),pivot.y+.24)
 }
 camera.lookAt(pivot.addScaledVector(dir,siege?(aligned?100:28):aligned?(rotary?46:23):v.defence?10:30))
 const fov=c.precision?30:55
 if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
}

const coal=new T.Color(0x251e1e),red=new T.Color(0xff6415),hot=new T.Color(0xffba50)
const scale=new T.Vector3()
export function renderShot(mesh,i,m,b,t){
 const spin=b.ammo===1||b.ammo===6,pellet=b.ammo===2||b.ammo===9
 const k=b.siege?3.85:b.crewDamage?(pellet?.18:.42):pellet?.34:b.ammo===4?1.23:1
 if(spin)m.makeRotationY(t*19+i).scale(scale.set(3.67,.48,.54))
 else m.makeScale(k,k,k)
 m.setPosition(b.x,b.y,b.z)
 mesh.setMatrixAt(i,m)
 mesh.setColorAt(i,b.ammo===3?red:[5,8,10].includes(b.ammo)?hot:coal)
 if(i===mesh.count-1)mesh.instanceColor.needsUpdate=true
}

// The guide shows only the centre bore, without acquiring a target or
// forecasting enemy motion. A dashed arc ends at sea level or at fuse range.
const guides=new WeakMap()
function sightLine(group,color){
 const geometry=new T.BufferGeometry()
 const points=new T.BufferAttribute(new Float32Array(2*64*3),3)
 points.setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('position',points)
 const material=new T.LineBasicMaterial({color,transparent:true,opacity:.88,depthWrite:false})
 const line=new T.LineSegments(geometry,material)
 line.frustumCulled=false
 group.add(line)
 return line
}
function traceBroadside(line,b){
 const geometry=line.geometry,pos=geometry.attributes.position
 const sea=(b.vy+Math.sqrt(Math.max(0,b.vy*b.vy+2*b.gravity*b.y)))/b.gravity
 const end=Math.min(sea,b.life),span=Math.hypot(b.vx,b.vz)*end
 const n=Math.min(44,Math.max(14,Math.ceil(span/4)))
 let i=0
 function sample(t){
  pos.setXYZ(i++,b.x+b.vx*t,b.y+(b.vy-.5*b.gravity*t)*t,b.z+b.vz*t)
 }
 for(let j=0;j<n;j++){
  const a=j/n,z=(j+.61)/n
  sample(end*a)
  sample(end*z)
 }
 if(sea<=b.life){
  const r=Math.max(.58,Math.min(2.5,span*.013))
  const x=b.x+b.vx*end,z=b.z+b.vz*end
  for(let j=0;j<20;j++)for(let k=0;k<2;k++){
   const angle=(j+k)*Math.PI/10
   pos.setXYZ(i++,x+Math.sin(angle)*r,.45,z+Math.cos(angle)*r)
  }
 }
 geometry.setDrawRange(0,i)
 pos.needsUpdate=true
 line.visible=true
}
// A few small, outlined dots stay legible against sky, canvas and dark timber.
// The last point is a hollow ring so the target remains visible through it.
function deckSight(group){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(new Float32Array(3*33),3).setUsage(T.DynamicDrawUsage))
 const material=new T.ShaderMaterial({
  depthWrite:false,depthTest:false,transparent:true,
  uniforms:{last:{value:0},ratio:{value:1}},
  vertexShader:`
   uniform float last,ratio;
   varying float ring;
   void main(){
    ring=step(last,float(gl_VertexID));
    gl_PointSize=mix(4.,16.,ring)*ratio;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying float ring;
   void main(){
    float r=length(gl_PointCoord*2.-1.);
    float d=ring>.5?abs(r-.69)*3.4:r;
    if(d>1.)discard;
    vec3 tint=mix(vec3(1.,.88,.55),vec3(.055,.084,.098),smoothstep(.41,.82,d));
    gl_FragColor=vec4(tint,(.78+.19*ring)*(1.-smoothstep(.7,1.,d)));
   }`
 })
 const dots=new T.Points(geo,material)
 dots.name='Deck gun trajectory';dots.frustumCulled=false;dots.renderOrder=12
 dots.onBeforeRender=renderer=>material.uniforms.ratio.value=Math.max(1,renderer.getPixelRatio())
 group.add(dots)
 return dots
}
function plotDeck(dots,g,b,end=flightTime(g,b)){
 const span=end*Math.hypot(b.vx,b.vz)
 const count=Math.min(32,Math.max(4,Math.ceil(Math.sqrt(span)*2.3)))
 const pos=dots.geometry.attributes.position
 for(let i=0;i<=count;i++){
  const t=end*(i/count)**2
  pos.setXYZ(i,b.x+b.vx*t,b.y+(b.vy-.5*b.gravity*t)*t,b.z+b.vz*t)
 }
 pos.needsUpdate=true
 dots.material.uniforms.last.value=count
 dots.geometry.setDrawRange(0,count+1)
 dots.visible=true
}
export function drawSight(scene,g,hero,c){
 let rig=guides.get(scene)
 const s=hero?.host||flagship(g)
 const mounted=hero?.mount&&hero.mount.damage<1
 const battery=!hero&&c.battery&&s?plotBattery(g,s,c.battery):null
 const allowed=g.assist!==false&&!c.title&&s?.deck&&!s.sinking&&
  (mounted||battery||g.difficulty===0&&(hero?.level||!hero&&!c.manualSight&&!c.followRails&&g.dock==null))
 if(!allowed){if(rig)rig.group.visible=false;return}
 if(!rig){
  const group=new T.Group()
  group.name='Gunnery guides'
  scene.add(group)
  rig={group,port:sightLine(group,0xffc575),starboard:sightLine(group,0x8cfff0),deck:deckSight(group)}
  guides.set(scene,rig)
 }
 rig.group.visible=true
 rig.port.visible=rig.starboard.visible=rig.deck.visible=false
 if(battery){
  plotDeck(rig.deck,g,battery.ball,battery.end)
  return
 }
 if(hero?.mount){
  const v=hero.mount
  if(v.damage>=1)return
  const {muzzle,dir}=gunLine(s,v)
  plotDeck(rig.deck,g,mountPath(s,v,muzzle,dir))
  return
 }
 if(s.kind===20){
  const v=deckGuns(s)[0]
  if(v.damage>=1)return
  const aim=siegeAim(s,siegeTarget(g,s))
  if(!aim)return
  const {muzzle,dir}=gunLine(s,{...v,...aim})
  plotDeck(rig.deck,g,mountPath(s,v,muzzle,dir))
  return
 }
 const row=hero?.level||g.decks
 for(const side of [-1,1]){
  let middle
  for(const gun of gunsOnSide(s,side)){
   if(row&&gun.level!==row||!gunManned(s,gun))continue
   const state=s.batteries?.[gun.id]
   if(state?.queued||state?.ready>g.t)continue
   if(!middle||Math.abs(gun.z)<Math.abs(middle.z))middle=gun
  }
  if(middle)traceBroadside(side<0?rig.port:rig.starboard,
   broadPath(s,middle,g.ammo,gunRange(s,g.ammo)))
 }
}

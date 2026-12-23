import * as T from '../stonefall/three.module.js'
import {makePirate,pose} from './crew.js'
import {assigned,deckGuns,gunLine,gunnerPost,patterns} from './mounts.js'
import {freePoint} from './traversal.js'
import {broadPath,mountPath,flightTime,gunRange,siegeAim,siegeTarget} from './battle.js'
import {gunsOnSide,gunManned} from './stations.js'
import {flagship} from './voyage.js'

const iron=0x35444c,oak=0x69331d,honey=0xbb7541,gold=0xe7b052,black=0x15151c
const geometry=new Map(),steel=new T.MeshStandardMaterial({vertexColors:true,roughness:.53,metalness:.26})
steel.userData.shared=true

// Merge castings and brass details once. Three instanced draws per ship
// regardless of armament, with independent barrel pitch and loading motion.
function casting(type){
 if(geometry.has(type))return geometry.get(type)
 const pos=[],normal=[],rgb=[]
 function part(mesh,x,y,z,col,rx=0){
  const g=mesh.toNonIndexed()
  g.rotateX(rx);g.translate(x,y,z)
  const c=new T.Color(col)
  for(let i=0;i<g.attributes.position.count;i++)rgb.push(c.r,c.g,c.b)
  pos.push(...g.attributes.position.array);normal.push(...g.attributes.normal.array)
  mesh.dispose();g.dispose()
 }
 const box=(x,y,z,w,h,d,col)=>part(new T.BoxGeometry(w,h,d),x,y,z,col)
 const cylinder=(x,y,z,r1,r2,h,col,horizontal=false)=>
  part(new T.CylinderGeometry(r1,r2,h,12),x,y,z,col,horizontal?-Math.PI/2:0)
 if(type==='rotor'){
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
  cylinder(0,.1,0,.39,.43,.2,iron)
  cylinder(0,.23,0,.32,.4,.12,gold)
  cylinder(0,.655,0,.189,.25,.8,oak)
  for(const y of [.36,.88,1.03])cylinder(0,y,0,.246,.265,.075,y>.9?gold:iron)
  for(const side of [-1,1]){
   box(side*.224,1.196,0,.086,.411,.29,honey)
   box(side*.224,1.34,0,.091,.079,.304,gold)
  }
 }else if(type==='barrel'){
  cylinder(0,0,-.228,.136,.217,1.505,iron,true)
  for(const [z,r] of [[-.91,.164],[-.39,.181],[.235,.217],[.43,.233]]){
   cylinder(0,0,z,r,r,.049,gold,true)
  }
  cylinder(0,0,-.984,.17,.17,.052,iron,true)
  cylinder(0,0,-1.012,.108,.108,.005,black,true)
  cylinder(0,0,.56,.198,.105,.084,black,true)
  cylinder(0,0,.62,.071,.071,.113,gold,true)
  cylinder(0,0,.77,.038,.041,.205,oak,true)
  box(0,.151,-.74,.032,.086,.035,gold)
  box(0,.214,.348,.084,.04,.041,gold)
 }else{
  cylinder(0,0,-.05,.026,.026,1.58,honey,true)
  cylinder(0,0,.67,.084,.084,.26,black,true)
 }
 const g=new T.BufferGeometry()
 for(const [k,a] of [['position',pos],['normal',normal],['color',rgb]])g.setAttribute(k,new T.Float32BufferAttribute(a,3))
 g.userData.shared=true
 geometry.set(type,g)
 return g
}
const built=new WeakMap()
function install(root,s,level){
 const guns=deckGuns(s),group=new T.Group()
 root.add(group);group.name='Upper battery'
 function set(type){
  const mesh=new T.InstancedMesh(casting(type),steel,guns.length)
  mesh.frustumCulled=false;mesh.receiveShadow=true
  group.add(mesh)
  return mesh
 }
 const siege=s.kind===20
 const carriage=set(siege?'siegeBed':'pedestal'),barrels=set(siege?'siegeBore':'barrel'),staff=set('rammer')
 const helper=new T.Object3D(),operators=[]
 for(const [i,v] of guns.entries()){
  helper.position.set(v.x,s.deck,v.z)
  helper.rotation.y=v.base
  helper.updateMatrix()
  carriage.setMatrixAt(i,helper.matrix)
  if(level===2||s.faction&&level===1){
   const actor=makePirate(s.color,false,3+i,true)
   group.add(actor)
   operators.push({actor,mount:v,level:0,index:60+i,hp:100,variant:i})
  }
 }
 const watch=root.userData.gunners=[]
 Object.defineProperty(s,'gunWatch',{value:watch,configurable:true})
 const state={guns,group,carriage,barrels,staff,operators,helper,watch,rotaries:new Map()}
 built.set(root,state)
 return state
}
const copper=new T.Color(0xffaf71),charcoal=new T.Color(0x332419),unworn=new T.Color(0xffffff)
export function renderOrdnance(root,s,time,level){
 const state=built.get(root)||install(root,s,level)
 const {guns,group,barrels,staff,operators,helper,watch}=state
 group.visible=!s.split
 if(level<2&&time-state.updated<.12&&group.visible)return
 watch.length=0
 if(!group.visible)return
 state.updated=time
 staff.count=0
 for(let i=0;i<guns.length;i++){
  const v=guns[i],spec=patterns[v.type],broken=v.damage>=1
  const recoil=v.fired==null?0:Math.max(0,1-(time-v.fired)/.62)**2
  const girth=v.type==='mortar'?1.58:v.type==='light'||v.type==='repeater'?.78:v.type==='carronade'?1.29:1
  const siege=v.type==='siege'
  if(siege&&state.heading!==v.yaw){
   helper.position.set(v.x,s.deck,v.z);helper.rotation.set(0,v.yaw,0)
   helper.scale.setScalar(1);helper.updateMatrix()
   state.carriage.setMatrixAt(i,helper.matrix);state.carriage.instanceMatrix.needsUpdate=true
   state.heading=v.yaw
  }
  helper.position.set(v.x,s.deck+(broken?(siege?1.51:.66):v.height||1.36),v.z)
  helper.rotation.set(broken?(siege?-.13:-.82):v.elevation,v.yaw,0,'YXZ')
  if(spec.drum){
   let mount=state.rotaries.get(v)
   if(!mount){
    const base=new T.Mesh(casting('cradle'),steel),rotor=new T.Mesh(casting('rotor'),steel)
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
  if(v.ready>time&&!broken&&v.loading!=null&&time-v.loading>.38){
   helper.scale.setScalar(siege?2.24:1)
   helper.translateZ(-spec.length-.46-.37*Math.sin(time*6.25))
   helper.updateMatrix()
   staff.setMatrixAt(staff.count++,helper.matrix)
  }
 }
 barrels.instanceMatrix.needsUpdate=true
 if(barrels.instanceColor)barrels.instanceColor.needsUpdate=true
 if(staff.count)staff.instanceMatrix.needsUpdate=true
 for(const u of operators){
  const {mount:v,actor}=u
  actor.visible=assigned(s,v,time)
  if(!actor.visible)continue
  if(v.yaw!==u.a){
   const {x,z}=gunnerPost(v)
   const p=freePoint(s,0,x,z)
   if(!p){actor.visible=false;u.a=undefined;continue}
   u.x=p.x;u.y=s.deck;u.z=p.z;u.a=v.yaw
   actor.position.set(u.x,u.y,u.z)
   actor.rotation.y=u.a
  }
  pose(actor,time,0,v.ready>time?'load':'idle')
  watch.push(u)
 }
}

const up=new T.Vector3(0,1,0)
export function gunCamera(camera,hero,c){
 const v=hero.mount
 hero.host.view.updateWorldMatrix(true,false)
 const {pivot,dir}=gunLine(hero.host,v)
 const aligned=c.first||c.precision
 const right=new T.Vector3().crossVectors(dir,up).normalize()
 // Raise the shoulder camera above the breech and keep the bore visible
 // in first person. Mortars need a higher pivot to avoid clipping the deck.
 const siege=v.type==='siege',rotary=v.type==='gatling'
 camera.position.copy(pivot).addScaledVector(dir,siege?(aligned?-.65:-5.41):aligned?-.39:-2.95)
 camera.position.addScaledVector(right,aligned?0:.71)
 camera.position.y+=siege?(aligned?1.24:2.24):aligned?(rotary?.72:.29):1.04
 camera.position.y=Math.max(camera.position.y,pivot.y+.24)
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
function plotDeck(dots,g,b){
 const end=flightTime(g,b),span=end*Math.hypot(b.vx,b.vz)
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
 const allowed=g.assist!==false&&!c.title&&s?.deck&&!s.sinking&&
  (mounted||g.difficulty===0&&(hero?.level||!hero&&!c.followRails&&g.dock==null))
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

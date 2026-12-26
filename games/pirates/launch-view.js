import * as T from '../stonefall/three.module.js'
import {launchSeats} from './launch.js'

// Launch coordinates are metres relative to the waterline. The short sprit
// and sail remain below the captain's sight line. The rig lies along the
// gunwales until the falls let go.
const {sin,cos,PI}=Math
const oak=0x965531,teak=0xd39758,navy=0x173642,green=0x13747a,tar=0x342624
const gold=0xf2ba56,iron=0x3e4c53,hemp=0xd6b782,cloth=0xffebbd
const cache=new Map(),berths=new WeakMap()
const wood=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.68,metalness:.08})
wood.userData.shared=true
const vertical=new T.Vector3(0,1,0)
function build(key,draw){
 if(cache.has(key))return cache.get(key)
 const pos=[],colors=[],tint=new T.Color(),point=new T.Vector3(),dir=new T.Vector3(),q=new T.Quaternion()
 function add(p,c){
  pos.push(...p);tint.set(c);colors.push(tint.r,tint.g,tint.b)
 }
 function face(c,a,b,d,e){
  for(const p of [a,b,d,a,d,e])add(p,c)
 }
 function part(shape,c,x,y,z,rotation){
  const a=shape.attributes.position
  for(let i=0;i<(shape.index?.count||a.count);i++){
   point.fromBufferAttribute(a,shape.index?shape.index.getX(i):i)
   if(rotation)point.applyQuaternion(rotation)
   add([point.x+x,point.y+y,point.z+z],c)
  }
  shape.dispose()
 }
 function box(c,x,y,z,w,h,d){
  part(new T.BoxGeometry(w,h,d),c,x,y,z)
 }
 function rod(c,a,b,r,end=r,n=7){
  dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
  const length=dir.length()
  q.setFromUnitVectors(vertical,dir.normalize())
  part(new T.CylinderGeometry(end,r,length,n),c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,q)
 }
 function ring(c,x,y,z,r,w,axis){
  q.setFromAxisAngle(axis==='x'?new T.Vector3(0,1,0):new T.Vector3(1,0,0),PI/2)
  part(new T.TorusGeometry(r,w,4,14),c,x,y,z,q)
 }
 draw({face,box,rod,ring})
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.computeVertexNormals()
 geo.computeBoundingSphere()
 geo.userData.shared=true
 cache.set(key,geo)
 return geo
}
function fitted(group,name,geo,shadow=true){
 const m=new T.Mesh(geo,wood)
 m.name=name;m.castShadow=shadow;m.receiveShadow=true
 group.add(m)
 return m
}

export function sweeps(){
 const geometry=build('rowing sweep',({rod,face})=>{
  rod(oak,[0,-.664,0],[0,1.59,0],.047,.035)
  rod(teak,[0,-.693,0],[0,-.615,0],.055,.042)
  for(const y of [-.076,.06,1.46])rod(hemp,[0,y,0],[0,y+.05,0],.062)
  // Broad, shoal-draft blades with a wear strip on both faces.
  for(const d of [-1,1]){
   const edge=([x,y,z])=>[d*x,y,z]
   for(const s of [-1,1]){
    face(teak,edge([.029,1.42,0]),edge([.025,1.57,.095*s]),edge([.021,2.064,.117*s]),edge([.021,2.13,0]))
    face(green,edge([.023,1.97,0]),edge([.022,1.97,.115*s]),edge([.021,2.046,.113*s]),edge([.023,2.046,0]))
   }
  }
 })
 const material=wood.clone()
 material.side=T.DoubleSide
 material.userData.shared=false
 const batch=new T.InstancedMesh(geometry,material,16)
 batch.name='Working sweeps'
 batch.frustumCulled=false
 batch.castShadow=batch.receiveShadow=true
 return batch
}

// The bow narrows to a stem. The stern terminates in a square transom.
const stations=[[-2.19,.025,.8],[-1.97,.256,.716],[-1.66,.478,.624],[-1.24,.655,.564],
 [-.72,.757,.531],[0,.81,.513],[.67,.797,.52],[1.26,.747,.545],[1.81,.628,.61],[2.15,.533,.661]]
function hull(detail,stowed){
 return build('hull'+detail+stowed,({face,box,rod,ring})=>{
  const layers=detail?[
   [.09,-.33,tar],[.48,-.25,oak],[.72,-.12,0x603724],[.84,.019,0x865339],
   [.92,.15,0xb56c39],[.966,.27,0xa3582a],[.99,.365,0xc58343],
   [1,.388,gold],[1,.471,green],[1,.488,gold],[1,.513,navy]
  ]:[[.09,-.33,tar],[.8,-.06,oak],[1,.375,0xb56833],[1,.407,gold],[1,.513,green]]
  const frame=(i,k,side)=>{
   const [z,w,h]=stations[i],[fraction,y]=layers[k]
   const rise=h-.513,shrink=Math.max(0,-y)*.333
   return [side*fraction*w,y+rise*(1+Math.max(0,-y)),z*(1-shrink)]
  }
  for(const side of [-1,1]){
   for(let i=1;i<stations.length;i++){
    for(let k=1;k<layers.length;k++){
     face(layers[k][2],frame(i-1,k-1,side),frame(i,k-1,side),frame(i,k,side),frame(i-1,k,side))
    }
    const [z,w,h]=stations[i],[z0,w0,h0]=stations[i-1]
    face(teak,[side*w0,h0,z0],[side*w,h,z],[side*(w-.07),h,z],[side*(w0-.07),h0,z0])
    if(detail){
     rod(navy,[side*w0,h0-.03,z0],[side*w,h-.03,z],.035,.035,5)
     if(i<stations.length-1)rod(oak,[side*(w-.045),h-.014,z],[side*w*.66,.094,z*.93],.031,.036,5)
    }
   }
  }
  for(const i of [0,stations.length-1])for(let k=1;k<layers.length;k++)
   face(layers[k][2],frame(i,k-1,-1),frame(i,k-1,1),frame(i,k,1),frame(i,k,-1))
  box(tar,0,-.27,.04,.097,.15,3.87)
  if(!detail){
   box(teak,0,.346,0,1.44,.06,.61)
   for(const z of [-1.12,1.12])box(teak,0,.36,z,1.25,.06,.26)
   return
  }
  for(let i=-3;i<=3;i++){
   const len=3.66-.056*i*i
   box(i%2?0x9a592d:0xab6532,i*.16,.141,.084,.148,.054,len)
  }
  // Three thwarts, with a level nonslip platform for the pilot in the middle.
  for(const z of [-1.12,1.12]){
   box(teak,0,.367,z,1.298,.066,.293)
   box(oak,0,.337,z,1.3,.031,.315)
   for(const side of [-1,1]){
    rod(gold,[side*.54,.397,z],[side*.54,.41,z],.023)
    box(oak,side*.477,.245,z,.077,.19,.18)
   }
  }
  for(let j=-2;j<=2;j++)box(j%2?teak:0xe0a970,0,.35,j*.145,1.486,.06,.136)
  for(const side of [-1,1]){
   box(oak,.49*side,.236,0,.076,.17,.78)
   rod(gold,[.644*side,.372,.3],[.644*side,.39,.3],.021)
   rod(gold,[.644*side,.372,-.3],[.644*side,.39,-.3],.021)
   // Oars lie fixed in matching brass cradles along the sides.
   rod(teak,[side*.564,.449,-1.24],[side*.548,.49,1.25],.026,.032)
   box(green,side*.55,.49,1.383,.117,.046,.5)
   box(gold,side*.55,.49,1.52,.12,.049,.046)
   for(const z of [-.85,.86]){
    rod(iron,[side*.573,.394,z],[side*.573,.519,z],.031)
    rod(gold,[side*.573,.509,z],[side*.573,.546,z],.039)
   }
  }
  // Coiled painter on the bow, stern rudder and a weatherproof canvas bundle.
  for(let k=0;k<4;k++)ring(hemp,.194,.419+.029*k,-1.12,.116-.005*k,.018)
  rod(hemp,[.25,.49,-1.12],[0,.715,-2.09],.014)
  box(iron,0,.625,-2.122,.076,.41,.075)
  box(gold,0,.834,-2.122,.088,.044,.085)
  box(oak,0,.093,2.195,.064,.945,.125)
  rod(teak,[0,.586,2.186],[0,.637,1.428],.045,.031)
  for(const y of [.137,.428])box(iron,0,y,2.188,.108,.073,.123)
  rod(0x9d392c,[-.408,.307,1.772],[.408,.307,1.772],.142,.137,10)
  for(const x of [-.252,.252])rod(hemp,[x-.028,.307,1.772],[x+.028,.307,1.772],.147,.147,10)
  if(stowed){
   rod(cloth,[-.26,.42,-1.5],[-.26,.42,1.06],.085)
   for(const z of [-1.17,-.22,.77])rod(oak,[-.26,.42,z],[-.26,.42,z+.052],.093)
  }
 })
}

// A short, reefed spritsail over the fore thwart rather than a tall mainmast.
// Cloth is cut into curved strips with a contrasting foot and leech.
function sail(){
 return build('sprit',({face,rod})=>{
  rod(oak,[0,0,0],[0,1.434,0],.041,.026)
  rod(gold,[0,1.409,0],[0,1.47,0],.04)
  rod(teak,[0,.102,0],[.81,1.197,0],.021)
  rod(hemp,[0,1.31,0],[.777,1.157,0],.01)
  const p=(x,y)=>[.02+.744*x,.339+(.992-.205*x)*y,-.143*sin(PI*x)*sin(.6+2*y)]
  for(let ix=0;ix<8;ix++)for(let iy=0;iy<7;iy++){
   const x=ix/8,y=iy/7
   face(iy===0||ix===7?green:ix%2?cloth:0xffdd9c,p(x,y),p(x+.125,y),p(x+.125,y+1/7),p(x,y+1/7))
  }
  rod(hemp,[.757,.344,0],[.155,0,.193],.011)
 })
}
function davits(detail){
 return build('davits'+detail,({rod,box})=>{
  for(const z of [-1.11,1.11]){
   const foot=[-.969,-.71,z],knee=[-.953,1.205,z],shoulder=[-.64,1.51,z],head=[.011,1.5,z]
   rod(iron,foot,knee,.066,.055)
   rod(iron,knee,shoulder,.055)
   rod(iron,shoulder,head,.054)
   rod(iron,[-.964,.858,z],[-.32,1.478,z],.032)
   box(gold,-.951,1.149,z,.134,.11,.125)
   box(tar,.021,1.468,z,.186,.175,.11)
   if(detail){
    rod(gold,[.021,1.466,z-.072],[.021,1.466,z+.072],.053)
    rod(hemp,[-.977,.139,z],[.032,1.532,z],.013)
    box(iron,-.976,-.55,z,.198,.195,.177)
   }
  }
 })
}
function sling(){
 return build('sling',({rod})=>{
  rod(hemp,[0,0,0],[0,1,0],.018)
  rod(hemp,[.055,0,0],[.055,1,0],.013)
 })
}
function bridle(){
 return build('bridle',({rod,box})=>{
  for(const z of [-1.11,1.11]){
   box(iron,0,.937,z,.123,.155,.093)
   for(const x of [-.57,.57])rod(hemp,[0,.944,z],[x,.47,z],.019)
  }
 })
}
function install(root,seat,detail){
 const frame=new T.Group()
 frame.name='Boat davits '+seat.index
 frame.position.set(seat.x,seat.y,seat.z)
 root.add(frame)
 const post=fitted(frame,'Sheaves',davits(detail),detail)
 post.scale.x=seat.side
 const boat=fitted(frame,'Stowed launch',hull(detail,true),detail)
 const ropes=detail?[-1.11,1.11].map(z=>{
  const line=fitted(frame,'Falls',sling(),false)
  line.position.set(0,1.408,z)
  return line
 }):[]
 const hooks=detail?fitted(frame,'Sling',bridle(),false):null
 return {boat,ropes,hooks}
}
const towardHook=new T.Vector3()
export function drawStowed(root,s,t,level){
 if(!level)return
 const seats=launchSeats(s,true)
 if(!seats.length)return
 let rigs=berths.get(root)
 if(!rigs){rigs=[];berths.set(root,rigs)}
 for(const seat of seats){
  const {boat,ropes,hooks}=rigs[seat.index]??=install(root,seat,level===2)
  const elapsed=s.boatDrop?.index===seat.index?t-s.boatDrop.at:Infinity
  const lowering=seat.empty&&elapsed>=0&&elapsed<1
  boat.visible=!seat.empty
  if(!hooks)continue
  hooks.visible=!seat.empty||lowering
  const progress=lowering?elapsed*elapsed*(3-2*elapsed):0
  const angle=-seat.side*.52*progress
  hooks.position.set(seat.side*2.35*progress,-seat.y*progress,0)
  hooks.rotation.y=angle
  for(const line of ropes){
   line.visible=hooks.visible
   if(!line.visible)continue
   const z=line.position.z
   towardHook.set(hooks.position.x+z*sin(angle),hooks.position.y-.47,z*(cos(angle)-1))
   line.scale.y=towardHook.length()
   line.quaternion.setFromUnitVectors(vertical,towardHook.normalize())
  }
 }
}

// Dynamic ribbons and spray are one bounded transparent draw. Sample the
// ocean along the trail so foam never hangs in the air over a trough.
function wake(){
 const segments=22,count=(segments*2*2*6+34*3)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage))
 geo.setAttribute('color',new T.BufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage))
 const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false})
 mat.forceSinglePass=true
 const mesh=new T.Mesh(geo,mat)
 mesh.name='Launch wake';mesh.frustumCulled=false;mesh.renderOrder=6
 return mesh
}
function foam(mesh,boat,t,water,rootY,speed){
 mesh.visible=!(boat.lowering>0)
 if(!mesh.visible)return
 const geo=mesh.geometry,pos=geo.attributes.position,color=geo.attributes.color
 const ca=cos(boat.a),sa=sin(boat.a),direction=boat.speed<0?-1:1
 const height=(x,z)=>water?water(boat.x+x*ca+z*sa,boat.z+z*ca-x*sa)-rootY:0
 let i=0
 function vertex(x,y,z,alpha){
  pos.setXYZ(i,x,y,z)
  color.setXYZW(i++,.66,.955,1,alpha)
 }
 for(const side of [-1,1]){
  let oldX,oldY,oldZ,oldW,oldA
  for(let j=0;j<=22;j++){
   const u=j/22
   const z=(-1.92+u*(4.1+speed*6.18))*direction
   const ripple=t*4.63-11*u+side*.58
   const x=side*(Math.min(.8,.39+u*1.4)+speed*u*u*1.95+.077*sin(ripple))
   const width=side*(.024+.036*sin(PI*u)+speed*(.168+.12*sin(PI*u)))*(.89+.25*sin(ripple*5))
   const y=height(x,z)+.064+.029*sin(ripple)
   const alpha=(.16+speed*.68)*Math.sin((1-u)*2.5)*(.8+.2*cos(3*ripple))
   if(j>0)for(const sign of [-1,1]){
    vertex(oldX,oldY,oldZ,oldA);vertex(oldX+oldW*sign,oldY,oldZ,0);vertex(x,y,z,alpha)
    vertex(x,y,z,alpha);vertex(oldX+oldW*sign,oldY,oldZ,0);vertex(x+width*sign,y,z,0)
   }
   oldX=x;oldY=y;oldZ=z;oldA=alpha;oldW=width
  }
 }
 if(speed>.08)for(let n=0;n<34;n++){
  const f=(t*(1.95+.2*sin(n))+n*.618)%1,side=n%2?1:-1
  const x=side*(.59+f*(.72+.34*cos(13*n))),z=direction*(-1.55+f*(2.85+speed*1.76))
  const y=height(x,z)+.06+speed*(1.63+.57*sin(n*17))*f*(1-f)
  const sz=.023+.03*speed,a=speed*(1-f)*.91
  vertex(x-sz,y,z,a);vertex(x+sz,y,z,a);vertex(x+side*sz,y+.062,z+.164*direction,0)
 }
 geo.setDrawRange(0,i)
 pos.needsUpdate=color.needsUpdate=true
}
export function makeLaunch(){
 const model=new T.Group(),body=new T.Group()
 model.name='Ship’s launch'
 model.add(body)
 fitted(body,'Clinker hull',hull(true,false))
 const rig=fitted(body,'Reefed spritsail',sail())
 rig.position.set(0,.404,-1.126)
 const trail=wake()
 model.add(trail)
 model.userData.launch={body,rig,trail}
 return model
}
export function poseLaunch(model,boat,time){
 const {body,rig,trail}=model.userData.launch
 const speed=Math.min(1,Math.abs(boat.speed||0)/24),lift=boat.lowering||0
 const surface=boat.surface
 model.position.set(boat.x,boat.y,boat.z)
 model.rotation.y=boat.a
 let pitch=0,roll=0
 if(surface&&!lift){
  const x=sin(boat.a),z=cos(boat.a)
  pitch=Math.atan2(surface(boat.x-x*1.69,boat.z-z*1.69)-surface(boat.x+x*1.69,boat.z+z*1.69),3.38)
  roll=Math.atan2(surface(boat.x+z*.77,boat.z-x*.77)-surface(boat.x-z*.77,boat.z+x*.77),1.54)
 }
 body.rotation.x=pitch+.035*speed+.012*sin(time*2.38)
 body.rotation.z=roll+.024*sin(time*1.69)-(boat.steer||0)*speed*.114
 rig.visible=lift<.14
 rig.scale.y=Math.max(.01,1-lift/.14)
 rig.rotation.y=.36+.06*sin(2.44*time)
 foam(trail,boat,time,surface,model.position.y,speed)
}

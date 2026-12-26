import * as T from '../stonefall/three.module.js'
import {floor} from './terrain.js'
import {outcrop} from './gardens.js'
const {sin,cos,min,max,PI}=Math

// Red Bay's glowing seams hug the same tessellated cone as the gunners.
// Their glow, vent and cinders are visual only. They do no combat damage.
export function caldera(p,root,town,detail){
 const r=p.r,x=-r*.136,z=-r*.43
 const vertices=[],colors=[]
 const v=(a,c)=>{vertices.push(...a);colors.push(...c)}
 const hot=[2.86,.69,.068],red=[1.17,.055,.007],dark=[.175,.019,.019]
 let high=floor(p,x,z)
 for(let k=0;k<10;k++){
  const angle=k*2.4+.476
  const length=r*(.106+.124*(.5+.5*cos(k*12.19)))
  const line=t=>{
   const dist=.093*r+length*t
   const a=angle+.064*sin(6.9*t+k)+.027*cos(23*t+5*k)+.18*t
   const width=(.61+.42*sin(16*t+k)+.087*sin(39*t))*(1-.89*t)
   return d=>{
    const X=x+cos(a)*dist-sin(a)*width*d,Z=z+sin(a)*dist+cos(a)*width*d
    const y=floor(p,X,Z)
    high=max(high,y)
    return [X,y+.093+.057*(1-Math.abs(d)),Z]
   }
  }
  const steps=detail?Math.ceil(length*1.65):10
  let last=line(0)
  for(let i=0;i<steps;i++){
   const next=line((i+1)/steps)
   for(const side of [-1,1]){
    const edge=i%8<5?red:dark
    const middle=i<steps*.62&&sin(i*2.731+k)>.13?hot:red
    v(last(0),middle);v(last(side),edge);v(next(side),red)
    v(next(side),red);v(next(0),middle);v(last(0),middle)
   }
   last=next
  }
 }
 for(let i=0;i<(detail?48:22);i++){
  const a=i*2.399+.15,d=r*(.227+.137*(.61+.59*cos(i*1.897)))
  const X=x+cos(a)*d,Z=z+sin(a)*d,h=floor(p,X,Z)
  if(h<6||Z>-.05*r)continue
  const size=1.86+1.58*sin(6.951*i)
  outcrop(town,X,h-.8,Z,size,size*1.3,size*.77,[0x573946,0x704e51,0x914740,0x3e3442][i%4],6,p)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const seams=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
 root.add(seams)
 const count=detail?32:14
 const ash=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
  new T.MeshLambertMaterial({transparent:true,opacity:.46,depthWrite:false}),count)
 const sparks=new T.InstancedMesh(new T.OctahedronGeometry(.104,0),new T.MeshBasicMaterial({color:0xffb22a}),36)
 const emission=high-4.9
 ash.position.set(x,emission,z);sparks.position.copy(ash.position)
 ash.frustumCulled=sparks.frustumCulled=false
 root.add(ash,sparks)
 root.userData.vent={ash,seams,sparks}
}
export function chimneys(root,flues){
 if(!flues.length)return
 const smoke=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial({
  color:0xd7d7d8,opacity:.196,transparent:true,depthWrite:false}),flues.length*7)
 smoke.frustumCulled=false
 root.add(smoke)
 root.userData.hearth={smoke,flues}
}
const d=new T.Object3D(),tint=new T.Color()
function put(mesh,i,x,y,z,s,a){
 d.position.set(x,y,z)
 d.scale.set(s,s*.843,s)
 d.rotation.set(a*.74,a,a*1.18)
 d.updateMatrix()
 mesh.setMatrixAt(i,d.matrix)
}
export function risingSmoke(root,t,wind){
 const {vent,hearth}=root.userData
 if(!vent&&!hearth)return
 const wx=sin(wind),wz=cos(wind)
 if(vent){
  const {ash,seams,sparks}=vent
  seams.material.color.setRGB(1+.22*sin(3*t),1+.27*sin(1.89*t),1)
  for(let i=0;i<ash.count;i++){
   const u=(t*.092+i/ash.count)%1,a=i*2.389+t*.24
   const width=2.9+u*5.2
   const s=(3.16+u*5.5)*min(1,(1-u)*6)
   put(ash,i,cos(a)*width+wx*u*u*25,u*39,sin(a)*width+wz*u*u*25,s,a)
   const light=.4+u*.6
   tint.setRGB(.47*light+.275*(1-u)**7,.387*light,.45*light)
   ash.setColorAt(i,tint)
  }
  ash.instanceColor.needsUpdate=ash.instanceMatrix.needsUpdate=true
  for(let i=0;i<sparks.count;i++){
   const a=i*2.382,u=(t*.47+i*.73)%1,D=2+7*u
   put(sparks,i,cos(a)*D+wx*3*u,sin(u*PI*.91)*(9+.74*(i%7)),sin(a)*D+wz*3*u,1.42-u,a+t)
  }
  sparks.instanceMatrix.needsUpdate=true
 }
 if(hearth){
  const {smoke,flues}=hearth
  let i=0
  for(const chimney of flues){
   const [x,y,z]=chimney
   for(let j=0;j<7;j++){
    const u=(t*.207+.47*x+j/7+48)%1,a=t*.89+j*2.4
    const s=(.267+.69*u)*min(1,(1-u)*5)
    put(smoke,i++,x+.13*cos(a)+u*u*wx*3.1,y+u*4.38,z+.073*sin(a)+u*u*wz*3.1,s,a)
   }
  }
  smoke.instanceMatrix.needsUpdate=true
 }
}

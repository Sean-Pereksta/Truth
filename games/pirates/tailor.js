import * as T from '../stonefall/three.module.js'

// Small coloured solids baked together once. The hand and sleeve have
// different pivots so a wrist can follow a weapon through a whole parry.
function carving(sculpt){
 const p=[],n=[],rgb=[]
 function append(shape,c,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0){
  const g=shape.index?shape.toNonIndexed():shape
  g.scale(w,h,d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
  const {position,normal}=g.attributes,paint=new T.Color(c)
  p.push(...position.array);n.push(...normal.array)
  for(let i=0;i<position.count;i++)rgb.push(paint.r,paint.g,paint.b)
  if(shape!==g)shape.dispose()
  g.dispose()
 }
 function oval(c,...args){append(new T.IcosahedronGeometry(1,2),c,...args)}
 function ring(c,y,r,R,h){append(new T.CylinderGeometry(r,R,h,20),c,0,y,0)}
 sculpt(ring,oval,append)
 const g=new T.BufferGeometry()
 for(const [k,data] of [['position',p],['normal',n],['color',rgb]])g.setAttribute(k,new T.Float32BufferAttribute(data,3))
 return g
}
const gold=0xf5b74a,edge=0xffdf89,indigo=0x164576,navy=0x102744
const sleeve=carving((ring,oval,append)=>{
 ring(indigo,-.024,.065,.097,.292)
 ring(navy,.039,.082,.094,.108)
 ring(0x1b568a,.047,.081,.09,.082)
 ring(gold,.098,.085,.089,.018)
 ring(edge,.106,.086,.086,.005)
 ring(gold,-.014,.095,.096,.014)
 ring(0x823f20,-.024,.095,.093,.007)
 ring(0xffefc6,.121,.065,.074,.029)
 ring(0xbb6941,.147,.048,.051,.052)
 for(let i=0;i<24;i++){
  const a=i*Math.PI/12
  append(new T.BoxGeometry(.012,.011,.032),i%2?edge:gold,.09*Math.sin(a),.009,.09*Math.cos(a),1,1,1,0,-.65,-a)
 }
 for(const y of [.044,.077])oval(gold,0,y,.083,.012,.012,.005)
})
const grip=carving((ring,oval)=>{
 const skin=0xda7943,light=0xeb9b60
 oval(0xbd6436,.041,-.016,.05,.037,.05,.044,.17,-.33,.36)
 oval(skin,.022,0,.019,.052,.066,.064,.16,.14,.17)
 for(let i=0;i<4;i++){
  const y=.045-i*.03,z=-.016+.005*Math.abs(i-1)
  oval(i===0?light:skin,.013,y,z,.051,.019,.029,.08,.11,-.08)
  oval(light,-.026,y,z+.017,.018,.016,.032,-.18,-.24)
  oval(0xefab74,.027,y,z-.019,.019,.013,.012,.12,.06,.19)
 }
 oval(light,-.017,.032,.041,.026,.042,.033,-.1,-.16,-.95)
 oval(0xefab74,-.043,.045,.015,.016,.019,.034,.39,.34,.07)
})
const coat=new T.MeshStandardMaterial({vertexColors:true,roughness:.71})
export function captainArm(){
 const arm=new T.Mesh(sleeve,coat),palm=new T.Mesh(grip,coat)
 arm.receiveShadow=palm.receiveShadow=true
 return {arm,palm}
}

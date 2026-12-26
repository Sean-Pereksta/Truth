import * as T from '../stonefall/three.module.js'

// One horizon mesh with a flat inversion layer, tall illuminated towers
// and violet undersides. No per-cloud textures or transparent sorting.
export function cloudBanks(scene){
 let seed=15391
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const points=[],shades=[],banks=[]
 const stone=new T.IcosahedronGeometry(1,1).attributes.position
 for(let i=0;i<13;i++){
  const first=points.length/3
  const bearing=i*2*Math.PI/13+random()*.19
  const floor=73+random()*151
  const size=28+random()*136
  const range=1550+random()*270
  const puff=(a,distance,width,height,base,col,detail=stone)=>{
   for(let j=0;j<detail.count;j++){
    const x=detail.getX(j),y=detail.getY(j),z=detail.getZ(j)
    const edge=distance+width*z*.68
    const lift=Math.max(-.064,.35+y*.71)
    points.push(edge*Math.sin(a)+x*width*Math.cos(a),base+height*lift,edge*Math.cos(a)-x*width*Math.sin(a))
    const plane=.098*detail.getZ(j-j%3)+.087*detail.getX(j-j%3+1)
    const value=col*Math.max(0,Math.min(1,.49+y*.75-x*.31+plane))
    shades.push(.427+.76*value,.59+.55*value,.864+.252*value)
   }
  }
  const length=size*1.78+64
  puff(bearing,range+121,length*.85,size*.26,floor-.9,.72)
  for(let k=-5;k<=5;k++){
   const a=bearing+(k+random()*.6)*length/(range*5.6)
   const height=size*(.36+random()*.52)*(1-.133*Math.abs(k))
   const width=(26+size*.33)*(.75+random()*.643)
   const distance=range+random()*41
   const col=.86+random()*.22
   puff(a,distance,width,height,floor+random()*2,col)
   puff(a+.012,distance-22,width*.57,height*.72,floor+height*.066,col*.96)
   if(k%2===0)puff(a-.01,distance-33,width*1.21,height*.31,floor-.33,col*.706)
  }
  puff(bearing-.024,range-49,length*.82,size*.089,floor,.63)
  const end=points.length/3
  const box=new T.Box3().setFromArray(points.slice(3*first))
  const bounds=box.getBoundingSphere(new T.Sphere())
  bounds.radius+=1
  banks.push({first,end,bounds})
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(shades,3))
 // Banks form a ring. Duplicate only the index, so a visible arc that
 // crosses north still fits in one draw without copying vertex buffers.
 const count=points.length/3,order=new Uint32Array(count*2)
 for(let i=0;i<count;i++)order[i]=order[count+i]=i
 geometry.setIndex(new T.BufferAttribute(order,1))
 geometry.setDrawRange(0,count)
 const clip=new T.Matrix4(),frustum=new T.Frustum()
 function clipSky(camera){
  if(!camera.projectionMatrix||!camera.matrixWorldInverse)return
  camera.updateMatrixWorld()
  cloud.updateMatrix()
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(cloud.matrix)
  frustum.setFromProjectionMatrix(clip)
  let first=count,last=0,gap=0,start=0,end=count
  for(const {first:a,end:b,bounds} of banks){
   if(!frustum.intersectsSphere(bounds))continue
   first=Math.min(first,a)
   if(a-last>gap){gap=a-last;start=a;end=last+count}
   last=b
  }
  if(last===0)geometry.setDrawRange(0,0)
  else if(first+count-last>=gap)geometry.setDrawRange(first,last-first)
  else geometry.setDrawRange(start,end-start)
 }
 const material=new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide})
 const cloud=new T.Mesh(geometry,material)
 cloud.frustumCulled=false
 scene.add(cloud)
 const day=new T.Color(0xfff3ed),night=new T.Color(0x152544),sunset=new T.Color(0xffbc8b)
 return (camera,time,light,dusk,storm)=>{
  cloud.position.copy(camera.position)
  cloud.rotation.y=.00093*time
  clipSky(camera)
  material.color.copy(night).lerp(day,light).lerp(sunset,dusk*.94).multiplyScalar(1-storm*.86)
 }
}

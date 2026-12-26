import * as T from '../stonefall/three.module.js'

// One horizon mesh with a flat inversion layer, tall illuminated towers
// and violet undersides. No per-cloud textures or transparent sorting.
export function cloudBanks(scene){
 let seed=15391
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const points=[],shades=[]
 const stone=new T.IcosahedronGeometry(1,1).attributes.position
 for(let i=0;i<13;i++){
  const bearing=i*2*Math.PI/13+random()*.19
  const floor=74+random()*223
  const size=28+random()*136
  const range=1550+random()*270
  for(let k=-4;k<=4;k++){
   const a=bearing+k*.027+random()*.024
   const height=size*(.33+random()*.81)*(1-.16*Math.abs(k))
   const width=size*(.22+random()*.55)
   const distance=range+random()*87
   const col=.92+random()*.08
   for(let j=0;j<stone.count;j++){
    const x=stone.getX(j),y=stone.getY(j),z=stone.getZ(j)
    const edge=distance+width*z*.64
    points.push(edge*Math.sin(a)+x*width*Math.cos(a),floor+height*Math.max(-.067,.28+y*.78),edge*Math.cos(a)-x*width*Math.sin(a))
    const band=Math.floor(3.32*(.48+y*.54-x*.232+.09*stone.getZ(j-j%3)))*.302
    const value=col*Math.max(.0,Math.min(1,.68*band+.32*(.48+y*.65-x*.22)))
    shades.push(.32+.81*value,.51+.59*value,.81+.31*value)
   }
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(shades,3))
 const material=new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide})
 const cloud=new T.Mesh(geometry,material)
 cloud.frustumCulled=false
 scene.add(cloud)
 const day=new T.Color(0xfff3ed),night=new T.Color(0x152544),sunset=new T.Color(0xffbc8b)
 return (camera,time,light,dusk,storm)=>{
  cloud.position.copy(camera.position)
  cloud.rotation.y=.00093*time
  material.color.copy(night).lerp(day,light).lerp(sunset,dusk*.94).multiplyScalar(1-storm*.86)
 }
}

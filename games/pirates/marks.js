import * as T from '../stonefall/three.module.js'
import {integrity} from './fort.js'
import {hullHalf,deckObstacles,openBreach} from './ship.js'
import {railIntact,broken} from './scenery.js'
import {feedback} from './impact.js'

const capacity=128,axis=new T.Vector3(0,0,1)
// Find a surface normal in local space, then anchor the scar to the moving
// hull or block. The same contact is valid at any level of ship detail.
export function rememberHit(g,block,player){
 const {host:s,start,end,wall}=block,p=block.p.clone()
 const localDirection=start.clone().sub(end).normalize(),normal=localDirection.clone()
 let surface=block.surface||'wood',prop,rail=false
 if(s.r){
  if(wall&&!wall.gun){
   const {c,j}=wall,dx=p.x-c.x,dy=p.y-c.base-(j+.5)*1.22,dz=p.z-c.z
   if(Math.abs(dz)>.85){normal.set(0,0,Math.sign(dz));p.z=c.z+(dz>0?.88:-.80)}
   else if(Math.abs(dy)>.59)normal.set(0,Math.sign(dy),0)
   else normal.set(Math.sign(dx)||1,0,0)
  }else if(block.floor)normal.set(0,1,0)
 }else{
  const level=Math.max(0,Math.ceil((s.deck-p.y-.08)/2.65)),floor=s.deck-level*2.65
  if(Math.abs(p.y-floor)<.07)normal.set(0,Math.sign(localDirection.y)||1,0)
  else if(Math.abs(Math.abs(p.x)-hullHalf(s,p.z,p.y))<.04){
   const side=Math.sign(p.x)||1
   normal.set(side,0,(hullHalf(s,p.z-.1,p.y)-hullHalf(s,p.z+.1,p.y))*5).normalize()
   if(normal.dot(localDirection)<0)normal.negate()
   rail=p.y>s.deck
   if(rail)p.addScaledVector(normal,.095)
  }else for(const r of deckObstacles(s,level)){
   const x=p.x-r.x,y=p.y-floor,z=p.z-r.z
   if(Math.abs(x)>r.w*.5+.01||Math.abs(z)>r.d*.5+.01||y>r.h+.01)continue
   if(r.gunMount)surface='metal'
   prop=r.id
   if(y>r.h-.01)normal.set(0,1,0)
   else if(Math.abs(x)>r.w*.5-.01)normal.set(Math.sign(x),0,0)
   else normal.set(0,0,Math.sign(z)||1)
   break
  }
 }
 const marks=feedback(g).marks
 if(marks.length===capacity){
  // A volley from the watch should not erase the player's latest miss.
  const index=marks.findIndex(v=>!v.player)
  if(index===-1&&!player)return surface
  marks.splice(index===-1?0:index,1)
 }
 const size=(surface==='stone'?.22:surface==='dirt'?.23:.16)*(player?1:.84)
 const rotation=new T.Quaternion().setFromUnitVectors(axis,normal)
 rotation.multiply(new T.Quaternion().setFromAxisAngle(axis,Math.sin(p.y*31+p.x*16)*Math.PI))
 const matrix=new T.Matrix4().compose(p.addScaledVector(normal,.012),rotation,new T.Vector3(size,size,1))
 const revision=block.building?s.townRevision||0:null
 marks.push({host:s,wall,matrix,prop,rail,surface,player,revision,expires:g.t+(player?78:28)})
 return surface
}
const palette={wood:0xe9af6b,stone:0xe6dcca,metal:0xc0cee3,dirt:0xbb8c59,sand:0xffde9e}
// One instanced draw for a blackened puncture, flaked edge and radial chips.
export function makeMarks(scene){
 const material=new T.ShaderMaterial({
  depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  vertexShader:`
  varying vec2 coord;
  varying vec3 rim;
  void main(){
   coord=uv*2.-1.;
   rim=instanceColor;
   gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
  }`,
  fragmentShader:`
  varying vec2 coord;
  varying vec3 rim;
  void main(){
   float a=atan(coord.y,coord.x);
   float r=length(coord);
   float edge=.56+.08*sin(a*9.)+.05*cos(a*17.)+.04*sin(a*27.);
   float chip=pow(.5+.5*cos(a*7.+.23*sin(r*30.)),14.);
   if(r>edge+.38*chip)discard;
   vec3 color=mix(vec3(.007,.004,.002),rim*.73,smoothstep(.39,.44,r));
   gl_FragColor=vec4(mix(color,vec3(.017,.009,.008),chip),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 })
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),material,capacity)
 mesh.setColorAt(0,new T.Color())
 mesh.frustumCulled=false;mesh.name='Black powder impacts'
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 const world=new T.Matrix4(),color=new T.Color()
 scene.add(mesh)
 return g=>{
  const marks=feedback(g).marks
  let used=0,count=0
  for(const mark of marks){
   const {host,wall,matrix,prop,surface,rail}=mark
   const {12:x,13:y,14:z}=matrix.elements
   if(mark.expires<g.t||mark.revision!=null&&mark.revision!==(host.townRevision||0)||wall&&!integrity(host,wall.c,wall.j)||prop&&broken(host,prop)||
    rail&&!railIntact(host,x<0?-1:1,z)||!host.r&&y<host.deck&&openBreach(host,x<0?-1:1,z,y))continue
   marks[used++]=mark
   if(!host.view?.parent)continue
   mesh.setMatrixAt(count,world.multiplyMatrices(host.view.matrixWorld,matrix))
   mesh.setColorAt(count++,color.setHex(palette[surface]||palette.wood))
  }
  marks.length=used
  mesh.count=count;mesh.visible=!!count
  if(count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
 }
}

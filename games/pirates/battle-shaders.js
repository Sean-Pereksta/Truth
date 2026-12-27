import * as T from '../stonefall/three.module.js'
import {reserveCloth} from './reserve.js'
import {bilgeMaterial} from './bilge.js'

// Compile once before the first frame fills the GPU queue. A synchronous
// first-use program query mid-broadside can wait for several queued frames.
// The established effect pools already have their real shader inputs.
// Boarders and damage allocate meshes on demand, so provide only their
// material variants and empty geometry. No extra draw or ship is created.
export function prepareBattle(renderer,scene,camera){
 if(!renderer.compile)return
 const templates=new T.Group(),blank=new T.BufferGeometry()
 const white=new T.Color(),map=new T.Texture(),alphaMap=new T.Texture()
 alphaMap.channel=1
 function instance(material,tinted=false){
  const mesh=new T.InstancedMesh(blank,material,1)
  if(tinted)mesh.setColorAt(0,white)
  templates.add(mesh)
 }
 const wood={side:T.DoubleSide,vertexColors:true,map}
 // Damaged hulls address their mask with the second set of UVs.
 // Launch wakes carry per-vertex opacity.
 const skin=new T.BufferGeometry(),foam=new T.BufferGeometry()
 skin.setAttribute('uv1',new T.Float32BufferAttribute([],2))
 foam.setAttribute('color',new T.Float32BufferAttribute([],4))
 const wake=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,depthWrite:false})
 wake.forceSinglePass=true
 instance(new T.MeshLambertMaterial(wood),true) // shattering timbers
 instance(new T.MeshStandardMaterial(),true) // boarding ladder
 instance(reserveCloth)
 templates.add(new T.Mesh(blank,bilgeMaterial()),
  new T.Mesh(blank,new T.MeshLambertMaterial({vertexColors:true})), // dropped gear
  new T.Mesh(foam,wake),
  new T.Mesh(blank,new T.MeshStandardMaterial({side:T.DoubleSide})), // fort colours
  new T.Mesh(skin,new T.MeshLambertMaterial({...wood,alphaMap,alphaTest:.49})))
 if(renderer.shadowMap.enabled)templates.add(new T.Mesh(skin,new T.MeshDepthMaterial({
  depthPacking:T.RGBADepthPacking,side:T.DoubleSide,map,alphaMap,alphaTest:.49
 })))
 renderer.compile(scene,camera)
 renderer.compile(templates,camera,scene)
 // Let the GPU link while the CPU constructs the first ships and port.
 // This Three build defers uniform and attribute queries until first use.
 // Resolve them together just before submitting the first scene.
 renderer.getContext?.()?.flush?.()
 const programs=renderer.info?.programs?.slice()||[]
 return ()=>{for(const p of programs)p.getUniforms?.()}
}

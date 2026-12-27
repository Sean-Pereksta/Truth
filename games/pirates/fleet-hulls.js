import * as T from '../stonefall/three.module.js'

// Only sister ships in the same scene retain these buffers. Each has its
// own meshes, transformations, hull damage, firing stations and rigging.
// A missing rail changes the index, so detach before editing it. Do the
// same for a bending jib and for pieces that move into a broken hull.
export function privateGeometry(mesh){
 if(mesh.geometry.userData.shared){
  mesh.geometry=mesh.geometry.clone()
  mesh.geometry.userData={}
 }
 return mesh.geometry
}

// Changing a material between ordinary and instanced meshes makes
// Three reconsider its shader and uniform bindings for every switch.
// Keep one matching instance variant per immutable surface.
const paints=new WeakMap()
function instanced(material){
 let copy=paints.get(material)
 if(!copy){copy=material.clone();paints.set(material,copy)}
 return copy
}
export function fleetHulls(scene){
 const stock=new Map(),leases=new WeakMap(),pending=[]
 const sphere=new T.Sphere()
 function build(group,s,detail,ensign,construct){
  // Crewed interiors have independent batteries and chartrooms.
  // Longships flex both banks of oars in the hull batch.
  if(detail===2||s.kind===7||s.role==='galley')return construct()
  const key=[detail,s.kind,s.role,!!s.major,!!s.prizeOnly,s.length,s.beam,s.deck,s.rows,
   s.guns,s.boats,s.color,ensign,s.refit].join('/')
  const data=group.userData
  let pattern=stock.get(key)
  if(!pattern){
   construct()
   // Only fixed, hull-local pieces belong to this cache.
   if(group.children.some(m=>!m.isMesh||!m.material.userData.shared||
      m.position.lengthSq()||m.quaternion.w!==1||m.scale.x!==1||m.scale.y!==1||m.scale.z!==1))return
   const {ranges,offset,tail}=data.fittings
   const pieces=group.children.map(m=>{
    m.geometry.userData.shared=true
    return {geometry:m.geometry,material:m.material,side:data.masks?.find(v=>v.m===m)?.side,
     fittings:m===data.fittings.mesh,jib:m===data.jib}
   })
   for(const part of pieces)part.visible=[]
   pattern={key,pieces,ranges,offset,tail,users:0}
   stock.set(key,pattern)
  }else{
   const {ranges,offset,tail}=pattern
   for(const part of pattern.pieces){
    const m=new T.Mesh(part.geometry,part.material)
    m.receiveShadow=true
    group.add(m)
    if(part.fittings)data.fittings={mesh:m,ranges,offset,tail}
    if(part.side)data.masks.push({side:part.side,m})
    if(part.jib)data.jib=m
   }
  }
  leases.set(group,{pattern,nodes:group.children.slice()})
  pattern.users++
 }
 // Collect only visible, still matching pieces. A patched rail, new
 // breach material or bent jib stays in the ship's ordinary render list.
 // Skip singletons and restore every original after this viewport.
 function collect(group,view){
  const lease=leases.get(group)
  if(!lease||lease.pattern.users<2||group.userData.wreck||!group.visible)return
  const {pattern,nodes}=lease
  group.updateMatrix()
  for(let i=0;i<nodes.length;i++){
   const m=nodes[i],piece=pattern.pieces[i],g=piece.geometry
   if(!m.visible||m.geometry!==g||m.material!==piece.material||m.parent!==group)continue
   if(!g.boundingSphere)g.computeBoundingSphere()
   if(!view.intersectsSphere(sphere.copy(g.boundingSphere).applyMatrix4(group.matrix)))continue
   if(!piece.visible.length)pending.push(piece)
   piece.visible.push(m)
  }
 }
 function draw(hidden){
  for(const piece of pending){
   const {visible,geometry,material}=piece
   if(visible.length<2)continue
   let mesh=piece.batch
   if(!mesh||visible.length>mesh.instanceMatrix.count){
    if(mesh){mesh.removeFromParent();mesh.dispose()}
    const capacity=Math.max(4,2**Math.ceil(Math.log2(visible.length)))
    mesh=piece.batch=new T.InstancedMesh(geometry,instanced(material),capacity)
    mesh.name='Fleet hulls'
    mesh.receiveShadow=true;mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
   }
   mesh.visible=true;mesh.count=visible.length
   for(let i=0;i<visible.length;i++){
    const node=visible[i]
    mesh.setMatrixAt(i,node.parent.matrix)
    node.visible=false;hidden.push(node)
   }
   mesh.instanceMatrix.clearUpdateRanges()
   mesh.instanceMatrix.addUpdateRange(0,16*mesh.count)
   mesh.instanceMatrix.needsUpdate=true
  }
 }
 function finish(){
  for(const piece of pending){
   piece.visible.length=0
   if(piece.batch)piece.batch.visible=false
  }
  pending.length=0
 }
 function release(group){
  const pattern=leases.get(group)?.pattern
  if(!pattern)return
  leases.delete(group)
  if(--pattern.users)return
  for(const piece of pattern.pieces){
   if(piece.batch){piece.batch.removeFromParent();piece.batch.dispose()}
   piece.geometry.dispose()
  }
  stock.delete(pattern.key)
 }
 return {build,release,collect,draw,finish}
}

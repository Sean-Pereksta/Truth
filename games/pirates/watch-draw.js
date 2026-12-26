import * as T from '../stonefall/three.module.js'

// Installed only on distant skinned watches. These rigs bind at the origin,
// so the live bone palette already includes the sailor and rolling deck.
// Rebase this outfit's joint indices, keeping the original inverse binds.
// No animation resampling, pose sharing or alternate shadow geometry.
function join(members){
 const geometry=new T.BufferGeometry(),bones=[],inverses=[]
 const vertices=members.reduce((n,m)=>n+m.geometry.attributes.position.count,0)
 const triangles=members.reduce((n,m)=>n+m.geometry.index.count,0)
 const index=vertices>65535?new Uint32Array(triangles):new Uint16Array(triangles)
 for(const [key,attr] of Object.entries(members[0].geometry.attributes)){
  const data=new attr.array.constructor(vertices*attr.itemSize)
  geometry.setAttribute(key,new T.BufferAttribute(data,attr.itemSize))
 }
 let offset=0,base=0
 for(const m of members){
  const geo=m.geometry
  for(const [key,dest] of Object.entries(geometry.attributes)){
   const a=geo.attributes[key].array,start=base*dest.itemSize
   if(key!=='skinIndex')dest.array.set(a,start)
   else for(let i=0;i<a.length;i++)dest.array[start+i]=a[i]+bones.length
  }
  for(const i of geo.index.array)index[offset++]=base+i
  bones.push(...m.skeleton.bones)
  inverses.push(...m.skeleton.boneInverses)
  base+=geo.attributes.position.count
 }
 geometry.setIndex(new T.BufferAttribute(index,1))
 const group=new T.SkinnedMesh(geometry,members[0].material)
 group.name='Combined deck watch'
 group.userData.members=members.slice()
 group.bind(new T.Skeleton(bones,inverses),new T.Matrix4())
 // Transparent sorting only needs a depth key. The view already culled
 // each member, so avoid recomputing a sphere from all skinned vertices.
 group.boundingSphere=new T.Sphere()
 group.frustumCulled=false
 group.receiveShadow=group.castShadow=true
 return group
}

export function watchDraw(scene){
 const pending=[],last=[],geometry=[]
 let joined
 function retire(){
  if(!joined)return
  joined.removeFromParent()
  joined.geometry.dispose()
  joined.skeleton.dispose()
  joined=null
 }
 function collect(body){pending.push(body)}
 // A changed roster draws individually until it stays put for a second
 // frame. Turning a scope or crossing a crowded deck must never cause a
 // stream of allocations or leave a casualty in the combined watch.
 function prepare(hidden){
  const count=pending.length
  const same=count===last.length&&pending.every((m,i)=>m===last[i]&&m.geometry===geometry[i])
  if(!same){
   retire()
   last.length=geometry.length=count
   for(let i=0;i<count;i++){last[i]=pending[i];geometry[i]=pending[i].geometry}
  }else if(count>=8&&count<=128){
   if(!joined){
    joined=join(pending)
    scene.add(joined)
   }
   joined.boundingSphere.center.setFromMatrixPosition(pending[0].matrixWorld)
   joined.visible=true
   for(const m of pending){m.visible=false;hidden.push(m)}
  }
  pending.length=0
  return joined
 }
 function finish(){
  if(joined)joined.visible=false
  pending.length=0
 }
 return {collect,prepare,finish,dispose:retire}
}

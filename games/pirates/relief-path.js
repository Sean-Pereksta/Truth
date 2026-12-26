import {landing,freePoint,pathTo} from './traversal.js'

// Use the saved relief deadline as the animation clock. Switching level of
// detail or opening a second viewport cannot finish a reload or warp a hand
// back to the hatch. The post remains empty right up to arrival.
const paths=new WeakMap()
export function approachGun(actor,s,level,post,until,time){
 const left=until-time
 if(!(left>0&&left<16)||s.sinking||s.split||s.detached?.size)return false
 let path=paths.get(actor)
 if(!path||path.until!==until||path.level!==level||path.x!==post.x||path.z!==post.z){
  const from=landing(s,level?-1:1)
  const start=freePoint(s,level,from.x,from.z)
  const steps=start&&pathTo(s,level,start,post)
  path={until,level,x:post.x,z:post.z,segments:[],length:0}
  let a=start
  for(const b of steps||[]){
   const d=Math.hypot(b.x-a.x,b.z-a.z)
   if(d>.001){
    path.segments.push({x:a.x,z:a.z,dx:b.x-a.x,dz:b.z-a.z,d,at:path.length})
    path.length+=d
   }
   a=b
  }
  paths.set(actor,path)
 }
 const distance=path.length-left*Math.max(3.5,path.length/15.9)
 if(distance<0)return false
 const q=path.segments.find(v=>v.at+v.d>=distance)
 if(!q)return false
 const u=Math.min(1,(distance-q.at)/q.d)
 actor.position.set(q.x+q.dx*u,s.deck-2.65*level,q.z+q.dz*u)
 actor.rotation.y=Math.atan2(-q.dx,-q.dz)
 return true
}

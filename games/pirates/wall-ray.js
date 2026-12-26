import {hasRedoubt} from './headlands.js'
import {works,integrity,mounted,course} from './fort.js'

// A segment is in port-local metres. Test the actual masonry courses, not
// the larger pedestrian clearance. A ship cannon can cross a whole course
// in one integration step and a precision rifle can cross several walls.
function slab(x,y,z,dx,dy,dz,w,h,d){
 const lo=Math.max(0,
  dx?((dx>0?-w:w)-x)/dx:Math.abs(x)<=w?0:Infinity,
  dy?((dy>0?-h:h)-y)/dy:Math.abs(y)<=h?0:Infinity,
  dz?((dz>0?-d:d)-z)/dz:Math.abs(z)<=d?0:Infinity)
 if(lo>1)return Infinity
 const hi=Math.min(1,dx?((dx>0?w:-w)-x)/dx:1,dy?((dy>0?h:-h)-y)/dy:1,dz?((dz>0?d:-d)-z)/dz:1)
 // Land just inside the cell to make the face unambiguous for wallAt.
 return lo<hi?Math.min(lo+.000001,(lo+hi)*.5):Infinity
}
export function wallRay(p,x,y,z,X,Y,Z){
 const left=Math.min(x,X),right=Math.max(x,X),low=Math.min(y,Y),high=Math.max(y,Y)
 const near=Math.min(z,Z),far=Math.max(z,Z)
 if(high<3.45||near>p.r*.64+2.05)return Infinity
 const hill=hasRedoubt(p)&&near<-.28*p.r+7.31&&far>-.28*p.r-6.38
 if(!hill&&(left>21||right< -21||low>20||far<p.r*.28-3.52))return Infinity
 const dx=X-x,dy=Y-y,dz=Z-z
 let first=Infinity
 for(const c of works(p)){
  if(c.x+1<left||c.x-1>right||c.z+2.05<near||c.z-1.12>far)continue
  const j=Math.max(0,Math.floor((low-c.base)/course)),last=Math.min(c.rows,Math.floor((high-c.base)/course))
  if(last===c.rows&&j<=last&&mounted(p,c)){
   first=Math.min(first,slab(x-c.x,y-c.base-(last+.5)*course,z-c.z-.465,dx,dy,dz,.7,course*.5,1.585))
  }
  if(c.z+.88<near||c.z-.88>far)continue
  for(let k=j;k<c.rows&&k<=last;k++){
   if(integrity(p,c,k)<=0)continue
   first=Math.min(first,slab(x-c.x,y-c.base-(k+.5)*course,z-c.z,dx,dy,dz,1,course*.5,.88))
  }
 }
 return first
}

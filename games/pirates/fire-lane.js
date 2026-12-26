import {Vector3 as V} from '../stonefall/three.module.js'
import {active,enemy} from './voyage.js'
import {mastLocations,mastPart,nestHeight,hullHalf} from './ship.js'
import {nearBoats} from './boat-combat.js'
import {shipFrame} from './boat-aim.js'
import {hullBlock} from './sightline.js'

// Swept protection for loose shrouds beneath the nest. Match the three falls
// drawn at either side of each mast, including missing spars after a strike.
function stays(s,a,b,r){
 const y=Math.min(a.y,b.y)-s.deck
 if(Math.max(a.y,b.y)<s.deck+.4||y>s.length*.68)return false
 const p=new V(),d=new V().subVectors(b,a),v=new V(),w=new V(),u=d.lengthSq()
 if(!u)return false
 const masts=mastLocations(s)
 const clamp=t=>Math.max(0,Math.min(1,t))
 for(let i=0;i<masts.length;i++){
  const z=masts[i]*s.length
  if(Math.min(a.z,b.z)>z+1.37+r||Math.max(a.z,b.z)<z-1.37-r||s.parts?.[mastPart(s,i)]>=1)continue
  const h=nestHeight(s,i)-.22
  if(y>h+r)continue
  for(const side of [-1,1])for(let j=-1;j<=1;j++){
   p.set(side*hullHalf(s,z)*.95,s.deck+.45,z+j*1.3)
   v.set(-p.x,h-.45,-j*1.3)
   w.subVectors(a,p)
   const q=v.lengthSq(),cross=d.dot(v),left=d.dot(w),right=v.dot(w)
   const t=clamp((cross*right-q*left)/Math.max(1e-8,u*q-cross*cross))
   const along=clamp((right+cross*t)/q)
   w.addScaledVector(d,clamp((along*cross-left)/u)).addScaledVector(v,-along)
   if(w.lengthSq()<(.039+r)**2)return true
  }
 }
 return false
}
// Relative motion in the obstacle's frame accounts for an ally crossing
// between the trigger pull and arrival. Expand the hull by the pattern's
// radius at the far end of this piece of the trajectory.
function crossing(v,a,b,lo,hi,r,boat){
 const dx=-Math.sin(v.a||0)*(v.speed||0),dz=-Math.cos(v.a||0)*(v.speed||0)
 const x=a.x-v.x-lo*dx,z=a.z-v.z-lo*dz
 const X=b.x-v.x-hi*dx,Z=b.z-v.z-hi*dz
 const reach=(boat?2.5:v.length*.53)+r
 if(Math.min(x,X)>reach||Math.max(x,X)<-reach||Math.min(z,Z)>reach||Math.max(z,Z)<-reach)return false
 const top=boat?(v.y||0)+1.55:v.deck+3.1
 if(Math.min(a.y,b.y)>top+r)return false
 const c=Math.cos(v.a||0),n=Math.sin(v.a||0)
 const p=x*c-z*n,q=z*c+x*n,l=X*c-Z*n-p,k=Z*c+X*n-q
 const width=(boat?.87:v.beam*.51)+r,length=(boat?2.22:v.length*.51)+r
 let start=0,end=1
 for(let i=0;i<2;i++){
  const base=i?p:q,d=i?l:k,half=i?width:length
  if(Math.abs(d)<1e-8){if(Math.abs(base)>half)return false;continue}
  const u=(-half-base)/d,v=(half-base)/d
  start=Math.max(start,Math.min(u,v));end=Math.min(end,Math.max(u,v))
 }
 return start<=end
}
// The final, already dispersed velocity is checked before any ammunition,
// recoil, sound or reload changes. Manual fire deliberately bypasses this.
export function safeLane(g,s,shot,until,{pivot,gun,shooter,cone=0,frame=shipFrame(s)}={}){
 if(!(until>0&&Number.isFinite(until)))return false
 const speed=Math.hypot(shot.vx,shot.vz),fall=shot.gravity||0
 const radius=gun?shot.crewDamage?.034:.09:.018
 const muzzle=new V(shot.x,shot.y,shot.z)
 const a=muzzle.clone(),b=new V(),localA=new V(),localB=new V(),pad=new V()
 const valid=(from,to,lo,hi,r)=>{
  if(g.safeCannon&&!g.safeCannon(from,to,s,shooter,r,gun))return false
  localA.copy(from).applyMatrix4(frame);localB.copy(to).applyMatrix4(frame)
  const bound=s.length*.53+r
  if(Math.min(localA.x,localB.x)<bound&&Math.max(localA.x,localB.x)>-bound&&
    Math.min(localA.z,localB.z)<bound&&Math.max(localA.z,localB.z)>-bound){
   // Check the whole bore as well as the cone at the rail. A shot starting
   // beyond a gunwale must still clear it on the way out of the barrel.
   if(hullBlock(s,localA,localB,gun)<=1||stays(s,localA,localB,Math.min(r,.26)))return false
   const down=radius+(r-radius)*.46
   pad.copy(localB);pad.y-=down
   localA.y-=radius
   if(hullBlock(s,localA,pad,gun)<=1)return false
   if(cone&&hi>0){
    const x=localB.x-localA.x,z=localB.z-localA.z,l=Math.hypot(x,z)||1
    for(const sign of [-1,1]){
     pad.x=localB.x+sign*r*z/l;pad.z=localB.z-sign*r*x/l
     if(hullBlock(s,localA,pad,gun)<=1)return false
    }
   }
  }
  for(const v of nearBoats(g,from,to,r+hi*20)){
   if(v.hp<=0)continue
   if(!v.dock&&!v.protected&&enemy(g,s,v))continue
   if(crossing(v,from,to,lo,hi,r,true))return false
  }
  for(const v of g.ships){
   if(v===s||!active(v)||Math.abs(v.x-from.x)>v.length*.54+r+speed*(hi-lo)+hi*Math.abs(v.speed||0))continue
   if(!enemy(g,s,v)&&crossing(v,from,to,lo,hi,r,false))return false
  }
  return true
 }
 if(pivot&&!valid(pivot,muzzle,0,0,radius))return false
 const near=cone?Math.min(1.2/(speed||1),until*.5):0
 const steps=Math.max(1,Math.ceil((until-near)*Math.sqrt(fall/1.4)))
 if(near>0){
  b.set(shot.x+shot.vx*near,shot.y+(shot.vy-fall*near*.5)*near,shot.z+shot.vz*near)
  if(!valid(a,b,0,near,radius+near*speed*cone))return false
  a.copy(b)
 }
 for(let n=1;n<=steps;n++){
  const t=near+n*(until-near)/steps
  b.set(shot.x+shot.vx*t,shot.y+(shot.vy-fall*t*.5)*t,shot.z+shot.vz*t)
  if(!valid(a,b,near+(n-1)*(until-near)/steps,t,radius+speed*t*cone))return false
  a.copy(b)
 }
 return true
}

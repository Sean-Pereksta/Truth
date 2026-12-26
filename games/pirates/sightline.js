import {deckObstacles,hullHalf,openBreach} from './ship.js'
import {broken,railIntact} from './scenery.js'

// All tests here run in the moving hull's coordinates. Return the fraction
// along the segment, so a second ship can still stop a ball in the same step.
const {min,max,abs}=Math
function box(a,x,y,z,X,Y,Z,w,h,d){
 const lo=max(0,x?((x>0?-w:w)+X-a.x)/x:abs(a.x-X)<=w?0:Infinity,
  y?((y>0?-h:h)+Y-a.y)/y:abs(a.y-Y)<=h?0:Infinity,
  z?((z>0?-d:d)+Z-a.z)/z:abs(a.z-Z)<=d?0:Infinity)
 if(lo>1)return Infinity
 const hi=min(1,x?((x>0?w:-w)+X-a.x)/x:1,y?((y>0?h:-h)+Y-a.y)/y:1,z?((z>0?d:-d)+Z-a.z)/z:1)
 return lo<=hi?lo:Infinity
}
function rail(s,x,z,y,end){
 if(end){
  if(z<0)return y<=.42
  if(y>1.2)return false
  const index=min(3,max(0,Math.floor(2*(x/hullHalf(s,z)+1))))
  return !broken(s,'rail:0:'+index)
 }
 if(y>.96+max(0,z/s.length-.29)*1.46)return false
 return railIntact(s,x<0?-1:1,z)
}
export function shellContact(s,a,b,x=b.x-a.x,y=b.y-a.y,z=b.z-a.z){
 if(min(a.y,b.y)>s.deck+1.28)return Infinity
 const length=s.length*.5,beam=s.beam*.5
 // Clip the ray to the ship before locating the curved side. The remaining
 // span is short even for a long rifle shot across several empty sea lanes.
 let lo=0,hi=1
 if(x){
  const m=(-beam-a.x)/x,n=(beam-a.x)/x
  lo=max(lo,min(m,n));hi=min(hi,max(m,n))
 }else if(abs(a.x)>beam)return Infinity
 if(z){
  const m=(-length-a.z)/z,n=(length-a.z)/z
  lo=max(lo,min(m,n));hi=min(hi,max(m,n))
 }else if(abs(a.z)>length)return Infinity
 if(lo>hi)return Infinity
 // A falling shot may finish below the rail long after it has passed
 // this ship. Only the clipped interval can touch its curved sides.
 if(a.y+y*(y<0?hi:lo)>s.deck+1.28)return Infinity
 const inside=t=>abs(a.x+x*t)<=hullHalf(s,a.z+z*t,a.y+y*t)+1e-6
 // The hull widens toward midships. If both clipped points lie outside
 // the taper, look for a crossing rather than assuming the ray missed.
 let entry=!inside(lo),exit=!inside(hi),mid
 if(entry&&exit){
  const n=max(2,Math.ceil((hi-lo)*max(abs(x),abs(z))))
  for(let i=1;i<n;i++){
   const t=lo+(hi-lo)*i/n
   if(inside(t)){mid=t;break}
  }
  if(mid===undefined)return Infinity
 }
 const contact=(outside,within)=>{
  while(abs(outside-within)*max(abs(x),abs(y),abs(z))>.002){
   const t=(within+outside)*.5
   if(inside(t))within=t
   else outside=t
  }
  return within
 }
 if(entry)lo=contact(lo,mid??hi)
 const blocked=t=>{
  const X=a.x+x*t,Y=a.y+y*t,Z=a.z+z*t
  const end=abs(Z)>=length-.002
  if(Y>=s.deck)return rail(s,X,Z,Y-s.deck,end)
  return end||!openBreach(s,X<0?-1:1,Z,Y)
 }
 if((entry||lo>0)&&blocked(lo))return lo
 if(exit)hi=contact(hi,mid??lo)
 if((exit||hi<1)&&blocked(hi))return hi
 return Infinity
}
// AI visibility queries only need a yes/no answer. Projectile impacts
// still resolve the nearest contact, even when another fitting was tested first.
export function hullBlock(s,a,b,ownGun=null,any=false){
 const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,D=s.deck
 const bottom=min(a.y,b.y),top=max(a.y,b.y),length=s.length*.5
 let nearest=shellContact(s,a,b,x,y,z)
 if(any&&nearest<=1)return nearest
 const minX=min(a.x,b.x),maxX=max(a.x,b.x),minZ=min(a.z,b.z),maxZ=max(a.z,b.z)
 for(let level=0;level<=(s.rows||0);level++){
  const floor=D-level*2.65
  if(top<floor-.06)continue
  if(level&&bottom>floor+2.65)break
  if(bottom<=floor+.06){
   const t=box(a,x,y,z,0,floor,0,s.beam*.5,.06,length)
   if(t<nearest){
    const X=abs(a.x+x*t),Z=a.z+z*t
    const hatch=level<s.rows&&abs(Z-s.length*.22)<1.05&&X<hullHalf(s,Z)*.2
    if(!hatch&&X<=hullHalf(s,Z,floor))nearest=t
    if(any&&nearest<=1)return nearest
   }
  }
  for(const p of deckObstacles(s,level)){
   if(ownGun&&p.gunMount&&p.x===ownGun.x&&p.z===ownGun.z)continue
   if(bottom>floor+p.h||top<floor)continue
   if(minZ>p.z+p.d*.5||maxZ<p.z-p.d*.5||minX>p.x+p.w*.5||maxX<p.x-p.w*.5)continue
   const t=box(a,x,y,z,p.x,floor+p.h*.5,p.z,p.w*.5,p.h*.5,p.d*.5)
   if(t<nearest){
    if(any)return t
    nearest=t
   }
  }
 }
 return nearest
}

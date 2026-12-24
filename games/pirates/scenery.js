import {hullHalf,impactZ} from './ship.js'
import {igniteTimber,ignitionChance} from './hull-damage.js'

// Fire can catch on a rail, fitting or deck. Inboard fires must first
// reach the nearest strake. Gunport hits char the jamb, never empty air.
export function burnWood(s,p,chance){
 const y=Math.max(1.45,Math.min(s.deck-.64,p.y))
 const z=impactZ(s,Math.max(-.468*s.length,Math.min(.468*s.length,p.z)),y)
 const x=(p.x<0?-1:1)*hullHalf(s,z,y)
 const level=p.y>=s.deck-.08?0:Math.max(1,Math.min(s.rows,Math.round((s.deck+.92-y)/2.65)))
 return igniteTimber(s,p,{x,y,z},chance,level)
}

// These IDs belong to the hull. Changing flags, deck detail or camera
// distance never replaces a missing plank with a fresh one.
const layouts=new WeakMap()
const rails=16
export function scenery(s){
 let list=layouts.get(s)
 if(list)return list
 list=[]
 const L=s.length,D=s.deck,W=2*hullHalf(s,L*.5)
 function add(kind,side,index,x,y,z,w,h,d,level=0){
  const id=[kind,side,...(kind==='barrel'?[level]:[]),index].join(':')
  list.push({kind,id,side,index,level,x,y,z,w,h,d})
 }
 for(const side of [-1,1]){
  for(let i=0;i<rails;i++){
   const z=L*((i+.5)/rails-.5)
   const aft=Math.max(0,z/L-.29)
   add('rail',side,i,side*hullHalf(s,z),D,z,.22,.96+aft*1.46,L/rails)
  }
  for(const [i,at] of [-.194,.115,.391].entries()){
   const z=L*at
   add('crate',side,i,side*(hullHalf(s,z+.46)-.85),D,z,1.13,.92,1.57)
  }
  for(let l=0;l<=s.rows;l++){
   if(l&&s.beam<9)continue
   for(let i=0;i<(l?2:3);i++){
    const z=L*(i*.164-.27)
    const x=side*(hullHalf(s,z)-(l?Math.min(s.beam*.26,2.75):.72))
    add('barrel',side,i,x,D-l*2.65,z,.71,.91,.71,l)
   }
  }
 }
 for(let i=0;i<4;i++)add('rail',0,i,W*((i+.5)/4-.5),D,L*.5,W/4,1.2,.2)
 layouts.set(s,list)
 return list
}
export const broken=(s,id)=>s.sceneryDamage?.[id]>=1
export const sceneryKey=s=>s.sceneryRevision||0
export function railIntact(s,side,z){
 const i=Math.min(rails-1,Math.max(0,Math.floor(rails*(z/s.length+.5))))
 return !broken(s,'rail:'+side+':'+i)
}
export function sceneryCost(s){
 let sum=0
 for(const [id,damage] of Object.entries(s.sceneryDamage||{}))
  sum+=Math.ceil(damage*(id.startsWith('rail:')?4:6))
 return sum
}
function invalidate(s){s.sceneryRevision=sceneryKey(s)+1}
export function repairScenery(s){
 if(!s.sceneryDamage)return
 delete s.sceneryDamage
 invalidate(s)
}
export function nextSection(s){
 if(!s.sceneryDamage)return null
 const ids=Object.keys(s.sceneryDamage)
 return ids.find(id=>broken(s,id))||ids[0]
}
export function repairSection(s){
 const id=nextSection(s)
 if(!id)return null
 delete s.sceneryDamage[id]
 if(!Object.keys(s.sceneryDamage).length)delete s.sceneryDamage
 invalidate(s)
 return id
}

// Work in the actual pitched and rolling hull frame where available.
export function deckLocal(s,p){
 const m=s.view?.parent&&s.view.matrixWorld?.elements
 if(m){
  const x=p.x-m[12],y=p.y-m[13],z=p.z-m[14]
  return {x:x*m[0]+y*m[1]+z*m[2],y:x*m[4]+y*m[5]+z*m[6],z:x*m[8]+y*m[9]+z*m[10]}
 }
 const c=Math.cos(s.a),n=Math.sin(s.a),x=p.x-s.x,z=p.z-s.z
 return {x:x*c-z*n,y:p.y,z:x*n+z*c}
}

// Place the burst on the same timber as the scar, including wave motion.
// A side's exterior normal follows the narrowing bow and stern. Even when
// the shot moved inward, the splinters visible from outside travel outward.
export function timberImpact(s,ball,point,radius=0,normal){
 const {x,y,z}=point
 if(!normal){
  const slope=(hullHalf(s,z+.05,y)-hullHalf(s,z-.05,y))/.1
  normal={x:x<0?-1:1,y:0,z:-slope}
 }
 const m=s.view?.parent&&s.view.matrixWorld?.elements
 const c=Math.cos(s.a),n=Math.sin(s.a)
 function world(x,y,z,position){
  if(m)return {x:m[0]*x+m[4]*y+m[8]*z+(position?m[12]:0),
   y:m[1]*x+m[5]*y+m[9]*z+(position?m[13]:0),
   z:m[2]*x+m[6]*y+m[10]*z+(position?m[14]:0)}
  return {x:c*x+n*z+(position?s.x:0),y,z:c*z-n*x+(position?s.z:0)}
 }
 const p=world(x,y,z,true),d=world(normal.x,normal.y,normal.z,false)
 const norm=Math.hypot(d.x,d.y,d.z)||1
 d.x/=norm;d.y/=norm;d.z/=norm
 d.radius=radius
 d.hot=!!ball.siege||[3,5,8,10].includes(ball.ammo)
 d.vx=-n*s.speed+c*(s.slip||0)
 d.vz=-c*s.speed-n*(s.slip||0)
 return {p,d}
}

// Slab sweep against a local box. Side rails follow the tapered hull, so
// the transverse distance is measured from the rail at each endpoint.
function entry(v,a,b,r,ax,bx){
 let lo=0,hi=1
 for(let i=0;i<3;i++){
  const p=i===0?ax:i===1?a.y-v.y-v.h*.5:a.z-v.z
  const d=i===0?bx-ax:i===1?b.y-a.y:b.z-a.z
  const span=.5*(i===0?v.w:i===1?v.h:v.d)+r
  if(Math.abs(d)<1e-6){if(Math.abs(p)>span)return Infinity;continue}
  const t=(-span-p)/d,u=(span-p)/d
  lo=Math.max(lo,Math.min(t,u))
  hi=Math.min(hi,Math.max(t,u))
  if(lo>hi)return Infinity
 }
 return lo
}
export function sceneryHit(s,from,ball){
 const a=deckLocal(s,from),b=deckLocal(s,ball)
 const r=ball.ammo===2||ball.ammo===9?.055:.13
 const below=Math.max(a.y,b.y)<s.deck-r
 // An open hull can also expose the lower stores to cross-deck fire.
 if(below&&ball.rake!==s.id&&!s.holes?.some(h=>!h.patched)||Math.min(a.y,b.y)>s.deck+1.4)return
 if(Math.min(Math.abs(a.x),Math.abs(b.x))>s.beam*.5+r+.12&&a.x*b.x>=0)return
 if(Math.min(Math.abs(a.z),Math.abs(b.z))>s.length*.5+r+.12&&a.z*b.z>=0)return
 let prop,t=Infinity
 const halfA=hullHalf(s,a.z),halfB=hullHalf(s,b.z)
 const z0=Math.min(a.z,b.z)-r,z1=Math.max(a.z,b.z)+r
 for(const v of scenery(s)){
  if(below!==!!v.level||z1<v.z-v.d*.5||z0>v.z+v.d*.5||broken(s,v.id))continue
  const rail=v.kind==='rail'&&v.side
  const ax=a.x-(rail?v.side*halfA:v.x),bx=b.x-(rail?v.side*halfB:v.x)
  const u=entry(v,a,b,r,ax,bx)
  if(u<t){prop=v;t=u}
 }
 if(prop)return {s,prop,t}
}

function fittingImpact(s,v,ball,at,radius){
 const clamp=(a,b,half)=>Math.max(b-half,Math.min(b+half,a))
 const y=clamp(at.y,v.y+.5*v.h,.5*v.h)
 const z=clamp(at.z,v.z,.5*v.d)
 if(v.kind==='rail'){
  if(v.side)return timberImpact(s,ball,{x:v.side*hullHalf(s,z),y,z},radius)
  const x=clamp(at.x,v.x,v.w*.5)
  return timberImpact(s,ball,{x,y,z:v.z+.095},radius,{x:0,y:0,z:1})
 }
 // Project the projectile centre back onto the struck face. A secondary
 // blast uses the face nearest the source of the explosion.
 const dx=at.x-v.x,dz=at.z-v.z,dy=at.y-v.y-.5*v.h
 const p={x:clamp(at.x,v.x,.5*v.w),y,z}
 const normal={x:0,y:0,z:0}
 if(Math.abs(dy)-.5*v.h>Math.max(Math.abs(dx)-.5*v.w,Math.abs(dz)-.5*v.d)){
  normal.y=dy<0?-1:1
  p.y=v.y+(dy<0?0:v.h)
 }else if(v.kind==='barrel'&&Math.hypot(dx,dz)>0){
  const r=Math.hypot(dx,dz)
  normal.x=dx/r;normal.z=dz/r
  p.x=v.x+.5*v.w*normal.x;p.z=v.z+.5*v.d*normal.z
 }else if(Math.abs(dx)-.5*v.w>Math.abs(dz)-.5*v.d){
  normal.x=dx<0?-1:1;p.x=v.x+normal.x*.5*v.w
 }else{
  normal.z=dz<0?-1:1;p.z=v.z+normal.z*.5*v.d
 }
 return timberImpact(s,ball,p,radius,normal)
}

function splinter(s,v,amount,emit,ball,at){
 if(broken(s,v.id))return
 if(v.kind==='rail'&&s.defenses?.rails)amount*=.5
 const marks=s.sceneryDamage??={}
 marks[v.id]=Math.min(1,(marks[v.id]||0)+amount)
 const radius=marks[v.id]===1?(v.kind==='rail'?.8:.48):0
 const {p,d}=fittingImpact(s,v,ball,at,radius)
 if(marks[v.id]===1){
  invalidate(s)
  emit('wood',p,d,v.kind==='rail'?1.75:1.46)
  if(v.kind!=='rail')emit('spark',p,d,.54)
 }else emit('wood',p,d,.24)
}

// Direct hits stop against intact cover. The next pellet in the volley
// can pass through the opening, including shots fired across our own deck.
export function hitScenery(g,contact,ball,emit){
 const {s,prop:v}=contact
 const a=ball.ammo,grape=a===2||a===9,shell=a===5||a===8||a===10
 const center=deckLocal(s,ball)
 const amount=ball.crewDamage?(grape?.0025:.02):grape?Math.min(1,.31+1.8*ball.power):a===1||a===6?.74:1
 splinter(s,v,amount,emit,ball,center)
 if(!ball.faction)s.lastHit=g.t
 if(a===3)burnWood(s,center,ignitionChance(ball))
 if(shell)s.fire=Math.min(1,s.fire+.025*ball.power)
 if(!grape){
  s.hp=Math.max(0,s.hp-(a===4?4:1.8)*ball.power)
  if(!g.launchRaid&&!g.cutOff&&g.link&&(s.id===g.link||s.id===g.flag)&&v.kind==='rail'){
   const parts=s.parts??={}
   parts.ropes=Math.min(1,(parts.ropes||0)+.26*ball.power)
  }
 }
 if(!shell&&a!==4)return
 const r=a===8?4.2:a===4?1.7:2.95
 for(const other of scenery(s)){
  if(other===v||other.level!==v.level||broken(s,other.id))continue
  const distance=Math.hypot(other.x-center.x,other.z-center.z)
  if(distance>=r)continue
  splinter(s,other,Math.min(1,1.7*(1-distance/r)),emit,ball,center)
 }
}

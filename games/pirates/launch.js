import {steerToChest} from './salvage.js'
import {active,clamp,dist,local,point} from './voyage.js'
import {coast} from './regions.js'
import {hullHalf} from './ship.js'
import {floor,ground,shore} from './islands.js'

// Davits store an empty-slot mask rather than a count. Recovering the port
// boat on a two-boat ship must not make the starboard one disappear.
export const boatCapacity=s=>s?.boats??(s?.length>=54?2:s?.length>=34?1:0)
export function launchSeats(s,includeEmpty=false){
 const seats=[]
 for(let index=0;index<boatCapacity(s);index++){
  const side=index%2?1:-1,empty=!!((s.emptyDavits||0)&(1<<index))
  const z=-s.length*.14+(index>>1)*Math.max(5.2,s.length*.14)
  if(!empty||includeEmpty)seats.push({index,side,empty,x:side*(s.beam*.5+.95),y:s.deck+.6,z,a:0})
 }
 return seats
}
export const launchSeat=s=>launchSeats(s)[0]||null
// Returning tenders own their davit even while the boat is at sea.
export const spareDavits=s=>launchSeats(s,true).filter(v=>v.empty&&!((s.lootDavits|s.raidDavits)&(1<<v.index)))
export function restockBoats(s){
 const count=spareDavits(s).length
 if(s.lootDavits|s.raidDavits)s.emptyDavits=s.lootDavits|s.raidDavits
 else delete s.emptyDavits
 return count
}
function onDeck(h){
 return h?.host?.deck&&!h.level&&!h.mount&&!h.launch&&!h.climb&&!h.swimming&&!h.swing&&
  !h.air&&!h.onSteps&&!h.stair&&!(h.stun>0)&&h.hp>0
}
export function canJumpBoat(h){
 if(!onDeck(h))return false
 // Count a jump at either end of the boat. A wall gun or a crate can
 // obstruct the path to the very centre of a davit.
 return launchSeats(h.host).some(v=>Math.hypot(Math.max(0,Math.abs(h.x-v.x)-.79),
  Math.max(0,Math.abs(h.z-v.z)-1.6))<=1.8)
}

const radius=.85,ends=[-1.35,0,1.35]
const shapes=new WeakMap()
function planes(s){
 if(shapes.has(s))return shapes.get(s)
 const points=[]
 for(const side of [1,-1]){
  for(let i=0;i<=24;i++){
   const z=side*(i/24-.5)*s.length
   points.push({x:side*hullHalf(s,z),z})
  }
 }
 const edges=points.map((p,i)=>{
  const q=points[(i+1)%points.length],length=dist(p,q)
  const x=(q.z-p.z)/length,z=(p.x-q.x)/length
  return {x,z,limit:x*p.x+z*p.z}
 })
 shapes.set(s,edges)
 return edges
}
// Signed distance to the nearest face of the planking. Project in hull
// coordinates so a boat slides along a turning bow or a tapering stern.
function contact(s,p,r){
 if(Math.abs(s.x-p.x)>.6*s.length+r||Math.abs(s.z-p.z)>.6*s.length+r)return
 const v=local(s,p)
 if(Math.abs(v.z)>s.length*.5+r||Math.abs(v.x)>s.beam*.5+r)return
 let best=-Infinity,face
 for(const e of planes(s)){
  const d=e.x*v.x+e.z*v.z-e.limit
  if(d>=r)return
  if(d>best){face=e;best=d}
 }
 const c=Math.cos(s.a),n=Math.sin(s.a)
 return {x:c*face.x+n*face.z,z:-n*face.x+c*face.z,depth:r-best}
}
function beach(p,b,r){
 const x=b.x-p.x,z=b.z-p.z,tip=p.r+27
 if(Math.abs(x)<2.93+r&&z>p.r*.77-r&&z<tip+r){
  const dx=2.93+r-Math.abs(x),dz=tip+r-z
  return dx<dz?{x:Math.sign(x)||1,z:0,depth:dx}:{x:0,z:1,depth:dz}
 }
 // Close to shore, use the actual terrain triangles. The rendered coast
 // has coves and high rocky outcrops well beyond the level sand.
 const d=Math.hypot(x,z)
 if(d>1.1*p.r+2*r)return
 const gap=(shore(p,x,z)-.98)*p.r
 if(gap>2*r)return
 if(gap<-.11*p.r)return {x:x/(d||1),z:d?z/d:1,depth:r-gap}
 const y=floor(p,x,z)
 const nx=floor(p,x-.5,z)-floor(p,x+.5,z)
 const nz=floor(p,x,z-.5)-floor(p,x,z+.5)
 const slope=Math.hypot(nx,nz)
 if(slope<.01||x*nx+z*nz<=0){
  if(y>=-.1)return {x:x/d,z:z/d,depth:r}
  return
 }
 const depth=r+(y+.1)/slope
 if(depth>0)return {x:nx/slope,z:nz/slope,depth}
}

// Return a foot position in the island's local frame, leaving the boat
// where the captain pulled up. Quay landings clear the posts and handrails.
export function shoreLanding(g,h){
 const b=h?.launch
 if(!b||b.lowering>0||b.hp<=0||h.hp<=0||h.boardClimb||!g.ports?.length)return null
 const reach=6
 for(const port of coast(g,b)){
  const dx=b.x-port.x,dz=b.z-port.z,d=Math.hypot(dx,dz)
  if(!d||d>port.r+27+reach)continue
  const x=clamp(dx,-1.85,1.85),z=clamp(dz,port.r*.77+1,port.r+26)
  if(Math.hypot(x-dx,z-dz)<=reach)return {port,x,y:ground(port,x,z),z,pier:true}
  // The outer sand lies below the tide. Step inland just far enough for
  // solid footing, rejecting obstructions and slopes the captain cannot walk.
  const edge=(shore(port,dx,dz)-.977)*port.r
  if(edge>reach)continue
  for(let inset=1.5;inset<=reach;inset+=.25){
   const k=1-inset/d,x=dx*k,z=dz*k
   const y=ground(port,x,z)
   if(y>=.32&&y<=2.15)return {port,x,y,z,pier:false}
  }
 }
 return null
}
export function safeDrop(g,s,v){
 const at=point(s,v.x+v.side*2.35,v.z)
 return !g.ships.some(other=>other!==s&&other.sinking<4&&contact(other,at,2.3))&&
  !(g.ports||[]).some(p=>beach(p,at,2.3))
}
function boardPosition(h,b){
 h.x=b.x;h.y=b.y+.38;h.z=b.z
 if(!h.musket)h.a=b.a
 h.move=0
 if(b.jump){
  // Keep the take-off point attached to the moving rail until touchdown.
  const t=clamp((1-b.lowering)/.45),from=point(h.host,b.jump.x,b.jump.z)
  h.x=from.x+(b.x-from.x)*t;h.z=from.z+(b.z-from.z)*t
  h.y=b.jump.y+(h.y-b.jump.y)*t+4.7*t*(1-t)
  h.a=b.a-b.side*Math.PI*.5*(1-t)
  h.action='jump';h.phase=t
  if(t>=1){delete b.jump;h.action='idle';h.phase=0}
 }
}
function lift(s,v){
 return Math.max(.01,v.y-(s.flood||0)*s.deck*.48-(s.sinking||0)**2*.23)
}
export function lowerBoat(g,h,jumping=false){
 if(!onDeck(h))return 'Stand on the upper deck to lower a boat'
 const s=h.host
 if(!boatCapacity(s))return 'This vessel has no lifeboat davits'
 if(!s.sinking&&s.boatDrop?.at+5>g.t)return 'The crew is resetting the davits'
 const seats=launchSeats(s).sort((a,b)=>dist(h,a)-dist(h,b))
 if(!seats.length)return 'No lifeboats left · resupply at a friendly port'
 const v=seats.find(slot=>(!jumping||slot===seats[0])&&safeDrop(g,s,slot))
 if(!v)return 'No room to lower a lifeboat · clear the rail'
 const at=point(s,v.x,v.z)
 s.emptyDavits=(s.emptyDavits||0)|(1<<v.index)
 s.boatDrop={index:v.index,at:g.t}
 const b=h.launch={...at,y:lift(s,v),a:s.a,speed:0,originId:s.id,side:v.side,index:v.index,
  hp:65,max:65,lowering:1,steer:0,hitLock:0}
 if(jumping)b.jump={x:h.x,y:h.y,z:h.z}
 Object.assign(h,{action:'idle',aiming:false,attack:null,charging:false,guarding:false,evade:null,pull:0,
  sprinting:false,route:null,stair:null,onSteps:null,air:null,level:0})
 h.a=s.a
 boardPosition(h,b)
 s.sail=0;g.course=null;g.fast=false
 return ''
}
function bump(g,b,hit,s){
 b.x+=hit.x*(hit.depth+.006);b.z+=hit.z*(hit.depth+.006)
 const along=-Math.sin(b.a)*hit.x-Math.cos(b.a)*hit.z
 const moving=s?-s.speed*(Math.sin(s.a)*hit.x+Math.cos(s.a)*hit.z):0
 const closing=moving-b.speed*along
 if(closing<=0)return
 b.speed*=1-Math.abs(along)*.92
 if(closing>7&&b.hitLock<=0){
  // Beach and pier contacts slow the boat and splash. Only hull impacts damage it.
  if(s)b.hp=Math.max(0,b.hp-Math.min(36,Math.round((closing-6)*1.32)))
  g.emit?.('water',{x:b.x,y:b.y,z:b.z},{x:hit.x,y:1,z:hit.z},.88)
 }
 if(s&&closing>1)b.hitLock=.72
}
function resolve(g,b,neighbors,ports){
 for(let pass=0;pass<3;pass++){
  let blocked=false
  for(const z of ends){
   const p=point(b,0,z)
   for(const s of neighbors){
    const hit=contact(s,p,radius)
    if(hit){bump(g,b,hit,s);blocked=true;break}
   }
   for(const port of ports){
    const hit=beach(port,p,radius)
    if(hit){bump(g,b,hit);blocked=true;break}
   }
  }
  if(!blocked)break
 }
}
function drop(g,b,dt,water){
 b.lowering=Math.max(0,b.lowering-dt)
 const s=g.ships.find(other=>other.id===b.originId)
 const u=1-b.lowering,t=u*u*(3-2*u)
 if(s){
  const seat=launchSeats(s,true)[b.index]
  const p=point(s,seat.x+seat.side*2.35*t,seat.z)
  b.x=p.x;b.z=p.z;b.y=lift(s,seat)*(1-t)+water*t;b.a=s.a-b.side*.52*t
 }else b.y+=(water-b.y)*dt/(b.lowering+dt)
 if(b.lowering===0){
  b.speed=clamp((s?.speed||0)*.7+1.4,1,12)
  g.emit?.('water',{x:b.x,y:water,z:b.z},{x:0,y:1,z:0},.83)
 }
}

// Inputs are helm (-1 port / +1 starboard) and throttle (+1 ahead / -1
// reverse). No relative transform is needed once the falls are released.
// Return "swim" on destruction; the caller owns the swimmer transition.
export function launchTick(g,h,dt,x=0,z=0,boost=false,wave=0){
 const b=h?.launch
 if(!b)return ''
 if(b.hp<=0)return 'swim'
 if(!Object.hasOwn(b,'surface'))Object.defineProperty(b,'surface',{value:null,writable:true})
 b.surface=typeof wave==='function'?wave:null
 const sample=()=>typeof wave==='function'?wave(b.x,b.z):wave
 if(b.lowering>0){
  const step=Math.min(dt,b.lowering)
  drop(g,b,step,sample());dt-=step
  if(b.lowering>0){boardPosition(h,b);return ''}
 }
 if(b.chest!=null)[x,z]=steerToChest(g,b,x,z)
 const ships=g.ships.filter(s=>!(s.sinking>4)&&
  Math.abs(s.x-b.x)<s.length*.61+5+dt*35&&Math.abs(s.z-b.z)<s.length*.61+5+dt*35)
 const ports=g.ports?.length?coast(g,b):[]
 // A very fast approach must still test both ends of the boat against a
 // narrow stern or quay. Advance less than one hull radius in each step.
 const steps=Math.max(1,Math.ceil(dt*48)),step=dt/steps
 for(let i=0;i<steps;i++){
  b.hitLock=Math.max(0,b.hitLock-step)
  b.steer+=(clamp(x,-1,1)-b.steer)*(1-Math.exp(-step*11))
  const yaw=b.steer*(2.52-.031*Math.abs(b.speed))
  b.a-=yaw*step
  const command=clamp(z,-1,1)
  const wanted=command*(command<0?6:boost?29:24)*(1-.15*Math.abs(b.steer))
  const drag=Math.sign(wanted)!==Math.sign(b.speed)?2.35:1.63
  b.speed+=(wanted-b.speed)*(1-Math.exp(-drag*step))
  b.x-=Math.sin(b.a)*b.speed*step;b.z-=Math.cos(b.a)*b.speed*step
  resolve(g,b,ships,ports)
  if(!b.hp)break
 }
 b.y=sample()
 boardPosition(h,b)
 return b.hp>0?'':'swim'
}
export function alongside(g,h){
 const b=h?.launch
 if(!b||b.lowering>0||b.hp<=0)return null
 let nearest=null,gap=4.4
 for(const s of g.ships){
  if(!active(s)||dist(s,b)>s.length*.62+6)continue
  const p=local(s,b)
  if(Math.abs(p.z)>.44*s.length)continue
  const d=Math.abs(p.x)-hullHalf(s,p.z)
  if(d<.3||d>gap)continue
  nearest=s;gap=d
 }
 return nearest
}
// Caller checks faction and access, then places the captain on a free deck
// position. Landing on a hostile vessel abandons the boat alongside.
export function recoverBoat(g,h,target){
 const b=h?.launch
 if(!target||!b||target!==alongside(g,h))return 'Come alongside a ship before climbing'
 if(!target.faction){
  const empty=spareDavits(target)
  const slot=empty.find(v=>b.originId===target.id&&v.index===b.index)||empty[0]
  if(slot)target.emptyDavits&=~(1<<slot.index)
 }
 delete h.launch
 return ''
}

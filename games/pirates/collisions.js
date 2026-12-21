import {castTime,active,breach,clamp,local,point,wrap} from './voyage.js'

// Conservative deck envelopes, including gun muzzles, the bowsprit (.677 L)
// and transom lamps. Balcony turrets on the larger hulls flare beyond the
// beam. Keep their outer faces clear even when both ships carry galleries.
const galleries=new Set([8,12,16,17,18,19])
const width=s=>s.beam*.5+(galleries.has(s.kind)?2.35:1)
const mass=s=>s.length*s.beam*(2+s.rows)
const inertia=s=>mass(s)*(s.length*s.length+s.beam*s.beam)
const anchored=(g,s)=>g.dock!=null&&s.id===g.flag
function share(g,a,b){
 if(anchored(g,a))return 0
 if(anchored(g,b))return 1
 return mass(b)/(mass(a)+mass(b))
}
function shift(a,b,x,z,k){
 a.x-=x*k;a.z-=z*k
 b.x+=x*(1-k);b.z+=z*(1-k)
}

// Preserve lateral momentum and off-centre yaw independently of forward sail
// speed. Water resistance damps both over time, including while winching.
export function driftShip(s,dt){
 if(s.slip){
  const drag=Math.exp(-1.8*dt),d=s.slip*(1-drag)/1.8
  s.x+=Math.cos(s.a)*d;s.z-=Math.sin(s.a)*d
  s.slip*=drag
  if(Math.abs(s.slip)<.001)s.slip=0
 }
 if(s.spin){
  const drag=Math.exp(-2.6*dt)
  s.a+=s.spin*(1-drag)/2.6;s.spin*=drag
  if(Math.abs(s.spin)<.0001)s.spin=0
 }
}

function frame(s){
 const c=Math.cos(s.a),n=Math.sin(s.a)
 const bow=.69*s.length+.2,stern=.5*s.length+1
 return {c,n,w:width(s),h:(bow+stern)*.5,offset:(stern-bow)*.5,
  vx:-n*s.speed+c*(s.slip||0),vz:-c*s.speed-n*(s.slip||0)}
}
const extent=(u,x,z)=>u.w*Math.abs(u.c*x-u.n*z)+u.h*Math.abs(u.n*x+u.c*z)

// Swept separating axes. Test the whole displacement, keeping the entry
// face even if a fast bow has crossed the other ship's centre this frame.
function contact(a,b,A,B,dt,sideHint){
 const dx=b.x-a.x+B.n*B.offset-A.n*A.offset,dz=b.z-a.z+B.c*B.offset-A.c*A.offset
 let enter=-Infinity,leave=1,depth=Infinity,near,first
 for(const [x,z] of [[A.c,-A.n],[A.n,A.c],[B.c,-B.n],[B.n,B.c]]){
  const radius=extent(A,x,z)+extent(B,x,z)
  const end=dx*x+dz*z,travel=((B.vx-A.vx)*x+(B.vz-A.vz)*z)*dt
  const start=end-travel
  if(Math.min(start,end)>radius||Math.max(start,end)<-radius)return
  const overlap=radius-Math.abs(end)
  if(overlap<depth){
   depth=overlap
   const side=Math.sign(end)||Math.sign(start)||sideHint
   near={x:side*x,z:side*z,depth}
  }
  if(Math.abs(travel)<1e-9)continue
  const side=-Math.sign(travel)
  const t=(side*radius-start)/travel
  if(t>enter){
   enter=t
   first={x:side*x,z:side*z,depth:radius-side*end}
  }
  leave=Math.min(leave,(-side*radius-start)/travel)
  if(enter>leave)return
 }
 return enter>=0?first:depth>=0?near:null
}

function impulse(s,u,x,z,k,other){
 const across=u.c*x-u.n*z
 s.speed-=(u.n*x+u.c*z)*k
 s.slip=(s.slip||0)+across*k
 const arm=clamp(2*local(s,other).z/s.length,-1,1)
 s.spin=clamp((s.spin||0)+across*k*arm/s.length,-.45,.45)
}
function damage(s,other,closing,ram){
 const side=local(s,other).x<0?-1:1
 const ratio=mass(other)/mass(s)
 // Only a heavy bow driven into a much lighter vessel can break its keel.
 if(ratio>=6&&ram>=8&&closing>=8.5){
  s.hp=0;s.split=true;s.splitSide=side
  return
 }
 const loss=Math.min(.36,.00068*closing*closing*ratio**.65)
 s.hp=Math.max(0,s.hp-Math.ceil(s.max*loss))
 if(loss>.055){
  const z=clamp(local(s,other).z,-.34*s.length,.34*s.length)
  breach(s,side*.44*s.beam,1.78,z,clamp(.42+loss*2,.5,1.16))
 }
}
const contacts=new WeakMap()
function firstImpact(a,b,t){
 let seen=contacts.get(a)
 if(!seen){seen=new WeakMap();contacts.set(a,seen)}
 const last=seen.get(b)
 seen.set(b,t)
 return last==null||t-last>.6
}

export function collideShips(g,a,b,dt){
 if(!active(a)||!active(b)||a===b)return false
 if(a.id>b.id)return collideShips(g,b,a,dt)
 const hint=g.link===a.id?-g.side:g.link===b.id?g.side:1
 const A=frame(a),B=frame(b),hit=contact(a,b,A,B,dt,hint||1)
 if(!hit)return false
 const {x,z,depth}=hit,k=share(g,a,b)
 shift(a,b,x*(depth+.002),z*(depth+.002),k)
 const closing=(A.vx-B.vx)*x+(A.vz-B.vz)*z
 const ramA=-a.speed*(A.n*x+A.c*z),ramB=b.speed*(B.n*x+B.c*z)
 const fresh=firstImpact(a,b,g.t)
 if(closing<=0)return true
 const impact=closing*1.06
 if(k)impulse(a,A,x,z,-k*impact,b)
 if(k<1)impulse(b,B,x,z,(1-k)*impact,a)
 if(fresh&&closing>2.5){
  damage(a,b,closing,ramB)
  damage(b,a,closing,ramA)
  const hit=point(a,clamp(local(a,b).x,-a.beam*.5,a.beam*.5),clamp(local(a,b).z,-a.length*.5,a.length*.5))
  g.emit?.('wood',{...hit,y:2},{x,y:.5,z},closing>8?1.7:.9)
  g.emit?.('water',{...hit,y:0},{x,y:1,z},1.5)
 }
 return true
}

// Reel around the bow or stern instead of cutting diagonally through a deck.
// Each substep conserves the pair's centre of mass. Angular inertia determines
// how much each hull swings to bring their boarding rails into alignment.
const turns=new WeakMap()
export function towGrapple(g,f,link,dt){
 if(!active(f)||!active(link))return false
 f.sail=link.sail=0
 const k=share(g,f,link),yaw=inertia(link)/(inertia(f)+inertia(link))
 const side=g.side<0?-1:1,goal=width(f)+width(link)+.3
 const steps=Math.max(1,Math.ceil(dt*90)),h=dt/steps
 let touched=false
 for(let i=0;i<steps;i++){
  for(const s of [f,link]){
   driftShip(s,h)
   s.speed*=Math.exp(-1.55*h)
   if(Math.abs(s.speed)<.001)s.speed=0
   s.x-=Math.sin(s.a)*s.speed*h;s.z-=Math.cos(s.a)*s.speed*h
  }
  if(collideShips(g,f,link,h))touched=true
  if(!active(f)||!active(link))return touched
  if(g.t-g.grappleAt<castTime)continue
  const ease=1-Math.exp(-3*h)
  let delta=wrap(link.a-f.a)
  // An almost reciprocal heading gives two possible turns. Take the one
  // that swings the selected rail toward the other ship and keep turning
  // that way through the +/- pi discontinuity.
  if(Math.abs(delta)>2.5){
   let choice=turns.get(f)
   if(choice?.ship!==link||choice.until<g.t){
    const p=local(f,link)
    choice={ship:link,sign:Math.abs(p.z)<4?Math.sign(delta):-side*Math.sign(p.z)}
    turns.set(f,choice)
   }
   choice.until=g.t+.35
   if(delta*choice.sign<0)delta+=choice.sign*2*Math.PI
  }else turns.delete(f)
  const turn=clamp(delta*ease,-1.24*h,1.24*h)
  f.a+=turn*yaw;link.a-=turn*(1-yaw)
  const dx=link.x-f.x,dz=link.z-f.z,d=Math.hypot(dx,dz)
  const angle=Math.atan2(dx,dz),cap=24*h/Math.max(d,1)
  const error=wrap(f.a+side*Math.PI*.5-angle)
  const heading=angle+clamp(error*ease,-cap,cap)
  // If the bigger hull swung our bow across the line, pay out enough
  // rope to round it before hauling again. Otherwise the rails bind.
  const radius=d+clamp((goal-d)*ease,Math.abs(error)>1.5?0:-25*h,25*h)
  shift(f,link,Math.sin(heading)*radius-dx,Math.cos(heading)*radius-dz,k)
  if(collideShips(g,f,link,0))touched=true
 }
 const p=local(f,link)
 if(Math.abs(p.z)>.32||Math.abs(side*p.x-goal)>.16||Math.abs(wrap(link.a-f.a))>.006)
  g.winched=Math.max(g.winched||0,g.t+.15)
 return touched
}

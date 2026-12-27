import {castTime,active,breach,clamp,local,point,wrap,enemy,turn,speed} from './voyage.js'

// Conservative deck envelopes, including gun muzzles, the bowsprit (.677 L)
// and transom lamps. Balcony turrets on the larger hulls flare beyond the
// beam. Keep their outer faces clear even when both ships carry galleries.
const galleries=new Set([8,12,16,17,18,19,21,22,32,33,34])
const width=s=>s.beam*.5+(galleries.has(s.kind)||s.major&&s.role==='battery'?2.35:1)
const mass=s=>s.length*s.beam*(2+s.rows)
const inertia=s=>mass(s)*(s.length*s.length+s.beam*s.beam)
const anchored=(g,s)=>(g.captains||[g]).some(v=>v.dock!=null&&s.id===v.flag)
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
 let enter=-Infinity,leave=1,depth=Infinity,nx,nz,fx,fz,firstDepth
 const travelX=B.vx-A.vx,travelZ=B.vz-A.vz
 // Same four axes, in contact order. Avoid allocating arrays and temporary
 // contact records for every near miss in a packed column.
 for(let i=0;i<4;i++){
  const u=i<2?A:B,x=i&1?u.n:u.c,z=i&1?u.c:-u.n
  const radius=extent(A,x,z)+extent(B,x,z)
  const end=dx*x+dz*z,travel=(travelX*x+travelZ*z)*dt
  const start=end-travel
  if(Math.min(start,end)>radius||Math.max(start,end)<-radius)return
  const overlap=radius-Math.abs(end)
  if(overlap<depth){
   depth=overlap
   const side=Math.sign(end)||Math.sign(start)||sideHint
   nx=side*x;nz=side*z
  }
  if(Math.abs(travel)<1e-9)continue
  const side=-Math.sign(travel)
  const t=(side*radius-start)/travel
  if(t>enter){
   enter=t
   fx=side*x;fz=side*z;firstDepth=radius-side*end
  }
  leave=Math.min(leave,(-side*radius-start)/travel)
  if(enter>leave)return
 }
 return enter>=0?{x:fx,z:fz,depth:firstDepth}:depth>=0?{x:nx,z:nz,depth}:null
}

function impulse(s,u,x,z,k,other){
 const across=u.c*x-u.n*z
 s.speed-=(u.n*x+u.c*z)*k
 s.slip=(s.slip||0)+across*k
 const arm=clamp(2*local(s,other).z/s.length,-1,1)
 s.spin=clamp((s.spin||0)+across*k*arm/s.length,-.45,.45)
}
function damage(g,s,other,closing,ram){
 const p=local(s,other),side=p.x<0?-1:1
 const ratio=mass(other)/mass(s)
 const bow=p.z<-.35*s.length,stern=p.z>.35*s.length
 const shock=clamp(closing/12)
 s.disruptedUntil=Math.max(s.disruptedUntil||0,g.t+shock*2.2)
 s.stumbleUntil=g.t+.8*shock
 if(stern&&closing>5){
  const parts=s.parts??={}
  parts.rudder=clamp((parts.rudder||0)+shock*.54)
 }
 // Only a heavy bow driven into a much lighter vessel can break its keel.
 if(ratio>=6&&ram>=8&&closing>=8.5){
  s.hp=0;s.split=true;s.splitSide=side
  return
 }
 const reinforcement=1+(s.refit[0]||0)*(bow?.16:.08)
 const crush=ram>5&&!bow&&!stern?1.65:stern?1.32:1
 const loss=Math.min(.36,.00068*closing*closing*ratio**.65*crush/reinforcement)
 s.hp=Math.max(0,s.hp-Math.ceil(s.max*loss))
 if(!other.faction&&s.faction)s.lastHit=g.t
 if(loss>.1&&s.crew>1){
  const splash=point(s,side*(s.beam*.5+2),clamp(p.z,-.4*s.length,.4*s.length))
  if(g.manOverboard)g.manOverboard(s,side)
  else s.crew--
  g.emit?.('water',{...splash,y:0},{x:side,y:1,z:0},.65)
 }
 if(loss>.055){
  const z=clamp(local(s,other).z,-.34*s.length,.34*s.length)
  breach(s,side*.44*s.beam,1.78,z,clamp(.42+loss*2,.5,1.16))
 }
}
// Resolve travel against the owning helm, even when the shared collision
// pass is running on player one's world. Keep a brief coasting interval
// because arrival clears the course before the frame's contact pass.
const owner=(g,s)=>g.captains?.[s.owner??0]||g
const plotting=(g,s)=>s.id===g.flag?g.course||g.fast:s.passage?.length||s.fastPassage||s.task==='Move'||s.search?.chest!=null
const pace=(g,s)=>!s.faction&&(s.id===g.flag?g.fast:s.fastPassage)?5:1
const coasting=new WeakMap()
function safeContact(g,s,b){
 if(s.faction)return false
 const helm=owner(g,s)
 return (!b.faction||b.faction===helm.league)&&(plotting(helm,s)||coasting.get(s)>=g.t)
}
const contacts=new WeakMap()
function firstImpact(a,b,t){
 let seen=contacts.get(a)
 if(!seen){seen=new WeakMap();contacts.set(a,seen)}
 const last=seen.get(b)
 seen.set(b,t)
 return last==null||t-last>2.25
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
 if(fresh&&closing>2.5&&!safeContact(g,a,b)&&!safeContact(g,b,a)){
  damage(g,a,b,closing,ramB)
  damage(g,b,a,closing,ramA)
  const hit=point(a,clamp(local(a,b).x,-a.beam*.5,a.beam*.5),clamp(local(a,b).z,-a.length*.5,a.length*.5))
  g.emit?.('wood',{...hit,y:2},{x,y:.5,z},closing>8?1.7:.9)
  g.emit?.('water',{...hit,y:0},{x,y:1,z},1.5)
 }
 return true
}

// Correct the helmsman's proposed heading *before* advancing physics. The
// width of a crossing ship is its projected length, not merely its beam.
// Keep the collision solver authoritative even when there is no room to turn.
export function avoidTraffic(g,s,near,dt,initial,steps=pace(g,s)){
 const travel=!s.faction&&plotting(g,s)
 if(travel)coasting.set(s,g.t+1)
 if(s.backing||s.groundLock>0||s.moored)return
 // The approaching ship yields to a stopped gun line. Turning a stationary
 // hull away from passing traffic would continuously spoil its firing arc.
 if(!s.sail&&Math.abs(s.speed)<.8&&(s.task==='Port'||s.task==='Starboard'||s.id===g.flag&&g.course?.lineSide))return
 const full=speed(s),horizon=3.9+s.length*.033,drive=Math.max(0,s.speed,s.sail*full*.68)
 const scan=s.length*.7+72+horizon*(drive+17)
 // Reserve room for the stern to swing as a travelling hull turns back.
 const cos=Math.cos(s.a),sin=Math.sin(s.a),beam=width(s)+(travel ? .16*s.length*clamp(s.speed/6) : 0),weight=mass(s)
 const x0=s.x,z0=s.z,slip=s.slip||0,forward=.68*s.length
 let best=0,hand=0,brake=1,blocked=false
 for(const b of near){
  const dx=b.x-x0,dz=b.z-z0
  if(b===s||Math.abs(dx)>scan||Math.abs(dz)>scan)continue
  if(b.sinking>4)continue
  const px=cos*dx-sin*dz,pz=sin*dx+cos*dz
  // A fast helm advances five times per world tick. Ordinary escorts then
  // cover just one fifth as much water per step as their speed suggests.
  const velocity=b.speed*(travel?pace(owner(g,b),b)/steps:1),motion=Math.abs(velocity)
  if(pz>0&&drive>=motion)continue
  // Conservative projected bounds before resolving faction, relative yaw
  // and the closest approach. The 1.3 term retains the wider convoy brake.
  const extent=.66*b.length+.5*b.beam+2.36
  if(pz>forward+extent+9||-pz>forward+extent+9+(drive+motion)*horizon)continue
  if(Math.abs(px)>1.3*(beam+extent+6)+(motion+Math.abs(slip))*horizon)continue
  if(!b.sinking&&enemy(g,s,b))continue
  const bw=width(b)
  const rel=b.a-s.a,c=Math.cos(rel),n=Math.sin(rel)
  const gap=forward+Math.abs(c)*.65*b.length+Math.abs(n)*bw+9
  const lane=beam+Math.abs(c)*bw+Math.abs(n)*.66*b.length+6
  if(pz>gap||pz<-(gap+(drive+motion)*horizon))continue
  const vx=-n*velocity-slip,vz=drive-c*velocity
  if(travel){
   // Use time to the first edge of the swept safety envelope, not time
   // to the other vessel's centre. Even a large ship yields to cutters.
   if(pz>=0||vz<=0)continue
   const t=Math.max(0,(-gap-pz)/vz),end=Math.min(horizon,(gap-pz)/vz)
   const entry=px+vx*t,exit=px+vx*end
   if(t>end||Math.min(entry,exit)>lane||Math.max(entry,exit)<-lane)continue
   const risk=1-t/(horizon+1)
   if(risk<=best)continue
   best=risk
   // Pass behind a crossing vessel. For an oncoming bow keep starboard.
   const crossing=Math.abs(c)<.7&&Math.abs(n*velocity)>1.2
   if(c<-.75&&Math.abs(px)<lane*.6)hand=-1
   else if(crossing)hand=Math.sign(-n*velocity)
   else if(Math.abs(px)<lane*.5&&s.speed<4)hand=s.avoidUntil>g.t?s.avoidHand:Math.sign(s.turnRate)||-1
   else hand=Math.sign(px)||-1
   blocked=t<.7&&Math.abs(px)<lane*.8
   brake=clamp(t/2,.65,1)
   continue
  }
  // The predicted closest approach is measured in hull lengths and beams.
  const u=vx/lane,v=vz/gap,x=px/lane,z=pz/gap
  const t=clamp(-(x*u+z*v)/(u*u+v*v+.0001),0,horizon)
  const lateral=px+vx*t,longitudinal=pz+vz*t
  const parallel=c>.86&&Math.abs(n*velocity)<2
  if(parallel&&pz<0&&Math.abs(px)<lane*1.3&&-pz<gap+drive*3){
   // Match the leader's speed rather than repeatedly overtaking and braking.
   brake=Math.min(brake,clamp((Math.max(0,velocity)+(-pz-gap-6)*.32)/Math.max(1,full)))
  }
  if(pz>0&&vz>=0||Math.abs(lateral)>lane||Math.abs(longitudinal)>gap)continue
  if(parallel&&vz<.8&&-pz>gap*.92)continue
  const other=mass(b),priority=b.id===g.flag||b.moored||b.sinking||other>weight*1.35
  if(!priority&&weight>other*1.35&&t>2.2)continue
  const risk=(1-t/(horizon+1))*(priority?1.22:1)
  if(risk<=best)continue
  best=risk
  // Reciprocal headings both put the tiller to starboard. On crossing
  // courses, aim behind the stern of the vessel with right of way.
  hand=c<-.75&&Math.abs(px)<lane*.6?-1:Math.sign(Math.abs(vx)>2?-vx:px)||-1
  blocked=t<1.45&&pz<0
  brake=Math.min(brake,clamp((t-.8)/(priority?4:3),.06,.8))
 }
 // Avoid lining up between the flagship and its selected target, unless
 // doing so is necessary to evade a more immediate physical collision.
 if(!hand&&!travel&&!s.faction&&g.target>0){
  const f=near.find(b=>b.id===g.flag),target=near.find(b=>b.id===g.target)
  if(f&&target){
   const to=local(f,target),p=local(f,s)
   if(p.x*to.x>0&&Math.abs(p.x)<Math.abs(to.x)&&Math.abs(p.z-to.z*p.x/to.x)<.4*f.length+width(s)){
    hand=Math.sign(wrap(f.a+(p.z>0?Math.PI:0)-s.a));best=.45
   }
  }
 }
 // Hold the tangent briefly so the next navigation step does not cut
 // straight back across a passing stern.
 if(!hand&&travel&&s.avoidUntil>g.t&&Math.sign(s.turnRate)===-s.avoidHand){
  s.a=initial;s.turnRate=0
  s.sail=Math.max(s.sail,.25)
 }
 if(hand){
  if(s.avoidUntil>g.t&&best<.85)hand=s.avoidHand
  s.avoidHand=hand;s.avoidUntil=g.t+.6/(travel?steps:1)
  s.a=initial
  turn(s,initial+hand*Math.min(1,best*1.7),dt)
  if(blocked){
   s.speed*=Math.exp(-dt*1.3)
   if(!travel&&s.speed<.7)s.backing=true
  }
 }
 s.sail=Math.min(s.sail,brake)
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
  const winch=(g.incoming?link:f).role==='galley'?1.4:1
  const ease=1-Math.exp(-3*h*winch)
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
  const turn=clamp(delta*ease,-1.24*h*winch,1.24*h*winch)
  f.a+=turn*yaw;link.a-=turn*(1-yaw)
  const dx=link.x-f.x,dz=link.z-f.z,d=Math.hypot(dx,dz)
  const angle=Math.atan2(dx,dz),cap=24*h*winch/Math.max(d,1)
  const error=wrap(f.a+side*Math.PI*.5-angle)
  const heading=angle+clamp(error*ease,-cap,cap)
  // If the bigger hull swung our bow across the line, pay out enough
  // rope to round it before hauling again. Otherwise the rails bind.
  const around=Math.abs(error)>1.5
  const bypass=around&&Math.max(f.length,link.length)>112&&Math.abs(delta)<.2
  const radius=d+clamp(((bypass?.71*(f.length+link.length):goal)-d)*ease,around?0:-25*h*winch,25*h*winch)
  shift(f,link,Math.sin(heading)*radius-dx,Math.cos(heading)*radius-dz,k)
  if(collideShips(g,f,link,0))touched=true
 }
 const p=local(f,link)
 if(Math.abs(p.z)>.32||Math.abs(side*p.x-goal)>.16||Math.abs(wrap(link.a-f.a))>.006)
  g.winched=Math.max(g.winched||0,g.t+.15)
 return touched
}

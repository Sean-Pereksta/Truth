import {floor} from './islands.js'
import {impact} from './impact.js'
import {scatter} from './spoils.js'

const up={x:0,y:1,z:0}
const world=(p,r)=>({x:p.x+r.x,y:r.y,z:p.z+r.z})
function crush(g,p,r,u){
 if(!u?.hp||u.entering||r.vy>=-2||r.y>u.y+1.73+r.size*.47||r.y<u.y-.3)return
 const d=Math.hypot(u.x-r.x,u.z-r.z),radius=r.size*.94+.39
 if(d>radius)return
 // Per-actor contacts are transient. A chunk can strike a group, but only
 // once per soldier, including during a rebound or a long simulation step.
 const struck=r.contacts??Object.defineProperty(r,'contacts',{value:new WeakSet()}).contacts
 if(struck.has(u))return
 struck.add(u)
 const mass=r.gun?2.05:r.stone?1:.62
 const loss=Math.min(u.hp,Math.ceil(mass*12*r.size**2*Math.abs(r.vy)*(1-.45*d/radius)))
 u.hp-=loss
 u.stun=Math.max(u.stun||0,Math.min(1.24,.16+loss*.009))
 u.attack=null;u.aimTime=0;u.aimAt=null
 if(u.hero){u.charging=false;u.guarding=false;u.charge=0}
 const at={x:p.x+u.x,y:u.y+1.2,z:p.z+u.z}
 g.emit?.('blood',at,up,.56)
 if(r.source===g.flag)impact(g,at,loss,u.foe?'crush':'friendly',{ball:r,kills:!u.hp&&u.foe?1:0})
}
function contact(g,p,r){
 const at=world(p,r)
 if(r.gun){
  g.emit?.('spark',at,up,1.75)
  scatter(g,at,'gun')
 }
 if(r.size===1){
  ;(p.rubble??=[]).push({x:r.x,y:r.y-.44,z:r.z,turn:r.turn,gun:r.gun,stone:r.stone})
  g.emit?.('dust',at,up,r.gun?2:1.4)
  // Rebuild only after the full wave settles. Moving debris uses instances.
 }
}
export function advanceCollapse(g,p,elapsed){
 let dt
 while(elapsed>0&&p.collapse?.length){
  dt=Math.min(elapsed,1/30);elapsed-=dt
  let n=0
  for(const r of p.collapse){
   if(r.delay>0){
    r.delay-=dt
    if(r.delay<=0&&r.size===1)g.emit?.('dust',world(p,r),up,.55)
   }else{
    r.vy-=9.81*dt
    r.x+=r.vx*dt;r.z+=r.vz*dt;r.y+=r.vy*dt;r.turn+=r.spin*dt
    const ground=floor(p,r.x,r.z)+r.size*.47
    if(r.y<ground)r.y=ground
    if(p.battle&&r.vy< -2&&r.y<ground+2.15){
     crush(g,p,r,p.battle.hero)
     for(const u of p.battle.units)crush(g,p,r,u)
    }
    if(r.y<=ground){
     if(!r.bounced&&r.vy< -4&&!r.gun){
      r.vy*=-.24;r.vx*=.49;r.vz*=.49;r.spin*=.45;r.bounced=true
      if(r.size===1)g.emit?.('dust',world(p,r),up,1.05)
     }else{contact(g,p,r);continue}
    }
   }
   p.collapse[n++]=r
  }
  p.collapse.length=n
  if(!n){delete p.collapse;p.wallRevision=(p.wallRevision||0)+1}
 }
}

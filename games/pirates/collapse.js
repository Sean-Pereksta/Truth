import {floor} from './terrain.js'
import {structureAt} from './islands.js'
import {collideChunks,knockWall,roll,radius,groundContact,pileLife} from './rubble.js'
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
function settle(g,p,r){
 const at=world(p,r)
 if(r.gun){
  g.emit?.('spark',at,up,1.75)
  scatter(g,at,'gun')
 }
 if(r.size>.48){
  const {x,y,z,turn,tilt,yaw,gun,stone,tint,size}=r
  ;(p.rubble??=[]).push({x,y,z,turn,tilt,yaw,gun,stone,tint,size,bed:radius(r)})
  // One countdown per pile. Keep supporting chunks until the top has
  // stopped moving and fade the whole stack without floating pieces.
  p.rubbleTTL=pileLife
 }
 if(r.size===1)g.emit?.('dust',at,up,r.gun?1.21:.53)
}
function clearAfter(p,dt){
 if(!p.rubble?.length||p.collapse?.length)return
 p.rubbleTTL=(p.rubbleTTL??pileLife)-dt
 if(p.rubbleTTL<=0){delete p.rubble;delete p.rubbleTTL}
}
export function advanceCollapse(g,p,elapsed){
 if(!p.collapse?.length){clearAfter(p,elapsed);return}
 while(elapsed>1e-9&&p.collapse?.length){
  const dt=Math.min(elapsed,1/60)
  elapsed-=dt
  for(const r of p.collapse){
   if(r.delay>0){
    r.delay-=dt
    if(r.delay<=0&&r.size===1)g.emit?.('dust',world(p,r),up,.55)
    if(r.delay>0)continue
   }
   roll(r,dt)
   knockWall(p,r)
   if(r.z>0&&Math.abs(r.x)>11){
    const q=structureAt(p,r.x+Math.sign(r.vx)*r.size*.68,r.z+Math.sign(r.vz)*r.size*.68,r.y)
    if(q){
     const dx=r.x-q.x,dz=r.z-q.z
     if(Math.abs(dx)-q.w*.5>Math.abs(dz)-q.d*.5){
      if(dx*r.vx<0){r.x=q.x+Math.sign(dx)*(q.w*.5+r.size*.68);r.vx*=-.24;r.vz*=.63}
     }else if(dz*r.vz<0){
      r.z=q.z+Math.sign(dz)*(q.d*.5+r.size*.68);r.vz*=-.26;r.vx*=.63
     }
    }
   }
  }
  collideChunks(p.collapse)
  let n=0
  for(const r of p.collapse){
   if(!(r.delay>0)){
    if(p.battle&&r.vy< -2&&r.y<floor(p,r.x,r.z)+3.17){
     crush(g,p,r,p.battle.hero)
     for(const u of p.battle.units)crush(g,p,r,u)
    }
    const force=groundContact(p,r,dt)
    if(force>3.12&&r.size===1)g.emit?.(r.gun?'spark':'dust',world(p,r),up,Math.min(1.6,.17*force))
    if(r.sleep){settle(g,p,r);continue}
   }
   p.collapse[n++]=r
  }
  p.collapse.length=n
  if(!n)delete p.collapse
 }
 clearAfter(p,elapsed)
}

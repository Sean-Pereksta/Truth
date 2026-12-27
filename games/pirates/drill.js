// Island formations exist only while the island is active. A post is a
// physical destination: the same gate, terrain and breach rules still apply.
import {ground} from './islands.js'
import {works,integrity} from './fort.js'

const regular=['naval','marine','naval','pike','royal','sharpshooter','marine','swordsman','grenadier','axe']
const irregular=['pirate','axe','militia','swordsman','scout','veteran','pirate','grenadier','pike','sharpshooter']
export function muster(p,i){
 const pirate=p.faction===5
 const officer=i%24===0
 let job=officer?'officer':(pirate?irregular:regular)[(i+p.id)%10]
 if(p.level<3&&job==='royal')job='militia'
 if(p.level===5&&job==='sharpshooter')job='elite'
 // March out four abreast. One company guards the court while the others deploy.
 const file=i%4,row=Math.floor(i/4)
 let x=(file-1.5)*1.13,z=p.r*.61-1.28*row
 if(z<p.r*.31)z=p.r*.31+(row%5)*1.18
 if(officer){x=i%48?-2:2;z=p.r*.51-1.64*Math.floor(i/24)}
 if(ground(p,x,z)==null){x=file<2?-1.08:1.08}
 return {x,z,job,officer}
}
function combatPost(p,x,z){
 for(const d of [0,.66,-.66,1.32,-1.32,2.1,-2.1]){
  if(ground(p,x,z+d)!=null)return {x,z:z+d}
 }
 return {x:Math.sign(x)||1,z}
}
export function postRanks(f){
 const p=f.host,pirate=p.faction===5
 let n=0,m=0
 for(const u of f.units){
  if(!u.foe)continue
  const regular=!pirate||u.variant%4===1
  if(u.marksman){
   const file=n%10,rank=Math.floor(n++/10)
   const x=(file-4.5)*1.56+(rank%2?.39:-.39)
   u.rank=rank
   u.drilled=regular&&!u.role?.blast&&!u.role?.sniper
   const z=p.r*.787-1.53*rank
   u.linePost=combatPost(p,regular?x:x*1.28,z+(regular?0:2.8*Math.cos(u.variant)))
  }else{
   const k=m++,flank=k%2?1:-1
   u.reserve=k%3===0&&!u.officer
   const x=u.reserve?flank*(1+k%4):flank*(2.35+(Math.floor(k/2)%5)*1.31)
   const z=u.reserve?f.zones[0].z+Math.cos(k)*2.5:p.r*.683+Math.sin(k)*1.36
   u.linePost=combatPost(p,x,z)
  }
 }
}
export function organize(f){
 const p=f.host,court=f.zones[0]
 if(f.nextFormation>f.t&&f.watchRevision===p.wallRevision)return
 f.nextFormation=f.t+.28
 const revision=f.watchRevision!==p.wallRevision
 f.watchRevision=p.wallRevision
 if(revision||!f.breaches)f.breaches=works(p).filter(c=>!c.keep&&!integrity(p,c,0)&&!integrity(p,c,1))
 const alive=f.units.filter(u=>u.foe&&u.hp>0)
 const leaders=alive.filter(u=>u.officer),officers=leaders.length
 if(f.officers>officers){
  f.shakenUntil=f.t+3.2
  const lost=f.leaders?.filter(o=>o.hp<=0)||[]
  for(const u of alive){
   if(u.drilled){u.aimAt=null;u.aimTime=0;u.ready=f.t+.55+(u.variant%5)*.18}
   if(!lost.some(o=>(u.x-o.x)**2+(u.z-o.z)**2<20**2))continue
   // Nearby files lose a firing cycle, then reacquire independently.
   u.disrupted=f.t+1.45+(u.variant%6)*.25
   u.thinkAt=u.disrupted;u.target=u.seaAim=u.aimAt=null;u.aimTime=0;u.brace=0
   u.ready=Math.max(u.disrupted,u.ready||0)
  }
 }
 f.leaders=leaders
 f.officers=officers
 f.ordered=officers>0&&!(f.shakenUntil>f.t)
 const inside=v=>v.hp>0&&!v.entering&&Math.hypot(court.x-v.x,court.z-v.z)<9
 f.lastStand=!!(f.hold||inside(f.hero)||f.units.some(v=>!v.foe&&inside(v)))
 f.formation=f.lastStand?'Hold the square':f.suppressed>f.t?'Take cover':
   !f.ordered?'Skirmish':f.breaches.length?'Reinforce breach':'Firing line'
 let relief=0
 const cover=f.suppressed>f.t?works(p).filter(c=>integrity(p,c,1)>0&&!c.keep):null
 for(const u of alive){
  let post=u.flankPost||u.linePost||u.postAt
  if(f.lastStand)post=court
  else if(cover?.length){
   // Do this once per squad decision, never sort a whole wall per fighter per frame.
   let best=23*23
   for(const c of cover){
    const d=(u.x-c.x)**2+(u.z-c.z)**2
    if(d<best){best=d;post={x:c.x,z:c.z-1.76}}
   }
  }else if(f.breaches.length&&u.reserve){
   const gap=f.breaches[relief++%f.breaches.length]
   post={x:gap.x+Math.sin(u.variant)*.7,z:gap.z-1.72-(u.variant%3)}
  }
  u.marchPost=post
 }
}
// The officer staggers ranks by half a cycle. Close quarters and the loss
// of leadership override the whistle instead of delaying an emergency shot.
export function volleyReady(f,u,d){
 if(!f.siege||!u.foe||!u.drilled)return !u.role?.volley||f.t%1.2<=.19
 if(!f.ordered||d<7||f.lastStand)return true
 return (f.t+(u.rank%2?1.4:0))%2.8<.32
}

import {throughTimber} from './splinter.js'

// Hull scars and fires are in ship space. Only the torn perimeter is a leak.
// Keep work and heat on the affected planks as the ship turns or changes hands.
const overlap=(a,b)=>(a.y-b.y)**2+(a.z-b.z)**2<(a.size+b.size)**2
export const hullOverlap=(a,b)=>a.x*b.x>0&&!!(overlap(a,b)||a.cuts?.some(p=>overlap(p,b))||b.cuts?.some(p=>overlap(p,a)))
const sideOf=(p,h)=>p.x*h.x>0
const distance2=(p,h)=>(p.z-h.z)**2+(p.y-h.y)**2
const within=(p,h)=>sideOf(p,h)&&(distance2(p,h)<(h.size+.15)**2||h.cuts?.some(q=>distance2(p,q)<(q.size+.15)**2))

function updateHeat(s){
 const background=Math.max(0,(s.fire||0)-(s.localHeat||0))
 let heat=0
 for(const f of s.fires||[])heat+=.18*f.heat
 s.localHeat=Math.min(1,heat)
 s.fire=Math.min(1,background+s.localHeat)
}

export function breach(s,x,y,z,size,time,forced=false){
 const at={x,y,z,size}
 // Do not leave patch geometry covering a new opening.
 // Crews can work nearby incidental leaks as one. A plank deliberately
 // shot or burned away must open at the specific scar, even on a large hull.
 let hole=s.holes.find(h=>!h.patched&&sideOf(h,at)&&
  (forced?within(at,h):Math.abs(h.z-z)<2&&Math.abs(h.y-y)<2))
 if(hole){
  hole.size=Math.max(size,hole.size,Math.min(1.25,hole.size+.18))
  hole.progress=0
  // Neighbouring hits still count as one inflow and repair job. The exact
  // gaps remain open at their own coordinates, even on a heeling vessel.
  if(!throughTimber(s,hole,z,y)&&!(hole.cuts||[]).some(p=>throughTimber(s,p,z,y))){
   const cuts=hole.cuts??=[]
   cuts.push(at)
   if(time!=null)Object.defineProperties(at,{
    burstAt:{value:time,configurable:true},burstSize:{value:size,configurable:true}
   })
  }
 }else{
  if(!forced&&s.holes.filter(h=>!h.patched).length>=14)return
  hole={...at,patched:false,progress:0}
  s.holes.push(hole)
  if(time!=null)Object.defineProperties(hole,{
   burstAt:{value:time,configurable:true},burstSize:{value:size,configurable:true}
  })
 }
 s.holes=s.holes.filter(h=>!h.patched||h.progress<2&&!hullOverlap(h,hole)&&!hullOverlap(h,at))
 if(s.scars?.length)s.scars=s.scars.filter(mark=>!hullOverlap(mark,hole)&&!hullOverlap(mark,at))
 if(s.fires?.length){
  s.fires=s.fires.filter(f=>!within(f.plank,hole)&&!within(f.plank,at))
  updateHeat(s)
 }
 return hole
}

// One drum's worth of concentrated Gatling hits wears a plank like one
// solid cannonball. Pellets cannot pierce planks. Only fire shot can ignite.
export const ignitionChance=b=>b.ammo===3?(b.crewDamage?.035:.58):0
export const rotaryBoatDamage=b=>b.ammo===2?.012:.12

// Three solid cannonballs, two heavy hits or sustained fire can force a
// breach even when none of the individual shots rolled an instant hole.
export function strikePlank(s,at,size,force,time,charred=false){
 const {x,y,z}=at
 const patch=s.holes.find(h=>h.patched?within(at,h):sideOf(at,h)&&throughTimber(s,h,z,y))
 if(patch&&!patch.patched)return
 const marks=s.scars??=[]
 let mark=patch||marks.find(m=>sideOf(m,at)&&distance2(m,at)<(.38+Math.max(size,m.size))**2)
 if(!mark){
  if(marks.length>=24){
   const i=marks.findIndex(m=>!s.fires?.some(f=>within(f.plank,m)))
   if(i<0)return
   marks.splice(i,1)
  }
  mark={x,y,z,size,wear:0}
  marks.push(mark)
 }
 mark.wear=(mark.wear??(patch?0:1))+force
 if(charred)mark.charred=true
 if(!patch){
  // Rebuild the splinter mesh only when it reaches another damage stage.
  mark.size=Math.max(mark.size,size,mark.wear>=2?.57:mark.wear>=1?.34:0)
 }
 if(mark.wear<3-1e-6)return
 const hole=breach(s,mark.x,mark.y,mark.z,Math.max(.84,mark.size+.28),time,true)
 if(hole&&mark.charred)hole.charred=true
 return hole
}

export function igniteTimber(s,at,plank,chance,level){
 if(s.holes.some(h=>!h.patched&&within(plank,h))||Math.random()>=chance)return false
 const fires=s.fires??=[]
 const old=fires.find(f=>f.level===level&&(at.x-f.x)**2+distance2(at,f)<1.8**2)
 if(old)old.heat=1
 else{
  if(fires.length>=8)return false
  const {x,y,z}=at
  const spread=Math.min(7,Math.hypot(x-plank.x,z-plank.z))
  fires.push({x,y,z,level,plank:{x:plank.x,y:plank.y,z:plank.z},spread,heat:1,age:0})
 }
 updateHeat(s)
 return !old
}

export function nearbyFire(s,h){
 if(!s?.fires?.length||!h||h.host!==s||s.faction||h.musket)return
 let best,d=3.4
 for(const f of s.fires){
  if(f.level!==(h.level||0))continue
  const r=Math.hypot(h.x-f.x,h.z-f.z)
  if(r<d){d=r;best=f}
 }
 return best
}

export function douse(s,f,dt){
 f.heat=Math.max(0,f.heat-dt*.56)
 if(!f.heat)s.fires=s.fires.filter(v=>v!==f)
 updateHeat(s)
 return !f.heat
}

export function fightFires(s,dt,workers,world){
 if(!s.fires?.length)return workers
 // The first available hands take buckets. They do not consume repair timber
 // or patch a leak at the same time. The captain can also douse a site by hand.
 for(const f of s.fires){
  if(!s.fires.includes(f))continue
  const n=Math.min(3,workers,f.workers??workers)
  workers-=n
  const i=(f.level-1)*3+Math.max(0,Math.min(2,Math.floor(1.5+3*f.z/s.length)))
  const wet=f.level>0&&((s.water[i]||0)>.38||s.flood*s.deck>=f.y)
  const rain=f.level===0&&world?.weather>.79
  const cooling=.012+n*.18+(wet?.88:rain?.16:0)
  // Integrate in event order, even when a long simulation tick spans
  // both the instant the flame goes out and a potential burn-through.
  const elapsed=Math.min(dt,f.heat/cooling)
  const prior=f.age-f.spread
  f.age+=elapsed
  f.heat=Math.max(0,f.heat-dt*cooling)
  const age=f.age-f.spread
  for(const threshold of [4,8,12]){
   if(prior>=threshold||age<threshold)continue
   const hole=strikePlank(s,f.plank,.4,1,world?.t,true)
   if(hole){
    hole.charred=true
    break
   }
  }
 }
 s.fires=s.fires.filter(f=>f.heat>0)
 updateHeat(s)
 return workers
}

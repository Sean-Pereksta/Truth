import {dutyCounts} from './duties.js'
import {barracks} from './defenses.js'
import {classes,clamp} from './voyage.js'
import {hullHalf} from './ship.js'

// Specialists have their own berths. A full complement can still sign them on.
export const assaultLimit=s=>(s.assaultBerths??classes[s.kind]?.assaultBerths??clamp(Math.floor(s.length*.6),12,80))+barracks(s).extra
export const musketLimit=s=>s.musketBerths??classes[s.kind]?.musketBerths??clamp(Math.floor(s.length/5.5),3,16)
export const gunCount=(s,level)=>Math.floor(s.guns/2/s.rows)+(level<=s.guns/2%s.rows?1:0)
const layouts=new WeakMap()
function layout(s){
 let sides=layouts.get(s)
 if(sides)return sides
 sides={1:[],[-1]:[]}
 for(const side of [-1,1])for(let level=1;level<=s.rows;level++){
  const count=gunCount(s,level)
  if(!count)continue
  const spacing=.74*s.length/count
  for(let index=0;index<count;index++){
   const z=spacing*(index-(count-1)*.5),y=s.deck-2.65*level
   const half=hullHalf(s,z)
   sides[side].push({id:[side,level,index].join('/'),ordinal:sides[side].length,side,level,index,count,
    x:side*Math.max(.52,half-(s.beam<8?1.86:2.65)),y,z,
    portX:side*half,portY:y+.92,halfWidth:Math.min(.5,spacing*.3)})
  }
 }
 layouts.set(s,sides)
 return sides
}
export const gunsOnSide=(s,side)=>layout(s)[side]||[]
export const gunStation=(s,side,level,index)=>gunsOnSide(s,side).find(v=>v.level===level&&v.index===index)

export function gunManned(s,gun){
 if(!gun||s.split||s.batteries?.[gun.id]?.damage>=1||s.sinking||!s.crew||gun.level>s.crew||s.detachedGuns?.has(gun.id)||s.vacancies?.[gun.id]!=null)return false
 if(1.28+s.flood*(s.deck-1)>=gun.portY)return false
 // Distribute a thin watch along the battery, keeping its positions stable.
 const duty=dutyCounts(s)
 if(!duty.free)return false
 const share=clamp(s.crew/(classes[s.kind].crew*.67))*duty.free/s.crew*
  ({Repair:.4,Pumps:.33,Sail:.63}[s.order]??1)
 // Reserve distinct people for upper mounts and alternating port and
 // starboard stations. One remaining hand cannot fire an entire battery.
 if(s.faction){
  const below=duty.free-Math.min(s.topGuns?.length??0,Math.max(1,Math.floor(duty.free*.26)))
  const bank=gunsOnSide(s,gun.side)
  const index=bank[gun.ordinal]?.id===gun.id?gun.ordinal:bank.findIndex(slot=>slot.id===gun.id)
  if(index<0||index*2+Number(gun.side>0)>=below)return false
 }
 const n=Math.max(1,Math.floor(gun.count*share))
 return Math.floor((gun.index+1)*n/gun.count)>Math.floor(gun.index*n/gun.count)
}
export function killGunner(s,gun,time){
 if(!gunManned(s,gun))return false
 s.crew--
 s.vacancies??={}
 s.vacancies[gun.id]=time+18
 const state=s.batteries?.[gun.id]
 if(state?.ready>time)state.unloadedAt=time
 return true
}
// One trained replacement at a time. Short-handed ships must replenish crew.
export function relieveGunners(s,time){
 if(!s.vacancies||time<(s.nextRelief||0)||s.crew<Math.ceil(classes[s.kind].crew*.67))return
 for(const [id,ready] of Object.entries(s.vacancies)){
  if(time<ready)continue
  const state=s.batteries?.[id]
  if(state?.unloadedAt!=null){
   state.ready=time+Math.max(0,state.ready-state.unloadedAt)
   delete state.unloadedAt
  }
  delete s.vacancies[id]
  s.nextRelief=time+5
  if(!Object.keys(s.vacancies).length)delete s.vacancies
  return
 }
}

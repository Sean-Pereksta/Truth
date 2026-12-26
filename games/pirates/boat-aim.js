import {Vector3,Matrix4} from '../stonefall/three.module.js'
import {enemy,dist} from './voyage.js'
import {nearBoats,passengers,seatPose} from './boat-combat.js'
import {hullHalf} from './ship.js'
import {hullBlock} from './sightline.js'

// A decision lasts one scan. Keep assignments keyed by the physical thwart,
// so the next passenger doesn't inherit a musket already aimed at a casualty.
const scans=new WeakMap(),reports=new WeakMap()
export function reportRail(s,time,clear){
 const r=reports.get(s)||{}
 r[clear?'clear':'blocked']=time
 reports.set(s,r)
}
export function railBlocked(s,time){
 const r=reports.get(s)
 return s.soldierOrder==='boats'&&time-r?.blocked<.9&&!(time-r?.clear<.9)
}
export const canRepel=(g,s,b)=>b.hp>0&&!b.dock&&!b.beached&&b.abandonedAt==null&&
 !b.protected&&passengers(b.team)>0&&enemy(g,s,b)
export function shipFrame(s){
 return s.view?new Matrix4().copy(s.view.matrixWorld).invert():
  new Matrix4().makeRotationY(s.a).setPosition(s.x,0,s.z).invert()
}
export function approach(g,s){
 if(!g.cuttings?.length)return
 const last=scans.get(s)
 if(last?.time===g.t&&last.list===g.cuttings&&last.epoch===s.fireEpoch)return last.field
 const boats=[]
 for(const b of nearBoats(g,s,s,182))if(canRepel(g,s,b)&&dist(b,s)<182)boats.push(b)
 let field
 if(boats.length){
  boats.sort((a,b)=>dist(a,s)-dist(b,s))
  const inverse=shipFrame(s),seats=[]
  for(const b of boats){
   const model=b.view,body=model?.parent&&model.userData.launch?.body
   const frame=body?.matrixWorld||new Matrix4().makeRotationY(b.a||0).setPosition(b.x,b.y||0,b.z)
   const n=passengers(b.team)
   for(let i=0;i<n;i++){
    const pose=seatPose(b,i,model?.userData.rowTime??g.t)
    const point=new Vector3(pose.x,.96,pose.z+pose.lean).applyMatrix4(frame)
    const side=point.clone().applyMatrix4(inverse).x<0?-1:1
    seats.push({host:b,point,side,key:b.id+'/'+pose.slot,claims:0})
   }
  }
  field={seats,inverse,near:dist(boats[0],s),side:seats[0].side}
 }
 scans.set(s,{time:g.t,list:g.cuttings,epoch:s.fireEpoch,field})
 return field
}
// Range and bearing use the real pivot. A head that can be seen from the
// bridge may still be hidden by the gunwale from this rail position.
export function seatAim(g,s,field,from,side,range,last,speed,lead=1,gun=null){
 if(!field||field.near>range+s.length*.55)return
 const eye=from.clone().applyMatrix4(field.inverse)
 let best=Infinity,choice,aim,masked=false
 for(const seat of field.seats){
  if(side&&seat.side!==side)continue
  const d=from.distanceTo(seat.point)
  if(d>range||d<1)continue
  const b=seat.host,rank=d+seat.claims*9-(seat.key===last?.key?4:0)
  if(rank>=best)continue
  const p=seat.point.clone(),travel=(b.speed||0)*d*lead/speed
  p.x-=Math.sin(b.a||0)*travel
  p.z-=Math.cos(b.a||0)*travel
  const end=p.clone().applyMatrix4(field.inverse)
  const dx=seat.side*(end.x-eye.x),dz=end.z-eye.z
  if(dx<=.38||dx<.19*Math.abs(dz)||eye.y-end.y>1.95*Math.hypot(dx,dz)||
   hullBlock(s,eye,end,gun)<=1){
   if(Math.abs(end.x)<hullHalf(s,end.z)+15)masked=true
   continue
  }
  best=rank;choice=seat;aim={host:b,point:p,key:seat.key,boat:true}
 }
 if(!choice){if(masked)reportRail(s,g.t,false);return}
 choice.claims++
 return aim
}

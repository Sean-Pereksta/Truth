import {prepareIsland} from './islands.js'

// Build the next model a little at a time as a ship sails toward a
// detail boundary. Keep the last complete model visible until the next
// one is ready. A teleport or an occupied island always takes priority.
export const harborKey=(p,detail)=>[detail,p.level,p.color,p.fort>0,p.r,p.region].join()
export function harborStream(){
 const queue=new Map()
 let x,z,dx,dz,frame=0
 function begin(focus){
  dx=focus.x-(x??focus.x);dz=focus.z-(z??focus.z)
  x=focus.x;z=focus.z;frame++
 }
 function plan(p,d,level,range){
  const course=(p.x-x)*dx+(p.z-z)*dz
  const close=level===0&&d<545
  const leaving=level===1&&d>280
  const arriving=level==null&&d<range+365
  const item=queue.get(p)
  if(!close&&!leaving&&!arriving)return
  const detail=+close
  const key=harborKey(p,detail)
  const distance=close?d-365:leaving?407-d:d-range-220
  if(item&&item.key===key){
   item.seen=frame
   item.distance=distance
  }else if(distance<=0||course*(leaving?-1:1)>.01){
   queue.set(p,{seen:frame,key,distance,steps:prepareIsland(p,detail)})
  }
 }
 function ready(p,detail){
  const item=queue.get(p)
  return item?.key===harborKey(p,detail)&&item.package
 }
 function take(p,detail){
  const result=ready(p,detail)
  queue.delete(p)
  return result
 }
 function advance(budget=1.25){
  let nearest
  for(const [p,item] of queue){
   if(item.seen!==frame){queue.delete(p);continue}
   if(!item.package&&(!nearest||item.distance<nearest.distance))nearest=item
  }
  if(!nearest)return
  const end=performance.now()+budget
  do{
   const section=nearest.steps.next()
   if(section.done){
    nearest.package=section.value
    nearest.steps=null
    return
   }
  }while(performance.now()<end)
 }
 return {begin,plan,ready,take,advance}
}

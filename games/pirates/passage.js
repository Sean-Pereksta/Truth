import {clamp,dist,speed} from './voyage.js'
import {draft,soundKeel} from './depth.js'
import {headland} from './headlands.js'

// The outer turning circle is the one used by navigate(). Include enough
// space for the bow to clear the next leg before cutting a corner.
const radius=(p,s)=>p.r+57+.48*s.length
function blocker(ports,s,a,b){
 const x=b.x-a.x,z=b.z-a.z,n=x*x+z*z||1
 let first,at=2
 for(const p of ports){
  const u=p.x-a.x,v=p.z-a.z,r=radius(p,s)
  const dot=(u*x+v*z)/n
  if(dot<=0)continue
  const t=Math.min(1,dot)
  if(t>=at||(u-t*x)**2+(v-t*z)**2>=r*r)continue
  first=p;at=t
 }
 return first
}
export function anchorage(p,s,kind,flank){
 const u=flank?headland(p).cross:0
 const margin=kind==='Scout'?170:Math.max(112,79+s.length*.48)
 const r=p.r+margin
 return {x:p.x+u*r,z:p.z+Math.sqrt(1-u*u)*r}
}
// Best-first detours. Only expand the first island in each blocked sight
// line. No terrain search runs in the frame loop.
export function passage(ports,s,end){
 const need=draft(s)
 if(!Number.isFinite(need)||!Number.isFinite(end.x+end.z)||speed(s)<.5||
    soundKeel(ports,{...s,...end}).depth<need)return
 const start={x:s.x,z:s.z}
 if(soundKeel(ports,s).depth<need)return
 const queue=[{p:start,cost:0,path:[],score:0}],visited=new Set(),rings=new Map()
 let steps=0
 while(queue.length&&steps++<512){
  let best=0
  for(let i=1;i<queue.length;i++)if(queue[i].score<queue[best].score)best=i
  const {p,cost,path}=queue.splice(best,1)[0]
  if(visited.has(p))continue
  visited.add(p)
  const island=blocker(ports,s,p,end)
  if(!island)return {points:[...path,end],length:cost+dist(p,end)}
  if(!rings.has(island)){
   const r=radius(island,s)+34
   rings.set(island,Array.from({length:12},(_,i)=>({
    x:island.x+r*Math.sin(i*Math.PI/6),z:island.z+r*Math.cos(i*Math.PI/6)
   })))
  }
  for(const w of rings.get(island)){
   if(visited.has(w)||blocker(ports,s,p,w))continue
   const d=cost+dist(p,w)
   if(queue.some(q=>q.p===w&&q.cost<=d))continue
   queue.push({p:w,path:[...path,w],cost:d,score:d+dist(w,end)})
  }
 }
}
// Spread inbound squadrons over the approaches. A convoy aiming for a
// single point can queue behind its first hull forever in a busy harbor.
function harborStation(p,s,i,count,offset){
 const r=p.r+Math.max(120,89+s.length*.48)
 const angle=(i+.5)*Math.PI*2/count+offset
 return {x:p.x+r*Math.sin(angle),z:p.z+r*Math.cos(angle)}
}
export function harborRoute(ports,p,s,i,count){
 // A neighboring reef may obstruct the assigned berth, especially for a
 // long keel. Try adjacent bearings before rejecting the entire convoy.
 for(const offset of [0,.39,-.39,.86,-.86,Math.PI]){
  const route=passage(ports,s,harborStation(p,s,i,count,offset))
  if(route)return route
 }
}
// Reuse a surveyed channel for a nearby ship with the same turning
// circle. Each joining vessel must still pass its own keel and approach
// checks, and receives independent waypoints and an exact distance.
function convoyRoute(ports,s,end,channels){
 const channel=channels.get(s.length)
 if(channel&&dist(s,channel.start)<115&&channel.end.x===end.x&&channel.end.z===end.z){
  const need=draft(s)
  if(!Number.isFinite(need)||speed(s)<.5||soundKeel(ports,s).depth<need||
   soundKeel(ports,{...s,...end}).depth<need)return
  // A clear direct line always wins, including from across a headland.
  if(!blocker(ports,s,s,end))return {points:[end],length:dist(s,end)}
  for(let i=channel.points.length-2;i>=0;i--){
   const join=channel.points[i]
   if(blocker(ports,s,s,join))continue
   const points=channel.points.slice(i).map(p=>({...p}))
   const length=points.reduce((sum,p,j)=>sum+dist(j?points[j-1]:s,p),0)
   return {points,length}
  }
 }
 const route=passage(ports,s,end)
 if(route?.points.length>1)channels.set(s.length,{start:s,points:route.points,end})
 return route
}
export function planPassage(g,ships,p,kind,{flank=kind==='Invade',radius=320,pursuit=500}={}){
 const paths={},channels=new Map()
 let eta=0
 for(const [i,s] of ships.entries()){
  const route=kind==='Defend'&&ships.length>1?harborRoute(g.ports,p,s,i,ships.length):
   convoyRoute(g.ports,s,anchorage(p,s,kind,flank),channels)
  if(!route)return {error:'No safe route for '+s.name+' · check flooding, rigging or reefs'}
  paths[s.id]=route.points
  eta=Math.max(eta,Math.ceil(route.length/Math.max(.5,speed(s)*.8)))
 }
 const station=clamp(radius,200,1000)
 return {paths,eta,flank,radius:station,pursuit:clamp(pursuit,station,1800)}
}

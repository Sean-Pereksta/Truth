import {commission,colors,diplomacy,dist,flagship,spawn} from './voyage.js'

// Two captains share the sea, campaign and treasury. Equipment, cargo,
// diplomacy, helm, boarding state, menus and input belong to each captain.
const shared=['t','day','wind','weather','engaged','serial','ships','balls','loot','cuttings','boatSerial',
 'salvageSerial','gold','wood','reserve','stores','chapter','kills','prizes','bossDead','distance','visit',
 'conflicts','council','gunfireUntil','capitalDispatch','nextEncounter']
export function shareSea(a,b,flags=[1,2]){
 const captains=[a,b]
 // Each sea renderer holds the array passed to it during construction.
 b.ports.splice(0,b.ports.length,...a.ports)
 for(const key of shared)Object.defineProperty(b,key,{get:()=>a[key],set:v=>{a[key]=v},configurable:true})
 const first=flagship(a)
 first.owner=0
 const second=spawn(b,first.kind,first.x-43,first.z+12)
 second.owner=1;second.name='The Kestrel';second.a=first.a;b.flag=second.id
 commission(b)
 for(const [i,g] of captains.entries()){
  Object.defineProperties(g,{
   captains:{value:captains},seat:{value:i},
   controlsShip:{value:s=>watchCaptain(captains,s)===g}
  })
  if(flags[i])diplomacy(g,flags[i],'join')
  flagship(g).color=colors[g.league]||colors[0]
 }
 const impact=a.hitCrew,other=b.hitCrew
 if(impact&&other)a.hitCrew=(ball,from,end)=>impact(ball,from,end)||other(ball,from,end)
 const sight=a.sightCrew,peerSight=b.sightCrew
 if(sight&&peerSight){
  const earliest=(ball,from)=>Math.min(sight(ball,from),peerSight(ball,from))
  a.sightCrew=b.sightCrew=earliest
 }
 // Each viewport has its own GPU buffers. Mirror visual events only.
 const firstTrace=a.traceShot,secondTrace=b.traceShot
 if(firstTrace&&secondTrace){
  const both=(shot,from,to,last)=>{firstTrace(shot,from,to,last);secondTrace(shot,from,to,last)}
  for(const g of captains)Object.defineProperty(g,'traceShot',{value:both,configurable:true})
 }
 return captains
}
export function watchCaptain(captains,s){
 if(!s.faction)return captains[s.owner||0]
 const [a,b]=captains
 if(a.link===s.id)return a
 if(b.link===s.id)return b
 const f=flagship(a),k=flagship(b)
 if(!k||b.dock!=null)return a
 if(!f||a.dock!=null)return b
 return dist(s,k)<dist(s,f)?b:a
}

// The two same-origin views reuse the full game entry so that each HUD,
// native dialog, focus ring and pointer lock stays in its own viewport.
// A single animation clock runs both inputs and then one physics step.
export function splitScreen(devices,flags,axis){
 const views=[],seats=[]
 const host=document.createElement('main')
 host.id='local-play';host.dataset.axis=axis
 document.body.replaceChildren(host)
 window.joinHelm=(frame,client)=>{
  const seat=views.indexOf(frame)
  if(seat<0||seats[seat])return
  seats[seat]=client
  if(!seats[0]||!seats[1])return
  shareSea(seats[0].g,seats[1].g,flags)
  seats.forEach((v,i)=>v.ready(seats[1-i]))
  const keyboard=devices.indexOf(-1)
  views[keyboard>=0?keyboard:0].contentWindow.focus()
  let previous=performance.now()
  function frameLoop(now){
   const dt=Math.max(0,Math.min(.115,(now-previous)*.001))
   previous=now
   if(keyboard>=0&&document.activeElement!==views[keyboard])views[keyboard].contentWindow.focus()
   for(const v of seats)v.input(dt)
   const steps=Math.ceil(dt/.034)
   for(let i=0;i<steps;i++){
    for(const v of seats)v.before(dt/steps)
    seats[0].ocean(dt/steps)
    for(const v of seats)v.after()
   }
   for(const v of seats)v.paint(dt,now)
   requestAnimationFrame(frameLoop)
  }
  requestAnimationFrame(frameLoop)
 }
 for(const [i,device] of devices.entries()){
  const frame=document.createElement('iframe')
  frame.title='Player '+(i+1)
  frame.dataset.helm=i;frame.dataset.device=device
  frame.allow='gamepad; fullscreen'
  frame.src=location.href
  if(device!==-1){frame.style.pointerEvents='none';frame.tabIndex=-1}
  views.push(frame)
  host.append(frame)
 }
}

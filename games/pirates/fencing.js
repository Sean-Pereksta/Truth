// Blade pose in the sailor's frame. Both the armature and swept collision
// sample this function, including reversals and the much narrower lunges.
import {clamp} from './voyage.js'
const {sin,cos,PI}=Math
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
const mix=(a,b,t)=>a+(b-a)*t
export function chargePower(seconds,heavy=2.25){
 return seconds<.25?1:seconds<.6?1.25:seconds<1?1.6:seconds<1.4?2:heavy
}

export function cut(h){
 const w=h.weapon||{},seconds=h.held||0
 const counter=h.riposte>0,scale=chargePower(seconds,w.heavy)
 const bayonet=w.style==='bayonet'&&w.type!=='melee'
 const side=Math.abs(h.strafe)>.25?Math.sign(h.strafe):h.lastSide===1?-1:1
 const thrust=bayonet||w.style==='thrust'||counter||
   (h.forward>.5&&Math.abs(h.strafe)<.35&&!['axe','hammer','great'].includes(w.style))
 const duration=(bayonet?.54:w.speed||.49)*(counter?.65:seconds>=.6?1.14:1)
 const damage=bayonet?w.meleeDamage:w.damage||21
 const time=duration*(seconds>=.25?.26:.1)
 return {shot:false,heading:h.heading??h.a,counter,scale,thrust,side,time,duration,
  retreat:h.forward<-.4,style:w.style,bayonet,reach:w.reach||1.55,
  weapon:w,fired:false,struck:new Set(),charge:clamp(seconds/1.4),
  power:damage*scale*(counter?w.counter||1.7:1),
  recovery:(w.recovery??.09)*(counter?.5:1)}
}

export function bladePose(a,phase){
 const t=clamp((phase-.36)/.22),s=a.side
 const heavy=['axe','hammer','great'].includes(a.style)
 const stretch=a.reach-.65
 const angle=a.thrust?s*(a.counter?.32:.11)*(1-t):s*(1-2*t)*(a.style==='great'?1.56:a.retreat?1.04:1.37)
 const extension=a.thrust?.13+.47*Math.sin(t*PI*.64):a.retreat?.31: .48
 const lift=a.thrust?.16-t*.18:heavy?.66-t*1.1:.21-.38*t
 const x=-s*(a.thrust?.095:.19)-sin(angle)*extension,y=1.32+lift*.38
 const z=-.066-cos(angle)*extension
 const dx=-sin(angle)*cos(lift),dy=sin(lift),dz=-cos(angle)*cos(lift)
 const raised=phase<.36?smooth((.36-phase)/.13):smooth((phase-.58)/.27)
 const windup=phase<.36&&raised
 const charge=a.charge||0
 const p=[x,y,z,dx,dy,dz]
 if(raised){
  const rest=windup?
   (a.thrust?[-s*.37,1.23+charge*.15,.07+charge*.26,.12*s,.12,-1]:
    [-s*.46,1.46+charge*.39,.12+charge*.1,-s*.42,1,(heavy?1.5:.7)*charge]):
   [-s*.36,1,-.31,-s*.29,.2,-1]
  const mixAmount=windup?raised*smooth(phase/.17+charge):raised
  for(let i=0;i<6;i++)p[i]=mix(p[i],rest[i],mixAmount)
 }
 const norm=stretch/Math.hypot(p[3],p[4],p[5])
 for(let i=0;i<3;i++)p[i+3]=p[i]+p[i+3]*norm
 return p
}

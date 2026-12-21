import {clamp,dist} from './voyage.js'
import {ground} from './islands.js'

// Keep the boat separate from g.dock. A captain arriving by launch has no
// access to the cargo, shipyard or remote crew of a flagship still at sea.
export const nearLaunch=h=>!!h?.ashore&&dist(h,h.ashore)<=3.6
export function startShoreStep(h,landing){
 const returning=!landing
 if(!h?.hp||h.shoreStep||h.boardClimb||h.air||h.stun>0||h.attack)return false
 if(returning?!nearLaunch(h):!h.launch||h.launch.lowering>0)return false
 const port=returning?h.host:landing.port
 const boat=returning?h.ashore.boat:h.launch
 const {x,z,pier}=landing||h.ashore
 const shore={x:port.x+(returning?h.x:x),z:port.z+(returning?h.z:z),y:returning?h.y:landing.y}
 const yaw=Math.atan2(port.x+x-boat.x,port.z+z-boat.z)
 if(returning){
  delete h.ashore
  h.launch=boat
 }
 boat.speed=0;boat.steer=0
 Object.assign(h,{aiming:false,charging:false,evade:null,guarding:false,action:'jump',move:1,phase:0,pull:0,
  shoreStep:{port,x,z,pier,shore,yaw,returning,p:0,duration:.42+dist(shore,boat)*.071}})
 return true
}

export function advanceShoreStep(h,dt,height,flag){
 const v=h.shoreStep,b=h.launch
 v.p=clamp(v.p+dt/v.duration)
 const towardLand=v.returning?1-v.p:v.p
 const {shore,port,x,z,pier}=v
 b.y=height(b.x,b.z)
 h.a=v.yaw+(v.returning?0:Math.PI)
 h.x=b.x+(shore.x-b.x)*towardLand
 h.z=b.z+(shore.z-b.z)*towardLand
 h.y=b.y+.38+(shore.y-b.y-.38)*towardLand+4.5*v.p*(1-v.p)
 h.phase=v.p;h.action='jump'
 if(v.p<1)return ''
 delete h.shoreStep
 Object.assign(h,{action:'idle',level:0,move:0,phase:0})
 if(v.returning||ground(port,x,z)==null){
  b.a=v.yaw
  Object.assign(h,{host:flag,x:b.x,y:b.y+.38,z:b.z,a:b.a})
  return v.returning?'afloat':'blocked'
 }
 delete h.launch
 Object.assign(h,{host:port,x,y:shore.y,z,ashore:{boat:b,portId:port.id,x,z,pier}})
 return 'landed'
}

// Store only positions, boat state and island ID, never a ship/port mesh.
export function launchSave(h){
 if(h?.ashore)return {hp:h.hp,ashore:h.ashore,captain:{x:h.x,z:h.z,a:h.a}}
 if(h?.launch)return {boat:h.launch,hp:h.hp}
}

export function restoreLanding(g,h,record){
 const spot=record.ashore,p=g.ports[spot.portId],at=record.captain
 const pos=ground(p,at.x,at.z)==null?spot:at
 Object.assign(h,{host:p,ashore:spot,x:pos.x,z:pos.z,y:ground(p,pos.x,pos.z),a:at.a,hp:record.hp})
}

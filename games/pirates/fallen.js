import {makePirate,poseFallen} from './crew.js'
import {clearLine,freePoint,clearsRail} from './traversal.js'
import {ground} from './islands.js'
import {clamp,dist,wrap} from './voyage.js'

import {Vector3} from '../stonefall/three.module.js'
import {hullHalf} from './ship.js'
import {dropGear} from './fallen-gear.js'

function direction(u,source){
 if(Number.isFinite(source?.vx)&&Number.isFinite(source?.vz))
  return Math.atan2(source.vx,source.vz)-(u.host.a||0)
 if(source?.host===u.host&&Number.isFinite(source.x+source.z))
  return Math.atan2(u.x-source.x,u.z-source.z)
 return u.a||0
}

// A boarding lane is measured in the launch ship's frame. At either
// end of a swing there may already be a deck under the sailor's feet.
function landingSite(u,blow){
 const {host:s}=u,view=s.view
 const lane=u.swing||(u.flight>0&&u.flight<1?u.lane:null)
 const side=Math.sin(blow.a)
 const thrown=blow.heavy&&clearsRail(u,2.05*side,1.55*Math.cos(blow.a))
 if(!view?.parent||!lane&&!thrown)return
 const at=view.localToWorld(new Vector3(u.x,u.y,u.z))
 if(lane){
  for(const host of [s,lane.target]){
   if(!host?.view)continue
   const p=host.view.worldToLocal(at.clone())
   if(Math.abs(p.z)<host.length*.48&&Math.abs(p.x)<hullHalf(host,p.z)-.06){
    const yaw=(s.a||0)-(host.a||0)
    return {deck:{host,x:p.x,y:p.y,z:p.z,a:(u.a||0)+yaw,level:0},yaw}
   }
  }
 }
 // Retain the ship's speed at release. Never tow a detached body with
 // the hull, even if its origin turns, changes detail or sinks.
 const yaw=s.a||0,dx=thrown?3.1*side:0
 const dz=(thrown?1.6*Math.cos(blow.a):0)-(s.speed||0)
 return {sea:{at,parent:view.parent,velocity:new Vector3(dx,thrown?3.6:0,dz)
   .applyAxisAngle(new Vector3(0,1,0),yaw)},yaw}
}

function overboard(b,age,height,splash){
 const {model,sea}=b,{at,velocity}=sea
 model.position.copy(at).addScaledVector(velocity,age)
 model.position.y-=4.905*age*age
 model.rotation.y=b.a+wrap(b.rest.a-b.a)*clamp(age/.55)
 // Test the actual wave at contact, including frames that span the crossing.
 // Bisection pins the plume to the point of entry even on a slow frame.
 if(sea.struck)return
 const depth=t=>at.y+velocity.y*t-4.905*t*t-
  height(at.x+velocity.x*t,at.z+velocity.z*t,b.time+t)
 if(depth(age)>0){sea.last=age;return}
 let a=sea.last||0,z=age
 for(let i=0;i<9;i++){
  const mid=(a+z)/2
  if(depth(mid)>0)a=mid
  else z=mid
 }
 sea.struck=true
 const p=at.clone().addScaledVector(velocity,z)
 p.y=height(p.x,p.z,b.time+z)
 b.until=b.time+z+.49
 splash(p)
}

// Preserve the last shoulders, arms and leg positions through the first
// instant of the hit. This also keeps the stock in the correct shoulder.
function transition(actor){
 const bones=actor?.children?.[0]?.skeleton?.bones
 return bones?.slice(0,13).map(b=>({p:b.position.clone(),q:b.quaternion.clone()}))
}

// Pick space for both shoulders and boots. Prefer the direction of the fall,
// then try along the rail before sliding away from a fitting or the hatch.
function restingPlace(u,heading){
 const {host:s,x,z,level=0}=u
 if(s.r)return {x,z,y:ground(s,x,z)??u.y,a:heading}
 const floor=s.deck-2.65*level,origin=freePoint(s,level,x,z)||{x,z}
 for(const shift of [0,.48,.95]){
  for(const turn of [0,1,-1,2,-2,3,-3,4,-4,5,-5,6]){
   const a=heading+turn*Math.PI/6
   const point=d=>({x:origin.x+Math.sin(a)*d,z:origin.z+Math.cos(a)*d})
   if(clearLine(s,level,point(shift-.71),point(shift+1.21),0,.26))
    return {...point(shift),y:floor,a}
  }
 }
 return {...origin,y:floor,a:heading}
}

// Detached visual records never enter the watch, target list, roster or save.
// They stay with their ORIGINAL deck through a change of flag or detail level.
export function fallenCrew({height=()=>0,splash=()=>{}}={}){
 const bodies=[]
 let serial=0
 function remove(i){
  const {model,fade,gearFade}=bodies.splice(i,1)[0]
  model.removeFromParent()
  model.children[0].skeleton.dispose()
  fade?.dispose()
  gearFade?.dispose()
 }
 function fall(u,time,source,actor=u.actor){
  if(!u.host||![u.x,u.y,u.z].every(Number.isFinite))return
  if(bodies.length>=40)remove(0)
  const variant=u.variant??u.index??serial
  const model=makePirate(u.color??u.host.color,!!u.hero,variant,!!u.watch,!!u.specialist,u.grade,u.role)
  model.name='Fallen sailor'
  model.scale.setScalar(actor?.scale?.x||1)
  const blow={a:direction(u,source),heavy:source?.heavy}
  const site=landingSite(u,blow),sea=site?.sea
  const victim=site?.deck||u
  const heading=blow.a+(site?.yaw||0)
  const rest=sea?{a:heading}:restingPlace(victim,heading)
  const duration=sea?5:u.hero?3:60
  const gear=!site&&dropGear(actor,model,rest,u)
  bodies.push({model,host:victim.host,time,until:time+duration,style:serial++%6,
   x:victim.x,y:victim.y,z:victim.z,a:(u.a||0)+(site?.yaw||0),
   rest,sea,gear,initial:transition(actor),temporary:sea||u.hero})
 }
 function fadeMesh(mesh){
  const m=mesh.material=mesh.material.clone()
  m.transparent=true
  m.depthWrite=false
  return m
 }
 function draw(time,flag,duel){
  for(let i=bodies.length-1;i>=0;i--){
   const b=bodies[i],{host,model,rest,sea,gear}=b,age=time-b.time
   const parent=sea?sea.parent:host.view?.parent&&host.view
   if(age<0||!parent||!sea&&(host.split||dist(host,flag)>235+(host.r||0))){
    remove(i);continue
   }
   if(!b.temporary&&!b.fade&&duel&&(host===duel||host===flag))b.until=Math.max(b.until,time+12)
   if(sea)overboard(b,age,height,splash)
   if(time>=b.until){remove(i);continue}
   if(model.parent!==parent)parent.add(model)
   if(!b.settled){
    const t=clamp(age/.65),k=t*t*(3-2*t)
    if(!sea){
     if(t===1)model.position.copy(rest)
     else model.position.set(b.x+(rest.x-b.x)*k,b.y+(rest.y-b.y)*k,b.z+(rest.z-b.z)*k)
     model.rotation.y=b.a+wrap(rest.a-b.a)*k
    }
    poseFallen(model,age,b.style)
    if(b.initial&&age<.18){
     const bones=model.children[0].skeleton.bones
     const f=1-age/.18
     b.initial.forEach(({p,q},i)=>{
      bones[i].position.lerp(p,f*f)
      bones[i].quaternion.slerp(q,f*f)
     })
    }else b.initial=null
    if(gear)gear.tick(age)
    b.settled=age>=1.4
   }
   const fadeTime=sea?.37:1
   if(b.until-time<fadeTime){
    if(!b.fade){
     b.fade=fadeMesh(model.children[0])
     if(gear)b.gearFade=fadeMesh(gear.mesh)
    }
    b.fade.opacity=(b.until-time)/fadeTime
    if(gear)b.gearFade.opacity=b.fade.opacity
   }
  }
 }
 return {fall,draw}
}

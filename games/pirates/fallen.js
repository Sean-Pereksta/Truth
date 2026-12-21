import {crewProfile} from './opposition.js'
import {makePirate,poseFallen} from './crew.js'
import {clearLine,freePoint} from './traversal.js'
import {ground} from './islands.js'
import {clamp,dist,wrap} from './voyage.js'

// Pick space for both shoulders and boots. Prefer the direction of the fall,
// then try along the rail before sliding away from a fitting or the hatch.
function restingPlace(u){
 const {host:s,x,z,level=0}=u
 const heading=u.a||0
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
export function fallenCrew(){
 const bodies=[]
 let serial=0
 function remove(i){
  const {model,fade}=bodies.splice(i,1)[0]
  model.removeFromParent()
  model.children[0].skeleton.dispose()
  fade?.dispose()
 }
 function fall(u,time){
  if(!u.host||![u.x,u.y,u.z].every(Number.isFinite))return
  if(bodies.length>=40)remove(0)
  const variant=u.variant??u.index??serial
  const model=makePirate(u.color??u.host.color,!!u.hero,variant,!!u.watch,!!u.specialist,Math.max(u.tier||(u.watch&&!u.specialist?crewProfile(u.host).tier:1),u.grade||1))
  model.name='Fallen sailor'
  model.scale.setScalar(u.actor?.scale?.x||1)
  const airborne=u.flight>0&&u.flight<1
  const rest=airborne?u:restingPlace(u)
  const duration=airborne?1.8:u.hero?3:60
  bodies.push({model,host:u.host,time,until:time+duration,style:serial++%6,
   x:u.x,y:u.y,z:u.z,a:u.a||0,rest,airborne,temporary:airborne||u.hero})
 }
 function draw(time,flag,duel){
  for(let i=bodies.length-1;i>=0;i--){
   const b=bodies[i],{host,model,rest}=b,age=time-b.time
   if(age<0||host.split||!host.view?.parent||dist(host,flag)>235+(host.r||0)){
    remove(i);continue
   }
   if(!b.temporary&&!b.fade&&duel&&(host===duel||host===flag))b.until=Math.max(b.until,time+12)
   if(time>=b.until){remove(i);continue}
   if(model.parent!==host.view)host.view.add(model)
   if(!b.settled){
    const t=clamp(age/.65),k=t*t*(3-2*t)
    model.position.set(b.x+(rest.x-b.x)*k,b.airborne?b.y-5*age*age:b.y+(rest.y-b.y)*k,b.z+(rest.z-b.z)*k)
    model.rotation.y=b.a+wrap(rest.a-b.a)*k
    poseFallen(model,age,b.style)
    b.settled=!b.airborne&&age>=1.4
   }
   if(b.until-time<1){
    if(!b.fade){
     const mesh=model.children[0]
     b.fade=mesh.material=mesh.material.clone()
     b.fade.transparent=true
     b.fade.depthWrite=false
    }
    b.fade.opacity=b.until-time
   }
  }
 }
 return {fall,draw}
}

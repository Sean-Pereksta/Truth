import {ground} from './islands.js'
import {coastalShape} from './headlands.js'

// A wide attack still has one victory condition, the government square.
// Neither outer landing adds another capture meter.
export function landingSite(p,wing,n){
 // Leave the pier clear for reinforcements and the player's own boat.
 const offset=wing?wing*.55+((n%7)-3)*.033:(n%2?1:-1)*(.112+((n>>1)%4)*.054)
 const angle=Math.asin(offset)
 for(const da of [0,.06,-.06,.13,-.13]){
  const u=Math.sin(angle+da),v=Math.cos(angle+da)
  for(const inset of [.9,.87,.83,.8,.76]){
   const r=(inset-coastalShape(p.id,u,v))*p.r
   if(ground(p,u*r,v*r)!=null)return {x:u*r,z:v*r}
  }
 }
 return {x:0,z:p.r*.88}
}
function beachPost(p,side){
 const x=side*(p.r*.28+3)
 for(const dz of [.684,.698,.716,.664,.76]){
  for(const k of [0,2,-2,4,-4,6,-6]){
   const z=p.r*dz
   if(ground(p,x+k,z)!=null)return {x:x+k,z}
  }
 }
 return {x:side*9,z:p.r*.71}
}
export function deploy(f){
 if(f.fronts)return
 f.fronts=[beachPost(f.host,-1),f.zones[0],beachPost(f.host,1)]
 for(const u of f.units)if(u.foe){
  const side=u.officer?[0,-1,1][Math.floor(u.variant/24)%3]:u.variant%3-1
  u.wing=side
  if(!side)continue
  const post=f.fronts[1+side],n=Math.floor(u.variant/3)
  const x=post.x+(n%7-3)*1.4,z=post.z+(u.marksman?-2:1)+(n%5)*.79
  u.flankPost=ground(f.host,x,z)==null?post:{x,z}
 }
 f.nextFormation=0
}
export function assaultGoal(f,u){
 if(!u.wing||!f.fronts||f.lastStand||u.secured)return f.zones[0]
 const post=f.fronts[u.wing+1]
 const dx=post.x-u.x,dz=post.z-u.z
 if(dx*dx+dz*dz<56||u.frontUntil==null){
  u.frontUntil??=f.t+18
  if(dx*dx+dz*dz<56)u.frontUntil=Math.min(u.frontUntil,f.t+7)
 }
 if(u.frontUntil<f.t||f.foes===0){u.secured=true;return f.zones[0]}
 return post
}
// Reusable reverse searches. A company's soldiers all read the same next
// step. Limit new terrain samples to a small budget per active fight tick.
const maps=new WeakMap()
export function frontStep(f,u,goal){
 const p=f.host,step=1.45,half=Math.ceil(p.r*.76/step),w=2*half+1,h=Math.ceil((p.r+8)/step)
 const size=w*h
 const key=goal===f.zones[0]?1:u.wing+1
 const revision=[p.level,p.townRevision,f.breaches?.length,p.r].join('/')
 let map=maps.get(f)
 if(!map||revision!==map.revision){
  map={fields:[],terrain:new Int8Array(size),revision}
  maps.set(f,map)
 }
 const address=(x,z)=>Math.round(x/step)+half+Math.round(z/step)*w
 const xy=i=>({x:(i%w-half)*step,z:Math.floor(i/w)*step})
 const index=address(u.x,u.z)
 if(Math.abs(u.x)>half*step||u.z<0||index>=size)return
 const center=key===1?f.zones[0]:f.fronts[key]
 let field=map.fields[key]
 if(!field){
  const i=address(center.x,center.z)
  field=map.fields[key]={next:new Int32Array(size),queue:new Int32Array(size),read:0,length:1}
  field.queue[0]=i;field.next[i]=i+1
 }
 if(map.at!==f.t){map.at=f.t;map.budget=360}
 const {next,queue}=field
 while(!next[index]&&field.read<field.length&&map.budget>0){
  const a=queue[field.read++]
  for(const b of [a-w,a+w,a+1,a-1]){
   if(b<0||b>=size||next[b]||map.terrain[b]<0||Math.abs(a%w-b%w)>1)continue
   if(!map.terrain[b]){
    const {x,z}=xy(b)
    map.budget--
    map.terrain[b]=ground(p,x,z)==null?-1:1
   }
   if(map.terrain[b]<0)continue
   next[b]=a+1;queue[field.length++]=b
  }
 }
 const a=next[index]-1
 if(a<0||a===index)return
 const b=next[a]-1
 // A two-cell look-ahead rounds corners. Keep the actual substep
 // collision test in charge of slide, rubble and newly built walls.
 return xy(b>=0?b:a)
}

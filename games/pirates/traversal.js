import {Vector3} from '../stonefall/three.module.js'
import {hullHalf, deckObstacles, mastLocations} from './ship.js'
import {clamp, dist, local, point} from './voyage.js'

const radius=.29
const obstacles=new WeakMap()
export function solids(s,level=0){
 let all=obstacles.get(s)
 if(!all){all=[];obstacles.set(s,all)}
 if(!all[level]){
  const boxes=deckObstacles(s,level).slice()
  // The companionway is reserved for stair travel, including the underside.
  const z=s.length*.22
  boxes.push({x:0,z,w:hullHalf(s,z)*.4+.1,d:2.17,h:3})
  all[level]=boxes
 }
 return all[level]
}
function support(s,level,x,z,r=radius){
 if(z<-.45*s.length||z>.46*s.length||Math.abs(x)+r+.11>hullHalf(s,z))return Infinity
 let h=0
 for(const b of solids(s,level)){
  if(Math.abs(x-b.x)<b.w*.5+r&&Math.abs(z-b.z)<b.d*.5+r)h=Math.max(h,b.h)
 }
 return h
}
export function clearLine(s,l,a,b,y=0,r=radius){
 const n=Math.max(1,Math.ceil(dist(a,b)/.13))
 for(let i=1;i<=n;i++)if(support(s,l,a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,r)>y+.001)return false
 return true
}
export function freePoint(s,level,x,z){
 for(let i=0;i<=36;i++){
  const steps=i?24:1
  for(let j=0;j<steps;j++){
   let a=j*2*Math.PI/steps,xx=x+.15*i*Math.cos(a),zz=z+.15*i*Math.sin(a)
   if(!support(s,level,xx,zz))return {x:xx,z:zz}
  }
 }
 return null
}
export function jump(h){
 if(h.level||h.air||h.climb||h.stair||h.onSteps||h.swing||h.route||h.stun>0)return
 h.air={v:6.2,t:0}
}
export function walkDeck(s,h,dx,dz,dt){
 const l=h.level||0,y=s.deck-l*2.65
 // Substep even an instant dodge or a hit impulse. Feet must clear a box
 // before movement above it can begin; land on it instead of falling through.
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.105))
 for(let i=0;i<n;i++){
  const lifted=h.y-y
  if(support(s,l,h.x+dx/n,h.z)<=lifted+.001)h.x+=dx/n
  if(support(s,l,h.x,h.z+dz/n)<=lifted+.001)h.z+=dz/n
  const floor=y+support(s,l,h.x,h.z)
  if(!h.air&&floor+.001<h.y)h.air={v:0,t:.36}
  if(h.air&&dt){
   const a=h.air
   a.v-=15*dt/n;a.t+=dt/n;h.y+=a.v*dt/n
   if(h.y<=floor){h.y=floor;h.air=null}
  }
 }
}
// A short deck-local search only runs on a travel order, never per frame.
// Keep a clear corridor to the stair mouth, then remove superfluous turns.
export function pathTo(s,l,from,to){
 // Recheck narrow gaps around stern guns on a finer grid before giving up.
 return findPath(s,l,from,to,.3)||findPath(s,l,from,to,.12)
}
function findPath(s,l,from,to,step){
 if(!to||support(s,l,to.x,to.z))return null
 if(clearLine(s,l,from,to))return [to]
 const seen=new Set(),q=[{...from,parent:null}],width=Math.ceil(s.beam/step)+2
 for(let i=0;i<q.length;i++){
  const a=q[i]
  if(dist(a,to)<1.75&&clearLine(s,l,a,to)){
   let path=[to]
   for(let p=a;p;p=p.parent)path.unshift(p)
   const out=[]
   for(let k=0,j;k<path.length-1;k=j){
    j=path.length-1
    while(j>k+1&&!clearLine(s,l,path[k],path[j]))j--
    out.push({x:path[j].x,z:path[j].z})
   }
   return out
  }
  const ix=Math.round(a.x/step),iz=Math.round(a.z/step)
  for(let m=-1;m<=1;m++)for(let n=-1;n<=1;n++){
   if(!m&&!n&&i)continue
   const x=(ix+m)*step,z=(iz+n)*step,key=(iz+n)*width+ix+m
   if(seen.has(key)||Math.abs(x)>s.beam*.5||Math.abs(z)>.47*s.length)continue
   if(support(s,l,x,z)){seen.add(key);continue}
   if(clearLine(s,l,a,{x,z})){seen.add(key);q.push({x,z,parent:a})}
  }
 }
 return null
}
// The ten treads run aft for 2 m and fall 2.65 m. Include the two
// short landings so the captain clears the hatch rail at either end.
const mouth=1.43,apron=mouth-1,slope=Math.hypot(2,2.65),flight=slope+2*apron
export function landing(s,dir){return {x:0,z:s.length*.22-dir*mouth}}
export function runStairs(s,h,dx,dz,dt){
 if(dt<=0)return !!h.onSteps
 const hatch=s.length*.22,room=hullHalf(s,hatch)*.2-radius-.08
 let stair=h.onSteps,advance
 if(!stair){
  if(!dz||h.air||h.climb||h.swing||h.route||h.stair||h.stun>0)return false
  const from=h.level||0,dir=Math.sign(dz),level=from+dir
  if(level<0||level>s.rows||Math.abs(h.y-(s.deck-2.65*from))>.01)return false
  // Only enter across the open end. The two sides and underside remain
  // solid to ordinary movement, jumps, knockback and pathfinding.
  const gap=(hatch-h.z)*dir-mouth
  if(gap<-.06||gap>=Math.abs(dz))return false
  const lip={x:h.x+dx*Math.max(gap,0)/Math.abs(dz),z:hatch-dir*mouth}
  if(Math.abs(lip.x)>room||!clearLine(s,from,h,lip))return false
  stair=h.onSteps={from,level,dir,t:0}
  advance=Math.abs(dz)-gap
 }else advance=stair.t*flight+stair.dir*dz
 // Measure distance along the stairs, so pausing or reversing halfway
 // follows exactly the same path with no timed animation or forced turn.
 const {from,dir,level}=stair
 stair.t=clamp(advance/flight)
 const d=stair.t*flight,drop=clamp((d-apron)/slope)
 const along=Math.min(d,apron)+2*drop+Math.max(0,d-apron-slope)
 h.x=clamp(h.x+dx,-room,room)
 h.z=hatch+dir*(along-mouth)
 h.y=s.deck-2.65*(from+dir*drop)
 if(advance<=0||advance>=flight){
  h.level=advance<=0?from:level
  h.onSteps=null
  const extra=advance-clamp(advance,0,flight)
  if(extra)walkDeck(s,h,0,dir*extra,dt)
 }
 return true
}
export function lookout(s){
 const z=mastLocations(s)[0]*s.length
 return freePoint(s,0,.64,z+.64)
}
// Search the clear rail on each hull. A short launch run must stay outside
// the hatch, and clear the entire rail corridor including pivot guns.
function edgePoints(s,side){
 let pts=[]
 for(let i=0;i<146;i++){
  const z=(.235+(i%2?-1:1)*Math.ceil(i/2)*.008)*s.length
  // Stay forward of the wheel. A clear stern rail can be cut off from
  // the waist by steering gear and the after guns on narrow ships.
  if(z>.30*s.length)continue
  const x=side*(hullHalf(s,z)-Math.min(s.beam*.19,1.84))
  if(Math.abs(x)<.75||support(s,0,x,z))continue
  if(solids(s).some(b=>Math.abs(z-b.z)<b.d*.5+.39&&side*b.x+b.w*.5>Math.abs(x)-.35))continue
  pts.push({x,z})
 }
 return pts
}
export function swingRoute(s,b,side,station){
 const dest=edgePoints(b,-side)
 let best=null,score=Infinity
 for(const from of edgePoints(s,side))for(const to of dest){
  const dz=Math.abs(from.z-to.z)
  const cost=station!=null?dz*2+Math.abs(from.z-station)*4:
    dz*3+Math.abs(from.z-.235*s.length)+Math.abs(to.z-.235*b.length)
  if(cost<score){best={from,to,target:b,p:0};score=cost}
 }
 return best
}
// The same launch and landing stay clear of the rails for all three paths.
export const swings=['Swing','High arc','Vault']
export function crossingTime(s,b,style=0){
 return [1.14,1.43,.94][style]+Math.abs(s.deck-b.deck)*.06
}
export function swingSample(s,b,from,to,p,style=0){
 // Transform the landing point through both live hulls. Even in a swell
 // the final swing frame is exactly on the moving deck's surface.
 let end
 if(s.view&&b.view)end=s.view.worldToLocal(b.view.localToWorld(new Vector3(to.x,b.deck,to.z)))
 else end={...local(s,point(b,to.x,to.z)),y:b.deck}
 const arch=4*p*(1-p)
 const t=style===2?p+.12*arch:style===1?p-.08*arch:p
 const u=t*t*(3-2*t)
 const lift=([2.45,3.68,1.95][style]+Math.abs(end.y-s.deck)*.67)*arch
 const drift=style===1?-.62:style===2?.39:0
 return {x:from.x+(end.x-from.x)*u,y:s.deck+(end.y-s.deck)*u+lift,z:from.z+(end.z-from.z)*u+drift*arch*arch}
}

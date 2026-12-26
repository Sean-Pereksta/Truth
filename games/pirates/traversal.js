import {Vector3} from '../stonefall/three.module.js'
import {hullHalf,deckObstacles,mastLocations,ladders,mastPart,nestHeight} from './ship.js'
import {loseSpecialist} from './volunteers.js'
import {fallenHand} from './duties.js'
import {railIntact,sceneryKey} from './scenery.js'
import {clamp, dist, local, point} from './voyage.js'

const radius=.29
const obstacles=new WeakMap()
export function solids(s,level=0){
 let all=obstacles.get(s)
 const key=sceneryKey(s)
 if(!all||all.key!==key){all={key};obstacles.set(s,all)}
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
 if(h.climb?.p===1){h.climb=null;h.air={v:1,t:0};return}
 if(h.level||h.air||h.climb||h.stair||h.onSteps||h.swing||h.route||h.stun>0)return
 h.air={v:6.2,t:0}
}
export function walkDeck(s,h,dx,dz,dt){
 const l=h.level||0,y=s.deck-l*2.65
 // A deliberate sprint into a shattered side rail can take the captain
 // overboard. Walking, turns and sideways grazes still stop at the edge.
 if(dt>0&&h.hero&&h.sprinting&&!l&&!h.air&&!h.swimming&&Math.abs(dx)>Math.abs(dz)){
  const side=Math.sign(dx),z=h.z+dz
  if(side*h.x>0&&side*(h.x+dx)+radius+.11>hullHalf(s,z)&&!railIntact(s,side,z)){
   const edge={x:side*(hullHalf(s,z)-radius-.12),z}
   if(clearLine(s,0,h,edge))return splash(h,side)
  }
 }
 // Substep even an instant dodge or a hit impulse. Feet must clear a box
 // before movement above it can begin; land on it instead of falling through.
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.105))
 for(let i=0;i<n;i++){
  const lifted=h.y-y
  if(support(s,l,h.x+dx/n,h.z)<=lifted+.001)h.x+=dx/n
  if(support(s,l,h.x,h.z+dz/n)<=lifted+.001)h.z+=dz/n
  const floor=y+support(s,l,h.x,h.z)
  // A carpenter can replace a crate directly under a moving fighter.
  // Stand on the new lid so the next step can still leave its footprint.
  if(floor>h.y+.001&&floor<=y+.93){h.y=floor;h.air=null}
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
export function lookout(s,index=0){
 const z=mastLocations(s)[index]*s.length
 return freePoint(s,0,.64,z+.64)
}
export function climbRoute(h){
 if(h.host.parts?.nest>=1)return null
 const s=h.host,rank=mastLocations(s).map((at,i)=>({i,at,gap:Math.abs(h.z-at*s.length)}))
 for(const {i} of rank.sort((a,b)=>a.gap-b.gap)){
  if(s.parts?.[mastPart(s,i)]>=1)continue
  const base=lookout(s,i)
  if(base&&pathTo(s,0,h,base))return {i,base,p:0,dir:1}
 }
}
export function climbStep(h,dt){
 const l=h.climb,s=h.host,H=nestHeight(s,l.i||0)
 if(s.parts?.nest>=1||s.parts?.[mastPart(s,l.i||0)]>=1){
  h.climb=null;delete h.ladderPose;h.air={v:0,t:0};return
 }
 l.p=clamp(l.p+dt*l.dir*Math.min(.56,8/H))
 // The mast rail opens over the gap at 45 degrees. Move the boots back
 // from the stringers and ease into the lookout at the last step.
 const pitch=.36,z=mastLocations(s)[l.i||0]*s.length,rise=H*l.p
 const low=smooth(rise/.61),high=smooth((rise-H+.86)/.86)
 const top=s.deck+.35+pitch*Math.floor((H-.22-.35)/pitch)
 h.x=l.base.x+(.64-l.base.x)*low
 h.z=l.base.z+(z+1.02-l.base.z)*low-.38*high
 h.a=0;h.y=s.deck+rise;h.move=l.p<1?1:0
 if(l.p>0&&l.p<1)h.ladderPose={top,pitch,radius:.036,y:h.y,over:high,reach:low,phase:rise/(2*pitch)}
 else delete h.ladderPose
 if(l.p<1)h.action='climb'
 else if(h.action==='climb')h.action='idle'
 if(l.p===0)h.climb=null
}

// One path for rescues, solo raids and the embarked assault crew. Let
// the hands crest the rail, push up and swing a leg over before landing.
const smooth=v=>{const a=clamp(v);return a*a*(3-2*a)}
export function ladderFrame(height,lane,elapsed,duration,start=.42){
 const grab=Math.min(.4,duration*.19),vault=Math.min(.83,duration*.32)
 const reach=smooth(elapsed/grab)
 const climb=clamp((elapsed-grab)/(duration-grab-vault))
 const over=clamp((elapsed-duration+vault)/vault)
 const tread=climb*(height+.36-start)
 const rise=.018*Math.sin(tread*Math.PI*2/.35)*Math.sin(Math.PI*climb)
 const cross=smooth((over-.17)/.64)
 const y=start+tread+rise+.838*smooth(over/.43)-1.198*smooth((over-.55)/.45)
 const rung=lane.x+lane.side*.38
 return {x:rung+(lane.deck.x-rung)*cross,z:lane.z+(lane.deck.z-lane.z)*cross,y,
  reach,over,climb,radius:lane.fixed?.061:.056,top:height+.68,phase:tread/.7}
}

export function splash(u,side){
 const s=u.host,z=clamp(u.z,-s.length*.42,s.length*.42)
 const pos=point(s,side*(hullHalf(s,z)+1.1),z)
 Object.assign(u,{swimming:{...pos,air:9+Math.max(0,u.hp)*.23,fall:0,y:s.deck},
  action:'jump',charging:false,attack:null,guarding:false,aiming:false,
  route:null,swing:null,climb:null,ladderPose:null,air:null,onSteps:null,stair:null,level:0,move:1})
}
export function clearsRail(u,dx,dz){
 const s=u.host
 if(!s?.deck||u.level||u.swimming||u.climb||u.onSteps||u.stair||u.mount||u.swing)return false
 const side=Math.sign(dx),end=u.x+dx
 if(side*u.x<=0||Math.abs(dx)<(railIntact(s,side,u.z+dz)?1.16:.85)||side*end<hullHalf(s,u.z+dz)-.22)return false
 const edge={x:side*(hullHalf(s,u.z)-.44),z:u.z}
 return clearLine(s,0,u,edge,.01,.19)
}
export function knockedOverboard(f,u,dx,dz){
 if(!clearsRail(u,dx,dz))return false
 splash(u,Math.sign(dx));return true
}
// Swimmers keep a world position independent of the vessel they fell
// from, so an escaping ship cannot tow them. Draw relative to its live
// transform until the first rung of another vessel is caught.
export function swim(u,ships,dt,t,steer=null){
 const p=u.swimming
 if(!p||!u.hp)return
 const speed=(u.armored||u.gear?.speed<.9?2.3:3.75)*dt
 let closest=Infinity,aim=null
 if(!p.climbing)for(const ship of ships){
  if(ship.sinking||ship.hp<=0||dist(p,ship)>ship.length*.55+48)continue
  for(const side of [-1,1])for(const frac of ladders(ship)){
   const z=ship.length*frac,x=side*(hullHalf(ship,z)+.81),where=point(ship,x,z),d=dist(p,where)
   if(d<closest){aim={...where,ship,xLocal:x,zLocal:z,side};closest=d}
  }
 }
 if(p.climbing?.ship.sinking){
  Object.assign(p,point(u.host,u.x,u.z),{climbing:null,y:Math.max(0,p.y),fall:0})
  delete u.ladderPose
 }
 if(p.y<=0&&closest<1.42){
  const {ship,xLocal:x,zLocal:z,side}=aim
  const deck=freePoint(ship,0,x-side*1.82,z)
  if(deck){
   p.climbing={ship,x:x-side*.38,z,side,deck,t:0,fixed:true,duration:1.29+ship.deck*.386}
   u.host=ship
  }
 }
 if(p.climbing){
  const lane=p.climbing,{side,ship}=lane
  lane.t+=dt
  const pose=u.ladderPose=ladderFrame(ship.deck,lane,lane.t,lane.duration,-.71)
  p.y=pose.y
  Object.assign(u,{x:pose.x,z:pose.z,y:pose.y,a:side*Math.PI/2,action:'climb',phase:pose.phase,move:1})
  if(lane.t>=lane.duration){
   delete u.ladderPose
   Object.assign(u,lane.deck,{y:ship.deck,swimming:null,action:'idle',stun:.26,move:0,phase:0})
   return 'aboard'
  }
  return
 }
 if(p.y>0){
  p.fall+=dt;p.y=Math.max(0,p.y-13*p.fall*dt)
 }else{
  const delta=steer||(aim?{x:(aim.x-p.x)/closest,z:(aim.z-p.z)/closest}:{x:0,z:0})
  const mag=Math.hypot(delta.x,delta.z),step=speed/Math.max(1,mag)
  if(mag>.01)u.a=Math.atan2(-delta.x,-delta.z)-u.host.a
  p.x+=step*delta.x;p.z+=step*delta.z
  if(aim){
   const s=aim.ship,at=local(s,p)
   if(Math.abs(at.z)<s.length*.5&&Math.abs(at.x)<hullHalf(s,at.z)+.51)
    Object.assign(p,point(s,Math.sign(at.x||1)*(hullHalf(s,at.z)+.51),at.z))
  }
  p.air-=dt;u.action='swim';u.move=1
  if(p.air<=0){u.hp=0;return 'lost'}
 }
 const v=new Vector3(p.x,p.y>0?p.y:-.89+.19*Math.sin(t*2.7),p.z)
 const pos=u.host.view?u.host.view.worldToLocal(v):{...local(u.host,p),y:v.y}
 Object.assign(u,{x:pos.x,y:pos.y,z:pos.z})
}
export function rescueParty(f,dt){
 for(const u of f.members){
  if(!u.hp||!u.swimming)continue
  const result=swim(u,[f.host],dt,f.elapsed)
  if(result==='lost'){
   const s=u.origin||(u.foe?f.opponent:f.flag)
   if(u.assault||u.specialist)loseSpecialist(s,u.specialist?'musketeers':'assault',u.grade,-1,u.role?.id)
   else s.crew=Math.max(0,s.crew-1)
   fallenHand(s,u.station)
   if(u.foe)f.foes--;else f.allies--
  }
 }
}
// Search the clear rail on each hull. A short launch run must stay outside
// the hatch, and clear the entire rail corridor including pivot guns.
const railCache=new WeakMap()
function edgePoints(s,side){
 const deck=solids(s)
 let ends=railCache.get(deck)
 if(!ends)railCache.set(deck,ends={})
 if(ends[side])return ends[side]
 const pts=ends[side]=[],masts=mastLocations(s)
 for(let i=0;i<146;i++){
  const z=(.235+(i%2?-1:1)*Math.ceil(i/2)*.008)*s.length
  // Stay forward of the wheel. A clear stern rail can be cut off from
  // the waist by steering gear and the after guns on narrow ships.
  if(z>.30*s.length)continue
  const x=side*(hullHalf(s,z)-Math.min(s.beam*.19,1.84))
  if(Math.abs(x)<.75||support(s,0,x,z))continue
  if(deck.some(b=>Math.abs(z-b.z)<b.d*.5+.39&&side*b.x+b.w*.5>Math.abs(x)-.35))continue
  // A sailor needs room for the whole torso between the shrouds.
  const penalty=masts.some(m=>Math.abs(z-m*s.length)<1.88)?6:0
  pts.push({x,z,penalty})
 }
 return pts
}
export function swingRoute(s,b,side,station){
 const dest=edgePoints(b,-side)
 let best=null,score=Infinity
 for(const from of edgePoints(s,side))for(const to of dest){
  const dz=Math.abs(from.z-to.z)
  const cost=from.penalty+to.penalty+(station!=null?dz*2+Math.abs(from.z-station)*4:
    dz*3+Math.abs(from.z-.235*s.length)+Math.abs(to.z-.235*b.length))
  if(cost<score){best={from:{x:from.x,z:from.z},to:{x:to.x,z:to.z},target:b,p:0};score=cost}
 }
 return best
}
export function swingSample(s,b,from,to,p){
 // Transform the landing point through both live hulls. Even in a swell
 // the final swing frame is exactly on the moving deck's surface.
 let end
 if(s.view&&b.view)end=s.view.worldToLocal(b.view.localToWorld(new Vector3(to.x,b.deck,to.z)))
 else end={...local(s,point(b,to.x,to.z)),y:b.deck}
 return swingArc(from,s.deck,end,p)
}
export function swingArc(from,height,end,p){
 // Vault the first rail, let the rope take the weight through the
 // middle, then extend for a landing on the moving receiving deck.
 const u=p*p*(3-2*p),arch=4*p*(1-p)
 const rise=Math.abs(end.y-height)
 const dip=.69*Math.sin(p*Math.PI)**8
 const lift=(2.45+.67*rise)*arch-dip*Math.max(0,1-rise*.19)
 return {x:from.x+(end.x-from.x)*u,y:height+(end.y-height)*u+lift,z:from.z+(end.z-from.z)*u}

}

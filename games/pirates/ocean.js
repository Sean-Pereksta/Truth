import {prepareBattle} from './battle-shaders.js'
import {taproom} from './tavern.js'
import {harborKey,harborStream} from './harbor-stream.js'
import {animateBanner,drawLandings} from './siege-view.js'
import {lowered} from './stance.js'
import {detailAt,distantWatch,crewRadius,drawFleet,sightCone} from './horizon.js'
import {drawStowed,makeLaunch,poseLaunch} from './launch-view.js'
import {renderOrdnance,gunCamera,renderShot,drawSight} from './gunview.js'
import {firstPersonWeapon} from './combat-pose.js'
import * as T from '../stonefall/three.module.js'
import {fallenCrew} from './fallen.js'
import {rigging} from './rigging.js'
import {renderReserve} from './reserve.js'
import {createSea} from './sea.js'
import {makeIsland,ramparts,refreshIsland,refreshRamparts,frameIsland} from './islands.js'
import {makeShip,updateShip,fleetColours,ensignColor,deckObstacles,hullHalf} from './ship.js'
import {createMusketFX} from './musketfx.js'
import {createTracers} from './tracers.js'
import * as sailors from './crew.js'
import {swingSample} from './traversal.js'
import {salvageView} from './flotsam.js'
import {createFX} from './fx.js'
import {flagship,dist,point,clamp} from './voyage.js'
const V=T.Vector3
const {makePirate,pose,deckCrew}=sailors
// A drifting swimmer remains in world space until a ladder is caught.
// The vessel they left can be kilometres away, sunk, or no longer visible.
const swimmer=u=>u?.swimming&&!u.swimming.climbing?u.swimming:null
const afloat=u=>u?.boardClimb||u?.shoreStep?u:u?.launch||swimmer(u)
import {boardingLadders} from './ladders.js'
// Sample in the actual rolling deck frame, not a fixed world-space height.
function clipCamera(hero,start,end){
 const s=hero.host
 if(!s.deck||hero.swimming||hero.climb||hero.swing||hero.stair)return
 const level=hero.level||0,boxes=deckObstacles(s,level)
 const a=s.view.worldToLocal(start.clone()),b=s.view.worldToLocal(end.clone())
 const steps=Math.ceil(a.distanceTo(b)/.1),p=new V()
 for(let i=1;i<=steps;i++){
  p.lerpVectors(a,b,i/steps)
  const h=p.y-(s.deck-level*2.65)
  if(h<.17||level&&(h>2.43||Math.abs(p.x)>hullHalf(s,p.z)-.18||Math.abs(p.z)>s.length*.48)
   ||boxes.some(r=>h<r.h+.16&&Math.abs(p.x-r.x)<r.w*.5+.12&&Math.abs(p.z-r.z)<r.d*.5+.12)){
   end.lerp(start,1-(i-1)/steps)
   break
  }
 }
}
// Closing alongside a high hull can leave the chase camera inside a gun
// deck. Sweep the short boom in each nearby ship's rolling local frame.
function clipLaunchView(near,start,end){
 const length=start.distanceTo(end)
 if(!length)return
 const a=new V(),b=new V(),p=new V()
 for(const s of near){
  if(!s.view||dist(start,s)>s.length*.58+length+1)continue
  s.view.worldToLocal(a.copy(start));s.view.worldToLocal(b.copy(end))
  const steps=Math.ceil(length/.18)
  for(let i=1;i<=steps;i++){
   p.lerpVectors(a,b,i/steps)
   if(p.y>s.deck+1.05||p.y<-.9*s.beam||Math.abs(p.z)>s.length*.5+.16)continue
   if(Math.abs(p.x)<hullHalf(s,p.z,p.y)+.18){
    end.lerp(start,1-(i-1)/steps)
    break
   }
  }
 }
}
function remove(group,obj,hulls){
 hulls.release(group)
 if(group.userData.watchNode||group.userData.gunners)sailors.retireWatch(obj,group)
 group.removeFromParent()
 group.traverse(m=>{
  if(m.isSkinnedMesh){m.skeleton.dispose();return}
  if(!m.isMesh)return
  if(m.isInstancedMesh)m.dispose()
  m.customDepthMaterial?.dispose()
  if(!m.geometry.userData.shared)m.geometry.dispose()
  if(!m.material.userData.shared){m.material.alphaMap?.dispose();if(m===group.userData.plate)m.material.map?.dispose();m.material.dispose()}
 })
}
export function world(canvas,g,renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})){
 const camera=new T.PerspectiveCamera(56,innerWidth/innerHeight,.06,2500)
 const scene=new T.Scene(),sea=createSea(scene,renderer,g.ports),fx=createFX(scene,g,sea.coast)
 const salvage=salvageView(scene,sea),smallArms=createMusketFX(scene),tracers=createTracers(scene,g)
 const ropes=rigging(scene)
 const horizon=distantWatch(scene),stream=harborStream(),hulls=horizon.hulls
 horizon.colours=fleetColours(scene)
 const models=new Map(),crew=new Map()
 const height=(x,z,time=g.t)=>sea.height(x,z,time,g.weather)
 const fallen=fallenCrew({height,splash:p=>g.emit?.('water',p,{x:0,y:-1,z:0},.52)})
 g.waterHeight=height
 let launch=null
 const ladder=boardingLadders()
 const shells=new T.InstancedMesh(new T.SphereGeometry(.24,7,5),new T.MeshBasicMaterial({color:0xffffff}),500)
 shells.setColorAt(0,new T.Color())
 shells.frustumCulled=false;scene.add(shells)
 const lantern=new T.PointLight(0xffb656,0,13);scene.add(lantern)
 const ladderTurn=new T.Quaternion(),shotOrigin=new V(),shotAngle=new T.Quaternion()
 let lastVault=-Infinity,lastVaultActor
 const offset=new V(),at=new V(),upAxis=new V(0,1,0)
 function rescale(q){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.45)*q)
 }
 function size(q=1){
  renderer.shadowMap.enabled=(g.graphics?!!g.graphics.shadows:q>=.95)&&innerWidth>850
  if(g.graphics)sea.detail(g.graphics.water)
  renderer.shadowMap.type=T.PCFSoftShadowMap
  // The light follows a moving, heeling ship. A reused depth map places
  // shadows from the previous hull position over today's sails and hands.
  renderer.shadowMap.autoUpdate=true
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
  rescale(q)
  renderer.setSize(innerWidth,innerHeight,false)
 }
 size()
 let finishBattle=prepareBattle(renderer,scene,camera)
 function model(o,id,key,create){
  let entry=models.get(id)
  if(entry&&(entry.key!==key||entry.obj!==o)){remove(entry.node,entry.obj,hulls);entry=null}
  if(!entry){
   entry={node:create(),key,obj:o}
   if(key.startsWith('2,'))entry.node.traverse(m=>{if(m.isMesh&&!m.material.transparent){m.castShadow=true;m.receiveShadow=true}})
   scene.add(entry.node);models.set(id,entry)
   Object.defineProperty(o,'view',{value:entry.node,writable:true,configurable:true})
  }
  entry.used=true
  return entry.node
 }
 function draw(dt,c,actors,duel){
  let f=flagship(g),t=g.t,near=[]
  const hero=actors.find(a=>a.hero)
  for(const v of models.values())v.used=false
  if(g.captains){
   const peer=g.captains[1-g.seat].launchBoat
   if(peer&&dist(peer,f)<500){
    const hull=model(peer,'peer','launch',makeLaunch)
    poseLaunch(hull,{...peer,surface:height},t)
   }
  }
  const boat=hero?.launch,free=afloat(hero),climb=hero?.boardClimb,step=hero?.shoreStep
  // Island actors walk in local coordinates. Stream the town, nearby
  // ships and NPCs around the captain even if the flagship is far away.
  const island=!free&&hero?.host?.r?hero.host:null
  const focus=island?{x:island.x+hero.x,z:island.z+hero.z,deck:hero.y}:free||hero?.host||f
  const moored=step?boat:hero?.ashore?.boat
  if(boat||moored){
   if(!launch){launch=makeLaunch();scene.add(launch)}
   launch.visible=true
   // The pilot's physics tick stops while ashore. Keep the hull following
   // the same waves without advancing or modifying the saved boat.
   poseLaunch(launch,moored?{...moored,speed:0,steer:0,surface:height,y:height(moored.x,moored.z)}:boat,t)
  }else if(launch)launch.visible=false
  if(free){
   // Detach before retiring the old hull, which can sink during a raid.
   const captain=crew.get(hero)
   if(captain&&captain.parent!==scene)scene.add(captain)
  }
  const quality=g.graphics||{distance:960,crewRange:235,shipDetail:250,sailors:60,animation:30}
  horizon.begin()
  let animated=actors.length
  const attended=new Set()
  for(const a of actors){
   if(!afloat(a))attended.add(a.host)
   if(a.swing?.target)attended.add(a.swing.target)
   if(a.boardClimb?.target)attended.add(a.boardClimb.target)
  }
  stream.begin(focus)
  const towns=[]
  for(const p of g.ports){
   const d=dist(p,focus),id='p'+p.id,last=models.get(id)
   const previous=last?.node.userData.detail
   const occupied=attended.has(p)
   stream.plan(p,d,previous,quality.distance)
   if(d>quality.distance+(last?275:220)&&!occupied)continue
   let level=+(occupied||d<(previous?407:365))
   if(!occupied&&previous!=null&&level!==previous&&d>295&&d<490&&!stream.ready(p,level))level=previous
   let prepared
   const root=model(p,id,harborKey(p,level),()=>{
    prepared=stream.take(p,level)
    return prepared?.root||makeIsland(p,level)
   })
   root.userData.detail=level
   root.position.set(p.x,0,p.z)
   refreshIsland(root,p)
   if(level)towns.push(p)
   const wall=model(root.userData,'works'+p.id,'wall',()=>prepared?.wall||ramparts(p,level))
   wall.position.copy(root.position)
   refreshRamparts(wall,p)
   animateBanner(root,p,f,t,g.wind)
  }
  // Spend the visible watch budget nearest first. Keep every occupied deck
  // in full detail even when the captain has crossed more than one line.
  let scoped=hero?.musket&&hero.weapon?.scope?hero.weapon.range||420:0
  for(const b of g.rounds||[])if(b.shooter?.hero&&b.weapon?.scope)scoped=Math.max(scoped,b.weapon.range||420)
  const eye=hero?.host?.deck&&!free?point(hero.host,hero.x,hero.z):focus
  const aimed=scoped?sightCone(eye,c.yaw,camera.aspect,hero?.aiming?hero.scopeZoom||hero.weapon?.scope:1,
   hero?.musket?hero.weapon?.range||420:0,g.rounds):null
  drawLandings(g,f,focus,height,model,Math.max(430,scoped+12),horizon,aimed)
  const visible=[]
  for(const s of g.ships){
   const d=dist(s,focus)
   if(d<=Math.max(quality.distance,scoped)||attended.has(s)||s===duel)visible.push({s,d})
  }
  visible.sort((a,b)=>a.d-b.d)
  for(const entry of visible){
   const {s,d}=entry
   const sharp=aimed?.(s,d)
   const level=Math.max(sharp||d<=215?1:0,detailAt(d,s,quality,s===f||duel===s||attended.has(s),models.get(s.id)?.node.userData.detail))
   const ensign=ensignColor(s,g.captains&&!s.faction?flagship(g.captains[s.owner||0]):f)
   let m=model(s,s.id,[level,s.faction,s.color,ensign,s.name,s.refit].join(),()=>makeShip(s,level,ensign,hulls))
   entry.root=m
   let p=point(s,0,-s.length*.32),r=point(s,0,s.length*.32),h=sea.height(p.x,p.z,t,g.weather),b=sea.height(r.x,r.z,t,g.weather)
   let sink=s.sinking
   m.position.set(s.x,(h+b)*.45-s.flood*s.deck*.48-sink*sink*.23,s.z)
   m.rotation.set(Math.atan2(h-b,s.length*.64)+sink*.039*(s.trim??1),s.a,
    Math.sin(t*1.15+s.id)*(.026+.065*g.weather)-clamp(s.list||0,-.21,.21)-.23*s.flood-sink*.09*(s.sinkSide??1)+(s.bank||0),'YXZ')
   const busy=visible.length>14
   const distant=level!==2&&!sharp&&d>Math.min(85,Math.max(43,s.length*.72))
   if(!distant||!busy||s.sinking||m.userData.detailTick!==Math.floor(t*12+s.id*.317)){
    const tick=Math.floor(t*12+s.id*.317)
    // Off-camera ships keep their true transforms, crews and ordnance.
    // Let the final camera decide whether to upload distant cloth and paint.
    if(distant&&busy&&!s.sinking&&m.userData.detailTick!=null)entry.pending=tick
    else{
     m.userData.detailTick=tick
     updateShip(m,s,t,g.wind,s===f?c.battery:null)
    }
   }
   const batch=distant&&(busy||animated>=quality.sailors)||!sharp&&level===1&&d>115
   if(level){
    const outside=level===2&&s===f&&!hero&&!duel&&c.zoom>1.22
    renderOrdnance(m,s,t,level,outside&&!c.title&&busy&&!c.battery,batch)
    drawStowed(m,s,t,level)
   }
   // Never remove a firing position to satisfy a cosmetic detail budget.
   // All actors in musket range remain targetable even on Low.
   const visibleCrew=sharp||level===2||d<=Math.max(215,quality.crewRange)
   const cadence=busy&&batch?Math.min(quality.animation,d<120?12:8):
    animated>=quality.sailors?Math.min(10,quality.animation):quality.animation
   const old=m.userData.watchTime
   // Ships often enter view together. Spread background watch poses
   // over their existing animation interval, preserving real elapsed
   // time for deck movement and immediate updates on a scope change.
   const phase=(s.id*.317)%1
   const due=busy&&batch?Math.floor(t*cadence+phase)!==Math.floor(old*cadence+phase):t-old>=1/cadence
   if(level===2||old==null||visibleCrew!==m.userData.visibleCrew||m.userData.batched!==batch||due){
    m.userData.batched=batch
    m.userData.watchTime=t;m.userData.visibleCrew=visibleCrew
    const elapsed=old==null?dt:Math.max(dt,Math.min(.15,t-old))
    if(visibleCrew)s.workers=deckCrew(m,s,t,elapsed,level,Infinity,batch)
   }
   entry.gunRoom=level===1&&(sharp||d<71||d<144&&s.holes?.length>0)
   entry.distant=!visibleCrew&&d<crewRadius(quality)
   if(visibleCrew)animated+=(level===2?Math.ceil(s.length*.38):4)+(s.musketeers||0)
   const watch=m.userData.watchNode
   if(watch)watch.visible=!!visibleCrew&&!s.split
   // Beyond close range draw the same moving, targetable hands with two
   // instanced meshes once the detailed animation budget is exhausted.
   entry.batch=batch&&watch?.visible&&level===1
   if(level===2){
    // The solid deck conceals off-duty berths at the helm. Skip the
    // invisible muster and keep gunners, attackers and working hands live.
    const covered=s===f&&!duel&&!s.holes?.length&&(!hero&&c.pitch>.12||hero?.host===s&&!hero.level&&!hero.stair&&Math.abs(hero.z-s.length*.22)>3.5)
    renderReserve(m,s,t,hero?.host===s&&hero.level?hero:null,covered)
   }
   if(d<320)near.push(s)
  }
  const liveActors=new Set(actors)
  for(let [id,e] of models)if(!e.used){remove(e.node,e.obj,hulls);models.delete(id);if(e.obj.view===e.node)delete e.obj.view}
  ladder(climb,actors,g.cuttings)
  for(let m of crew.values())m.visible=false
  fallen.draw(t,focus,duel||actors.find(a=>a.hero&&a.host?.r)?.host)
  ropes.begin()
  // A broken line ends the tow, while the fighting deck stays in view.
  const towing=duel&&g.launchRaid==null&&g.cutOff==null&&!boat
  ropes.tow(g,f,towing&&f?.view?.parent&&duel.view?.parent?duel:null)
  for(let a of actors){
   if(!aimed?.({x:a.host?.x+a.x,z:a.host?.z+a.z},dist(a.host||focus,focus),4)&&a.action!=='aim'&&a.action!=='fire'&&a.action!=='reload'&&a.host?.r&&!a.hero&&!a.officer&&!afloat(a)&&!a.swing&&
      (a.host.x+a.x-focus.x)**2+(a.host.z+a.z-focus.z)**2>105**2&&
      horizon.infantry(a,t))continue
   let m=crew.get(a)
   if(!m){m=makePirate(a.color,a.hero,a.variant||0,false,!!a.specialist,a.grade,a.role);crew.set(a,m)}
   const drift=swimmer(a)
   const parent=afloat(a)?scene:a.host?.view
   if(!parent)continue
   if(m.parent!==parent)parent.add(m)
   const sw=!a.boardClimb&&(a.swing||(a.flight>0&&a.flight<1?a.lane:null))
   const pos=sw?swingSample(a.host,sw.target,sw.from,sw.to,a.flight||sw.p):a
   m.visible=!a.hero||!c.first||!!a.boardClimb||!!a.shoreStep
   if(drift){
    const y=drift.y>0?drift.y:height(drift.x,drift.z)-.89+.19*Math.sin(t*2.7)
    m.position.set(drift.x,y,drift.z)
    m.rotation.y=a.a+(a.host?.a||0)
   }else{
    m.position.set(pos.x,pos.y,pos.z);m.rotation.y=a.a
   }
   // Use this frame's pitch and heel on the ladder. The launch pilot is
   // a world-space target until both feet have cleared the rail.
   if(a.boardClimb?.pose&&a.boardClimb.target.view){
    const {pose:p,target,side}=a.boardClimb
    if(p.reach===1)m.position.copy(target.view.localToWorld(at.set(p.x,p.y,p.z)))
    m.quaternion.copy(target.view.quaternion).multiply(ladderTurn.setFromAxisAngle(upAxis,side*Math.PI/2))
   }else if(drift||m.rotation.x||m.rotation.z)m.rotation.set(0,drift?a.a+(a.host?.a||0):a.a,0)
   if(a.hero||sw||a.ladderPose||!m.userData.lastPose||t-m.userData.lastPose>=1/quality.animation||a.action!==m.userData.action){
    const struck=a.host?.lowerColors!=null&&!a.swimming&&!a.entry&&!sw
    const action=struck?a.foe?'yield':'cheer':sw?(sw.leap?'jump':'swing'):a.action
    const progress=struck?(a.host.hoisted!=null?1-a.host.lowerColors*.5:a.host.lowerColors*.5):a.phase
    pose(m,t,struck?0:a.move,action,progress,a.pitch||0,a)
    m.userData.lastPose=t;m.userData.action=a.action
   }
   if(sw&&!sw.leap)ropes.swing(a.host,sw.target,m,sw.from.z,Math.sign(sw.from.x),a.flight||sw.p)
   else if(a.entry?.from.swing)ropes.swing(g.ships.find(v=>v.id===a.source),a.host,m,a.entry.from.start?.z??a.entry.from.z,-a.side,a.phase)
  }
  for(let [a,m] of crew)if(!liveActors.has(a)){m.removeFromParent();m.traverse(v=>v.skeleton?.dispose());crew.delete(a)}
  lantern.intensity=0
  const focused=!climb&&!step&&hero?.musket&&hero.aiming&&!(hero.reload>0)
  // Keep the sight on the same ray while the shoulder camera settles.
  const optic=focused&&(hero.scopeZoom||hero.weapon?.scope)
  const fromRail=!hero&&!duel&&c.battery&&!c.battery.out
  const zoom=fromRail?Math.min(g.view?.fov||56,camera.aspect<.88?55:39):optic?360/Math.PI*Math.atan(Math.tan(28*Math.PI/180)/optic):focused?27:g.view?.fov||56
  // Use the extra depth precision at the helm to resolve the close-set
  // brass, planks and embroidery when zoomed far out. First person still
  // needs a near plane within arm's reach.
  const nearClip=(hero||duel||fromRail)?.06:Math.max(.06,Math.min(.95,f.length*(c.zoom-.5)*.32))
  if(camera.fov!==zoom||camera.near!==nearClip){
   camera.near=nearClip
   camera.fov+=(zoom-camera.fov)*(1-Math.exp(-dt*16))
   if(Math.abs(zoom-camera.fov)<.05)camera.fov=zoom
   camera.updateProjectionMatrix()
  }
  const ceremony=duel?.lowerColors!=null&&duel.view?.userData.sternFlag&&g.view?.bob!==false
  if(ceremony){
   const flag=duel.view.userData.sternFlag
   const p=duel.hoisted!=null?1-duel.lowerColors*.5:duel.lowerColors*.5
   const reach=Math.min(1.42,Math.max(.9,duel.beam*.093))
   // Follow the stern halyard from the quarter, leaving the pennant,
   // receiving deck and captured ship's name in the same shot.
   const narrow=1-T.MathUtils.smoothstep(camera.aspect,.51,1.15)
   const range=reach/Math.min(1,camera.aspect*1.12)
   at.set(flag.position.x-narrow*1.27*reach,duel.deck+1.79+.29*reach,flag.position.z-.78+2.14*reach*narrow)
   offset.set((5.72+1.06*p)*range,1.93*range,(6.98-p*2.24)*range)
   camera.position.copy(at).add(offset)
   duel.view.localToWorld(at);duel.view.localToWorld(camera.position)
   camera.lookAt(at)
   if(crew.get(hero))crew.get(hero).visible=true
  }else if(climb){
   // Keep the captain in the middle of the shot. Rise above the rail during
   // the final pull so the landing stays visible from outside the hull.
   const {target:s,side,z,p}=climb
   const over=T.MathUtils.smoothstep(p,.68,.98)
   const end=z<-.14*s.length?-1:1
   at.copy(crew.get(hero).position);at.y+=1.04
   offset.set(side*(4.15+.45*over),.66+1.9*over,end*(2.54-.48*over))
    .applyAxisAngle(upAxis,s.a)
   camera.position.copy(at).add(offset)
   camera.position.y=Math.max(camera.position.y,height(camera.position.x,camera.position.z)+.54)
   camera.lookAt(at)
   if(g.day<.24||g.day>.76){lantern.position.copy(at);lantern.intensity=15}
  }else if(hero?.swing&&!hero.swing.leap&&!c.first&&g.view?.bob!==false){
   // Track the captain over the water from just aft of the working block.
   // This is camera-only. Shots and close combat still use live hull transforms.
   const {p,from}=hero.swing,side=Math.sign(from.x)
   const slide=Math.sin(Math.PI*p),approach=T.MathUtils.smoothstep(p,.71,1)
   at.copy(crew.get(hero).position);at.y+=1.03
   hero.host.view.localToWorld(at)
   offset.set(-side*(.81+slide*.72+.88*approach),1.46-.95*slide+.21*approach,
    3.48-.45*slide).applyAxisAngle(upAxis,hero.host.a)
   if(camera.aspect<1)offset.multiplyScalar(1.12)
   camera.position.copy(at).add(offset);camera.lookAt(at)
  }else if(hero?.mount){
   gunCamera(camera,hero,c)
  }else if(free){
   const eye=step?1.44:c.first?1.62:focused?1.46:boat?1.1:1.44
   at.copy(crew.get(hero).position);at.y+=eye
   const range=step?clamp(c.walkRange,3,7):c.first?0:!boat?clamp(c.walkRange,2,7):focused?.92:clamp(c.walkRange+1.45,4.8,8.45)
   offset.set(c.first||!boat||step?0:focused?.45:hero.musket?.72:0,0,range)
    .applyEuler(new T.Euler(-c.pitch,c.yaw,0,'YXZ'))
   camera.position.copy(at).add(offset)
   if(range){
    camera.position.y=Math.max(camera.position.y,height(camera.position.x,camera.position.z)+.39)
    clipLaunchView(near,at,camera.position)
    if(camera.position.distanceToSquared(at)<.72)crew.get(hero).visible=false
   }
   camera.rotation.set(-c.pitch,c.yaw,0,'YXZ')
   if(g.day<.24||g.day>.76){lantern.position.copy(at);lantern.intensity=13}
  }else if(hero){
   at.copy(crew.get(hero).position);at.y+=(c.first?1.62:1.44)-lowered(hero);hero.host.view.localToWorld(at)
   let inside=!hero.swimming&&!hero.swing&&hero.host.deck>hero.y+1
   if(inside||g.day<.24||g.day>.76){lantern.position.copy(at);lantern.position.y+=.62;lantern.intensity=7.2}
   let range=c.first||hero.onSteps||hero.stair?0:inside?1.3:clamp(c.walkRange,2,7)
   if(!range)crew.get(hero).visible=false
   if(hero.musket&&!c.first)range=focused?.93:3
   offset.set(focused?.43:hero.musket?.65:0,hero.musket?.16:0,range).applyEuler(new T.Euler(-c.pitch,c.yaw,0,'YXZ'))
   if(c.first)offset.set(0,0,0)
   camera.position.copy(at).add(offset)
   if(range>0)clipCamera(hero,at,camera.position)
   if(range>0&&camera.position.distanceToSquared(at)<.72)crew.get(hero).visible=false
   camera.rotation.set(-c.pitch,c.yaw,0,'YXZ')
  }else if(fromRail){
   // Looking through all three masts from the far side obscures a breach.
   // Sight down the rail from eye height above the active gun deck.
   const side=c.battery.side
   at.set(side*Math.max(.65,f.beam*.5-2.1),f.deck+2.65,1.5)
   camera.position.copy(f.view.localToWorld(at))
   camera.rotation.set(-clamp(c.pitch*.5,.02,.74),c.yaw+f.a,0,'YXZ')
  }else if(towing&&c.followRails){
   // Look along the clear strip between the railings as the hooks haul
   // the ships together. Drag or zoom to return to manual camera control.
   const span=Math.min(f.length,duel.length)
   const range=dist(f,duel),gap=Math.max(0,range-(f.beam+duel.beam)*.5)
   const center=point(f,g.side*f.beam*.5,0),other=point(duel,-g.side*duel.beam*.5,0)
   const focus=clamp((g.t-g.grappleAt-1.92)*.6)
   const height=(f.deck+duel.deck+f.view.position.y+duel.view.position.y)*.5
   const back=(span*(.93-.52*focus)+gap*.44)/Math.min(1,camera.aspect*1.05)
   at.set((center.x+other.x)*.5,height+1,(center.z+other.z)*.5)
   offset.set(0,span*(.57-.38*focus)+gap*.38,back).applyAxisAngle(upAxis,f.a)
   camera.position.copy(at).add(offset);camera.lookAt(at)
  }else{
   at.set(f.x,f.view.position.y+f.deck+f.length*(c.title?.187:.065),f.z)
   // A tall phone viewport can otherwise put the helm past the far clip plane.
   const range=Math.min(1120,f.length*c.zoom/Math.min(1,camera.aspect*.84))
   offset.set(0,0,range).applyEuler(new T.Euler(-c.pitch,c.yaw+f.a,0,'YXZ'))
   camera.position.copy(at).add(offset);camera.lookAt(at)
   if(c.title){
    const phone=camera.aspect<.85
    camera.setViewOffset(innerWidth,innerHeight,innerWidth*(phone?-.012:-.18),phone?innerHeight*.224:0,innerWidth,innerHeight)
   }
   else if(camera.view?.enabled)camera.clearViewOffset()
  }
  if(hero&&camera.view?.enabled)camera.clearViewOffset()
  if(!g.view?.shake&&g.view)c.shake=0
  if(c.shake>.001){camera.position.y+=Math.sin(t*83)*c.shake;c.shake*=Math.exp(-dt*6)}
  // Bridge the dismount to the regular follow view, with immediate
  // priority for first person, weapons and reduced motion.
  if(hero&&(ceremony||climb||hero.swing||hero.swimming?.climbing)&&!c.first&&g.view?.bob!==false){
   shotOrigin.copy(camera.position);shotAngle.copy(camera.quaternion)
   lastVault=t;lastVaultActor=hero
  }else if(hero&&hero===lastVaultActor&&t-lastVault<.32&&!c.first&&!hero.aiming&&!hero.mount&&!hero.attack&&
    !hero.launch&&!hero.swimming&&camera.position.distanceToSquared(shotOrigin)<88){
   const weight=1-T.MathUtils.smoothstep(t-lastVault,0,.32)
   camera.position.lerp(shotOrigin,weight)
   camera.quaternion.slerp(shotAngle,weight)
  }else lastVaultActor=null
  for(const p of towns)frameIsland(models.get('p'+p.id).node,p,camera,renderer.domElement?.height)
  sea.update(camera,t,g.weather,g.day,near,!hero&&f.role==='citadel'?f:null,f,g.view?.flash!==false)
  salvage(camera,free?{x:free.x,z:free.z,deck:free.y||0}:focus,g)
  smallArms(g,dt,camera,hero)
  tracers(dt)
  let balls=g.balls||[]
  shells.count=Math.min(500,balls.length)
  const tr=new T.Matrix4()
  for(let i=0;i<shells.count;i++){let b=balls[i];renderShot(shells,i,tr,b,t)}
  shells.visible=!!shells.count
  if(shells.visible){
   shells.instanceMatrix.clearUpdateRanges()
   shells.instanceMatrix.addUpdateRange(0,shells.count*16)
   shells.instanceMatrix.needsUpdate=true
  }
  drawSight(scene,g,hero,c)
  if(optic&&crew.has(hero))crew.get(hero).visible=false
  firstPersonWeapon(camera,scene,c.first&&!ceremony&&!optic&&!climb&&!step&&!hero?.mount&&(!boat||hero.musket)?hero:null,t)
  fx.update(dt,t,near,camera)
  if(finishBattle){finishBattle();finishBattle=null}
  drawFleet(renderer,scene,camera,visible,horizon,t,g.wind)
  stream.advance(visible.length>24?.8:1.25)
 }
 function project(obj,height){
  let v=new V(obj.x,height,obj.z).project(camera)
  return v.z>=1||v.z<0?null:{x:(v.x+1)*innerWidth*.5,y:(1-v.y)*innerHeight*.5}
 }
 // Use the rendered deck transform, including pitch, roll and heel.
 function locate(u){
  const p=swimmer(u)&&crew.has(u)?crew.get(u).position.clone():new V(u.x,u.y,u.z)
  p.y+=2.24
  if(!afloat(u))u.host.view.localToWorld(p)
  const d=p.distanceTo(camera.position)
  p.project(camera)
  const sign=p.z>1?-1:1
  let x=p.x*innerWidth*.5*sign,y=-p.y*innerHeight*.5*sign
  if(sign<0&&Math.abs(x)+Math.abs(y)<.05)y=1
  const edge=sign<0||Math.abs(x)>.46*innerWidth||Math.abs(y)>.32*innerHeight
  const angle=Math.atan2(y,x)
  if(edge){
   const k=Math.max(Math.abs(x)/(.45*innerWidth),Math.abs(y)/(.29*innerHeight))||1
   x/=k;y/=k
  }
  return {x:x+innerWidth*.5,y:y+innerHeight*.5,d,edge,angle}
 }
 // Each camera owns a different set of Three objects. Activate this
 // viewport's models before sampling muzzles, cover, ladders and crew.
 function activate(){
  if(!g.captains)return
  for(const [id,e] of models){
   if(e.obj.view!==e.node)Object.defineProperty(e.obj,'view',{value:e.node,writable:true,configurable:true})
   if(e.node.userData.gunners)Object.defineProperty(e.obj,'gunWatch',{value:e.node.userData.gunners,configurable:true})
  }
 }
 let interior
 function islandAt(x,y){
  const ray=new T.Raycaster()
  ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera)
  let best=null,range=Infinity
  for(const p of g.ports){
   const model=models.get('p'+p.id)
   if(!model||!ray.ray.intersectsSphere(new T.Sphere(new V(p.x,0,p.z),p.r*1.4)))continue
   const hit=ray.intersectObject(model.node,true).find(h=>h.object.visible&&h.point.y>=-.3)
   if(hit&&hit.distance<range){best=p;range=hit.distance}
  }
  if(best)for(const s of g.ships){
   const model=models.get(s.id)
   if(!model||!ray.ray.intersectsSphere(new T.Sphere(new V(s.x,s.deck,s.z),s.length)))continue
   if(ray.intersectObject(model.node,true).some(h=>h.distance<range&&h.object.visible))return null
  }
  return best
 }
 return {draw,activate,size,rescale,project,locate,height,islandAt,dispose:()=>{horizon.watch.dispose();renderer.dispose();renderer.forceContextLoss()},tavern:time=>(interior??=taproom(renderer))(time),fall:(u,source)=>{if(!afloat(u))fallen.fall(u,g.t,source,u.actor||crew.get(u))},
  aim:()=>({x:camera.position.x,y:camera.position.y,z:camera.position.z,dir:camera.getWorldDirection(new V())}),
  muzzleOf:a=>crew.get(a)?sailors.muzzle?.(crew.get(a),new V())??null:null,
  burst:(type,p,d,k)=>fx.burst(type,new V(p.x,p.y,p.z),new V(d.x,d.y,d.z),k,d)}
}

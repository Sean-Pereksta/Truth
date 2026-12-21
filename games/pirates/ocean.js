import * as T from '../stonefall/three.module.js'
import {fallenCrew} from './fallen.js'
import {rigging} from './rigging.js'
import {renderReserve} from './reserve.js'
import {createSea} from './sea.js'
import {makeIsland} from './islands.js'
import {makeShip,updateShip,ensignColor,deckObstacles,hullHalf} from './ship.js'
import {createMusketFX} from './musketfx.js'
import * as sailors from './crew.js'
import {swingSample} from './traversal.js'
import {salvageView} from './flotsam.js'
import {createFX} from './fx.js'
import {flagship,dist,point,clamp} from './voyage.js'
const V=T.Vector3
const {makePirate,pose,deckCrew}=sailors
// Sample in the actual rolling deck frame, not a fixed world-space height.
function clipCamera(hero,start,end){
 const s=hero.host
 if(!s.deck||hero.climb||hero.swing||hero.stair)return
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
function remove(group){
 group.removeFromParent()
 group.traverse(m=>{
  if(m.isSkinnedMesh){m.skeleton.dispose();return}
  if(!m.isMesh)return
  if(m.isInstancedMesh)m.dispose()
  if(!m.geometry.userData.shared)m.geometry.dispose()
  if(!m.material.userData.shared){m.material.alphaMap?.dispose();if(m===group.userData.plate)m.material.map?.dispose();m.material.dispose()}
 })
}
export function world(canvas,g){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 const camera=new T.PerspectiveCamera(56,innerWidth/innerHeight,.06,2500)
 const scene=new T.Scene(),sea=createSea(scene,renderer,g.ports),fx=createFX(scene)
 const salvage=salvageView(scene,sea),smallArms=createMusketFX(scene)
 const ropes=rigging(scene),fallen=fallenCrew()
 const models=new Map(),crew=new Map()
 const shells=new T.InstancedMesh(new T.SphereGeometry(.24,7,5),new T.MeshBasicMaterial({color:0x2a1811}),500)
 shells.frustumCulled=false;scene.add(shells)
 const lantern=new T.PointLight(0xffb656,0,13);scene.add(lantern)
 const offset=new V(),at=new V(),upAxis=new V(0,1,0)
 function size(q=1){
  renderer.shadowMap.enabled=q>=.95&&innerWidth>850
  renderer.shadowMap.type=T.PCFSoftShadowMap
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.45)*q)
  renderer.setSize(innerWidth,innerHeight,false)
 }
 size()
 function model(o,id,key,create){
  let entry=models.get(id)
  if(entry&&(entry.key!==key||entry.obj!==o)){remove(entry.node);entry=null}
  if(!entry){
   entry={node:create(),key,obj:o}
   if(key.startsWith('2,')||key.startsWith('1,'))entry.node.traverse(m=>{if(m.isMesh&&!m.material.transparent){m.castShadow=true;m.receiveShadow=true}})
   scene.add(entry.node);models.set(id,entry)
   Object.defineProperty(o,'view',{value:entry.node,writable:true,configurable:true})
  }
  entry.used=true
  return entry.node
 }
 function draw(dt,c,actors,duel){
  let f=flagship(g),t=g.t,near=[]
  for(let v of models.values())v.used=false
  for(let p of g.ports){
   let d=dist(p,f)
   if(d>1180)continue
   let level=+(d<365)
   const job=level&&p.yard?.[0],stage=job?job.kind+'-'+Math.ceil(6*(1-job.left/job.duration)):''
   model(p,'p'+p.id,[level,p.level,p.color,p.fort>0,stage].join(),()=>makeIsland(p,level)).position.set(p.x,0,p.z)
  }
  for(let s of [f,...g.ships.filter(s=>s!==f)]){
   let d=dist(s,f)
   if(d>940)continue
   let level=s===f||duel===s?2:d<190&&near.length<15?1:0
   const ensign=ensignColor(s,f)
   let m=model(s,s.id,[level,s.faction,s.color,ensign,s.name].join(),()=>makeShip(s,level,ensign))
   let p=point(s,0,-s.length*.32),r=point(s,0,s.length*.32),h=sea.height(p.x,p.z,t,g.weather),b=sea.height(r.x,r.z,t,g.weather)
   let sink=s.sinking
   m.position.set(s.x,(h+b)*.45-s.flood*s.deck*.48-sink*sink*.23,s.z)
   m.rotation.set(Math.atan2(h-b,s.length*.64)+sink*.039,s.a,
    Math.sin(t*1.15+s.id)*(.026+.065*g.weather)-clamp(s.list||0,-.21,.21)-.23*s.flood-sink*.09,'YXZ')
   updateShip(m,s,t,g.wind)
   s.workers=level?deckCrew(m,s,t,dt,level):0
   const watch=m.getObjectByName('Deck watch')
   if(watch)watch.visible=!s.split
   if(level===2)renderReserve(m,s)
   if(d<320)near.push(s)
  }
  for(let [id,e] of models)if(!e.used){remove(e.node);models.delete(id)}
  for(let m of crew.values())m.visible=false
  fallen.draw(t,f,duel||actors.find(a=>a.hero&&a.host.r)?.host)
  ropes.begin()
  for(let a of actors){
   let m=crew.get(a)
   if(!m){m=makePirate(a.color,a.hero,a.variant||0,false,!!a.specialist,Math.max(a.tier||1,a.grade||1));crew.set(a,m)}
   if(m.parent!==a.host.view)a.host.view.add(m)
   const sw=a.swing||(a.flight>0&&a.flight<1?a.lane:null)
   const pos=sw?swingSample(a.host,sw.target,sw.from,sw.to,a.flight||sw.p,sw.style):a
   m.visible=!a.hero||!c.first
   m.position.set(pos.x,pos.y,pos.z);m.rotation.y=a.a
   pose(m,t,a.move,sw?'swing':a.action,sw?a.flight||sw.p:a.phase,a.pitch||0,sw?.style||0)
   if(sw)ropes.swing(a.host,m,sw.from.z)
  }
  for(let [a,m] of crew)if(!actors.includes(a)){m.removeFromParent();m.traverse(v=>v.skeleton?.dispose());crew.delete(a)}
  ropes.tow(g,f,duel,actors,crew)
  const hero=actors.find(a=>a.hero)
  lantern.intensity=0
  const focused=hero?.musket&&hero.aiming&&!(hero.reload>0)
  // Keep the sight on the same ray while the shoulder camera settles.
  const zoom=focused?27:56
  if(camera.fov!==zoom){
   camera.fov+=(zoom-camera.fov)*(1-Math.exp(-dt*16))
   if(Math.abs(zoom-camera.fov)<.05)camera.fov=zoom
   camera.updateProjectionMatrix()
  }
  if(hero){
   at.copy(crew.get(hero).position);at.y+=c.first?1.62:1.44;hero.host.view.localToWorld(at)
   let inside=!hero.swing&&hero.host.deck>hero.y+1
   if(inside||g.day<.24||g.day>.76){lantern.position.copy(at);lantern.intensity=18}
   let range=c.first||hero.onSteps||hero.stair?0:inside?1.3:clamp(c.walkRange,2,7)
   if(!range)crew.get(hero).visible=false
   if(hero.musket)range=focused?.93:3
   offset.set(focused?.43:hero.musket?.65:0,hero.musket?.16:0,range).applyEuler(new T.Euler(-c.pitch,c.yaw,0,'YXZ'))
   camera.position.copy(at).add(offset)
   if(range>0)clipCamera(hero,at,camera.position)
   if(range>0&&camera.position.distanceToSquared(at)<.72)crew.get(hero).visible=false
   camera.rotation.set(-c.pitch,c.yaw,0,'YXZ')
  }else if(duel&&c.followRails){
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
   offset.set(0,0,f.length*c.zoom/Math.min(1,camera.aspect*.84)).applyEuler(new T.Euler(-c.pitch,c.yaw+f.a,0,'YXZ'))
   camera.position.copy(at).add(offset);camera.lookAt(at)
   if(c.title)camera.setViewOffset(innerWidth,innerHeight,innerWidth*-.175,0,innerWidth,innerHeight)
   else if(camera.view?.enabled)camera.clearViewOffset()
  }
  if(hero&&camera.view?.enabled)camera.clearViewOffset()
  if(c.shake>.001){camera.position.y+=Math.sin(t*83)*c.shake;c.shake*=Math.exp(-dt*6)}
  sea.update(camera,t,g.weather,g.day,near)
  salvage(camera,f,g)
  fx.update(dt,t,near)
  smallArms(g,dt)
  let balls=g.balls||[]
  shells.count=Math.min(500,balls.length)
  const tr=new T.Matrix4()
  for(let i=0;i<shells.count;i++){let b=balls[i];shells.setMatrixAt(i,tr.makeTranslation(b.x,b.y,b.z))}
  shells.instanceMatrix.needsUpdate=true
  renderer.render(scene,camera)
 }
 function project(obj,height){
  let v=new V(obj.x,height,obj.z).project(camera)
  return v.z>=1||v.z<0?null:{x:(v.x+1)*innerWidth*.5,y:(1-v.y)*innerHeight*.5}
 }
 // Use the rendered deck transform, including pitch, roll and heel.
 function locate(u){
  const p=u.host.view.localToWorld(new V(u.x,u.y+2.24,u.z))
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
 return {draw,size,project,locate,fall:u=>fallen.fall(u,g.t),
  aim:()=>({x:camera.position.x,y:camera.position.y,z:camera.position.z,dir:camera.getWorldDirection(new V())}),
  muzzleOf:a=>crew.get(a)?sailors.muzzle?.(crew.get(a),new V())??null:null,
  burst:(type,p,d,k)=>fx.burst(type,new V(p.x,p.y,p.z),new V(d.x,d.y,d.z),k)}
}

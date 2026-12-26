import {height as seaHeight} from './swell.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Vector3,Float32BufferAttribute,BufferGeometry,Mesh} from '../stonefall/three.module.js'
import {classes,spawn,wrap,point} from './voyage.js'
import {deckGuns,patterns,mendParts,refitGuns,partsCost,assigned,fitGatling,gatlingPrice,fitIncendiary,incendiaryPrice,loadedAmmo} from './mounts.js'
import {createOrdnance,gunLine,closestMount} from './ordnance.js'
import {renderOrdnance,gunCamera,drawSight} from './gunview.js'
import {updateShip} from './ship.js'
import {gunsOnSide,gunManned} from './stations.js'
import {freePoint} from './traversal.js'
import {deckCrew,watchTargets,dropWatch} from './crew.js'
import {batteryReadiness,fire,shots,flightTime,mountPath} from './battle.js'
import {upgradeVoyage} from './empire.js'
import {firearms} from './firearms.js'
import {evacuate,count} from './shore-war.js'
import {feedback} from './impact.js'

const noop=()=>{}
function encounter(kind=10){
 const g={ships:[],ports:[],ammo:0,serial:0,t:1,war:[3],wood:20},c={}
 const s=spawn(g,kind,0,0),b=spawn(g,kind,94,0,3)
 g.flag=s.id
 const v=deckGuns(s).find(v=>v.defence||v.type==='siege')
 const h={host:s,hero:true,hp:100,musket:true,y:s.deck,
  ...freePoint(s,0,v.x-Math.sign(v.x)*.95,v.z+(v.type==='siege'?3.46:0))}
 const ord=createOrdnance(g,c,noop,noop)
 return {g,c,s,b,h,v,ord}
}

test('Deck fittings provide a controlled manual station on every hull',()=>{
 const found=new Set()
 for(const i of classes.keys()){
  const {g,s,h,v,ord}=encounter(i)
  assert.ok(deckGuns(s).length>=1)
  for(const gun of deckGuns(s))found.add(gun.type)
  assert.equal(closestMount(h)?.id,v.id,classes[i].name)
  assert.ok(ord.key(h,'f'));assert.equal(h.mount,v)
  assert.equal(assigned(s,v,g.t),false)
  ord.look(h,537,-140)
  assert.ok(Math.abs(wrap(v.yaw-v.base))<=patterns[v.type].arc+.0001)
  assert.ok(v.elevation>0)
  ord.key(h,'escape')
  assert.equal(h.mount,null)
  assert.ok(h.musket)
  assert.equal(assigned(s,v,g.t),true)
 }
 assert.deepEqual([...found].sort(),Object.keys(patterns).filter(k=>!patterns[k].drum).sort())
})

test('The visible cannon pivots with the deck, fires a spread, reloads and loses a wounded operator',()=>{
 const {g,c,s,h,v,ord}=encounter()
 const root=new Group()
 root.rotation.set(.03,.43,.14)
 root.position.set(7,.38,10)
 root.updateMatrixWorld()
 Object.defineProperty(s,'view',{value:root})
 renderOrdnance(root,s,g.t,2)
 ord.key(h,'f')
 ord.key(h,'aim')
 ord.update(h,.02)
 const camera=new PerspectiveCamera()
 gunCamera(camera,h,c)
 assert.equal(camera.fov,30)
 const {muzzle,dir}=gunLine(s,v)
 assert.ok(camera.getWorldDirection(new Vector3()).dot(dir)>.99)
 ord.key(h,'2')
 ord.key(h,' ')
 assert.equal(g.balls.length,13)
 assert.ok(g.balls.every(b=>b.ammo===9&&b.manual&&b.top&&muzzle.distanceTo(b)<1e-6))
 assert.ok(g.balls.some(b=>b.vx!==g.balls[0].vx))
 assert.ok(v.empty)
 ord.key(h,' ');assert.equal(g.balls.length,13)
 ord.key(h,'r');assert.ok(v.ready>g.t)
 g.t+=.85
 renderOrdnance(root,s,g.t,2)
 assert.equal(root.getObjectByName('Upper battery').children[2].count,1)
 ord.key(h,' ');assert.equal(g.balls.length,13)
 g.t=v.ready
 ord.key(h,' ');assert.equal(g.balls.length,26)
 assert.equal(JSON.parse(JSON.stringify(s)).topGuns[0].manual,undefined)
 h.hp-=10
 ord.update(h,.016)
 assert.equal(h.mount,null)
})

test('Broadside arcs stay on Apprentice and manual deck sights work at every difficulty without rolling dispersion',t=>{
 const {s,h,g,ord,c}=encounter()
 const scene=new Group()
 s.speed=6;s.a=.72
 drawSight(scene,g,null,c)
 assert.equal(scene.children.length,0)
 g.difficulty=0
 drawSight(scene,g,null,c)
 // Three.js generates random UUIDs when creating geometry. Once built,
 // updating the guide should never roll a shot's dispersion.
 const rng=t.mock.method(Math,'random',()=>.5)
 drawSight(scene,g,null,c)
 const guides=scene.getObjectByName('Gunnery guides')
 const [port,starboard,deck]=guides.children
 assert.ok(port.visible&&starboard.visible&&!deck.visible)
 assert.equal(rng.mock.callCount(),0)
 fire(g,s,1,null,noop,'single')
 const broad=g.balls[0],start=new Vector3().fromBufferAttribute(starboard.geometry.attributes.position,0)
 assert.ok(start.distanceTo(broad)<.0001)
 g.assist=false
 drawSight(scene,g,null,c)
 assert.equal(guides.visible,false)
 g.assist=true
 ord.key(h,'f')
 drawSight(scene,g,h,c)
 assert.ok(guides.visible&&deck.visible&&!port.visible&&!starboard.visible)
 ord.key(h,' ')
 const lead=g.balls[1],points=deck.geometry.attributes.position
 assert.ok(deck.isPoints&&deck.geometry.drawRange.count>=5)
 for(let i=0;i<deck.geometry.drawRange.count;i++){
  const sample=new Vector3().fromBufferAttribute(points,i)
  const t=(sample.x-lead.x)/lead.vx
  assert.ok(Math.abs(sample.y-(lead.y+lead.vy*t-.5*lead.gravity*t*t))<.0001)
  assert.ok(Math.abs(sample.z-(lead.z+lead.vz*t))<.0001)
 }
 for(const difficulty of [1,2]){
  g.difficulty=difficulty
  drawSight(scene,g,h,c)
  assert.ok(guides.visible&&deck.visible&&!port.visible&&!starboard.visible)
 }
 g.assist=false;drawSight(scene,g,h,c)
 assert.equal(guides.visible,false)
 g.assist=true;ord.key(h,'f');drawSight(scene,g,null,c)
 assert.equal(guides.visible,false)
})

test('Batched gun geometry recoils independently and restores a damaged carriage in place',()=>{
 const {s,g}=encounter()
 fire(g,s,1,null,noop,'single')
 const fired=g.balls[0].gun
 const root=new Group(),attr=new Float32BufferAttribute([5,2,1,5,2,2],3)
 const bank=new Mesh(new BufferGeometry().setAttribute('position',attr))
 const segments=[{id:fired,first:0,end:1,x:5,y:1},{id:'other',first:1,end:2,x:5,y:1}]
 Object.assign(root.userData,{damage:'',detail:2,masts:[],sails:[],flag:new Mesh(new BufferGeometry().setAttribute('position',attr.clone())),
  sternFlag:new Mesh(new BufferGeometry().setAttribute('position',attr.clone())),guns:[{side:1,bank,segments}]})
 updateShip(root,s,g.t,0)
 assert.ok(attr.getX(0)<5)
 assert.equal(attr.getX(1),5)
 const gun=s.batteries[fired]
 gun.damage=1
 updateShip(root,s,gun.ready,0)
 assert.ok(attr.getY(0)<2)
 gun.damage=0
 updateShip(root,s,gun.ready+1,0)
 assert.deepEqual([...attr.array],[5,2,1,5,2,2])
})

test('The same manual grapeshot physically hits boarders or friendly crew in its path',t=>{
 t.mock.method(Math,'random',()=>.5)
 for(const foe of [true,false]){
  const {s,b,h,v,ord,g}=encounter()
  ord.key(h,'f')
  const victim={hp:85,host:s,origin:foe?b:s,foe,a:0,
   x:v.x-4.8*Math.sin(v.yaw),z:v.z-4.8*Math.cos(v.yaw),y:s.deck}
  const fight={units:[victim],hero:h,allies:1,foes:1,opponent:b,flag:s,host:s}
  const arms=firearms(g,{}, {},noop,noop,noop)
  arms.prepare(h,fight)
  assert.equal(g.safeCannon(gunLine(s,v).muzzle,new Vector3(victim.x,s.deck+1,victim.z),s),foe)
  const old=victim.origin.crew
  ord.key(h,' ')
  assert.equal(victim.hp,85)
  shots(g,.15)
  assert.equal(victim.hp,0)
  assert.equal(victim.origin.crew,old-1)
  assert.equal(h.hp,100)
 }
})

test('A live swivel operator is targetable, and a replacement returns after relief',()=>{
 const {s,v,g}=encounter(),root=new Group()
 renderOrdnance(root,s,g.t,2)
 deckCrew(root,s,g.t,.02,2)
 const operator=watchTargets(s).find(u=>u.mount===v)
 assert.ok(operator)
 assert.ok(dropWatch(s,operator))
 assert.ok(!assigned(s,v,g.t+17))
 assert.ok(assigned(s,v,g.t+19))
})

test('A ranging shot spends only one reload, then a moving battery fires bow to stern',()=>{
 const {g,s,ord}=encounter()
 const count=gunsOnSide(s,1).length
 ord.key(null,'e');g.t+=.1;ord.key(null,'e',false)
 assert.equal(g.balls.length,1)
 assert.equal(batteryReadiness(g,s,1).ready,count-1)
 assert.equal(batteryReadiness(g,s,-1).ready,count)
 g.balls=[]
 ord.key(null,'j')
 ord.key(null,'e');g.t+=.4;ord.key(null,'e',false)
 assert.equal(g.balls.length,1)
 assert.equal(s.roll.length,count-2)
 assert.equal(batteryReadiness(g,s,1).ready,0)
 s.x+=8;g.t+=4
 shots(g,.001)
 assert.equal(g.balls.length,count-1)
 assert.ok(g.balls[1].x>g.balls[0].x+6)
 for(let i=1;i<g.balls.length;i++)assert.ok(g.balls[i].z>=g.balls[i-1].z-.01)
 assert.ok(!s.roll)
 g.t+=8
 assert.equal(batteryReadiness(g,s,1).ready,count)
})

test('A friendly hull crossing the gun line can take the full shot',()=>{
 const {g,s,b}=encounter()
 const ally=spawn(g,10,47,0)
 assert.equal(fire(g,s,1,b),'')
 shots(g,2)
 assert.ok(ally.hp<ally.max)
 assert.equal(b.hp,b.max)
})

test('Gunners hold for an obstructed lane and a hold-fire order, then turn, fire and reload',()=>{
 const {g,s,b,ord}=encounter()
 g.t=10;g.engaged=true
 const ally=spawn(g,10,47,0)
 s.deckOrder='Nearest';ally.deckOrder=b.deckOrder='Hold'
 const tick=()=>{for(let i=0;i<8;i++){g.t+=.25;ord.update(null,.25,null)}}
 tick()
 assert.ok(!g.balls?.length)
 ally.z=110;s.deckOrder='Hold'
 tick()
 assert.ok(!g.balls?.length)
 s.deckOrder='Nearest'
 tick()
 assert.ok(g.balls.some(b=>b.top&&!b.manual&&b.source===s.id))
 const fired=s.topGuns.filter(v=>v.ready>g.t)
 assert.ok(fired.length>0)
 assert.ok(fired.every(v=>v.x>0&&v.loading>0))
})

test('Stern hits damage steering and a direct port hit disables a single gun across save and repair',t=>{
 t.mock.method(Math,'random',()=>.86)
 const {g,s}=encounter()
 const strike=(x,y,z,vx,vz,ammo=0)=>{
  g.balls=[{...point(s,x,z),y,vx,vz,vy:0,source:-1,faction:3,gravity:0,power:1,ammo,life:1}]
  shots(g,.02)
 }
 const gun=gunsOnSide(s,1)[0]
 strike(gun.portX+.45,gun.portY,gun.z,-50,0,7)
 assert.equal(gunManned(s,gun),false)
 assert.equal(gunManned(s,gunsOnSide(s,1)[1]),true)
 const before=s.max-s.hp
 const hp=s.hp
 strike(0,gun.portY,s.length*.5+.42,0,-50)
 assert.ok(hp-s.hp>before*1.5)
 assert.ok(s.parts.rudder>0)
 const restored=JSON.parse(JSON.stringify(s))
 assert.equal(gunManned(restored,gun),false)
 assert.ok(partsCost(restored)>0)
 restored.order='Repair'
 mendParts(g,restored,7)
 assert.equal(g.wood,19)
 refitGuns(restored)
 assert.equal(partsCost(restored),0)
 restored.order='Battle'
 assert.ok(gunManned(restored,gun))
})

function rotaryStation(){
 const station=encounter()
 const {s,v,g}=station
 g.ports=[{id:0,x:600,z:600,r:40,faction:0}]
 g.dock=0;g.gold=gatlingPrice
 assert.match(fitGatling(g,s,Math.sign(v.x)),/rigged/)
 return station
}
test('Gatling installation uses one real station, charges once and keeps the other rail intact',()=>{
 const {s,g,v}=rotaryStation(),side=Math.sign(v.x)
 assert.equal(g.gold,0)
 g.gold=gatlingPrice*2
 assert.match(fitGatling(g,s,side),/No free/)
 assert.equal(g.gold,2*gatlingPrice)
 g.dock=null
 assert.match(fitGatling(g,s,-side),/friendly yard/)
 g.dock=0
 assert.match(fitGatling(g,s,-side),/rigged/)
 assert.equal(g.gold,gatlingPrice)
 const restored=JSON.parse(JSON.stringify(s)),root=new Group()
 assert.equal(deckGuns(restored).filter(v=>v.type==='gatling').length,2)
 renderOrdnance(root,restored,1,2)
 const rotor=root.getObjectByName('Six rotating barrels')
 assert.ok(rotor&&rotor.geometry.attributes.position.array.every(Number.isFinite))
})
test('Gatling shot keys, the sight and the live drum respect the paid feed on this rail only',()=>{
 const {g,h,v,ord,s}=rotaryStation(),side=Math.sign(v.x)
 const shot=()=>{
  const {muzzle,dir}=gunLine(s,v)
  return mountPath(s,v,muzzle,dir)
 }
 ord.key(h,'f')
 for(const [key,ammo] of [['1',0],['l',2],['l',0],['3',0]]){
  ord.key(h,key)
  assert.equal(shot().ammo,ammo)
 }
 v.load=2 // A stale selection cannot bypass the upgrade.
 assert.equal(shot().ammo,0)
 ord.key(h,' ');ord.key(h,' ',false)
 assert.equal(g.balls.at(-1).ammo,0)
 ord.key(h,'f')
 assert.equal(incendiaryPrice,60000)
 g.gold=incendiaryPrice-1
 assert.match(fitIncendiary(g,s,side),/Need/)
 assert.equal(g.gold,incendiaryPrice-1)
 g.gold=incendiaryPrice*2+gatlingPrice
 assert.match(fitIncendiary(g,s,-side),/Rig a Gatling/)
 g.dock=null
 assert.match(fitIncendiary(g,s,side),/friendly yard/)
 g.dock=0
 assert.match(fitGatling(g,s,-side),/rigged/)
 assert.match(fitIncendiary(g,s,side),/feed fitted/)
 assert.equal(shot().ammo,0)
 assert.match(fitIncendiary(g,s,side),/already fitted/)
 assert.equal(g.gold,incendiaryPrice)
 const other=s.topGuns.find(u=>u!==v&&u.type==='gatling')
 other.load=2
 assert.equal(loadedAmmo(other),0)
 g.t+=1
 ord.key(h,'f');ord.key(h,'3')
 assert.match(ord.hud(h),/Incendiary/)
 assert.equal(shot().ammo,3)
 ord.key(h,' ');ord.key(h,' ',false)
 assert.equal(g.balls.at(-1).ammo,3)
 ord.key(h,'l')
 assert.match(ord.hud(h),/Solid/)
})
test('Saved Gatlings keep paid feeds, migrate old scatter and retire free heated rounds',()=>{
 for(const [paid,load,ammo] of [[false,1,0],[false,2,2],[true,2,3]]){
  const {g,s,v}=rotaryStation()
  g.worldVersion=2
  if(paid){g.gold=incendiaryPrice;fitIncendiary(g,s,Math.sign(v.x))}
  else delete v.incendiary
  v.load=load;v.rounds=16
  g.balls=[{source:s.id,gun:v.id,crewDamage:62,power:paid?.01:.34,ammo:3}]
  const saved=upgradeVoyage(upgradeVoyage(JSON.parse(JSON.stringify(g))))
  const gun=saved.ships[0].topGuns.find(u=>u.id===v.id)
  assert.equal(loadedAmmo(gun),ammo)
  assert.equal(gun.rounds,16)
  assert.equal(gun.incendiary,paid)
  assert.equal(saved.balls[0].ammo,paid?3:0)
  assert.equal(saved.balls[0].power,patterns.gatling.power)
 }
})
test('Holding fire cranks the barrels, stops on release or injury, and never bypasses a drum reload',()=>{
 const {g,h,v,ord,s}=rotaryStation(),root=new Group()
 const tick=n=>{for(let i=0;i<n;i++){g.t+=.02;ord.update(h,.02)}}
 assert.ok(ord.key(h,'f'));assert.equal(h.mount,v)
 ord.key(h,' ');tick(32);ord.key(h,' ',false)
 const fired=g.balls.length
 assert.ok(fired>=5&&fired<=7)
 tick(40);assert.equal(g.balls.length,fired)
 renderOrdnance(root,s,g.t,2)
 assert.ok(root.getObjectByName('Six rotating barrels').rotation.z>0)
 ord.key(h,' ');tick(340)
 assert.equal(g.balls.length,48);assert.equal(v.rounds,0)
 ord.key(h,'r');tick(240)
 assert.equal(g.balls.length,48)
 tick(104);assert.ok(g.balls.length>48)
 h.hp--;tick(1)
 assert.equal(h.mount,null)
 const stopped=g.balls.length
 tick(20);assert.equal(g.balls.length,stopped)
})
test('Gatling rounds strike sailors or hulls along the aimed line',t=>{
 t.mock.method(Math,'random',()=>.5)
 for(const crew of [true,false]){
  const {s,b,h,v,ord,g}=rotaryStation()
  b.x=-49;b.z=v.z;b.a=s.a=0
  const victim={hp:85,host:b,origin:b,foe:true,a:0,x:0,z:0,y:b.deck}
  const fight={units:[victim],hero:h,allies:1,foes:1,opponent:b,flag:s,host:b}
  const arms=firearms(g,{}, {},noop,noop,noop)
  ord.key(h,'f');v.elevation=crew?0:-.093
  arms.prepare(h,fight)
  const old=b.hp
  const {muzzle,dir}=gunLine(s,v),predicted=mountPath(s,v,muzzle,dir)
  const stop=flightTime(g,predicted)
  if(crew)assert.ok(Math.abs(predicted.x+stop*predicted.vx-b.x)<1)
  assert.equal(victim.hp,85)
  assert.equal(b.hp,old)
  ord.key(h,' ');ord.key(h,' ',false);shots(g,.4)
  if(crew)assert.equal(victim.hp,0)
  else {assert.ok(b.hp<old);assert.equal(victim.hp,85)}
 }
})

test('A mounted Gatling needs three accurately aimed drums and two reloads to open a fresh hull',t=>{
 t.mock.method(Math,'random',()=>.5)
 const {s,b,h,v,ord,g}=rotaryStation(),hp=b.hp,start=g.t
 b.x=-49;b.z=v.z;b.a=s.a=0
 ord.key(h,'f');v.elevation=-.093
 for(let i=1;i<=144;i++){
  if(v.empty)ord.key(h,'r')
  g.t=Math.max(g.t,v.ready)
  ord.key(h,' ');ord.key(h,' ',false)
  shots(g,.4)
  if(i===48)assert.ok(hp-b.hp>3&&hp-b.hp<4)
  assert.equal(b.holes.length,i===144?1:0)
 }
 assert.ok(g.t-start>28)
 assert.equal(b.fire,0)
})

test('A trained Gatling shoots an evacuee out of a sinking ship’s boat without sinking the boat',t=>{
 t.mock.method(Math,'random',()=>.5)
 const {g,h,s,v,b,ord}=rotaryStation()
 b.sinking=1;evacuate(g,b)
 const boat=g.cuttings[0],before=count(boat.team)
 assert.ok(boat.rescue&&before>=2)
 Object.assign(boat,{x:v.x-36,z:v.z+1.425,a:0,y:0,lower:0})
 s.a=0
 ord.key(h,'f');ord.look(h,0,600)
 assert.ok(v.elevation<-1)
 v.elevation=Math.atan2(.96-s.deck-v.height,36)
 const {muzzle,dir}=gunLine(s,v),shot=mountPath(s,v,muzzle,dir)
 const time=flightTime(g,shot)
 assert.equal(count(boat.team),before)
 assert.ok(Math.abs(shot.x+time*shot.vx-boat.x)<1)
 ord.key(h,' ');ord.key(h,' ',false)
 const effects=[]
 shots(g,.32,k=>effects.push(k))
 assert.ok(effects.includes('blood'))
 assert.equal(count(boat.team),before-1)
 assert.equal(boat.hp,80)
 assert.equal(g.boatFalls[0].slot,1)
 assert.equal(feedback(g).marker.kind,'kill')
 assert.equal(g.balls.length,0)
})

test('A low Gatling shot hits a cutter and the gun accepts an immediate partial reload',t=>{
 t.mock.method(Math,'random',()=>.5)
 const {g,h,s,v,ord}=rotaryStation()
 const boat={x:v.x-36,z:v.z,a:0,hp:80,y:.7}
 g.cuttings=[boat];s.a=0
 ord.key(h,'f');v.elevation=Math.atan2(boat.y-s.deck-v.height,36)
 ord.key(h,' ');ord.key(h,' ',false);ord.key(h,'r')
 assert.equal(v.rounds,48);assert.equal(v.ready,g.t+patterns.gatling.reload)
 shots(g,.32)
 assert.ok(boat.hp<80&&boat.hp>79.8)
})

test('Every manual mount can turn past the stern in either direction and return to its heading',()=>{
 const kinds=new Set()
 for(const {s,h,ord} of [...Array.from(classes.keys(),i=>encounter(i)),rotaryStation()]){
  for(const v of deckGuns(s)){
   if(kinds.has(v.type))continue
   kinds.add(v.type)
   Object.assign(h,{x:v.x,z:v.z})
   assert.ok(ord.key(h,'f'),v.type)
   assert.equal(h.mount,v)
   const start=gunLine(s,v).dir,yaw=v.yaw
   for(const sign of [1,-1])for(let i=1;i<=32;i++){
    ord.look(h,sign*Math.PI/(16*.0047),0)
    assert.ok(Math.abs(wrap(v.yaw-yaw+sign*i*Math.PI/16))<1e-6,v.type)
    const dir=gunLine(s,v).dir
    if(i===16)assert.ok(dir.x*start.x+dir.z*start.z<0,v.type)
    if(i===32)assert.ok(dir.distanceTo(start)<1e-6,v.type)
   }
   ord.key(h,'f')
  }
 }
 assert.deepEqual([...kinds].sort(),Object.keys(patterns).sort())
})

test('Dotted sight stops at the near hull, then open water when the target moves, without firing',()=>{
 const {s,b,h,v,ord,g}=rotaryStation()
 b.x=-49;b.z=v.z;b.a=s.a=0
 ord.key(h,'f');v.elevation=-.093
 const {muzzle,dir}=gunLine(s,v),shot=mountPath(s,v,muzzle,dir)
 const save=JSON.stringify(g),before={...shot}
 const impact=flightTime(g,shot)
 assert.deepEqual(shot,before)
 assert.equal(JSON.stringify(g),save)
 assert.ok(muzzle.x+shot.vx*impact>b.x&&muzzle.x+shot.vx*impact<b.x+b.beam)
 b.x=600
 const water=flightTime(g,shot)
 assert.ok(water>impact)
 assert.ok(Math.abs(shot.y+(shot.vy-.5*shot.gravity*water)*water)<1e-5)
 g.weather=.29
 const eta=flightTime(g,shot)
 const wave=seaHeight(shot.x+shot.vx*eta,shot.z+shot.vz*eta,g.t+eta,g.weather)
 assert.ok(Math.abs(shot.y+(shot.vy-.5*shot.gravity*eta)*eta-wave)<1e-5)
 b.x=-49;g.balls=[shot]
 shots(g,.36)
 assert.equal(shot.life,0)
 assert.ok(Math.abs(muzzle.x+shot.vx*impact-shot.x)<2)
})

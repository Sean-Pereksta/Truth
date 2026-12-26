import {approach,seatAim,shipFrame,reportRail} from './boat-aim.js'
import {safeLane} from './fire-lane.js'
import {Vector3} from '../stonefall/three.module.js'
import {active,ammo,clamp,dist,enemy,flagship,wrap} from './voyage.js'
import {raidsOn} from './raid-boats.js'
import {batteryReadiness,fire,fireMount,mountPath,gunRange,siegeAim,siegeTarget,sideMode} from './battle.js'
import {assigned,operated,rackFor,loadedAmmo,deckGuns,gunLine,gunnerPost,mendParts,patterns} from './mounts.js'
export {gunLine} from './mounts.js'
import {freePoint} from './traversal.js'

const deg=Math.PI/180,up=new Vector3(0,1,0)
const fireOrders=['Defend','Crew','Sails','Guns','Nearest','Hold']
const atSea=(s,p)=>s.view?p.applyMatrix4(s.view.matrixWorld):
 p.applyAxisAngle(up,s.a).add(new Vector3(s.x,0,s.z))
const low=v=>v.type==='mortar'?.46:['gatling','light','heavy','repeater'].includes(v.type)?-1.12:-.29
const high=v=>v.type==='mortar'?1.34:.54

export function closestMount(h){
 if(!h||!h.host?.deck||h.level||h.stair||h.onSteps||h.climb||h.air||h.swing||h.swimming||h.host.sinking)return
 let best,d=2.22
 for(const v of deckGuns(h.host)){
  const range=v.type==='siege'?Math.hypot(Math.max(0,Math.abs(h.x-v.x)-v.width*.5),
   Math.max(0,Math.abs(h.z-v.z)-v.depth*.5)):dist(h,v)
  if(range<d){best=v;d=range}
 }
 return best
}
function reload(g,v,master=false){
 const spec=patterns[v.type]
 if(spec.drum){
  if(v.rounds===spec.drum)return
  v.rounds=spec.drum
 }else if(!v.empty)return
 v.empty=false
 v.loading=g.t
 v.ready=g.t+patterns[v.type].reload*(master?.76:1)*(1+.55*v.damage)
}
function loadName(v){
 if(v.type==='siege')return 'Siege ball'
 const n=loadedAmmo(v)
 if(v.type==='gatling')return n===3?'Incendiary':n===2?'Scatter':'Solid'
 return ammo[n]
}
function locateOperator(h,v){
 const {x,z}=gunnerPost(v)
 const p=freePoint(h.host,0,x,z)
 if(p){h.x=p.x;h.z=p.z}
 h.y=h.host.deck
 h.a=v.yaw
 h.move=0
}

function clearLane(g,s,target,start,end,close){
 if(g.safeCannon&&!g.safeCannon(start,end,s))return false
 if(close)return true
 const x=end.x-start.x,z=end.z-start.z,span=x*x+z*z
 for(const other of g.ships){
  if(other===s||other===target||!active(other)||enemy(g,s,other))continue
  const dx=other.x-start.x,dz=other.z-start.z
  const fraction=(dx*x+dz*z)/span
  if(fraction<=0||fraction>=1)continue
  const width=other.beam*.5+Math.abs(x*Math.cos(other.a)-z*Math.sin(other.a))/
   Math.sqrt(span)*(other.length-other.beam)*.5
  if((dx-fraction*x)**2+(dz-fraction*z)**2<(width+1)**2)return false
 }
 return true
}

const scanned=new WeakMap(),tracking=new WeakMap()
function layGun(s,v,pivot,p,frame,spec){
 const range=dist(pivot,p)
 if(range<.2)return
 const fall=mountPath(s,v,pivot,up).gravity
 const length=spec.length+.02,speed=spec.speed
 const dx=-Math.sin(s.a)*(s.speed||0),dz=-Math.cos(s.a)*(s.speed||0)
 const direction=new Vector3()
 let t=Math.max(.01,(pivot.distanceTo(p)-length)/speed)
 if(v.type==='mortar'){
  const disc=speed**4-fall*(fall*range*range+2*(p.y-pivot.y)*speed*speed)
  if(disc<0)return
  t=range/speed/Math.cos(Math.atan((speed*speed+Math.sqrt(disc))/(range*fall)))
 }
 // A moving gun adds the ship's velocity to a ball after it leaves the
 // barrel. Solve flight from the muzzle, then train in the rolled deck frame.
 for(let i=0;i<5;i++){
  direction.subVectors(p,pivot)
  direction.x-=dx*t;direction.z-=dz*t;direction.y+=.5*fall*t*t
  if(v.type==='mortar')break
  t=(direction.length()-length)/speed
  if(t<=0||t>6)return
 }
 direction.transformDirection(frame)
 return {t,yaw:Math.atan2(-direction.x,-direction.z),
  elevation:Math.atan2(direction.y,Math.hypot(direction.x,direction.z))}
}
function automatic(g,s,b,dt,fight,fx){
 if(s.soldierOrder==='hold'||s.deckOrder==='Hold'||!s.crew||s.sinking||g.t<s.disruptedUntil)return
 if(s.kind===20){
  const v=deckGuns(s)[0]
  if(!b||!operated(s,v,g.t)||s.deckOrder==='Defend')return
  if(v.empty)reload(g,v)
  const aim=siegeAim(s,b)
  if(!aim)return
  const turn=.55*dt
  v.yaw=wrap(v.yaw+clamp(wrap(aim.yaw-v.yaw),-turn,turn))
  v.elevation+=clamp(aim.elevation-v.elevation,-turn,turn)
  if(v.ready>g.t||Math.abs(wrap(v.yaw-aim.yaw))>.005||Math.abs(v.elevation-aim.elevation)>.005)return
  const {muzzle}=gunLine(s,v)
  if(!clearLane(g,s,b,muzzle,new Vector3(b.x,b.fort!=null?3.3:1.76,b.z),false))return
  fire(g,s,0,b,fx)
  return
 }
 const boarders=fight&&(fight.members||fight.units)?.filter(u=>u.host===s&&u.hp>0&&!u.level&&u.foe===!s.faction&&!(u.flight>0&&u.flight<1))
 const launches=approach(g,s)
 if(!b&&!boarders?.length&&!launches)return
 const frame=launches?.inverse||shipFrame(s)
 const experts=(s.squads?.musketeers||[]).filter(k=>['pirate','heavy','grenadier'].includes(k)).length+
  (s.soldierOrder==='guns'?Math.ceil((s.musketeers||0)/2):0)
 const list=deckGuns(s)
 for(let i=0;i<list.length;i++){
  const v=list[i],spec=patterns[v.type],master=i<experts
  if(!operated(s,v,g.t))continue
  if(v.empty)reload(g,v,master)
  if(v.empty||g.t<v.ready)continue
  // Anti-boarding swivels wait for soldiers rather than wasting their
  // ready shot on the hull of an approaching ship.
  const close=v.defence||(s.deckOrder||(s.id===g.flag?'Defend':'Nearest'))==='Defend'
  let p,ammunition,target
  const {pivot}=gunLine(s,v)
  const repel=s.soldierOrder==='boats'||s.defense==='repel'
  const last=tracking.get(v)
  if(close&&boarders?.length){
   let d=42
   for(const u of boarders){
    if(Math.abs(wrap(Math.atan2(v.x-u.x,v.z-u.z)-v.base))>spec.arc)continue
    const range=dist(v,u)
    if(range>2&&range<d){d=range;p=atSea(s,new Vector3(u.x,u.y+1.09,u.z))}
   }
   ammunition=2
  }
  if(launches&&!p&&(repel||!b||close||launches.near<42)&&v.type!=='mortar'){
   target=seatAim(g,s,launches,pivot,Math.sign(v.x),Math.min(118,spec.speed*1.42),last,spec.speed,master?.96:.87,v)
   if(target){
    p=target.point
    ammunition=spec.drum?loadedAmmo(v):spec.rack.includes(2)?2:spec.rack[0]
   }
  }
  if(!p){
   tracking.delete(v)
   if(close||!b)continue
   const d=dist(s,b)
   if(d>Math.min(282,spec.speed*3)||d>100&&spec.rack[0]===2||d<50&&v.type==='mortar')continue
   const gun=s.deckOrder==='Guns',crew=s.deckOrder==='Crew',rig=s.deckOrder==='Sails'
   ammunition=rig?1:crew&&d<105?2:gun?7:spec.rack[0]
   const lead=d/spec.speed*(b.speed||0)
   p=new Vector3(b.x-Math.sin(b.a)*lead,rig?b.deck+8:crew?b.deck+1.1:gun?b.deck-1.7:2.34,b.z-Math.cos(b.a)*lead)
  }
  const previous=v.load
  v.load=Math.max(0,rackFor(v).indexOf(ammunition))
  const aim=layGun(s,v,pivot,p,frame,spec)
  v.load=previous
  if(!aim)continue
  const {yaw,elevation}=aim
  if((!close||target)&&Math.abs(wrap(yaw-v.base))>spec.autoArc||
    elevation<low(v)||elevation>high(v)){
   if(target)reportRail(s,g.t,false)
   continue
  }
  const turn=dt*(master?2.2:1.35)
  v.yaw=wrap(v.yaw+clamp(wrap(yaw-v.yaw),-turn,turn))
  v.elevation+=clamp(elevation-v.elevation,-turn,turn)
  if(target){
   const since=last&&last.epoch===s.fireEpoch&&last.key===target.key&&g.t-last.t<.52?last.since:g.t
   tracking.set(v,{since,key:target.key,epoch:s.fireEpoch,t:g.t})
   if(g.t-since<(master?.22:.36))continue
  }
  const limit=target?.009:.025
  if(Math.abs(wrap(yaw-v.yaw))>limit||Math.abs(v.elevation-elevation)>limit)continue
  const {muzzle,dir}=gunLine(s,v)
  v.load=Math.max(0,rackFor(v).indexOf(ammunition))
  const fired=fireMount(g,s,v,muzzle,dir,fx,master,(shot,cone,extra)=>
   safeLane(g,s,shot,Math.min(shot.life,aim.t),{pivot:extra?null:pivot,frame,gun:v,cone}))
  if(target)reportRail(s,g.t,fired)
  if(!fired){v.load=previous;continue}
  if(!target&&b&&!b.faction)b.underFireUntil=g.t+8
  if(!spec.drum)reload(g,v,master)
 }
}

export function createOrdnance(g,c,fx,note){
 const pressed=new Map()
 let operator=null,stored,focus=false,health=0,cranking=false
 function crank(h,v){
  if(v.empty||v.ready>g.t||h.stun>0||v.damage>=1||g.t<h.host.disruptedUntil)return
  const {dir,muzzle}=gunLine(h.host,v)
  if(fireMount(g,h.host,v,muzzle,dir,fx))c.shake=.047
 }
 function leave(){
  if(!operator)return
  const h=operator,v=stored.mount
  delete v.manual
  if(v.empty&&(v.type==='siege'||stored.host.deckOrder!=='Hold')&&assigned(stored.host,v,g.t))reload(g,v)
  h.musket=stored.musket;h.aiming=false;h.action=h.musket?'musket':'idle'
  c.first=stored.first;c.yaw=h.host.a+v.yaw;c.pitch=.18
  h.mount=null
  operator=null;cranking=false
  focus=false;c.precision=false
 }
 function train(h,dx,dy){
  const v=h?.mount
  if(!v)return false

  const turn=focus?.00135:.0047
  v.yaw=wrap(v.yaw-dx*turn)
  v.elevation=clamp(v.elevation-dy*turn*.64,low(v),high(v))
  locateOperator(h,v)
  return true
 }
 function key(h,k,down=true){
  const s=flagship(g)
  if(!h&&k==='l'&&s.kind===20){if(down)note('Kraken siege cannon · Siege ball only');return true}
  if(!h&&(k==='q'||k==='e')){
   const side=k==='q'?-1:1
   if(down){
    if(!pressed.has(side))pressed.set(side,g.t)
   }else if(pressed.has(side)){
    const tap=g.t-pressed.get(side)<.245
    pressed.delete(side)
    const chosen=g.target<0?g.ports[-1-g.target]:g.ships.find(v=>v.id===g.target&&active(v)&&enemy(g,s,v))
    const target=s.kind===20?siegeTarget(g,s):chosen&&enemy(g,s,chosen)?chosen:
     g.ships.find(v=>active(v)&&enemy(g,s,v)&&dist(s,v)<330)
    const msg=fire(g,s,side,target,fx,tap?'single':s.rolling?'rolling':'full')
    if(msg)note(msg)
    else c.shake=s.kind===20?.31:tap?.048:.18
   }
   return true
  }
  if(!h&&k==='j'){
   if(s.kind===20){if(down)note('Single siege cannon · Q or E fires forward');return true}
   if(down){s.rolling=!s.rolling;note(s.rolling?'Rolling broadside · bow to stern':'Simultaneous broadside')}
   return true
  }
  const v=h?.mount
  if(v){
   if(k==='aim'){focus=down;c.precision=down;return true}
   if(v.type==='gatling'&&(k===' '||k==='e')){
    cranking=down
    if(down){if(v.empty)note('Empty drum · Reload');else crank(h,v)}
    return true
   }
   if(!down)return true
   const spec=patterns[v.type]
   if(k==='f'||k==='escape'){leave();return true}
   if(k==='v')c.first=!c.first
   if(k==='q')focus=!focus
   if(k==='l'||/^[1-6]$/.test(k)){
    const rack=rackFor(v)
    const index=k==='l'?(v.load+1)%rack.length:Number(k)-1
    if(index<rack.length){v.load=index;note(loadName(v)+' · '+spec.name)}
    else if(index===2&&spec.drum)note('Incendiary feed required · Shipyard → Rig cannons')
    else note('No such round in this rack')
   }
   if(k==='r')reload(g,v)
   if(k===' '||k==='e'){
    if(v.empty)note('Empty · R to reload')
    else if(g.t<v.ready)note('Loading · '+(v.ready-g.t).toFixed(1)+' s')
    else if(h.stun>0||v.damage>=1||g.t<h.host.disruptedUntil)note('Gun interrupted')
    else{
     const {dir,muzzle}=gunLine(h.host,v)
     fireMount(g,h.host,v,muzzle,dir,fx)
     c.shake=v.type==='siege'?.31:.135
    }
   }
   return k!=='p'
  }
  if(!h||!down||!h.host?.deck||h.host.faction)return false
  if(k==='y'){
    if(h.host.soldierOrder==='hold'){note('Top deck holding fire · O for Orders');return true}
   const index=fireOrders.indexOf(h.host.deckOrder||'Defend')
   h.host.deckOrder=fireOrders[(index+1)%fireOrders.length]
   note('Deck gunners · '+h.host.deckOrder)
   return true
  }
  if(k!=='f')return false
  const gun=closestMount(h)
  if(!gun)return false
  if(gun.damage>=1){note('Gun destroyed · Send repair crews');return true}
  if(h.attack||h.stun>0||h.charging){note('Finish your attack first');return true}
  stored={first:c.first,musket:h.musket,mount:gun,host:h.host}
  c.first=false;c.precision=false
  Object.defineProperty(gun,'manual',{value:true,configurable:true})
  operator=h;h.mount=gun;health=h.hp
  h.aiming=false;h.musket=false;h.guardHeld=false;h.pull=0;h.route=null
  locateOperator(h,gun)
  note(patterns[gun.type].name+' · Watch your crew')
  return true
 }
 function update(h,dt,fight){
  g.autoDeckTime=g.t
  const f=flagship(g)
  if(h)pressed.clear()
  if(operator&&(!h||operator!==h||!h.mount||h.host!==stored.host||h.stun>0||h.hp<health||h.mount.damage>=1||h.host.sinking||h.swimming)){
   leave()
   if(h)note('Forced off the gun')
  }
  if(h?.mount){
   const v=h.mount
   if(cranking&&v.type==='gatling')crank(h,v)
   h.a=v.yaw;h.action='load';h.move=0
   c.yaw=v.yaw+h.host.a;c.pitch=-v.elevation;c.precision=focus
   health=h.hp
  }
  const scan=(g.engaged||g.cuttings?.length)&&g.t>7&&g.dock==null
  // Limit independent gun decisions to ships that have detailed decks.
  for(const s of g.ships){
   if(!active(s)||g.controlsShip&&!g.controlsShip(s))continue
   mendParts(g,s,dt)
   if(!scan||(s.kind===20?dist(f,s)>425:Math.abs(f.x-s.x)>215||Math.abs(f.z-s.z)>215))continue
   if(s.id===g.flag&&!s.deckOrder&&!fight)continue
   const elapsed=g.t-(scanned.get(s)??(g.t-(s.id%7)*.04))
   if(elapsed<(s.topGuns?.some(v=>v.type==='gatling')?.11:.23)){
    if(!scanned.has(s))scanned.set(s,g.t-elapsed)
    continue
   }
   scanned.set(s,g.t)
   let target,reach=s.kind===20?320:286
   if(s.faction&&s.prizeOnly&&s.focusId!=null){
    const b=s.focusId<0?g.ports[-s.focusId-1]:g.ships.find(v=>v.id===s.focusId)
    if(b&&(b.fort!=null?s.kind===20&&b.fort>0:active(b))&&enemy(g,s,b)&&dist(s,b)<reach)target=b
   }
   if(!target)for(const b of g.ships){
    if(b===s||Math.abs(b.x-s.x)>reach||Math.abs(b.z-s.z)>reach||!active(b)||!enemy(g,s,b))continue
    if(!s.faction&&(b.id===g.link||raidsOn(g,b)||s.orderTarget===b.id&&['Screen','Raid','Assault','Capture','Board','Grapple'].includes(s.task)))continue
    const d=dist(s,b)
    if(d<reach&&(s.kind!==20||siegeAim(s,b))){target=b;reach=d}
   }
   automatic(g,s,target,Math.min(.44,elapsed),fight,fx)
  }
 }
 function hud(h){
  const s=flagship(g)
  if(!h){
   if(s.kind===20){
    const v=deckGuns(s)[0],{ready,wait}=batteryReadiness(g,s,0)
    const state=ready?'Ready':v.damage>=1?'Wrecked':Number.isFinite(wait)?'Loading '+Math.ceil(wait)+'s':'Unmanned'
    return '<span>Q / E · Fire bow</span><b>Kraken siege cannon · '+state+'</b><span>Helm ±28° · Deck 360°</span>'
   }
   const ready=side=>{
    const mode=sideMode(s,side)
    if(mode==='hold')return 'Hold'
    const {ready,total,wait}=batteryReadiness(g,s,side,g.decks)
    const t=pressed.get(side)
    if(t!=null&&g.t-t>=.245)return '<b>'+ready+' primed</b>'
    return (mode==='auto'?'Auto · ':'')+ready+'/'+total+(wait>0&&Number.isFinite(wait)?' · '+Math.ceil(wait)+'s':'')
   }
   return '<span>Port '+ready(-1)+'</span><b>'+ammo[g.ammo]+' · '+gunRange(s,g.ammo)+' m'+(s.rolling?' · Rolling':'')+'</b><span>Starboard '+ready(1)+'</span>'
  }
  if(!h.host.deck||h.host.faction)return ''
  if(h.mount){
   const v=h.mount,spec=patterns[v.type]
   if(spec.drum){
    const feed=v.empty?'Reload drum':v.ready>g.t&&v.loading!=null&&v.rounds===spec.drum?
     'Loading '+Math.ceil(v.ready-g.t)+'s':v.rounds+' / '+spec.drum
    return '<span><b>Tempest Gatling · '+feed+'</b><br>'+loadName(v)+' · Hold fire · '+Math.round(v.elevation/deg)+'°</span>'
   }
   const state=v.empty?'R · Reload':v.ready>g.t?'Loading '+Math.round(100*clamp((g.t-v.loading)/(v.ready-v.loading)))+'%':'Ready'
   if(v.type==='siege')return '<span><b>'+spec.name+' · '+state+'</b> · '+Math.round(v.elevation/deg)+'°<br>Siege ball · Aim at the waterline</span>'
   return '<span><b>'+spec.name+' · '+state+'</b> · '+Math.round(v.elevation/deg)+'°<br>'+
    spec.rack.map((n,i)=>i===v.load?'<b>'+(i+1)+' '+ammo[n]+'</b>':(i+1)+' '+ammo[n]).join(' · ')+'</span>'
  }
  const gun=closestMount(h)
  return gun?'<b>F · '+patterns[gun.type].name+'</b><span>'+(gun.damage>=1?'Wrecked':'Y · '+(h.host.deckOrder||'Defend'))+'</span>':''
 }
 return {key,look:train,wheel:(h,d)=>train(h,0,Math.sign(d)*5),update,hud,
  cancel(){pressed.clear();cranking=false;focus=false;c.precision=false}}
}

import { active, breach, clamp, dist, enemy, hullOverlap, local, point, rate } from './voyage.js'
import { gunsOnSide, gunManned } from './stations.js'
import { hullHalf, impactZ } from './ship.js'

// Indices match the names in voyage.ammo. Ranges are effective horizontal metres.
const load = [
  // velocity, range, hull damage, aim, fall acceleration
  [88,290, 6.8,'hull',9.81],
  [83,245, 1.7,'rig', 9.81],
  [93,125,  .6,'crew',9.81],
  [80,255, 3.4,'hull',9.81],
  [72,160,11.7,'hull',9.81],
  [74,245, 7.4,'deck',13],
  [82,210, 2.3,'rig', 9.81],
  [98,290, 4.8,'low', 9.81],
  [54,380, 6.2,'deck',19]
]
const random = () => Math.random()*2-1
const gate = p => ({x:p.x, z:p.z+.28*p.r-1.7})
export const maxGunRange=ammo=>load[ammo][1]
export const gunRange=(s,ammo)=>clamp(s.gunRange||100,50,maxGunRange(ammo))
export function adjustRange(s,ammo,step){
  const range=gunRange(s,ammo)
  const next=step<0?Math.ceil(range/25)-1:Math.floor(range/25)+1
  s.gunRange=clamp(25*next,50,load[ammo][1])
  return s.gunRange
}
// How far the captain must turn the hull. Never used to steer a projectile.
export function broadside(s,target){
  const b=target.fort!==undefined?gate(target):target
  const {x,z}=local(s,b),side=x<0?-1:1
  const error=-side*Math.atan2(z,Math.abs(x))
  const span=b.length ? Math.abs(Math.cos(s.a-b.a))*b.length*.5+Math.abs(Math.sin(s.a-b.a))*b.beam*.5 : 12
  return {side,error,distance:dist(s,b),aligned:Math.abs(z)<.19*s.length+.54*span&&Math.abs(error)<.39}
}
const noop = () => {}

export function fire(g,s,side,target,emit=noop){
  if(!active(s)||s.crew<1) return 'No gun crews available'
  const stamp=side<0?'lastPort':'lastStarboard'
  const wait=rate(s)-(g.t-s[stamp])
  if(wait>0) return 'Reloading · '+Math.ceil(wait)+'s'
  const flagship=s.id===g.flag
  const fort=target && target.fort!==undefined
  // Veteran gun crews can punish a ship that stays alongside. Start with
  // round shot, then use heavy shot on every third close-range broadside.
  const close=!flagship&&!fort&&target&&s.rows>=2&&dist(s,target)<=100
  const ammo=flagship?g.ammo:close&&s.closeVolleys===2?4:0
  const [speed,range,,aim,gravity]=load[ammo]
  if(target){
    if(!enemy(g,s,target)) return 'Declare war before firing on this flag'
    if(fort?target.fort<=0:!active(target)) return 'Target already defeated'
  }
  const row=flagship?g.decks:0
  const guns=gunsOnSide(s,side).filter(v=>(!row||v.level===row)&&gunManned(s,v))
  if(!guns.length)return 'No staffed, dry guns on this battery'
  // Fixed bores follow the hull. Elevation comes from the chosen sight and
  // ammunition alone, so the captain must lead the target and judge range.
  const sight=gunRange(s,ammo),spread=.009+(g.weather||0)*.016
  const height={hull:2.35,low:1.48,rig:11,crew:5.15,deck:5.4}[aim]
  g.balls??=[]
  for(const gun of guns){
    const muzzle=point(s,gun.portX+side*.8,gun.z)
    muzzle.y=gun.portY
    const angle=s.a+random()*spread
    const vx=side*Math.cos(angle)*speed,vz=-side*Math.sin(angle)*speed
    const flight=(sight-s.beam*.5)/speed
    const vy=(height-muzzle.y)/flight+.5*gravity*flight+random()*spread*speed*.43
    g.balls.push({...muzzle,vx,vy,vz,gravity,life:(range+22)/speed,
      faction:s.faction,source:s.id,ammo,power:1,gun:gun.id})
    if(gun.index%Math.ceil(gun.count/5)===0)
      emit('cannon',muzzle,{x:vx/speed,y:vy/speed,z:vz/speed},ammo===4?1.22:.84)
  }
  if(close)s.closeVolleys=((s.closeVolleys||0)+1)%3
  if(target&&(flagship||target.deck&&target.id===g.flag)){
    g.gunfireUntil=g.t+Math.max(12,rate(s)+2)
    if(fort)g.engagedFort=target.id
  }
  s[stamp]=g.t
  return ''
}

// Surface impacts survive a save, but never take on water or spend timber.
function scar(s,x,y,z,size){
  const mark={x,y,z,size}
  if(s.holes.some(h=>hullOverlap(h,mark)))return
  const marks=s.scars??=[]
  if(marks.some(h=>hullOverlap(h,mark)))return
  if(marks.length>=24)marks.shift()
  marks.push(mark)
}

function hit(g,b,s,where,emit){
  const n=b.power, a=b.ammo
  const rigging=a===1||a===6, grape=a===2, heavy=a===4, shell=a===5
  const above=b.y>s.deck+.4
  // A square hit at close range is what makes heavy shot dangerous.
  const incidence=Math.abs(b.vx*Math.cos(s.a)-b.vz*Math.sin(s.a))/(Math.hypot(b.vx,b.vz)||1)
  const square=clamp((incidence-.52)/.4)
  const close=clamp((150-b.travel)/60)
  const low=b.y<=2.7
  const crushing=heavy&&!above?close*square:0
  let damage=load[a][2]*(1+random()*.13)*n
  if(!rigging&&!grape){
    damage*=.70+.30*incidence
    if(a!==7)damage*=1-.27*clamp((b.travel-100)/170)
    damage*=1+crushing*(low?1.55:1.15)
  }
  if(crushing>.66)s.heavyUntil=g.t+1.6
  if(above&&!grape&&!rigging) damage*=.57
  if(a!==7) damage/=1+s.refit[0]*.09
  s.hp=Math.max(0,s.hp-damage)
  if(rigging) s.rig=clamp(s.rig-(a===1?.027:.041)*n,.14,1)
  if(a===3) s.fire=clamp(s.fire+.107*n)
  if(a===8||shell) s.fire=clamp(s.fire+.018*n)
  const casualties=grape?.93:shell||a===8?.36:above?.16:.045
  s.crew=Math.max(0,s.crew-Math.floor(Math.random()+casualties*n))
  const chance=a===7?.35:heavy?.28+.20*crushing:shell?.23:a===0?.115:.08
  if(!rigging&&!grape&&!above){
    const y=clamp(b.y,1.68,s.deck-.26)
    const z=impactZ(s,clamp(where.z,-s.length*.468,s.length*.468),y)
    const x=(where.x<0?-1:1)*hullHalf(s,z,y)
    let opening
    if(Math.random()<1-(1-chance)**n){
      const size=(heavy?.79+.26*crushing:a===7?.72:shell?.69:.4)+random()*.09
      opening=breach(s,x,y,z,size)
    }
    if(!opening)scar(s,x,y,z,heavy?.46+.10*crushing:shell||a===8?.43:a===7?.38:.34)
  }
  if(!b.faction) s.lastHit=g.t
  emit('wood',b,{x:b.vx*.011,y:.34,z:b.vz*.011},crushing>.66?1.6:heavy||shell?1.23:grape?.38:.83)
}

function impact(g,b,emit){
  if(b.y<=0){
    b.y=0
    emit('water',b,{x:0,y:1,z:0},.84)
    return true
  }
  for(const s of g.ships){
    const radius=.54*s.length
    if(Math.abs(s.x-b.x)>radius||Math.abs(s.z-b.z)>radius||s.id===b.source||
      !active(s)||!enemy(g,b,s)) continue
    const p=local(s,b)
    if(Math.abs(p.z)>s.length*.5) continue
    if(b.y>s.deck+1.75){
      // Only anti-rigging loads snag high canvas.
      if((b.ammo!==1&&b.ammo!==6)||b.y>s.deck+s.length*.64||
        Math.abs(p.z)>s.length*.41||Math.abs(p.x)>s.beam*.8) continue
    }else if(Math.abs(p.x)>hullHalf(s,p.z,b.y)) continue
    // A ball high enough to clear the rail continues across the deck.
    // Grape still spreads over the watch even when its centre misses.
    else if(b.y>s.deck+.86&&b.ammo!==2&&g.exposed?.(s))continue
    hit(g,b,s,p,emit)
    return true
  }
  if(b.y>13) return false
  for(const p of g.ports){
    if(Math.abs(b.x-p.x)>17||Math.abs(b.z-p.z-.28*p.r+1.7)>10||
      p.fort<=0||!enemy(g,b,p)) continue
    const factor=b.ammo===8?.55:b.ammo===5?.32:.16
    p.fort=Math.max(0,p.fort-load[b.ammo][2]*factor*b.power)
    emit('wood',b,{x:0,y:1,z:0},1.07)
    return true
  }
  return false
}

export function shots(g,dt,emit=noop){
  if(!g.balls?.length||dt<=0) return
  // Bounded substeps keep the fastest shot from tunneling through a cutter.
  const steps=Math.ceil(dt*50), h=dt/steps
  let keep=0
  for(const b of g.balls){
    const distance=Math.hypot(b.vx,b.vz)*h
    for(let j=0;j<steps;j++){
      b.travel=(b.travel||0)+distance
      const from=g.hitCrew?{x:b.x,y:b.y,z:b.z}:null
      b.x+=b.vx*h
      b.z+=b.vz*h
      b.y+=(b.vy-.5*b.gravity*h)*h
      b.vy-=b.gravity*h
      b.life-=h
      if((from&&g.hitCrew(b,from))||impact(g,b,emit)){ b.life=0;break }
      if(b.life<=0) break
    }
    if(b.life>0) g.balls[keep++]=b
  }
  g.balls.length=keep
}

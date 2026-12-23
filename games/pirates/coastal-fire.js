import {rotaryBoatDamage} from './hull-damage.js'
import {dist,enemy,hostile} from './voyage.js'
import {alarm,wallAt,breakWall,works,mounted,bringDown} from './fort.js'
import {impact,joinSalvo,salvoOf} from './impact.js'
import {scatter} from './spoils.js'
import {joinBattle} from './shore-war.js'
import {floor,structureAt,rubbleTop} from './islands.js'

export function engagePort(g,p,b){
 if(!enemy(g,b,p))return
 alarm(g,p,b.source,b.faction)
 if(!b.faction&&hostile(g,p)){
  const f=joinBattle(g,p)
  f.suppressed=f.t+3.6
 }
}
export function cutterAt(g,b){
 if(b.y>14)return false
 for(const v of g.cuttings||[]){
  if(v.dock||v.hp<=0||Math.abs(b.y-v.y)>.98||Math.abs(b.x-v.x)>2.7||Math.abs(b.z-v.z)>2.7)continue
  const x=b.x-v.x,z=b.z-v.z,c=Math.cos(v.a),s=Math.sin(v.a)
  if(Math.abs(x*c-z*s)>1.17||Math.abs(z*c+x*s)>2.68)continue
  return v
 }
 return false
}
export function hitCutter(g,b,emit){
 const v=cutterAt(g,b)
 if(!v)return false
 v.hp-=b.crewDamage?rotaryBoatDamage(b):([2,9].includes(b.ammo)?59:111)*b.power
 emit('wood',b,{x:0,y:1,z:0},.94)
 return true
}
function keepAt(g,p,b,x,z){
 return (Math.abs(x)<1.18&&Math.abs(z-.28*p.r+2.5)<1.48||Math.abs(x)<5.5&&Math.abs(z-.28*p.r+7)<3.2)&&b.y<16&&p.fort>0&&enemy(g,b,p)
}
export function shoreCover(g,p,b){
 const x=b.x-p.x,z=b.z-p.z
 if(Math.abs(x)>p.r+5||Math.abs(z)>p.r+27)return false
 return structureAt(p,x,z,b.y)||keepAt(g,p,b,x,z)||
  (p.battle||p.outpost||enemy(g,b,p))&&b.y<=7&&b.y<=Math.max(floor(p,x,z),rubbleTop(p,x,z))
}
export function shoreImpact(g,p,b,emit){
 const x=b.x-p.x,z=b.z-p.z
 const hit=wallAt(p,x,z,b.y)
 const lot=!hit&&structureAt(p,x,z,b.y)
 if(lot){
  engagePort(g,p,b)
  const first=p.collapse?.length||0
  const {amount,destroyed}=bringDown(p,lot,b)
  if(destroyed){
   for(let i=first;i<p.collapse.length;i++)joinSalvo(p.collapse[i],salvoOf(b))
   scatter(g,b,lot.kind==='beacon'?'stone':lot.kind)
  }
  const label=({warehouse:'Warehouse',timber:'House',barracks:'Barracks',beacon:'Beacon'})[lot.kind]
  if(b.source===g.flag)impact(g,b,amount,destroyed?'destroyed':'structure',{ball:b,label:label+(destroyed?' destroyed':'')})
  emit(lot.kind==='timber'?'wood':'dust',b,{x:0,y:1,z:0},destroyed?2.4:1)
  return true
 }
 const fort=!hit&&keepAt(g,p,b,x,z)
 if(!hit&&!fort&&!p.battle&&!p.outpost&&!enemy(g,b,p))return false
 if(!hit&&!fort&&b.y>7)return false
 if(!b.faction&&enemy(g,b,p)&&!p.battle)joinBattle(g,p)
 const f=p.battle,units=f?.units||[]
 const direct=units.find(u=>u.hp>0&&b.y>=u.y-.1&&b.y<u.y+1.9&&Math.hypot(x-u.x,z-u.z)<.73)
 const terrain=b.y<=Math.max(floor(p,x,z),rubbleTop(p,x,z))
 if(!hit&&!fort&&!direct&&!terrain)return false
 engagePort(g,p,b)
 const initial=p.collapse?.length||0
 const debris=hit?breakWall(p,hit,b):0
 if(hit){
  const {damage,guns,breaches,c}=hit
  if(p.collapse?.length>initial){
   for(let i=initial;i<p.collapse.length;i++)joinSalvo(p.collapse[i],salvoOf(b))
   if(debris||breaches||c.keep)scatter(g,b,c.keep?'fort':c.stone?'stone':'timber')
  }
  if(b.source===g.flag){
   const kind=guns?'destroyed':debris?'collapse':'structure'
   impact(g,b,damage,kind,{ball:b,breaches,guns,structure:damage+(hit.secondary||0),
    label:guns?'Cannon destroyed':debris?debris+(debris===1?' block':' blocks')+' falling':undefined})
  }
 }
 const blast=([5,8,10].includes(b.ammo)||b.siege)
 const radius=blast?(b.ammo===8?6:4):0
 if(radius||direct)for(const u of f?[f.hero,...units]:[]){
  if(!u.hp)continue
  const d=Math.hypot(x-u.x,z-u.z,b.y-u.y-1)
  if(u===direct||d<radius){
   const damage=u===direct?([2,9].includes(b.ammo)?250:130)*b.power:(1-d/radius)*(debris?116:104*b.power)
   const loss=Math.min(u.hp,Math.ceil(damage))
   u.hp-=loss;u.stun=.37
   if(b.source===g.flag)impact(g,{x:p.x+u.x,y:u.y+1,z:p.z+u.z},loss,u.foe?u.hp?'hit':'kill':'friendly',{ball:b,kills:u.foe&&!u.hp?1:0})
   emit('blood',{x:p.x+u.x,y:u.y+1,z:p.z+u.z},{x:0,y:1,z:0},.5)
  }
 }
 if(direct&&b.siege&&!hit&&!fort)return false
 if(fort){
  const loss=Math.min(p.fort,b.power*([.95,.2,.05,.65,3,2,.4,2,4,.05,1][b.ammo]||1)*(b.siege?7:1))
  p.fort-=loss
  if(!p.fort)scatter(g,b,'fort')
  if(b.source===g.flag)impact(g,b,loss,p.fort?'structure':'destroyed',{ball:b,label:p.fort?'Keep %':'Keep destroyed'})
 }
 emit(hit?.c.stone||fort||terrain?'dust':'wood',b,{x:0,y:1,z:0},debris?2.5:1)
 return true
}

export function counterFire(g,p,s){
 const guns=works(p).filter(c=>mounted(p,c))
 if(!guns.length||p.fort<=0||p.battle?.suppressed>p.battle?.t)return false
 const c=guns[(p.gunTurn||0)%guns.length]
 p.gunTurn=(p.gunTurn||0)+1
 const x=p.x+c.x,z=p.z+c.z+2,y=c.base+c.rows*1.22+.65
 const duration=Math.max(.35,Math.hypot(s.x-x,s.z-z)/76)
 const vx=(s.x-x)/duration+Math.random()*2-1
 const vz=(s.z-z)/duration+Math.random()*2-1
 const vy=(s.deck*.55-y)/duration+4.905*duration
 ;(g.balls??=[]).push({x,y,z,vx,vy,vz,gravity:9.81,ammo:0,life:duration+.55,source:-p.id-1,
  faction:p.faction,targetFlag:s.faction,coastId:p.id,power:1.32})
 g.emit?.('cannon',{x,y,z},{x:vx/76,y:vy/76,z:vz/76},1)
 return true
}

import {guards,siegeTarget,territoryIncome,salvage,wreck} from './empire.js'
import {bestRange} from './volunteers.js'
import {tickYards} from './harbor.js'
import {tickDiplomacy,raidPlan} from './diplomacy.js'
import {active,dist,hostile,enemy,flagship,fleet,point,local,turn,navigate,move,bearing,clamp,damageControl,demand,specialty,canDock,resolvePier,pier,spawn,stationFleet} from './voyage.js'
import {collideShips,driftShip,towGrapple} from './collisions.js'
import {relieveGunners} from './stations.js'
import {fire,shots,broadside} from './battle.js'
import {tradeAim} from './command.js'
export const objective=g=>[
 'Set sail and travel 100 m',
 'Sink or capture a hostile ship',
 'Dock at another island',
 'Take a prize by boarding',
 'Defeat the Dread Admiral at Tempest Reach',
 'Crown secured  ·  Free voyage'
][g.chapter]
function economy(g,note){
 let coins=0
 for(let p of g.ports){
  if(p.owned){
   coins+=territoryIncome(g,p)
   if(p.policy==='Defence')p.fort=Math.min(100,p.fort+15)
   if(p.policy==='Industry')g.wood+=6
  }
  const needs=demand(p)
  p.stock=p.stock.map((v,i)=>clamp(v+(specialty(p)===i?8:needs.includes(i)?-5:Math.round((40-v)*.13)),0,90))
 }
 if(coins){g.gold+=coins;note('Island revenue  +'+coins+' gold')}
 // Hostile flags periodically dispatch a squadron against a conquered island.
 if(Math.floor(g.t/60)%4===3){
  const plan=raidPlan(g)
  if(!plan)return
  const {flag,port:p,count}=plan
  for(let i=0;i<count;i++){
   const angle=(i-(count-1)/2)*.26
   let raider=spawn(g,6+2*i,p.x+470*Math.sin(angle),p.z+470*Math.cos(angle),flag)
   raider.raid=p.id;raider.patrol=p.id
  }
  note(count+' raiders approaching '+p.name+'  ·  Dispatch a patrol')
 }
}
// Small sea sectors keep distant fleets out of each captain's scan.
function sectors(ships){
 const bins=new Map(),key=(x,z)=>x+z*1048576
 for(const s of ships){
  let k=key(Math.floor(s.x/500),Math.floor(s.z/500))
  if(!bins.has(k))bins.set(k,[])
  bins.get(k).push(s)
 }
 const nearby=new Map()
 return s=>{
  let x=Math.floor(s.x/500),z=Math.floor(s.z/500),k=key(x,z)
  if(!nearby.has(k)){
   let list=[]
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    let v=bins.get(key(x+i,z+j));if(v)list.push(...v)
   }
   nearby.set(k,list)
  }
  return nearby.get(k)
 }
}
function captain(g,s,f,slot,dt,neighbors,note){
 let mission=s.mission,ally=!s.faction
 if(s.id===2&&g.t<35&&!g.engaged){s.sail=0;return}
 let prey=null,d=ally&&mission==='Attack'?490:ally&&mission==='Defend'?145:245
 if(!ally&&s.faction===g.league)d=335
 for(let b of neighbors){
  if(s.guard!=null&&b.guard!=null)continue
  if(s.guard!=null&&dist(g.ports[s.guard],b)>470)continue
  if(!active(b)||b.id===g.link||!enemy(g,s,b)||Math.abs(b.x-s.x)>d)continue
  let range=dist(s,b)
  if(range<d){d=range;prey=b}
 }
 if(ally&&mission==='Attack'&&g.target){
  let b=g.ships.find(b=>b.id===g.target&&active(b)&&hostile(g,b)&&b.id!==g.link)
  if(b){prey=b;d=dist(s,b)}
 }
 if(ally&&mission==='Siege'){
  const guard=siegeTarget(g,s,note)
  if(guard&&guard.id!==g.link){
   prey=guard;d=dist(s,guard)
  }
  mission=s.mission
 }
 if(s.flood>.28||s.fire>.21||s.holes.some(h=>!h.patched))s.order='Repair'
 else s.order='Battle'
 if(prey&&mission!=='Trade'){
  const {side,aligned}=broadside(s,prey)
  s.watchSide=side
  if(!ally&&prey===f&&d<48&&s.kind!==19&&s.crew>f.crew*.7&&s.crew>6&&g.dock==null&&g.link==null&&g.t>(g.repelled||0)&&!f.sinking){
   g.invasion=s.id
  }
  if(aligned&&d<265&&g.t>9&&!(prey===f&&g.dock!=null)){
   // Captains estimate in 25 m steps and physically turn before firing.
   s.gunRange=Math.max(50,25*Math.round(d/25))
   fire(g,s,side,prey,g.emit)
  }
  if(s.guard==null&&mission!=='Siege'&&s.hp<s.max*.18&&d<130){turn(s,bearing(s,prey)+Math.PI,dt);s.sail=1}
  else if(d>138)navigate(g,s,prey,dt)
  else{
   turn(s,bearing(s,prey)+side*(d<52?1.98:Math.PI/2+.08),dt)
   s.sail=d<52?.65:.28
  }
 }else if(s.raid!=null&&hostile(g,s)&&g.ports[s.raid].owned){
  let p=g.ports[s.raid]
  navigate(g,s,p,dt,p.r+72)
  if(dist(p,s)<p.r+125&&g.t-(s.bombarded||0)>7&&g.dock!==p.id){
   s.bombarded=g.t
   p.fort=Math.max(0,p.fort-7)
   // Fort batteries must still be able to repel a raid on a defended port.
   s.hp-=s.max*((p.policy==='Defence'?.125:.027)+p.level*.004)
   g.emit('cannon',{x:s.x,y:s.deck,z:s.z},{x:1,y:0,z:0},1)
   if(!p.fort){
    p.owned=false;p.faction=s.faction;p.color=s.color;p.fort=28
    for(let b of g.ships)if(b.raid===p.id&&b.faction===p.faction&&active(b)){b.guard=p.id;delete b.raid}
    if(!guards(g,p).length)stationFleet(g,p)
    note(p.name+' fell to raiders')
   }
  }
 }else if(ally&&mission==='Siege')navigate(g,s,pier(g.ports[s.patrol]),dt,32)
 else if(ally&&mission==='Trade')navigate(g,s,tradeAim(g,s),dt,16)
 else if(ally&&mission!=='Patrol'){
  let row=Math.ceil(slot/2),side=slot%2?1:-1
  let b=mission==='Line'?point(f,0,slot*93):point(f,side*(42+row%5*23),row*58)
  navigate(g,s,b,dt,18)
 }else{
  let p=g.ports[s.patrol],a=g.t*.031+s.id*1.83
  let b={x:p.x+(p.r+111)*Math.cos(a),z:p.z+(p.r+111)*Math.sin(a)}
  navigate(g,s,b,dt,16)
 }
}
export function simulate(g,dt,note,sound){
 let f=flagship(g)
 if(f.sail>0||g.link||g.course||g.target||g.dock!=null||g.t>=35||f.lastPort>=0||f.lastStarboard>=0)g.engaged=true
 g.t+=dt;g.day=(.39+g.t/1020)%1;g.wind=.5+g.t*.002
 g.weather=clamp(.15+.71*Math.sin(g.t*.024)**4+.13*Math.sin(g.t*.073),.04,.99)
 tickYards(g,dt,note)
 tickDiplomacy(g,dt,note)
 if(Math.floor(g.t/60)>Math.floor((g.t-dt)/60))economy(g,note)
 const neighbors=sectors(g.ships)
 let slot=0,link=g.ships.find(s=>s.id===g.link)
 if(f.musketeers){
  const range=bestRange(f)
  let contact=link,reach=range+39
  if(!link)for(const b of neighbors(f)){
   if(!active(b)||!hostile(g,b))continue
   const d=dist(f,b)
   if(d<reach){contact=b;reach=d}
   if(b.id===g.target&&d<range+14){contact=b;break}
  }
  if(contact)f.watchSide=link?g.side:local(f,contact).x<0?-1:1
 }
 for(let s of g.ships){
  if(s.sinking){s.sinking+=dt;continue}
  relieveGunners(s,g.t)
  if(link&&(s===link||s===f)){s.watchSide=s===link?-g.side:g.side;continue}
  if(s!==f)captain(g,s,f,s.faction?0:++slot,dt,neighbors(s),note)
  else if(g.dock!=null){s.sail=s.speed=s.spin=s.slip=0}
  else if(g.course){
   navigate(g,f,g.course,dt,g.course.chest!=null?1:10)
   if(g.course.chest==null&&(g.course.portId!=null?canDock(f,g.ports[g.course.portId]):dist(f,g.course)<21)){note('Arrived at '+g.course.name);g.course=null;f.sail=0}
  }
  if(s!==f||g.dock==null)driftShip(s,dt)
  move(g,s,dt,note)
  if(s===f)g.distance=(g.distance||0)+Math.abs(s.speed)*dt
 }
 if(link)towGrapple(g,f,link,dt)
 // Include both grappled ships in contacts with third parties. Resolve
 // dense clusters again without advancing the clock or repeating damage.
 for(let pass=0;pass<3;pass++){
  let touched=false
  for(const a of g.ships){
   if(!active(a))continue
   for(const b of neighbors(a)){
    if(b.id<=a.id||!active(b)||link&&(a===f&&b===link||a===link&&b===f))continue
    const limit=(a.length+b.length)*.76
    if(Math.abs(a.x-b.x)>limit||Math.abs(a.z-b.z)>limit)continue
    if(collideShips(g,a,b,pass?0:dt)){
     touched=true
     resolvePier(g,a);resolvePier(g,b)
    }
   }
  }
  if(link){
   if(touched)towGrapple(g,f,link,0)
   // Translate the pair together when a pier stops one of the hulls.
   for(const [a,b] of [[f,link],[link,f]]){
    const shift=resolvePier(g,a)
    if(shift){b.x+=shift.x;b.z+=shift.z;touched=true}
   }
  }
  if(!touched)break
 }
 shots(g,dt,g.emit)
 for(let p of g.ports){
  if(p.fort>0&&hostile(g,p)&&dist(p,f)<p.r+140&&guards(g,p).length&&g.dock==null&&g.t>(p.last||0)+10){
   p.last=g.t;g.engagedFort=p.id;g.gunfireUntil=g.t+12;g.emit('cannon',{x:p.x,z:p.z+.28*p.r,y:7},{x:0,y:0,z:1},1)
   f.hp-=9;g.emit('wood',{x:f.x,y:f.deck,z:f.z},{x:0,y:1,z:0},.7)
  }
 }
 for(let s of g.ships){
  if(s.sinking)continue
  const workers=s===f?s.workers||0:s.order==='Repair'?3:0
  // Distant watches use a pooled carpenter team.
  if(s!==f&&s.order==='Repair'&&(!s.workers||dist(f,s)>190))for(let h of s.holes)delete h.workers
  const used=s.flood>=1||s.hp<=0?0:damageControl(s,dt,workers,s!==f?99:g.wood)
  if(s===f&&used){g.wood-=used;note('Breach sealed  ·  '+g.wood+' timber left');sound.play('repair')}
  if(s.hp<=0||s.flood>=1){
   s.sinking=.001;s.speed=0
   if(dist(s,f)<450){g.emit('sink',{x:s.x,y:2,z:s.z},{x:0,y:1,z:0},1.6);sound.play('sink')}
   if(s.kind===19)g.bossDead=true
   wreck(g,s,note)
  }
 }
 salvage(g,dt,note,sound)
 g.ships=g.ships.filter(s=>s===f||s.sinking<11)
 if(f.sinking>5){
  let next=fleet(g)[0]
  if(!next){next=spawn(g,2,g.ports[0].x,g.ports[0].z+g.ports[0].r+62);g.gold=Math.floor(g.gold*.65)}
  g.flag=next.id;g.link=null;g.dock=null;g.decks=0;g.course=null
  note('Flagship lost  ·  Rescued by '+next.name)
 }
 let ch=g.chapter
 while([g.distance>=100,g.kills+g.prizes>0,g.visit.length>1,g.prizes>0,g.bossDead][g.chapter])g.chapter++
 if(ch!==g.chapter){sound.play('victory');g.gold+=300;note('Chapter complete  +300 gold')}
}

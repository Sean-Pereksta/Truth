import {guards,siegeTarget,territoryIncome,salvage,wreck} from './empire.js'
import {tickYards} from './harbor.js'
import {tickDiplomacy,raidPlan} from './diplomacy.js'
import {active,dist,hostile,enemy,flagship,fleet,point,local,turn,navigate,move,bearing,wrap,clamp,damageControl,pier,spawn,stationFleet} from './voyage.js'
import {fire,shots} from './battle.js'
import {tradeAim} from './command.js'
export const objective=g=>[
 'Set sail and travel 100 m',
 'Sink or capture a hostile ship',
 'Dock at another island',
 'Take a prize by boarding',
 'Sink the Dread Admiral at Tempest Reach',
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
  p.stock=p.stock.map((v,i)=>clamp(v+(p.id%15===i?8:Math.round((40-v)*.13)),0,90))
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
  let side=local(s,prey).x<0?-1:1
  if(!ally&&prey===f&&d<48&&s.kind!==19&&s.crew>f.crew*.7&&s.crew>6&&g.dock==null&&g.link==null&&g.t>(g.repelled||0)&&!f.sinking){
   g.invasion=s.id
  }
  if(d<265&&g.t>9&&!(prey===f&&g.dock!=null))fire(g,s,side,prey,g.emit)
  if(s.guard==null&&mission!=='Siege'&&s.hp<s.max*.18&&d<130){turn(s,bearing(s,prey)+Math.PI,dt);s.sail=1}
  else if(d>138)navigate(g,s,prey,dt)
  else{
   turn(s,bearing(s,prey)+side*(d<63?2.09:1.4),dt)
   s.sail=d<58?.76:.29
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
function collide(a,b){
 let r=(a.beam+b.beam)/2+1
 if(Math.abs(a.x-b.x)>a.length+b.length||Math.abs(a.z-b.z)>a.length+b.length)return
 // Closest points of two capsule keels
 let p=a,q=b
 for(let i=0;i<3;i++){
  let la=(a.length-a.beam)*.46,lb=(b.length-b.beam)*.46
  p=point(a,0,clamp(local(a,q).z,-la,la));q=point(b,0,clamp(local(b,p).z,-lb,lb))
 }
 let d=dist(p,q)
 if(d<r){
  let x=d?(p.x-q.x)/d:1,z=d?(p.z-q.z)/d:0
  a.x+=x*(r-d)*.5;a.z+=z*(r-d)*.5;b.x-=x*(r-d)*.5;b.z-=z*(r-d)*.5
  a.speed*=.9;b.speed*=.9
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
 for(let s of g.ships){
  if(s.sinking){s.sinking+=dt;continue}
  if(s===link)continue
  if(s!==f)captain(g,s,f,s.faction?0:++slot,dt,neighbors(s),note)
  else if(link||g.dock!=null){s.sail=0;s.speed=0}
  else if(g.course){
   navigate(g,f,g.course,dt,g.course.chest!=null?1:10)
   if(g.course.chest==null&&dist(f,g.course)<21){note('Arrived at '+g.course.name);g.course=null;f.sail=0}
  }
  move(g,s,dt,note)
  if(s===f)g.distance=(g.distance||0)+Math.abs(s.speed)*dt
 }
 if(link){
  let b=point(f,g.side*((f.beam+link.beam)/2+2.3),0)
  let k=1-Math.exp(-dt*1.85)
  link.x+=(b.x-link.x)*k;link.z+=(b.z-link.z)*k;link.a+=wrap(f.a-link.a)*k;link.speed=link.sail=0
 }
 for(let i=0;i<g.ships.length;i++){
  let a=g.ships[i]
  if(!active(a)||a===link)continue
  for(let b of neighbors(a)){
   if(b.id>a.id&&active(b)&&b!==link&&Math.abs(a.x-b.x)<(a.length+b.length)*.65&&Math.abs(a.z-b.z)<(a.length+b.length)*.65)collide(a,b)
  }
 }
 shots(g,dt,g.emit)
 for(let p of g.ports){
  if(p.fort>0&&hostile(g,p)&&dist(p,f)<p.r+140&&guards(g,p).length&&g.dock==null&&g.t>(p.last||0)+10){
   p.last=g.t;g.gunfireUntil=g.t+10;g.emit('cannon',{x:p.x,z:p.z+.28*p.r,y:7},{x:0,y:0,z:1},1)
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

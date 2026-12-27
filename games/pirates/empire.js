import {patterns} from './mounts.js'
import {standing} from './development.js'
import {launchSeats} from './launch.js'
import {manifest,unpack} from './spoils.js'
import {active,classes,gunWatch,hullStrength,dist,flagship,hostile,income,local,newGame,pier,point,stationFleet,stationCitadels,stationAdmirals,shipRank} from './voyage.js'

// Legacy ports keep their IDs. Transfer crew, holdings and local offsets to the new chart.
export function upgradeVoyage(g){
 if(g.worldVersion!==2){
  const template=newGame(),previous=g.ports
  const anchor=o=>previous.reduce((a,p)=>dist(o,p)<dist(o,a)?p:a)
  for(const s of g.ships){
   let old=anchor(s),next=template.ports[old.id]
   s.x+=next.x-old.x;s.z+=next.z-old.z
   if(s.id!==2&&s.raid==null&&s.faction&&previous[s.patrol]?.faction===s.faction)s.guard=s.patrol
  }
  for(const p of previous){
   const dest=template.ports[p.id]
   Object.assign(dest,p,{x:dest.x,z:dest.z,region:dest.region,biome:dest.biome})
  }
  g.ports=template.ports;g.regions=template.regions
  for(let p of g.ports){
   if(p.id===31&&g.bossDead)continue
   if(p.id>=previous.length||!guards(g,p).length)stationFleet(g,p)
  }
  if(g.course){
   const port=g.ports.find(p=>p.name===g.course.name)
   g.course=port?{...pier(port),name:port.name,portId:port.id}:null
  }
  g.worldVersion=2
 }
 stationCitadels(g)
 stationAdmirals(g)
 g.loot??=[];g.fast=false
 // A saved salvo can still be airborne when the voyage resumes.
 for(const b of g.balls||[])if(b.crewDamage){
  b.power=patterns.gatling.power*(b.ammo===2?.25:1)
  if(b.ammo===3&&!g.ships.find(s=>s.id===b.source)?.topGuns?.some(v=>v.id===b.gun&&v.incendiary===true)){
   b.ammo=0
  }
 }
 // Reconcile tenders from saves made before they used physical davits.
 for(const b of g.cuttings||[])if(b.salvaging){
  const s=g.ships.find(s=>s.id===b.source)
  if(!s||s.lootDavits&(1<<b.slot))continue
  const slot=launchSeats(s)[0]?.index
  if(slot==null){delete b.search;b.salvaging=false;b.rescue=true;continue}
  b.slot=slot;s.lootDavits=(s.lootDavits||0)|(1<<slot)
  s.emptyDavits=(s.emptyDavits||0)|(1<<slot)
 }
 for(const s of g.ships){
  const k=classes[s.kind],max=hullStrength(s.kind,s.refit[0])
  // Older drums were ordered solid, heated, scatter. Retire the free
  // heated slot without altering a purchased feed or the rounds remaining.
  for(const v of s.topGuns||[])if(v.type==='gatling'&&v.incendiary==null){
   v.incendiary=false
   v.load=v.load===2?1:0
  }
  // Expand undamaged, untouched NPC garrisons once. Saved player hires,
  // prizes, specialist assignments and all recorded losses take priority.
  if(s.musketBerths==null&&s.faction&&s.guard!=null&&!s.squads&&!s.training&&s.crew===k.crew&&
     s.hp===s.max&&s.musketeers===Math.min(7,1+Math.floor(s.kind/3))&&s.lastHit==null)
   s.musketeers=gunWatch(s.kind,s.id)
  s.musketBerths=k.musketBerths
  if(s.max!==max){s.hp=s.hp/s.max*max;s.max=max}
  if(s.beam!==k.beam||s.length!==k.length){
   for(const h of [...s.holes,...(s.scars||[]),...(s.fires||[]).flatMap(f=>[f,f.plank])]){
    h.x*=k.beam/s.beam;h.z*=k.length/s.length
   }
   s.length=k.length;s.beam=k.beam
  }
 }
 delete g._grid
 return g
}
export const guards=(g,p)=>g.ships.filter(s=>s.guard===p.id&&s.faction===p.faction&&s.faction!==0&&active(s))
export const holdings=(g,p)=>g.ports.filter(o=>o.region===p.region&&o.owned).length
export function territoryIncome(g,p){
 const n=holdings(g,p)
 const city=p.province
 const tax=city?[.75,1,1.38][city.tax]:1
 const commerce=city?(city.governor==='Merchant'?1.24:1)*(.65+city.wealth*.004+city.order*.002)*Math.min(1.4,city.people/city.founding):1
 return Math.round(income(p)*(standing(p,0)?1.25:1)*(n===12?1.5:n>=7?1.25:1)*tax*commerce)
}
export function surrender(g,p,note,assault=false){
 if(!hostile(g,p)||p.owned||(!assault&&guards(g,p).length))return false
 for(const s of g.ships){
  if(s.guard===p.id)delete s.guard
  if(s.mission==='Siege'&&s.patrol===p.id)s.mission='Patrol'
 }
 p.owned=true;p.color=flagship(g).color;p.faction=0;p.fort=assault?45:Math.max(45,p.fort)
 g.gold+=550
 if(g.target===-1-p.id)g.target=null
 const n=holdings(g,p)
 const reward=g.reward?.('fort','fort:'+p.id)
 note(p.name+' captured  ·  +550 gold  ·  '+(n===12?'Region held +50% income':n===7?'Majority +25% income':n+'/12 in '+g.regions[p.region].name)+(reward?' · '+reward:''))
 return true
}

// Split each prize across visible crates. All fleet ships can recover them, including patrols.
export function wreck(g,s,note){
 if(!s.faction){
  if(s.consignment)note(s.name+' lost at sea · cargo lost')
  return
 }
 // In a shared sea the nearest player may have a treaty with the quarry.
 // Attribute the kill to the helm whose escort struck the hostile hull.
 const striker=g.captains&&g.ships.find(v=>v.id===s.lastStriker&&!v.faction)
 const helm=g.captains?.[striker?.owner]||g
 const credited=hostile(helm,s)&&s.lastHit!=null&&g.t-s.lastHit<100
 if(!credited&&dist(flagship(g),s)>450)return
 const rank=shipRank(s),count=rank<4?1:rank<12?2:3,total=165+rank*43+Math.floor((s.consignment?.value||0)*.7)
 if(credited){g.kills++;flagship(helm).xp++}
 g.loot??=[]
 for(let i=0;i<count;i++){
  const at=point(s,(i%2?1:-1)*(s.beam*.55+3),s.length*((i+.5)/count-.5)*.79)
  let coins=Math.floor(total/count)+(i<total%count?1:0)
  g.loot.push({...at,id:s.id*4+i,wreckId:s.id,materials:manifest(s.merchant||s.kind===8?'warehouse':'wreck',1+Math.floor(rank/8)),drop:i===0?(rank>=19?'legend':rank>=12?'elite':'wreck'):null,coins,wood:1+Math.floor(rank/6),age:0,collected:null})
 }
 if(dist(flagship(g),s)<450)note(s.name+' sunk  ·  Sail over the floating treasure')
}
export function deliverChest(g,chest,collector,note=()=>{}){
  if(chest.delivered)return
  chest.delivered=true
  g.gold+=chest.coins;g.wood+=chest.wood
  const battle=g.council?.battle
  if(battle){battle.coins+=chest.coins;battle.timber+=chest.wood}
  const mission=g.council?.captains.find(a=>a.mission?.token===collector.campaignOrder)?.mission
  if(mission&&collector.campaignOrder){
   mission.crates=(mission.crates||0)+1
   mission.recovered=(mission.recovered||0)+chest.coins
  }
  const loot=chest.drop&&g.reward?.(chest.drop,'wreck:'+chest.id)
  const who=!collector.deck?'Lifeboat':collector===flagship(g)?'Flagship':collector.name
  note(who+' recovered '+chest.coins+' gold · '+chest.wood+' timber'+unpack(g,chest)+(loot?' · '+loot:''))
}
export function salvage(g,dt,note,sound,launch){
 if(!g.loot?.length)return
 for(const chest of g.loot){
  chest.age+=dt
  if(chest.collected!=null){chest.collected+=dt*1.55;continue}
  if(chest.age<1.5||chest.age>=300)continue
  const boat=[launch,g.captains?.[1].launchBoat,...(g.cuttings||[])].find(b=>b&&!b.raid&&b.hp>0&&!b.faction&&!b.dock&&!b.lower&&!b.lowering&&(!b.salvaging||!b.cargo&&b.search?.chest===chest.id)&&dist(b,chest)<=5)
  let collector=boat
  if(!boat)for(const s of g.ships){
   if(s.faction||s.consignment||s.convoyGuard||!active(s)||Math.abs(s.x-chest.x)>s.length)continue
   const v=local(s,chest)
   if(Math.hypot(v.x,Math.max(0,Math.abs(v.z)-s.length*.32))>s.beam*.5+9)continue
   collector=s
   break
  }
  if(!collector)continue
  chest.collected=0
  chest.pickup={x:collector.x,z:collector.z,deck:collector.deck||.75}
  if(collector.salvaging){
   collector.cargo={...chest}
   delete collector.search
   continue
  }
  const owner=g.captains?.find(v=>collector===v.launchBoat||collector.owner===v.seat)||g
  deliverChest(owner,chest,collector,owner.note||note)
  sound.play('coin')
 }
 g.loot=g.loot.filter(c=>c.age<300&&(c.collected==null||c.collected<1))
 for(const v of g.captains||[g])if(v.course?.chest!=null&&!g.loot.some(c=>c.id===v.course.chest&&c.collected==null)){
  v.course=null;flagship(v).sail=0
 }
}
export function recover(g,id){
 const f=flagship(g),loot=g.loot.filter(c=>c.collected==null&&(id==null||id===c.id))
 const chest=loot.sort((a,b)=>dist(a,f)-dist(b,f))[0]
 if(!chest)return false
 g.fast=false;g.course={x:chest.x,z:chest.z,name:'Salvage',chest:chest.id}
 return true
}
export function siegeTarget(g,s,note){
 let p=g.ports[s.patrol]
 if(!p||!hostile(g,p)){s.mission=p?.owned?'Patrol':'Follow';return null}
 let defenders=guards(g,p)
 if(!defenders.length){
  if(dist(s,p)<p.r+155&&!s.landing&&(s.campaignOrder?s.landedOn!==s.campaignOrder:s.assaultedPort!==p.id)){
   s.landing={port:p.id,left:Math.max(0,s.crew-4)+(s.assault||0)+(s.musketeers||0)}
   if(s.campaignOrder)s.landedOn=s.campaignOrder
   else s.assaultedPort=p.id
  }
  return null
 }
 return defenders.reduce((a,b)=>dist(s,a)<dist(s,b)?a:b)
}
export function safePassage(g,course=g.course){
 if(!course||g.link||g.dock!=null)return false
 let f=flagship(g)
 if(!active(f)||f.struckAt>g.t-8||f.underFireUntil>g.t||g.invasion||f.fire||f.holes.some(h=>!h.patched))return false
 // Explicit island travel runs until an attack. Keep the wider safety
 // perimeter for hunts and other courses near an enemy fleet.
 if(course.portId!=null)return true
 return !g.ships.some(s=>active(s)&&hostile(g,s)&&dist(s,f)<355)&&
  !g.ports.some(p=>hostile(g,p)&&p.fort>0&&dist(p,f)<p.r+200)
}

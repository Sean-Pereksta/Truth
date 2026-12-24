import {active,classes,shipRank,dist,enemy,flagship,hostile,houses,spawn} from './voyage.js'
import {launchSite} from './harbor.js'

export const council=g=>g.council??={
 captains:[],warrants:[],reports:[],serial:0,priority:'Balanced',infamy:0,nextHunt:0,
 reserves:houses.map(()=>0),nextReview:Math.floor(g.t/60)*60+60
}
export function dispatchLog(g,title,detail,note,port){
 const reports=council(g).reports
 reports.unshift({at:g.t,title,detail,port})
 reports.length=Math.min(32,reports.length)
 note?.(title)
}
const names=['Black Fin','Sable Tide','Red Beacon','Broken Crown','Night Heron','Brazen Wake','Ashen Rose']
const admirals=['Vale','Redgrave','Correa','Delacroix','Reed','Mercer','Hart']
export const stars=score=>[1,4,8,14,22,32].filter(floor=>score>=floor).length
export const bountyValue=w=>Math.min(350000,Math.round(900+185*w.tonnage+195*w.score*w.score))
export const warrantShips=(g,w)=>g.ships.filter(s=>s.warrant===w.id&&s.faction===w.faction&&active(s))

// A ship can change flags. Pay only for the original hostile hull, once, on
// capture or a credited sinking. Breaking off the chase never grants gold.
export function infamy(g,attacker,points,reason){
 if(!attacker||!active(attacker))return
 const c=council(g)
 if(!attacker.faction){
  c.infamy+=points
  const captain=c.captains.find(a=>a.id===attacker.commodore)
  if(captain)captain.infamy+=points
  return
 }
 let w=c.warrants.find(w=>w.id===attacker.warrant&&w.faction===attacker.faction)
 if(!w){
  const id=++c.serial
  w={id,faction:attacker.faction,name:names[attacker.id%names.length]+' · '+id,commander:admirals[(attacker.id*3+attacker.faction)%admirals.length],score:0,tonnage:0,kills:0,shellings:0,ports:0}
  for(const s of g.ships){
   if(s.faction!==attacker.faction||!active(s)||s.warrant!=null)continue
   if(s===attacker||attacker.conflict&&s.conflict===attacker.conflict||
      attacker.wave&&attacker.wave===s.wave||attacker.guard!=null&&s.guard===attacker.guard){
    s.warrant=id;w.tonnage+=shipRank(s)+1
   }
  }
  c.warrants.push(w)
 }
 w.score+=points
 w[reason]++
}
// A single rolling action record covers overlapping salvos, small arms,
// delayed debris and prizes. Never serialize projectiles, actors or DOM nodes.
function currentAction(g){
 const c=council(g)
 const b=c.battle??={enemy:0,losses:0,hull:0,structure:0,kills:0,crushed:0,guns:0,breaches:0,fires:0,prizes:0,coins:0,timber:0}
 b.at=g.t
 return b
}
export function recordImpact(g,amount,kind,details){
 if(kind==='friendly'||kind==='deflect')return
 const b=currentAction(g)
 b.hull+=details.hull??(kind==='hull'?amount:0)
 b.structure+=details.structure??(kind==='structure'||kind==='collapse'||kind==='destroyed'?amount:0)
 b.kills+=details.kills||0
 if(kind==='crush')b.crushed+=details.kills||0
 b.guns+=details.guns||0
 b.breaches+=details.breaches||0
 b.fires+=details.fires||0
 if((kind==='collapse'||kind==='destroyed')&&g.t>=(b.nextInfamy||0)){
  b.nextInfamy=g.t+12
  infamy(g,flagship(g),1,'shellings')
 }
}
export function actionDetail(b){
 return [[b.losses,'friendly hulls lost'],[b.prizes,'prizes'],[Math.round(b.hull),'hull damage'],
  [Math.round(b.structure),'structural damage'],[b.kills,'casualties'],[b.crushed,'crushed'],
  [b.guns,'guns destroyed'],[b.breaches,'breaches'],[b.fires,'fires started'],
  [b.coins,'g recovered'],[b.timber,'timber recovered']].filter(pair=>pair[0]).map(pair=>pair.join(' ')).join(' · ')
}
export function recordLoss(g,s){
 const killer=g.t-s.struckAt<60&&g.ships.find(q=>q.id===s.lastStriker)
 if(killer&&enemy(g,killer,s)){
  infamy(g,killer,s.merchant?4:shipRank(s)>10?2:1,'kills')
  const a=council(g).captains.find(a=>a.id===killer.commodore)
  if(a?.mission)a.mission.kills++
 }
 const credited=hostile(g,s)&&g.t-s.lastHit<100
 if(credited||!s.faction){
  const b=currentAction(g)
  if(credited)b.enemy++
  else b.losses++
 }
}
export function settleWarrants(g,note){
 const c=council(g)
 const pending=new Map(c.warrants.map(w=>[w.id,w]))
 for(const s of g.ships){
  if(!s.warrant)continue
  const w=pending.get(s.warrant)
  if(!w){delete s.warrant;continue}
  if(s.faction===w.faction&&active(s))continue
  const captured=!s.faction&&s.prize
  if(hostile(g,w)&&(captured||s.faction===w.faction&&g.t-s.lastHit<100)){
   const base=Math.max(1,Math.round(bountyValue(w)*(shipRank(s)+1)/w.tonnage))
   const coins=captured?Math.round(base*1.5):base
   g.gold+=coins
   w.paid=(w.paid||0)+coins;w.rewardAt=g.t
   dispatchLog(g,w.name+' · +'+coins+' g',s.name+(captured?' captured · captor bonus included':' sunk')+' · '+houses[w.faction],note)
   if(stars(w.score)>=5)g.reward?.('legend','warrant:'+w.id)
  }
  delete s.warrant
 }
 c.warrants=c.warrants.filter(w=>w.rewardAt===g.t||warrantShips(g,w).length)
 const tracked=g.course?.warrant
 if(tracked!=null){
  const w=pending.get(tracked),s=w&&hostile(g,w)&&warrantShips(g,w)[0]
  if(!s||g.link||dist(s,flagship(g))<210){
   g.course=null;g.fast=false;flagship(g).sail=0
  }else Object.assign(g.course,{x:s.x,z:s.z})
 }
 if(g.prizes>(c.prizes??g.prizes))currentAction(g).prizes+=g.prizes-c.prizes
 c.prizes=g.prizes
 if(c.battle&&g.t-c.battle.at>25){
  const b=c.battle
  const detail=actionDetail(b)
  if(b.enemy||detail)dispatchLog(g,'Battle report · '+b.enemy+' hostile ships sunk',detail)
  delete c.battle
 }
}

// Rebuild only after a faction has earned the hull price. Never replace
// story flagships or repopulate a port in the middle of an assault.
export function foreignShipyards(g,note){
 const c=council(g),f=flagship(g),stations=new Set()
 for(const s of g.ships)if(active(s)&&s.guard!=null)stations.add(s.guard)
 for(const p of g.ports)if(p.faction&&!p.owned)c.reserves[p.faction]+=18+10*p.level
 for(const [i,name] of houses.entries()){
  if(!i)continue
  let budget=c.reserves[i]
  const ports=g.ports.filter(p=>p.faction===i&&!p.owned&&p.fort>0&&p.id!==31&&!p.battle&&!(p.alarm?.until>g.t)&&
    !g.ships.some(s=>!s.faction&&active(s)&&dist(s,p)<p.r+480))
  if(!ports.length)continue
  const hunter=hostile(g,{faction:i})&&c.infamy>=8&&g.t>=c.nextHunt&&budget>=classes[4].cost
  const p=hunter?ports.sort((a,b)=>dist(a,f)-dist(b,f))[0]:
   ports.filter(p=>!stations.has(p.id)).sort((a,b)=>b.level-a.level)[0]
  if(!p)continue
  const kind=hunter?4:Math.min(9,p.level*2-2)
  if(classes[kind].cost>budget)continue
  if(!p.drydock){
   c.reserves[i]-=classes[kind].cost
   p.drydock={kind,hunter,flag:i,ready:g.t+60}
   if(hunter)c.nextHunt=g.t+240
  }
 }
 for(const p of g.ports){
  const job=p.drydock
  if(!job)continue
  if(p.faction!==job.flag||p.owned){delete p.drydock;continue}
  if(g.t<job.ready||p.battle||p.alarm?.until>g.t)continue
  const at=launchSite(g,p,classes[job.kind])
  if(!at)continue
  delete p.drydock
  const ship=spawn(g,job.kind,at.x,at.z,p.faction)
  ship.patrol=p.id
  if(job.hunter&&hostile(g,p)){
   const criminal=c.captains.filter(a=>a.infamy>0&&g.ships.some(v=>v.commodore===a.id&&!v.faction&&active(v))).sort((a,b)=>b.infamy-a.infamy)[0]
   ship.bountyHunter=g.ships.find(s=>criminal&&s.commodore===criminal.id&&!s.faction&&active(s))?.id||g.flag
   ship.personality='Hunter'
   dispatchLog(g,houses[p.faction]+' dispatched a hunter','Target · '+(criminal?.name||f.name)+' · Departure from '+p.name,note)
  }else ship.guard=p.id
 }
}

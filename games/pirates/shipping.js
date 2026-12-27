import {active,bearing,classes,dist,flagship,goods,hostile,navigate,point,spawn,specialty,speed} from './voyage.js'
import {launchSite} from './harbor.js'
import {dispatchLog,council} from './notoriety.js'
import {passage,anchorage,harborRoute} from './passage.js'
import {standing,buildingStep} from './development.js'

export const freightFee=85
export const merchantShips=g=>g.ships.filter(s=>s.consignment&&active(s)&&!s.delivered)
export const outbound=(g,p)=>merchantShips(g).find(s=>s.consignment.from===p.id)
export function partners(g,p){
 return g.ports.filter(q=>q!==p&&(p.owned?!hostile(g,q):q.faction===p.faction&&!q.owned))
  .sort((a,b)=>dist(a,p)-dist(b,p))
}
export function quote(g,p,other){
 const routes=other?[other]:partners(g,p)
 const port=routes.find(q=>q.id===p.exportPort)||routes[0]
 if(!port||p===port||p.owned&&hostile(g,port))return
 let product=specialty(p)
 // Leave a local reserve. Never ship the last food before a blockade.
 if(p.stock[product]<14)product=p.stock.indexOf(Math.max(...p.stock))
 const crates=Math.max(0,Math.min(9+p.level+(standing(p,3)?4:0),Math.floor(p.stock[product]-8)))
 const value=Math.round(crates*(21+Math.min(28,dist(p,port)/70))*(standing(p,0)?1.2:1)*(p.province?.governor==='Merchant'?1.12:1))
 return {port,product,crates,value}
}
export function sendShipment(g,p,other,foreign=false){
 if(!p||g.ports[p.id]!==p||!p.owned!==foreign)return 'Harbor unavailable'
 if(outbound(g,p)||g.t<p.nextSailing)return 'Cargo already under way or loading'
 if(!foreign&&g.gold<freightFee)return 'The charter costs '+freightFee+' g'
 if(merchantShips(g).filter(s=>!!s.faction===foreign).length>=(foreign?3:8))return 'All merchant crews are at sea'
 const q=quote(g,p,other)
 if(!q||q.crates<6)return 'No open route with enough surplus'
 const {port,product,crates,value}=q
 if(g.ports[port.id]!==port)return 'Check the destination'
 const at=launchSite(g,p,classes[8])
 if(!at)return 'Harbor congested'
 const hull={...classes[8],kind:8,...at,rig:1,refit:[0,0,0,0,0],flood:0,a:bearing(at,port)}
 const route=passage(g.ports,hull,anchorage(port,hull,'Trade',false))||harborRoute(g.ports,port,hull,0,1)
 if(!route)return 'No clear shipping lane'
 const ship=spawn(g,8,at.x,at.z,foreign?p.faction:0)
 const insured=!foreign&&standing(p,1)
 const packet=ship.consignment={from:p.id,to:port.id,product,crates,value,departed:g.t,
  expires:g.t+240+route.length/Math.max(.8,speed(ship)*.28),legs:route.points}
 Object.assign(ship,{name:p.name+' · '+goods[product],merchant:true,mission:'Trade',a:hull.a,patrol:port.id})
 if(insured)ship.hp=ship.max=Math.round(ship.max*1.22)
 p.stock[product]-=crates;p.nextSailing=g.t+60
 if(!foreign)g.gold-=freightFee
 if(standing(p,2)||foreign&&p.level>=3){
  const escort=launchSite(g,p,classes[4])
  if(escort){
   const s=spawn(g,4,escort.x,escort.z,ship.faction)
   Object.assign(s,{convoyGuard:ship.id,mission:'Trade',patrol:port.id,name:p.name+' guard',a:hull.a})
   packet.guard=s.id
  }
 }
 const message=ship.name+' → '+port.name
 dispatchLog(g,foreign?'Rich cargo spotted':message,(foreign?message+' · ':'')+crates+' crates · '+value+' g'+(packet.guard?' · Escorted':''),null,p.id)
 return message
}
// Cargo is a physical hull. Pay on arrival only and consume its record
// once, even after a save/load or a prize crew changing its allegiance.
export function steerMerchant(g,s,dt,world,note){
 const q=s.consignment
 if(!q||s.moored||s.sinking||s.raiding)return
 const p=g.ports[q.from],to=g.ports[q.to]
 if(!to||!p||!s.crew||g.t>=q.expires){
  if(!s.faction)dispatchLog(g,'Shipment lost · '+s.name,'The vessel failed to reach port.',note,p?.id)
  s.delivered=true;return
 }
 if(!s.faction&&hostile(g,to)&&!q.returning){
  q.returning=true
  q.legs=[anchorage(p,s,'Trade',false)]
 }
 const goal=q.returning?p:to
 while(q.legs.length>1&&dist(s,q.legs[0])<36)q.legs.shift()
 const end=q.legs[0]
 if(q.legs.length>1||dist(s,end)>38){navigate(g,s,end,dt,10);return}
 s.delivered=true
 goal.stock[q.product]+=q.crates
 if(s.faction){
  council(g).reserves[s.faction]+=q.value
 }else if(!q.returning&&p.owned){
  g.gold+=q.value
  p.freightIncome=(p.freightIncome||0)+q.value
  dispatchLog(g,p.name+' → '+to.name+' · +'+q.value+' g',q.crates+' crates of '+goods[q.product]+' delivered',note,p.id)
 }else dispatchLog(g,'Shipment diverted · '+p.name,'Control of the route changed. No payment received.',note,p.id)
}
export function escortPost(g,s,world,near){
 const ward=world.byId.get(s.convoyGuard)
 if(!ward?.consignment||ward.delivered||!active(ward)||ward.faction!==s.faction){s.delivered=true;return {}}
 let target,d=255
 for(const b of near){
  if(!active(b)||(s.faction?!hostile(g,s)||b.faction:!hostile(g,b)))continue
  const range=dist(b,ward)
  if(range<d){target=b;d=range}
 }
 return {target,station:point(ward,52,32)}
}
export function commerce(g,note){
 if(g.quickBattle||g.commerceAt>g.t)return
 const elapsed=g.t-(g.commerceSince??g.t)
 g.commerceSince=g.t;g.commerceAt=g.t+.5
 for(const p of g.ports)if(p.owned&&p.project){
  const name=buildingStep(p,elapsed)
  if(name)dispatchLog(g,p.name+' · '+name+' complete','The new waterfront site is in service.',note,p.id)
 }
 if(g.t<(g.nextCargo??95))return
 g.nextCargo=g.t+84
 const f=flagship(g)
 const origins=g.ports.filter(p=>!p.owned&&hostile(g,p)&&dist(f,p)<2800&&!(p.alarm?.until>g.t)&&!p.battle)
  .sort((a,b)=>dist(a,f)-dist(b,f))
 for(const p of origins){
  if(g.t<p.nextSailing||dist(p,f)<p.r+260)continue
  const other=partners(g,p)[0]
  if(!other)continue
  sendShipment(g,p,other,true)
  if(outbound(g,p))break
 }
}

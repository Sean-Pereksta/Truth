import {active,dist,flagship,hostile,houses} from './voyage.js'
import {prepareOrder,sendOrder} from './expedition.js'
import {roster,selection,assessment} from './flotillas.js'
import {council,dispatchLog} from './notoriety.js'
import {complement} from './shore-war.js'
import {planPassage} from './passage.js'
import {guards} from './empire.js'
import {resetTactics} from './tactics.js'

export const termsPrice=p=>1800+650*p.level+20*Math.ceil(p.fort)
const approaches=['Invade','Bombard','Land','Blockade','Terms']
export const siegeShips=(g,op)=>g.ships.filter(s=>active(s)&&!s.faction&&op.ships.includes(s.id)&&
 s.siegeCall===op.id)
const failed=error=>({error})
// Cancel only future waves. Boats at sea and soldiers on the island
// remain real units and never return to the crew count by changing orders.
function standDownFlag(g,id){
 const f=flagship(g)
 if(g.course?.operation===id){g.course=null;f.sail=0}
 if(f.landing?.operation===id)delete f.landing
 if(f.siegeCall===id){
  if(f.siegeHold!=null&&f.deckOrder==='Hold')f.deckOrder=f.siegeHold
  delete f.siegeHold;delete f.siegeCall;delete f.flankPort
 }
}
function cede(g,p,gold,note){
 const old=p.faction,ships=guards(g,p),bank=council(g)
 const next=g.ports.filter(q=>q!==p&&!q.owned&&q.faction===old).sort((a,b)=>dist(p,a)-dist(p,b))[0]
 g.gold-=gold
 bank.reserves[old]+=gold
 for(const s of ships){
  delete s.guard
  if(next){s.patrol=next.id;s.guard=next.id}
  s.safeConduct=g.t+45
  s.departure=next?.id
 }
 if(g.target===-1-p.id||ships.some(s=>s.id===g.target))g.target=null
 p.owned=true;p.faction=0;p.color=flagship(g).color
 delete p.alarm;delete p.occupation;delete p.outpost;delete p.battle
 const result=p.name+' · '+(gold?'Terms accepted':'Blockade lifted')+' · '+houses[old]+(gold?' received '+gold+' g':' withdrew')
 dispatchLog(g,result,'The former garrison and its ships have safe passage.',null,p.id)
 return {message:result}
}
export function callOrders(g,call,port,target,note=()=>{}){
 const {kind,approach,ids}=call,f=flagship(g),siege=kind==='Siege',action=siege?approach:kind
 const line=kind==='Port'||kind==='Starboard',flag=ids.has(g.flag)
 const rows=roster(g),group=selection(rows,new Set(rows.filter(r=>r.ships.length).map(r=>r.key)),ids)
 const ships=group.flatMap(r=>r.ships)
 if(!ships.length||ships.length!==ids.size)return failed('The fleet changed · review your selection')
 if(g.link)return failed('Finish boarding first')
 if(ships.some(s=>!s.crew||s.detached||s.moored||s.landing||s.freight))return failed('A ship is no longer available')
 if(flag&&!line&&!siege)return failed('Choose an escort for this order')
 if(siege||kind==='Defend'||kind==='Patrol'){
  if(!port||g.ports[port.id]!==port||siege!==!!hostile(g,port))return failed('Island allegiance changed')
  if(siege&&(!approaches.includes(action)||port.owned))return failed('Choose a hostile port')
 }else if(!['Port','Starboard','Capture','Raid','Attack'].includes(kind)||!target||!g.ships.includes(target)||
  !active(target)||!hostile(g,target))return failed('Choose a hostile ship')
 if(action==='Terms'){
  if(port.battle?.hero?.hp>0||port.battle?.units.some(u=>!u.foe&&u.hp>0)||g.cuttings?.some(b=>b.goal===port.id&&!b.returning))
   return failed('Recall troops before offering terms')
  const price=termsPrice(port)
  if(g.gold<price)return failed('Terms require '+price+' gold')
  const result=cede(g,port,price,note)
  updateOperations(g,0,note)
  return result
 }
 if(action==='Bombard'&&!port.fort)return failed('Shore guns already disabled')
 if(['Land','Invade'].includes(action)&&!ships.some(s=>complement(s)>(s.boatsLost||0)&&assessment([s]).troops))
  return failed('No troops or landing boats available')
 // Check every route before withdrawing any vessel from existing duties.
 const escorts=group.filter(r=>!r.lead)
 const route=flag&&siege?planPassage(g,[f],port,action,{flank:action==='Land'}):null
 if(route?.error)return route
 const plan=escorts.length?prepareOrder(g,escorts,action,{port,target,flank:action==='Land'}):null
 if(plan?.error)return plan
 let message=plan?sendOrder(g,escorts,plan,note):''
 if(line){
  g.target=target.id
  if(flag){g.fast=false;g.course={x:target.x,z:target.z,name:target.name,lineSide:kind==='Port'?-1:1,hunt:target.id}}
  message=kind+' guns to bear · '+target.name
 }
 if(siege){
  if(flag&&f.siegeCall)standDownFlag(g,f.siegeCall)
  const id=++council(g).serial
  const op={id,port:port.id,kind:action,ships:[...ids],started:g.t,supply:100}
  ;(g.operations??=[]).unshift(op)
  for(const s of ships){
   s.siegeCall=id
   if(s===f&&action==='Land'){
    f.siegeHold=f.deckOrder||'Defend';f.deckOrder='Hold'
   }else if(action==='Land'){
    delete s.landing
    s.stealthPost=port.id
    s.previousDeckOrder=s.deckOrder||'Defend';s.deckOrder='Hold'
   }
  }
  if(flag){
   const via=route.paths[f.id].slice()
   g.fast=false;g.course={...via.pop(),via,name:port.name,operation:id,port:port.id}
  }
  message='Siege called · '+port.name+' · '+ships.length+' ships'
 }
 return {message,sailing:flag}
}
export function switchSiege(g,op,kind,note){
 if(!g.operations?.includes(op))return failed('That siege has ended')
 const ships=siegeShips(g,op),port=g.ports[op.port]
 if(kind==='Recall'){
  const rows=roster(g),ids=new Set(ships.filter(s=>s.id!==g.flag).map(s=>s.id))
  if(ids.size){
   const group=selection(rows,new Set(rows.filter(r=>r.ships.length).map(r=>r.key)),ids)
   const plan=prepareOrder(g,group,'Recall')
   if(plan.error)return plan
   sendOrder(g,group,plan,note)
  }
  standDownFlag(g,op.id)
  g.operations.splice(g.operations.indexOf(op),1)
  return {message:'Fleet recalled · '+port.name}
 }
 if(kind===op.kind)return failed('Already under way')
 // A rejected change must not cancel the pending launch.
 const pending=ships.filter(s=>s.landing?.port===op.port).map(s=>[s,s.landing])
 for(const [s] of pending)delete s.landing
 const result=callOrders(g,{kind:'Siege',approach:kind,ids:new Set(ships.map(s=>s.id))},port,null,note)
 if(result.error)for(const [s,order] of pending)s.landing=order
 else if(g.operations.includes(op))g.operations.splice(g.operations.indexOf(op),1)
 return result
}
export function updateOperations(g,dt,note){
 if(!g.operations?.length)return
 for(let i=g.operations.length-1;i>=0;i--){
  const op=g.operations[i],p=g.ports[op.port],ships=siegeShips(g,op)
  if(p&&hostile(g,p)&&ships.length){
   if(op.kind==='Land')for(const s of ships){
    if(s.siegeHold!=null&&p.alarm?.until>g.t){
     if(s.deckOrder==='Hold')s.deckOrder=s.siegeHold
     delete s.siegeHold
    }
    if(s.stealthPost===p.id&&!s.passage?.length){
     s.landing={port:p.id,left:assessment([s]).troops,chart:true,stealth:true}
     delete s.stealthPost
    }
   }
   if(op.kind==='Blockade'){
    const on=ships.filter(s=>dist(s,p)<p.r+225).length
    op.supply=Math.min(100,op.supply+dt*(on?-(1.25+Math.min(4,on-1)*.3):.5))
    if(op.supply<=0&&!p.battle?.units.some(u=>!u.foe&&u.hp>0))note(cede(g,p,0,note).message)
   }
   if(!p.owned)continue
  }
  for(const s of ships){
   if(s.id===g.flag){standDownFlag(g,op.id);continue}
   delete s.siegeCall
   if(!s.campaignOrder){
    resetTactics(s);s.mission=p?.owned?'Patrol':'Follow'
   }
  }
  g.operations.splice(i,1)
 }
}

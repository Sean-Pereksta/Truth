import {active,classes,dist,hostile,shipRank} from './voyage.js'
import {availableChest} from './salvage.js'
import {dispatchLog} from './notoriety.js'

// Look for affordable fights on the campaign clock. Only the actual
// gunnery, wreck and salvage systems may inflict damage or pay the fleet.
const reach=3600
export const gunsReady=s=>s.kind===20||s.sideOrders?.port!=='hold'||s.sideOrders?.starboard!=='hold'
export const distress=s=>s.hp<s.max*.22||s.flood>.6||s.fire>.55
const vulnerable=s=>s.merchant||s.hp<s.max*.6||s.flood>.3||s.rig<.46||s.crew<classes[s.kind].crew*.3
function power(s){
 const guns=s.kind===20?65:s.guns
 const hands=Math.min(1,s.crew/(classes[s.kind].crew*.6))
 return (guns+4+.14*s.crew+.25*s.musketeers)*(.35+.65*hands)*
  (.25+.75*s.hp/s.max)*(1-.62*s.flood)*(.75+.25*s.rig)
}
const exposed=(g,s)=>s&&s.faction&&active(s)&&hostile(g,s)&&!s.moored&&!s.detached&&
 s.id!==g.link&&!g.captains?.some(v=>v.link===s.id)

// Count threats before valuing a prize. Allow a damaged straggler with
// one light escort only where the squadron can handle them both.
function odds(g,b,force){
 if(!exposed(g,b))return 0
 const weak=vulnerable(b)
 let opposition=power(b),escorts=0
 if(opposition>force)return 0
 for(const p of g.ports){
  if(p.fort>0&&hostile(g,p)&&dist(p,b)<p.r+155)return 0
 }
 for(const s of g.ships){
  if(s===b||!s.faction||Math.abs(s.x-b.x)>330||Math.abs(s.z-b.z)>330||
     !active(s)||!hostile(g,s)||dist(s,b)>330)continue
  if(!weak||++escorts>1)return 0
  opposition+=power(s)
 }
 const edge=force/Math.max(1,opposition)
 return edge>=(escorts?1.6:weak?1.07:1.2)?Math.min(edge,4)*(escorts?.54:1)*(weak?1.4:1):0
}
function pick(g,m,lead,force){
 const claimed=new Set(g.council.captains.map(c=>c.mission?.target))
 let best=0,target
 for(const b of g.ships){
  if(!b.faction||!active(b)||!hostile(g,b)||claimed.has(b.id)||b.id===m.skip&&g.t<m.retry)continue
  const d=dist(lead,b)
  if(d>reach)continue
  const value=odds(g,b,force)*(165+43*shipRank(b))/(d+500)
  if(value>best){best=value;target=b}
 }
 return target
}
function release(g,m,ships,withdraw){
 m.skip=m.target;m.retry=g.t+60
 delete m.target;delete m.recoverUntil
 m.phase=withdraw?'Withdrawing':'Searching'
 m.name='Open water'
 m.nextScan=g.t+(withdraw?12:2)
 for(const s of ships){
  delete s.orderTarget;delete s.search
  s.mission='Follow';s.task='Disengage'
 }
}
export function privateerTick(g,a,ships,note){
 const m=a.mission
 if(g.t<m.nextScan)return
 const lead=ships[0]
 // An assigned ship on the far side of the world cannot help yet.
 const force=ships.reduce((sum,s)=>sum+(s.crew&&gunsReady(s)&&dist(lead,s)<510?power(s):0),0)*
  (.65+.003*a.gunnery+.0015*a.discipline)
 if(m.target==null){
  const b=pick(g,m,lead,force)
  if(!b){
   m.phase='Searching';m.nextScan=g.t+4+a.id*.15
   return
  }
  m.target=b.id;m.name=b.name;m.startedChase=g.t
  m.initialGold=m.recovered
  for(const s of ships){
   s.mission='Privateer';s.task='Focus';s.orderTarget=b.id
  }
 }
 const b=g.ships.find(s=>s.id===m.target)
 if(b&&active(b)){
  const d=dist(lead,b)
  if(!odds(g,b,force)||d>reach+500||g.t-m.startedChase>450)
   return release(g,m,ships,true)
  m.phase=d<265?'Engaging':'Pursuing'
  return
 }
 // Only pursue real crates belonging to this wreck. A capture, despawn
 // or unrelated kill never generates synthetic treasure or a second payout.
 const chest=g.loot?.find(c=>c.wreckId===m.target&&availableChest(c))
 if(!chest||g.t>=m.recoverUntil){
  const gold=m.recovered-m.initialGold
  if(gold>0)dispatchLog(g,a.name+' · +'+gold+' g recovered',m.name+' · '+m.recovered+' g on this hunt',note)
  return release(g,m,ships,false)
 }
 if(g.ships.some(s=>s.faction&&hostile(g,s)&&active(s)&&dist(s,chest)<275&&power(s)>force*.5))
  return release(g,m,ships,true)
 m.phase='Recovering gold'
 m.recoverUntil??=g.t+100
 for(const s of ships){
  delete s.orderTarget
  s.mission='Follow';s.task='Disengage'
  if(!s.search&&dist(s,chest)<=500)
   s.search={x:chest.x,z:chest.z,wreckId:m.target,until:m.recoverUntil}
 }
}

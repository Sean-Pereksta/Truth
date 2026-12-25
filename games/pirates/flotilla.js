// Secondary grapnels persist by ship ID. The two ends of the captain's
// original grapple remain authoritative for the prize and its boarding zones.
import {dist,active,enemy,flagship,local,point,wrap,clamp,hostile,classes,capacity,visitingPort} from './voyage.js'
import {hookRange,haulTime,capital} from './grapple-watch.js'
import {sendGrapplers,raidsOn} from './raid-boats.js'
import {towGrapple,collideShips} from './collisions.js'
import {swingRoute,clearLine} from './traversal.js'
import {reinforce,recallReinforcements} from './boarding.js'
import {transferSoldier} from './soldiers.js'

const byId=(g,id)=>g.ships.find(s=>s.id===id)
const touching=(g,id)=>(g.tethers||[]).filter(t=>t.base===id||t.ship===id)
const flank=(t,id)=>t.base===id?t.side:-t.side
const other=(g,t,id)=>byId(g,t.base===id?t.ship:t.base)
const grappled=g=>g.link!=null&&!g.launchAfloat&&g.launchRaid==null&&g.cutOff==null
const primary=(g,s)=>grappled(g)&&(s.id===g.flag||s.id===g.link)
const belongs=(g,s)=>grappled(g)&&(primary(g,s)||touching(g,s.id).some(t=>t.party===g.link))
const full=(g,s,side)=>primary(g,s)&&(s.id===g.flag?g.side:-g.side)===side||touching(g,s.id).some(t=>flank(t,s.id)===side)
function moor(s,id){
 if(!s.moored)Object.defineProperty(s,'moored',{value:new Set(),configurable:true})
 s.moored.add(id)
}
export const linkedPair=(a,b)=>!!a.moored?.has(b.id)

export function grappleFleet(g,s,prey){
 if(g.captains?.some(v=>v!==g&&(v.flag===prey?.id||v.link===prey?.id)))return false
 if(!s||!prey||s===prey||!active(s)||!active(prey)||s.id===g.flag||s.id===g.link||prey.id===g.launchRaid||prey.id===g.cutOff||s.moored||s.detached||
   touching(g,s.id).length||s.parts?.ropes>=1||
   s.crew<5||s.castOffUntil>g.t||prey.castOffUntil>g.t||dist(s,prey)>hookRange(s))return false
 const participant=belongs(g,prey)
 const ordered=!s.faction&&s.orderTarget===prey.id&&['Board','Capture','Grapple'].includes(s.task)
 // The two sides of a prize can be winched independently. Never allow a
 // third hull to use an AI-only casualty roll to steal a contested ship.
 if(!participant){
  if(prey.id===g.flag||!enemy(g,s,prey)||prey.detached||capital(prey)&&!ordered)return false
  if(!ordered&&(prey.moored||touching(g,prey.id).length||raidsOn(g,prey)))return false
  if(ordered&&touching(g,prey.id).some(t=>!t.ordered||t.base!==prey.id))return false
 }
 if(participant&&(g.t<g.winched||s.faction&&s.faction!==g.league&&!hostile(g,s)))return false
 const side=local(prey,s).x<0?-1:1
 if(full(g,prey,side))return false
 const t={base:prey.id,ship:s.id,side,ordered,anchorDamaged:prey.parts?.ropes>=1,grappleAt:g.t,winched:g.t+haulTime(s),next:g.t+3,party:participant?g.link:null}
 ;(g.tethers??=[]).push(t)
 moor(prey,s.id);moor(s,prey.id)
 return true
}

function release(g,t){
 const a=byId(g,t.base),b=byId(g,t.ship)
 for(const s of [a,b]){
  if(!s)continue
  s.moored?.delete(s===a?t.ship:t.base)
  if(!s.moored?.size){delete s.moored;s.castOffUntil=g.t+16}
 }
 g.tethers=g.tethers.filter(u=>u!==t)
 if(t.party==null)return
 // Only detach unlanded sailors. Those already on the prize keep fighting.
 const f=g.boarding
 if(f&&b)recallReinforcements(f,b)
 for(const next of g.tethers)if(next.base===t.ship)release(g,next)
}
export function releaseEscort(g,s){
 for(const t of touching(g,s.id))if(t.ship===s.id&&t.party==null)release(g,t)
}
export function leaveNetwork(g){
 for(const t of [...g.tethers||[]])if(t.party!=null&&g.tethers.includes(t))release(g,t)
 delete g.boarding
}
export function enlist(g,f){
 if(f&&g.cutOff==null&&g.boarding!==f)Object.defineProperty(g,'boarding',{value:f,configurable:true})
}
function musterSupport(g){
 const core=[flagship(g),byId(g,g.link)]
 if(!core.every(s=>s&&active(s)))return
 const extended=core.concat(g.tethers.filter(t=>t.party===g.link).map(t=>byId(g,t.ship)).filter(Boolean))
 if(extended.length>=6)return
 let pair,nearest=52
 for(const a of g.ships){
  if(g.captains&&(!a.faction&&a.owner!==g.seat||g.captains.some(c=>c.flag===a.id||c.link===a.id))||!active(a)||a.moored||a.crew<5||core.includes(a)||a.castOffUntil>g.t||a.mission==='Trade')continue
  if(!a.faction&&(a.role==='gunship'||['Screen','Raid','Assault','Disengage'].includes(a.task)))continue
  if(a.faction&&g.incoming)continue
  for(const b of extended){
   if(a.faction&&b.id===g.flag)continue
   const d=dist(a,b)
   if(d>=nearest||full(g,b,local(b,a).x<0?-1:1))continue
   if(a.faction&&a.faction!==g.league&&!hostile(g,a))continue
   nearest=d;pair=[a,b]
  }
 }
 if(pair)grappleFleet(g,...pair)
}
function routeToDeck(g,s,host){
 const chain=[],seen=new Set()
 while(s&&s!==host&&!seen.has(s.id)){
  seen.add(s.id)
  const t=g.tethers.find(t=>t.ship===s.id)
  const next=t?byId(g,t.base):primary(g,s)?host:null
  if(!next||t&&g.t<t.winched)return null
  const side=local(s,next).x<0?-1:1
  const route=swingRoute(s,next,side)
  if(!route)return null
  chain.push(route);s=next
 }
 return s===host?chain:null
}
function coordinatedWave(g,t,target,source,note){
 if(g.t<t.next||g.t<t.winched)return
 const n=g.t-t.grappleAt>100?0:sendGrapplers(g,source,target,t.side)
 if(!n){
  release(g,t)
  source.raidDispatched=true
  return
 }
 t.sent=true;t.next=g.t+(source.role==='galley'?3.7:5)
 note(source.name+' · '+n+' crossing to '+target.name)
}
function resolveRaid(g,t,a,b,note){
 if(g.t<t.next)return
 t.next=g.t+2.2
 // Resolve AI-only boarding in watches. Crew lost here stay lost when
 // the area returns to full simulation. The Dread Admiral is player-only.
 const strength=s=>Math.sqrt(s.crew)+s.assault*.9+s.musketeers*.65
 const raiders=strength(b),guards=strength(a)
 a.crew=Math.max(0,a.crew-Math.ceil(raiders*.39))
 b.crew=Math.max(0,b.crew-Math.ceil(guards*.34))
 if(a.crew<=2&&b.crew>6){
  a.faction=b.faction;a.color=b.color;a.patrol=b.patrol;a.order='Repair';a.mission='Follow'
  delete a.guard;delete a.raid;delete a.task;delete a.orderTarget
  a.crew+=3;b.crew-=3
  if(g.captains)a.owner=b.owner
  if(!b.faction){a.prize=true;note(b.name+' captured '+a.name)}
  release(g,t)
 }else if(b.crew<=4||g.t-t.grappleAt>48)release(g,t)
}
export function towFleet(g,dt,note=()=>{}){
 g.tethers??=[]
 if(grappled(g)&&g.t>=g.winched&&!(g.scanBoarders>g.t)){
  g.scanBoarders=g.t+.75
  musterSupport(g)
 }
 if(!g.tethers.length)return
 for(const t of [...g.tethers]){
  if(!g.tethers.includes(t))continue
  const a=byId(g,t.base),b=byId(g,t.ship)
  // If the captain joins a fleet assault, surviving escorts reinforce
  // the same live encounter instead of running a second capture.
  if(a&&b&&t.ordered&&t.party==null&&grappled(g)&&a.id===g.link){
   if(t.side===-g.side||b.detached){release(g,t);continue}
   t.party=g.link;t.sent=false
  }
  if(!a||!b||a.id===g.launchRaid||b.id===g.launchRaid||a.id===g.cutOff||b.id===g.cutOff||!active(a)||!active(b)||
     a.parts?.ropes>=1&&!t.anchorDamaged||b.parts?.ropes>=1||t.party!=null&&(!grappled(g)||t.party!==g.link)||
     t.party==null&&(primary(g,a)||primary(g,b)||!enemy(g,a,b))||dist(a,b)>Math.max(85,(a.length+b.length)*.64)){
   release(g,t);continue
  }
  t.anchorDamaged=a.parts?.ropes>=1
  moor(a,b.id);moor(b,a.id)
  if(t.party==null&&t.ordered&&(!['Capture','Board','Grapple'].includes(b.task)||b.orderTarget!==a.id)){
   release(g,t);continue
  }
  if(t.party==null&&(!t.ordered||g.tethers.find(v=>v.base===a.id)===t)){
   const world={...t,incoming:true,t:g.t,flag:g.flag,link:b.id,emit:g.emit,dock:g.dock}
   towGrapple(world,a,b,dt);t.winched=world.winched
   if(t.ordered)coordinatedWave(g,t,a,b,note)
   else if(g.t>=t.winched)resolveRaid(g,t,a,b,note)
   continue
  }
  // A second winch must not displace the primary tow. Preserve its motion
  // while each reinforcing hull aligns to its own open side of the chain.
  if(g.t<t.grappleAt+.48)continue
  const goal=point(a,t.side*((a.beam+b.beam)*.5+5.15),0)
  const turn=wrap(a.a-b.a),d=dist(b,goal),k=Math.min(1,dt*16/Math.max(.01,d))
  b.speed=b.sail=b.slip=b.spin=0
  b.a+=clamp(turn,-dt*1.45,dt*1.45)
  b.x+=(goal.x-b.x)*k;b.z+=(goal.z-b.z)*k
  // A turning reinforcement still has a physical hull while winching.
  // Resolve this contact against the new arrival alone, keeping the
  // original boarding pair and anyone crossing between them together.
  if(d>.48||Math.abs(turn)>.05){
   const x=a.x,z=a.z
   if(collideShips(g,a,b,0)){
    b.x-=a.x-x;b.z-=a.z-z
    a.x=x;a.z=z
   }
  }
  if(d>.48||Math.abs(turn)>.05){t.winched=g.t+.12;continue}
  if(t.party==null){coordinatedWave(g,t,a,b,note);continue}
  const f=g.boarding
  if(!f||!f.released||t.sent||g.t<t.winched||g.t<g.winched)continue
  const route=routeToDeck(g,b,f.host)
  if(route&&reinforce(f,b,route,hostile(g,b))){
   t.sent=true;note(b.name+' sends '+(hostile(g,b)?'hostile boarders':'reinforcements'))
  }
 }
}

function choices(g,h){
 if(!h||h.level||h.climb||h.swimming||h.swing||h.air||h.onSteps||!grappled(g))return []
 const s=h.host,links=touching(g,s.id).filter(t=>g.t>=t.winched&&t.party===g.link)
 if(primary(g,s)&&g.t>=g.winched)links.push({base:g.flag,ship:g.link,side:g.side,primary:true})
 const side=Math.sign(h.x)||1
 return links.sort((a,b)=>side*(flank(b,s.id)-flank(a,s.id)))
}
export function changeDeck(g,h){
 const t=choices(g,h)[0]
 if(!t)return null
 return swingRoute(h.host,other(g,t,h.host.id),flank(t,h.host.id),h.z)
}
export function runningLeap(g,h){
 if(!h.sprinting||h.attack||h.route||h.stun>0||h.climb||h.stair||h.mount)return null
 const s=h.host,side=Math.sign(h.x)
 if(side*h.x<s.beam*.18||side*Math.sin(h.a)>-.45)return null
 const lane=changeDeck(g,h)
 if(!lane||Math.sign(lane.from.x)!==side||Math.abs(lane.from.z-h.z)>1.45)return null
 const d=dist(point(s,h.x,h.z),point(lane.target,lane.to.x,lane.to.z))
 const rise=lane.target.deck-s.deck
 if(rise>1.25||d>9.5||!clearLine(s,0,h,lane.from))return null
 lane.from={x:h.x,z:h.z}
 lane.leap=true
 lane.duration=clamp(d/9,.55,1.1)
 return lane
}
export function cutLine(g,h){
 if(h.host.id!==g.flag&&h.host.id!==g.link)return false
 const t=choices(g,h).find(t=>!t.primary&&flank(t,h.host.id)*h.x>0)
 if(!t||Math.abs(h.x)<h.host.beam*.18)return false
 release(g,t);return true
}
export function boardingHint(g,h,f){
 if(!h||h.host.r)return ''
 if(h.swimming)return h.swimming.climbing?'Climbing the rope ladder':'Swim to a rope ladder · '+Math.ceil(h.swimming.air)+' s'
 if(h.climb)return 'K · Descend   Space · Drop'
 if(h.level){
  const s=h.host
  return (h.level===1&&h.z>.32*s.length?'Captain’s quarters':h.level===s.rows&&h.z<-.23*s.length?'Cargo hold':'Gun deck '+h.level)+' · U ascend'
 }
 const links=f?.released?choices(g,h):[]
 if(links.length)return 'B · Swing to '+other(g,links[0],h.host.id).name+(links[0].primary||!primary(g,h.host)?'':'   G · Cut rope')
 return ''
}
const captains=['Inez Ward','Tom Bell','Abel Frost','Nell Quill']
function value(s){
 const hull=classes[s.kind]
 return Math.floor((hull.prizeValue??hull.cost)*(.22+.26*s.hp/s.max))
}
export function prizeDesk(g){
 const prizes=g.ships.filter(s=>(!g.captains||s.owner===g.seat)&&s.prize&&s.id!==g.flag&&!s.faction&&active(s))
 if(!prizes.length)return ''
 return '<h3>Captured ships</h3>'+prizes.map(s=>{
  const button=(label,act)=>'<button data-do="prize:'+act+':'+s.id+'">'+label+'</button>'
  const title=String(s.name).replace(/[&<>"']/g,'')
  return '<div class="row"><span>'+title+' · '+s.crew+' hands<small>Capt. '+captains[s.skipper||0]+' · '+s.assault+' boarders · '+s.musketeers+' marksmen</small></span><div>'+
    button('Change captain','captain')+button('Send 4','add')+button('Recall 4','remove')+
    button('Send marksman','marks')+button('Send boarder','assault')+button('Recall marksman','returnMarks')+
    button('Recall boarder','returnAssault')+button('Release survivors','free')+
    button('Salvage','loot')+button('Sell '+value(s)+' g','sell')+button(s.scuttle?'Confirm scuttle':'Scuttle','sink')+'</div></div>'
 }).join('')
}
export function managePrize(g,what,id){
 const s=byId(g,id),flag=flagship(g)
 if(!s||!s.prize||g.captains&&s.owner!==g.seat||s.faction||s===flag||!active(s)||g.link||s.moored)return 'Finish the engagement first'
 if(dist(s,flag)>145)return 'Bring the prize within 145 m'
 if(what==='captain'){
  s.skipper=((s.skipper||0)+1)%captains.length
  s.mission=['Follow','Defend','Attack','Patrol'][s.skipper]
  return captains[s.skipper]+' takes command · '+s.mission
 }
 if(['marks','assault','returnMarks','returnAssault'].includes(what)){
  const [a,b]=what.startsWith('return')?[s,flag]:[flag,s]
  return transferSoldier(a,b,what.toLowerCase().includes('marks')?'musketeers':'assault')?'Specialist transferred':'Check berths and available soldiers'
 }
 if(what==='add'||what==='remove'){
  const [a,b]=what==='add'?[flag,s]:[s,flag]
  const n=Math.max(0,Math.min(4,a.crew-4,classes[b.kind].crew-b.crew))
  a.crew-=n;b.crew+=n
  return n+' sailors transferred'
 }
 if(what==='free'){
  const n=Math.max(0,Math.min(s.crew-4,s.survivors||0));s.crew-=n;s.survivors=0
  return n+' sailors released'
 }
 if(what==='loot'){
  if(s.looted)return 'Hold already searched'
  s.looted=true
  const n=Math.max(0,Math.min(s.rows+1,capacity(flag)-g.cargo.reduce((a,b)=>a+b,0)))
  g.cargo[9]+=n;g.wood+=2*s.rows
  return 'Recovered '+n+' powder and '+2*s.rows+' timber'
 }
 if(what==='sell'){
  if(g.dock==null&&!visitingPort(g))return 'Dock before selling a prize'
  g.gold+=value(s);g.ships=g.ships.filter(a=>a!==s)
  return 'Prize sold'
 }
 if(what==='sink'){
  if(!s.scuttle){s.scuttle=true;return 'Confirm scuttling to sink this prize'}
  s.hp=0;return 'Prize scuttled'
 }
}

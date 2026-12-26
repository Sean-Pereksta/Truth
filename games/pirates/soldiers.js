import {readPad} from './pads.js'
import {firearmReload,infantryReload} from './armory.js'
import {assaultLimit,musketLimit} from './stations.js'

// A specialty describes a fighting style. Veteran grades belong to the
// occupant of a berth and remain independent of equipment and ship orders.
const shot=(id,name,cost,description,coat,stats)=>({
 id,name,cost,description,coat,roster:'musketeers',style:'marine',damage:74,
 aim:.88,drift:1,range:96,cut:14,hp:74,speed:2.8,...stats,
 load:stats.load==null?infantryReload:firearmReload(stats.load)
})
const blade=(id,name,cost,description,coat,style,stats)=>({
 id,name,cost,description,coat,roster:'assault',style,cut:18,hp:96,speed:3.5,...stats
})
export const specialties=[
 shot('militia','Militia Musketeer',50,'Untrained marksman, cheap reserve',0x8e754d,{style:'aggressive',damage:56,range:71,load:5.6,aim:1.18,drift:1.4,hp:61}),
 shot('pirate','Pirate Gunner',64,'Rushes close, then fires from cover',0x713034,{style:'aggressive',range:41,load:3.25,aim:.53,speed:3.55,drift:1.18,cut:17}),
 shot('naval','Naval Musketeer',90,'Synchronized long volleys',0x345a93,{volley:true,range:112,drift:.75}),
 shot('marine','Marine',106,'Musket and bayonet, guards officers',0x92291f,{bayonet:true,cut:21,hp:93}),
 shot('scout','Carbine Scout',100,'Fastest feet and reload',0x3c7161,{speed:4.36,load:2.64,aim:.6,range:73,damage:62,style:'duelist'}),
 shot('sharpshooter','Sharpshooter',158,'Hunts officers and gunners from high ground',0x1f5340,{sniper:true,range:148,aim:1.38,load:5.8,drift:.41,damage:91}),
 shot('blunder','Blunderbuss Marine',146,'Guards stairs with a close scatter shot',0x4e2756,{pellets:7,range:22,damage:22,aim:.52,load:4.8,hp:92,style:'defensive'}),
 shot('grenadier','Grenadier',164,'Bursts harm clustered troops, including allies',0xa33b20,{range:46,damage:69,blast:2.8,aim:1.1,load:6.1,hp:94}),
 shot('heavy','Heavy Musketeer',181,'Pierces a second target',0x393845,{penetrate:1,range:122,damage:119,load:6.4,speed:2.3,hp:103,style:'heavy'}),
 shot('royal','Royal Marine',214,'Fires in ranks, then closes with bayonet',0xb31d2a,{volley:true,bayonet:true,range:121,damage:91,drift:.65,cut:25,hp:115}),
 shot('elite','Elite Marksman',242,'Exceptional accuracy and target leading',0x153050,{sniper:true,range:166,aim:1.27,load:5.45,drift:.24,damage:117}),
 shot('dragoon','Veteran Dragoon',221,'Runs down exposed shooters',0x2c666d,{style:'duelist',speed:4.1,load:3.2,range:88,drift:.65,cut:23,hp:101}),
 blade('swordsman','Boarding Swordsman',62,'Pressure fighter, fast recovery',0x604e47,'aggressive',{speed:3.6}),
 blade('axe','Heavy Axe Fighter',108,'Slow guard-breaking swings',0x612328,'heavy',{axe:true,cut:29,hp:114,speed:2.68}),
 blade('pike','Pikeman',85,'Thrusts across the front rank',0x4c6636,'defensive',{pike:true,cut:21,speed:3.06}),
 blade('duelist','Duelist',125,'Circles and ripostes',0x6c365d,'duelist',{speed:4.13,cut:20,hp:87}),
 blade('armored','Armored Marine',146,'Absorbs punishment at the gangway',0x31425d,'defensive',{armor:.28,hp:143,cut:19,speed:2.57}),
 blade('veteran','Veteran Pirate',144,'Punishes charging enemies',0x8e3928,'aggressive',{cut:24,hp:116,speed:3.93}),
 blade('guard','Royal Guard',188,'Protects officers with heavy armor',0x782834,'marine',{armor:.23,hp:151,cut:25,speed:3.04}),
 blade('officer','Elite Boarding Officer',234,'Pistol, ripostes and nearby morale boost',0x192f54,'officer',{cut:26,hp:128,speed:3.62}),
 blade('shipguard','Ship Guard',98,'Holds the stairs and blocks heavy blows',0x175556,'defensive',{armor:.18,guardian:true,cut:16,hp:134,speed:3.1}),
 blade('shield','Shield Marine',165,'Shields nearby marksmen from fire',0x143654,'defensive',{armor:.27,shield:true,cut:18,hp:150,speed:2.75}),
 blade('cutter','Rope Cutter',110,'Cuts hostile lines 20% faster, up to three cutters',0x91490f,'aggressive',{axe:true,cut:19,hp:89,speed:4.1})
]
const byId=new Map(specialties.map(r=>[r.id,r]))
export function roleAt(s,roster,index){
 const role=byId.get(s.squads?.[roster]?.[index])
 if(role?.roster===roster)return role
 // Pre-expansion player saves keep the exact stats of regular volunteers.
 // The same enemy's complement is deterministic across detail changes.
 if(!s.faction||!s.length||s.squads?.[roster])return null
 const offset=roster==='assault'?12:0, n=offset?8:12
 return specialties[offset+(s.id*7+index*5+s.kind)%n]
}
const capacity=(s,r)=>r==='assault'?assaultLimit(s):musketLimit(s)
const grades=(s,r)=>Array.from({length:s[r]||0},(_,i)=>s.training?.[r]?.[i]||1)
const specialtyIds=(s,r)=>Array.from({length:s[r]||0},(_,i)=>roleAt(s,r,i)?.id||null)
function writeTeam(s,r,ids,levels){
 s.squads??={}
 s.squads[r]=ids
 s.training??={}
 s.training[r]=levels
 s[r]=ids.length
}
export function hireSoldier(g,s,index){
 const role=specialties[index]
 if(!role||!s||s.faction||s.sinking||!(s.hp>0))return 'No berth available.'
 const r=role.roster
 if(s[r]>=capacity(s,r))return 'Specialist berths full.'
 if(!(g.gold>=role.cost))return 'Not enough gold.'
 writeTeam(s,r,[...specialtyIds(s,r),role.id],[...grades(s,r),1])
 g.gold-=role.cost
 return role.name+' joined '+s.name+'.'
}

// Standard, ungraded marines and riflemen are available as a draft. Named
// specialists and trained volunteers remain limited by each tavern's roster.
export function draftQuote(g,s,r){
 const price=r==='assault'?68:96
 const count=Math.max(0,Math.min(8,capacity(s,r)-(s[r]||0),Math.floor(g.gold/price)))
 return {count,price,cost:price*count}
}
export function hireDraft(g,s,r){
 if(!s||s.faction||s.detached||s.sinking||!(s.hp>0)||!['assault','musketeers'].includes(r))return 'Ship unavailable.'
 const {count,cost}=draftQuote(g,s,r)
 if(!count)return 'Check free berths and gold.'
 writeTeam(s,r,specialtyIds(s,r).concat(Array(count).fill(null)),grades(s,r).concat(Array(count).fill(1)))
 g.gold-=cost
 return count+' '+(r==='assault'?'marines':'riflemen')+' joined '+s.name+'.'
}
export function transferSoldier(from,to,roster,index=0){
 if(!from||!to||from===to||!['assault','musketeers'].includes(roster)||
    !Number.isInteger(index)||index<0||!(index<from[roster])||to[roster]>=capacity(to,roster))return false
 const ids=specialtyIds(from,roster),levels=grades(from,roster)
 const [role]=ids.splice(index,1),[level]=levels.splice(index,1)
 writeTeam(to,roster,[...specialtyIds(to,roster),role],[...grades(to,roster),level])
 writeTeam(from,roster,ids,levels)
 return true
}
export function decorateSoldier(u,s,r,i){
 const role=r==='crew'?null:roleAt(s,r,i)
 // Preserve an enemy squad's identity when an earlier berth is lost.
 if(role&&s.faction&&!s.squads?.[r]){
  s.squads??={}
  s.squads[r]=specialtyIds(s,r)
 }
 u.role=role
 u.style=role?.style||(u.officer?'officer':u.marksman?'marine':['aggressive','defensive','duelist','heavy'][u.variant%4])
 u.berth=i
 if(role){
  u.hp=u.max=role.hp+((u.grade||1)-1)*17
  if(role.style==='officer'){u.officer=true;u.pistol=1.2}
  if(role.armor||role.id==='heavy')u.armored=true
 }
 return u
}
export const soldierOrders=[
 ['free','Fire at Will','Musketeers and top deck guns engage nearby threats.'],
 ['hold','Hold Fire','Silence musketeers and top deck guns. Melee defense stays active.'],
 ['focus','Concentrate Fire','Shoot one enemy together.'],
 ['officers','Target Officers','Prioritize officers and enemy marksmen.'],
 ['defend','Defend Ship','Protect the stair and repel boarders.'],
 ['follow','Follow Captain','Stay close and engage nearby attackers.'],
 ['board','Board Enemy','Send the firing line with the next boarding party.'],
 ['stay','Hold Position','Defend the present location.'],
 ['guns','Man Deck Cannons','Send trained gunners to the top battery.'],
 ['cover','Take Cover','Seek shelter behind fittings and reload.'],
 ['boats','Repel Boats','Move to the rail. Prioritize hostile crews in launches and lifeboats.']
]
export function orderSoldiers(s,order){
 const command=soldierOrders.find(([key])=>key===order)
 if(!command)return false
 if(s.soldierOrder!==order)s.fireEpoch=(s.fireEpoch||0)+1
 s.soldierOrder=order
 s.musketOrder=order==='hold'?'Hold':'Deck'
 s.deckOrder=({hold:'Hold',defend:'Defend',focus:'Crew'})[order]||'Nearest'
 if(order==='board')s.order='Board'
 else if(order==='guns'||order==='defend'||order==='boats')s.order='Battle'
 return true
}

let closeWheel
export const wheelOpen=()=>!!closeWheel
export function crewWheel(s,note=()=>{}){
 if(closeWheel)return closeWheel()
 const wheel=document.createElement('div')
 const active=s.soldierOrder||'free'
 wheel.setAttribute('role','dialog')
 wheel.setAttribute('aria-label','Crew commands')
 wheel.style.cssText='position:fixed;inset:0;z-index:800;background:#020d14a6;display:grid;place-items:center;touch-action:none'
 const dial=document.createElement('div')
 dial.style.cssText='position:relative;width:min(92vw,90dvh,548px);aspect-ratio:1;border:1px solid #c79445;border-radius:50%;background:radial-gradient(#112b37 35%,#957945 35.4%,#0b1f2df5 36%,#132d38ef 68%,#bc934d 69%,#102330 70%);box-shadow:0 0 44px #0007'
 const center=document.createElement('div')
 center.style.cssText='position:absolute;inset:27%;display:flex;flex-direction:column;justify-content:center;gap:.6em;align-items:center;color:#eee4cc;font:clamp(11px,2.4vmin,15px)/1.25 system-ui;text-align:center;pointer-events:none;overflow:hidden'
 const title=document.createElement('strong'),hint=document.createElement('span')
 title.style.cssText='font:700 1.25em Georgia;color:#ffd37e'
 center.append(title,hint)
 dial.append(center);wheel.append(dial)
 let selected=Math.max(0,soldierOrders.findIndex(([key])=>key===active)),frame
 function choose(i){
  selected=(i+buttons.length)%buttons.length
  for(const [n,b] of buttons.entries()){
   b.style.background=n===selected?'#e4b664':'#0d2635'
   b.style.color=n===selected?'#0c2232':'#fff1cf'
  }
  title.textContent=soldierOrders[selected][1];hint.textContent=soldierOrders[selected][2]
 }
 function accept(i){
  const [key,name]=soldierOrders[i]
  orderSoldiers(s,key)
  note('Crew · '+name)
  closeWheel()
 }
 const buttons=soldierOrders.map(([key,name],i)=>{
  const a=i*2*Math.PI/soldierOrders.length,b=document.createElement('button')
  b.textContent=(i===10?'R':(i+1)%10)+' '+name
  b.style.cssText='position:absolute;transform:translate(-50%,-50%);background:#0d2635;white-space:normal;line-height:1.08;overflow-wrap:anywhere;width:21.8%;height:14%;min-height:0;padding:2px;border:1px solid #ae884e;border-radius:8px;font:bold clamp(10px,2vmin,14px) Georgia;left:'+(50+39*Math.sin(a))+'%;top:'+(50-39*Math.cos(a))+'%'
  b.setAttribute('aria-pressed',String(key===active))
  b.onclick=()=>accept(i)
  b.onpointerenter=b.onfocus=()=>choose(i)
  dial.append(b)
  return b
 })
 const onKey=e=>{
  e.preventDefault();e.stopImmediatePropagation()
  if(e.repeat)return
  if(e.key==='Escape'||e.code==='KeyC')closeWheel()
  else if(e.code==='KeyR')accept(10)
  else if(/^Digit/.test(e.code))accept((Number(e.code.slice(-1))+9)%10)
  else if(['ArrowRight','ArrowDown','Tab'].includes(e.key))choose(selected+1)
  else if(['ArrowLeft','ArrowUp'].includes(e.key))choose(selected-1)
  else if(e.key==='Enter'||e.key===' ')accept(selected)
 }
 let ready=false
 function gamepad(){
  const pad=readPad()
  if(pad){
   const [x,y]=pad.axes
   if(Math.hypot(x,y)>.65){
    const next=(Math.round(Math.atan2(x,-y)*buttons.length/(2*Math.PI))+buttons.length)%buttons.length
    if(selected!==next)choose(next)
   }
   const ok=pad.buttons[0]?.pressed,back=pad.buttons[1]?.pressed
   if(ready&&ok)return accept(selected)
   if(ready&&back)return closeWheel()
   if(!ok&&!back)ready=true
  }
  frame=requestAnimationFrame(gamepad)
 }
 closeWheel=()=>{
  window.removeEventListener('keydown',onKey,true)
  cancelAnimationFrame(frame)
  wheel.remove()
  closeWheel=null
 }
 wheel.onclick=e=>{if(e.target===wheel||e.target===dial)closeWheel?.()}
 document.exitPointerLock?.()
 document.body.append(wheel)
 window.addEventListener('keydown',onKey,true)
 choose(selected)
 gamepad()
}

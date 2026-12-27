import {admiral,admirals} from './prize-fleet.js'
import {breach,fightFires} from './hull-damage.js'
export {breach,hullOverlap} from './hull-damage.js'
import {dutyCounts,missingHands} from './duties.js'
import {geography,regionList,coast} from './regions.js'
import {draft,soundKeel,escapeDirection} from './depth.js'
// Crown of the Tides • campaign and maritime simulation. Distances are metres.
export const houses=['Free Captains','Azure Crown','Sun Company','Crimson League','Emerald Pact','Dread Armada']
export const colors=[0x12767b,0x255cb1,0xe4a638,0xb63136,0x3e925c,0x462956]
export const rival=[5,3,4,1,2,0]
export const goods=['Sugar','Rum','Timber','Iron','Coffee','Silk','Spices','Gold','Medicine','Powder','Tobacco','Cotton','Silver','Food','Arms']
export const classes=['Cutter','Gunboat','Sloop','Schooner','Brigantine','Brig','Xebec','War Galley','Merchant Galleon','Corvette','Light Frigate','Heavy Frigate','War Galleon','Fourth Rate','Third Rate','Second Rate','First Rate','Imperial Man-of-War','Royal Leviathan','Dread Flagship','Sea Kraken','Sea Emperor','Sea God'].map((name,i)=>({
 name,musketBerths:[5,6,9,12,14,18,20,22,21,19,27,31,32,34,36,38,40,42,46,52,24,55,60][i],
 assaultBerths:[12,12,14,16,20,20,22,24,32,18,36,40,40,44,48,52,56,60,64,68,36,72,80][i],
 guns:[4,6,10,14,18,22,24,26,32,28,36,44,54,60,74,90,110,132,154,180,0,196,240][i],
 rows:[1,1,1,1,1,1,1,1,2,1,2,2,2,2,2,3,3,4,4,5,2,5,6][i],
 crew:[12,14,20,30,55,45,55,70,130,70,100,150,145,155,185,210,260,320,380,450,95,480,550][i],
 prizeOnly:i>=19,cost:[18500,39000,64000][i-20]??300+Math.round(i*i*25+i*80),length:[22,23,26,34,35,40,46,54,47,41,56,62,59,66,70,73,78,83,89,96,64,102,112][i],
 beam:[6,7.6,6.6,7.8,8.5,9.6,8.1,7.8,14.5,9.8,12.2,13.1,16.5,15,16,17,18,19.5,21,23,15,25,28][i]}))
// The hull ID is a permanent save key. A specialist's fighting weight,
// handling and shipyard tier are independent of its place in this table.
const specialists=[
 // name, rank, tier, cost, length, beam, decks, guns, crew, assault, muskets, boats, m/s, helm, cargo, armor
 ['Sea Wolf',          5,1,  1480, 42,10,1,  4, 36, 24, 6,2,19.0,.88, 26,   0],
 ['Black Fang',        9,2,  3290, 52,11,2,  8, 56, 42,10,3,18.2,.82, 38, 120],
 ['Terror of the Seas',13,4, 5910, 65,13,2, 12, 74, 68,16,5,17.5,.74, 52, 300],
 ['Coastal Galley',    7,2,  2160, 53,10,2,  6, 58, 40,12,2,15.1,.61, 44, 220],
 ['Imperial Galley',  12,3,  5160, 66,13,3, 12, 94, 80,22,4,13.5,.52, 56, 840],
 ['Grand War Galley', 17,5,  9730, 83,16,3, 18,140,130,34,6,12.8,.44, 72,1560],
 ['Sparrowhawk',       6,1,  1920, 45, 9,1,  4, 30,  6,24,1,18.7,.87, 32, -90],
 ['Falcon',           10,3,  4180, 62,10,2,  8, 48, 10,42,2,18.0,.81, 44, -90],
 ['Eagle’s Wrath',    14,4,  7160, 84,12,2, 12, 70, 16,64,2,16.5,.73, 55, -80],
 ['Iron Cathedral',   23,0,84000,132,32,7,280,640, 96,68,4, 8.1,.31,165,3900],
 ['Crown of Embers',  24,0,99000,152,37,8,336,760,120,82,5, 7.6,.29,195,5550],
 ['The Worldbreaker', 25,0,125000,176,42,9,396,900,150,96,6,6.9,.27,225,7800]
]
for(const [index,stats] of specialists.entries()){
 const [name,rank,tier,cost,length,beam,rows,guns,crew,assaultBerths,musketBerths,boats,cruise,agility,hold,armor]=stats
 const role=['raider','galley','gunship','citadel'][Math.floor(index/3)]
 const bonus=role==='gunship'?{rangeBonus:[.08,.12,.15][index%3],accuracyBonus:[.05,.08,.10][index%3]}:{}
 classes.push({name,rank,tier,cost,length,beam,rows,guns,crew,assaultBerths,musketBerths,boats,
  cruise,agility,hold,armor,role,prizeOnly:!tier,...bonus})
}
classes.push(...admirals.map(entry=>entry.hull))
// Construction premiums apply to new yard orders only. Captured ships
// retain their appraisal, and existing contracts keep their paid amount.
const warshipPrices={
 10:5500, 11:8000, 12:11000,                // Frigates and war galleon
 13:15000, 14:20000, 15:27500, 16:38000,    // Fourth through first rates
 17:52000, 18:70000,                        // Imperial and Royal
 24:4950, 25:16000,                         // Black Fang and Terror of the Seas
 26:3200, 27:12900, 28:46000,               // Galleys
 30:7600, 31:21500                          // Falcon and Eagle's Wrath
}
for(const [id,price] of Object.entries(warshipPrices)){
 const hull=classes[id]
 hull.prizeValue=hull.cost
 hull.cost=price
}
export const shipRank=s=>classes[s.kind]?.rank??s.kind
const ports='Tortuga|Saint Iris|Puerto Alba|Red Bay|Port Royal|Cape Jade|Pearl Cay|Black Hook|Bellavista|Mont Clara|Rum Sound|San Marcos|Kingston|Coral Keys|Great Inagua|La Luna|Reefwatch|New Bristol|The Sawtooth|Long Cay|Isla Brava|Westhaven|Pointe Noire|Sugar Bay|Sol de Oro|Silver Shoal|Saint Mirren|Lobster Key|Firesand|Nassau|Grand Bastion|Tempest Reach'.split('|')
const names='Vesper|Golden Hour|Rosalind|Lantern|Belladonna|Tern|Black Pearl Diver|Sapphire|Leeward|Horizon|Magpie|Sovereign|Flint|Lady Anne|Cormorant|Greyhound|Iron Gale|Ruby|Portent|Hound|Amethyst|Blue Hour|Tidecaller'.split('|')
export const ammo=['Round','Chain','Grape','Heated','Heavy','Shell','Bar','Piercing','Mortar','Canister','Shrapnel']
export const castTime=.48
export const orders=['Battle','Sail','Repair','Board','Pumps']
export const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n)),dist=(a,b)=>Math.sqrt((a.x-b.x)**2+(a.z-b.z)**2)
export const bearing=(a,b)=>Math.atan2(a.x-b.x,a.z-b.z),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
export function local(s,b){let dx=b.x-s.x,dz=b.z-s.z,c=Math.cos(s.a),n=Math.sin(s.a);return {x:c*dx-n*dz,z:n*dx+c*dz}}
export function point(s,x,z){return {x:s.x+x*Math.cos(s.a)+z*Math.sin(s.a),z:s.z+z*Math.cos(s.a)-x*Math.sin(s.a)}}
// A course points to open water off the south end of the quay. The generic
// chart waypoint leaves room for a deep keel to coast in under reduced sail.
export const pier=(p,s)=>({x:p.x,z:p.z+p.r+(s?31+s.length*.5:66)})
export const dockingReach=18
// The quay extends 27 m beyond the beach. Measure to the nearest point of
// the hull capsule, so a long ship can bring her bow or flank alongside.
export function pierDistance(s,p){
 const {x,z}=local(s,{x:p.x,z:p.z+p.r+27})
 const end=(s.length-s.beam)*.5
 return Math.max(0,Math.hypot(x,z-clamp(z,-end,end))-s.beam*.5)
}
export const canDock=(s,p)=>pierDistance(s,p)<=dockingReach
// The hull and the planked pier are two oriented rectangles. Test the four
// separating axes, then push along the shallowest overlap. This protects a
// wide stern swinging across the quay even with all sails furled.
export function resolvePier(g,s,shores=coast(g,s)){
 const reach=(s.length+s.beam)*.5+1
 for(const p of shores){
  const x=s.x-p.x,tip=p.z+p.r+27,root=p.z+.77*p.r
  if(Math.abs(x)>reach+3||s.z>tip+reach||s.z<root-reach)continue
  const z=s.z-(tip+root)*.5,w=5.85*.5,d=(tip-root)*.5
  const c=Math.cos(s.a),n=Math.sin(s.a),C=Math.abs(c),N=Math.abs(n)
  // Allow room for transom woodwork, rails and the ship's roll.
  const beam=s.beam*.5+.65,keel=s.length*.5+.65
  let overlap=Infinity,ax=0,az=0
  for(const [u,v,r] of [[1,0,w+C*beam+N*keel],[0,1,d+N*beam+C*keel],
                        [c,-n,beam+C*w+N*d],[n,c,keel+N*w+C*d]]){
   const projected=x*u+z*v,depth=r-Math.abs(projected)
   if(depth<overlap){
    overlap=depth
    ax=projected<0?-u:u;az=projected<0?-v:v
   }
  }
  if(overlap<=0)continue
  const correction={x:ax*(overlap+.01),z:az*(overlap+.01)}
  s.x+=correction.x;s.z+=correction.z
  if(s.speed*(n*ax+c*az)>0)s.speed=s.sail=0
  return correction
 }
 return null
}
// Keep broadside power and structural strength in step as batteries grow.
// Wide cargo hulls also gain strength from their larger frames.
export function hullStrength(kind,ribs=0){
 const {length,beam,guns,rows}=classes[kind]
 const armor=classes[kind].armor??[980,1450,2790][kind-20]??0
 const base=10*Math.round((180+.48*length*beam+22*guns+50*(rows-1)+armor)/10)
 return base+Math.round(base*.08)*ribs
}
// A fighting watch grows with the available rail. The same vessel always
// gets the same complement. Merchantmen put more hands on cargo duty.
export function gunWatch(kind,id,merchant=kind===8){
 const berths=classes[kind].musketBerths
 const ratio=(merchant?.28:kind<4?.51:kind<9?.63:kind<14?.72:.81)+((id*13+kind*7)%5)*.043
 return Math.max(2,Math.min(berths,Math.round(berths*ratio)))
}
export function commission(g){
 const flag=flagship(g)
 flag.squads={musketeers:['naval','naval','marine','scout','naval','marine','naval','blunder','militia','pirate','naval','marine']}
 flag.musketeers=Math.min(flag.musketBerths,flag.squads.musketeers.length)
 flag.squads.musketeers.length=flag.musketeers
}
export function spawn(g,kind,x,z,faction=0){
 let k=classes[kind],id=++g.serial,max=hullStrength(kind)
 let s={...k,id,kind,x,z,faction,color:colors[faction],name:k.prizeOnly&&kind!==19?k.name:names[(id*7)%names.length]+' '+id,a:0,speed:0,sail:0,max,hp:max,
 assault:faction?Math.min(4,Math.floor(kind/4)):0,musketeers:faction?gunWatch(kind,id):0,
 deck:k.rows*2.65+1.25,rig:1,flood:0,fire:0,holes:[],scars:[],sinking:0,lastPort:-20,lastStarboard:-20,order:'Battle',mission:'Follow',water:Array(k.rows*3).fill(0),refit:[0,0,0,0,0,0],xp:0,patrol:id%32}
 if(faction&&s.role){
  s.personality=({raider:'Raider',galley:'Boarder',gunship:'Marksman',citadel:'Veteran'})[s.role]
  s.assault=Math.ceil(s.assaultBerths*(s.role==='citadel'?.92:s.role==='gunship'?.35:.72))
  if(s.major){
   const captain=admiral(s)
   s.personality=captain.captain;s.color=captain.colors;s.lair={x,z}
   s.musketeers=s.musketBerths;s.deckOrder='Guns'
  }else if(s.role==='citadel'){
   s.musketeers=s.musketBerths;s.deckOrder='Guns';s.lair={x,z}
   s.color=[0x196454,0xb33428,0x31275c][kind-32]
  }
 }
 if(!faction&&g.seat!=null)s.owner=g.seat
 g.ships.push(s);return s
}
export function newGame(){
 let g={serial:0,t:0,weather:.15,day:.39,wind:.5,gold:2200,wood:32,ammo:0,order:0,hasMusket:false,chapter:0,kills:0,prizes:0,league:0,war:[3,5],cargo:goods.map(()=>0),ports:[],ships:[],target:null,course:null,route:null,visit:[0],bossDead:false,log:[],decks:0}
 g.regions=regionList();g.loot=[];g.worldVersion=2
 for(let i=0;i<96;i++){
  let {region,biome,x,z,name,faction,rank}=geography(i)
  let r=i?58+(i*43)%60:91
  let level=i===0?2:rank===11?5:1+i%4
  let p={id:i,name:ports[i]||name,region,biome,r,x,z,faction,color:colors[faction],level,fort:i?65+(i%6)*7:100,
   owned:false,policy:'Trade',stock:goods.map((_,j)=>18+(i*17+j*23)%47)}
  g.ports.push(p)
 }
 let s=spawn(g,10,0,0);g.flag=s.id;s.name='The Meridian';s.a=0
 let enemy=spawn(g,5,94,-112,3);enemy.a=1.6;enemy.name='Red Jack';enemy.patrol=0
 for(let p of g.ports.slice(1)) stationFleet(g,p)
 stationCitadels(g)
 stationAdmirals(g)
 return g
}
// Port tier sets the weight of the flagship. Outlying harbors favor fast
// gunboats, regional seats keep ships of the line and a pair of escorts.
const flagships=[
 [],[0,1,2,3,4],[4,5,6,7,8,9],[8,9,10,11,12],[12,13,14,15],[16,17,18]
]
function guardClass(p,slot){
 if(p.id===31)return [19,11,13][slot]
 if(p.id===2)return [2,4][slot]
 // A specialist escort complements each of the nine outer squadrons.
 if(slot===1){
  const index=[15,19,23,35,48,95,51,72,87].indexOf(p.id)
  if(index>=0)return 23+index
 }
 if(slot)return (p.id+slot+p.region*3)%9
 const choices=flagships[p.level]
 return choices[(Math.floor(p.id/4)+p.region+p.faction)%choices.length]
}
export function stationFleet(g,p){
 if(p.owned||!p.faction)return
 const size=p.id===31?3:p.level===5?3:p.level>=3?2:1
 for(let i=0;i<size;i++){
  const kind=guardClass(p,i)
  let a=i*Math.PI*2/size+.2
  let ship=spawn(g,kind,p.x+(p.r+90)*Math.cos(a),p.z+(p.r+90)*Math.sin(a),p.faction)
  ship.patrol=ship.guard=p.id;ship.a=p.id*2+a
  if(kind===19)ship.name='Dread Admiral'
 }
}
// Add a single roaming fortress to each of three enemy squadrons, once
// per campaign. Keep legacy saves intact and never duplicate a taken prize.
export const fortressPosts=[23,87,95]
export function stationCitadels(g){
 if(g.citadelsDeployed)return
 g.citadelsDeployed=true
 for(const [index,id] of fortressPosts.entries())offshoreGuard(g,id,32+index)
}
export function stationAdmirals(g){
 if(g.admiralsDeployed)return
 g.admiralsDeployed=true
 for(const {post,kind} of admirals)offshoreGuard(g,post,kind)
}
function offshoreGuard(g,id,kind){
  const p=g.ports[id],k=classes[kind]
  if(!p||g.ships.some(s=>s.kind===kind))return
  // Even after a port was conquered in an old save, an enemy sea patrol
  // can still be intercepted offshore. Keep it away from the player's quay.
  for(let i=0;i<72;i++){
   const angle=i*Math.PI/12,d=p.r+(p.owned?710:205)+Math.floor(i/24)*150
   const x=p.x+d*Math.cos(angle),z=p.z+d*Math.sin(angle)
   if(g.ports.some(o=>dist(o,{x,z})<o.r+k.length*.5+80)||
      g.ships.some(s=>dist(s,{x,z})<Math.max((k.length+s.length)*.5+20,s.faction?0:520)))continue
   const ship=spawn(g,kind,x,z,p.faction||5)
   ship.patrol=p.id;ship.a=-angle
   if(!p.owned)ship.guard=p.id
   return
  }
}
export const flagship=g=>g.ships.find(s=>s.id===g.flag),fleet=g=>g.ships.filter(s=>!s.faction&&!s.consignment&&!s.convoyGuard&&!s.sinking&&(g.seat==null||g.seat===(s.owner??0)))
export const hostile=(g,s)=>s&&!(s.safeConduct>g.t)&&g.war.includes(s.faction)
// A shore visit opens local services without anchoring or protecting the flagship.
export function visitingPort(g){
 const p=g.ports?.[g.shoreVisit??g.dock]
 return p&&!hostile(g,p)?p:null
}
export function enemy(g,s,b){
 if(s.safeConduct>g.t||b.safeConduct>g.t)return false
 if(g.captains){
  const owner=o=>g.captains[o.owner??g.ships.find(v=>v.id===o.source)?.owner??g.seat]
  if(!s.faction)return hostile(owner(s),b)
  if(!b.faction)return hostile(owner(b),s)
 }
 return s.faction===0||s.faction===g.league?hostile(g,b):
  b.faction===0||b.faction===g.league?hostile(g,s):rival[s.faction]===b.faction
}
export const active=s=>!s.sinking&&s.hp>0
export const capacity=s=>(s.hold??(s.kind===8?180:30+s.kind*5))+25*s.refit[5]-(s.barracksCargo||0)
export const specialty=p=>p.id%goods.length
// Each port exports one commodity and consumes two others. Rotate the
// trading partners by region so repeat visits have recognizable markets.
export function demand(p){
 const local=specialty(p),r=p.region||0
 return [(local+1+(r+Math.floor(p.id/15))%6)%goods.length,(local+8+r%6)%goods.length]
}
function quote(p,i,stock){
 const factor=specialty(p)===i?.62:demand(p).includes(i)?1.68:1
 return Math.round((24+(i*31)%76)*factor*clamp(1.5-stock*.012,.6,1.7))
}
export const price=(p,i)=>quote(p,i,p.stock[i])
export const salePrice=(p,i,league)=>Math.floor(quote(p,i,p.stock[i]+1)*(p.owned||p.faction===league?.98:.88))
export const income=p=>Math.round(25+p.level*22+(p.policy==='Trade'?32:0))
export const rate=s=>Math.max(2.8,6-s.refit[1]*.5)*(s.order==='Battle'?1:1.5)*(1+Math.max(0,1-s.crew/classes[s.kind].crew))
export const speed=s=>1.1/(1+.12*(s.ironLoad||0))*((s.cruise??(s.kind===20?14.7:16-s.kind*.34))+s.refit[2]*1.2)*Math.max(s.rig,s.role==='galley'?.55*clamp(s.crew/(classes[s.kind].crew*.65)):0)*(1-.62*s.flood)*(s.order==='Sail'?1.25:1)
export function diplomacy(g,i,mode){
 if(mode==='join'){
  g.league=i;g.war=g.war.filter(n=>n!==i)
  if(!g.war.includes(rival[i]))g.war.push(rival[i])
 }else if(mode==='leave')g.league=0
 else if(mode==='war'){if(i===g.league)g.league=0;if(!g.war.includes(i))g.war.push(i)}
 else if(mode==='peace'&&g.gold>=400&&i!==5){g.gold-=400;g.war=g.war.filter(n=>n!==i)}
 if(g.captains)flagship(g).color=colors[g.league]
 g.target=null
}
export function trade(g,p,i,n){
 let cost=price(p,i),s=flagship(g)
 if(n>0)n=Math.min(n,p.stock[i],Math.floor(g.gold/cost),Math.max(0,capacity(s)-g.cargo.reduce((a,b)=>a+b,0)))
 else {n=-Math.min(-n,g.cargo[i]);cost=salePrice(p,i,g.league)}
 if(!n)return false
 if(n<0&&g.cargo[i]<-n)return false
 g.gold-=cost*n;p.stock[i]-=n;g.cargo[i]+=n;return true
}
export function turn(s,b,dt){
 const helm=clamp(wrap(b-s.a),-1,1),parts=s.parts
 const steering=(1-.69*(parts?.rudder||0))*(1-.54*(parts?.wheel||0))*(1-.39*(parts?.rear||0))
 s.turnRate=helm*1.08*(s.agility??(.85-.025*s.kind))*(1+s.refit[3]*.13)*steering
 s.a+=s.turnRate*dt
}
export function navigate(g,s,b,dt,stop=30){
 const shores=coast(g,s)
 let aim=b,channel=null,d=dist(s,b)
 for(const p of shores){
  if(b.x!==p.x)continue
  if((b.portId==null||b.portId!==p.id)&&b.z!==pier(p).z&&b.z!==pier(p,s).z&&b.z!==p.z+p.r+32)continue
  // Approach via the deep lane south of the pier. A ship coming around
  // a headland first sails to a staging point with ample turning room.
  const off=s.z-p.z-p.r
  if(off>=24&&Math.abs(s.x-p.x)<15+Math.max(0,off-85)*.32){
   channel=p
   aim={x:p.x,z:p.z+p.r+27}
   d=pierDistance(s,p)
   if(stop<=16)stop=Math.min(stop,9)
  }
  else aim={x:p.x,z:p.z+p.r+151}
  break
 }
 let ang=bearing(s,aim),nearest=Infinity,course=ang
 for(const p of shores){
  if(p===channel)continue
  // Leave the channel stern first. A long keel turning through 180°
  // at the quay would sweep both tips across the adjacent reef.
  const off=s.z-p.z-p.r
  if(off>=20&&off<55+.46*s.length&&Math.abs(s.x-p.x)<22&&Math.cos(s.a)>.82){
   turn(s,Math.atan2(p.x-s.x,45),dt)
   s.sail=0;s.backing=true;return
  }
  const ds=dist(s,p),r=p.r+57+s.length*.48
  if(ds>r+110||ds>nearest)continue
  const inland=bearing(s,p),da=wrap(ang-inland)
  const tangent=Math.asin(Math.min(1,r/ds))
  if(Math.abs(da)>tangent+.22)continue
  if(ds>=r&&ds>dist(s,aim)&&dist(p,aim)>r)continue
  // The reef band never extends beyond 54 m. Ships already inside
  // the turning circle steer seaward before resuming the direct course.
  course=inland+(da>=0?1:-1)*(tangent+.16+clamp((r-ds)/44)*.9)
  nearest=ds
 }
 turn(s,course,dt)
 const yaw=Math.abs(wrap(course-s.a))
 s.sail=d<stop?0:clamp((d-stop)/50,.24,1)*clamp(1.35-yaw,0,1)
}
export function move(g,s,dt,note){
 s.groundLock=Math.max(0,(s.groundLock||0)-dt)
 const kicking=s.recoil>0
 if(kicking){
  const fraction=Math.min(dt,s.recoil)
  s.x+=fraction*s.recoilX
  s.z+=fraction*s.recoilZ
  s.recoil-=fraction
  s.speed=s.sail=0
 }
 const yaw=s.turnRate||0,weight=clamp((s.length-22)/74),parts=s.parts
 const oars=s.role==='galley'?.72*clamp(s.crew/(classes[s.kind].crew*.65)):0
 const canvas=Math.max(oars,(1-.48*(parts?.main||0))*(1-.32*(parts?.rigging||0)))
 const acceleration=(1-.42*(parts?.fore||0))*(.55+.45*s.rig)
 const turnDrag=1-Math.abs(yaw)*(.14+.22*weight)
 s.turnRate=0
 s.bank=(s.bank||0)+(clamp(-yaw*s.speed*.008,-.14,.14)-(s.bank||0))*Math.min(1,dt*3)
 // As the rudder bites, part of the previous forward velocity carries
 // sideways. Leave the navigator's precise low-speed quay approach intact.
 if(yaw&&s.speed>4)s.slip=clamp((s.slip||0)+yaw*s.speed*dt*(.36+weight*.55),-6,6)
 const anchored=s.weighAt>g.t
 if(anchored)s.sail=0
 let v=kicking||anchored?0:s.backing?-4:s.sail*speed(s)*canvas*turnDrag*(oars+(1-oars)*(.9+.14*Math.cos(s.a-g.wind)))*(1-.18*g.weather)
 s.backing=false
 const response=anchored?2.8:v>s.speed?(1.1-.57*weight)*acceleration*(s.role==='raider'?1.28:1):1.08-.27*weight
 s.speed+=(v-s.speed)*Math.min(dt*response,1);s.x-=Math.sin(s.a)*s.speed*dt;s.z-=Math.cos(s.a)*s.speed*dt
 const lead=s.id===g.flag
 const shores=coast(g,s)
 resolvePier(g,s,shores)
 const bottom=soundKeel(shores,s,lead)
 s.depth=bottom.depth
 if(!bottom.port||bottom.depth>draft(s)||s.recoil>0||lead&&(g.dock!=null||g.link))return
 const hit=point(s,bottom.across,bottom.along)
 const out=escapeDirection(bottom.port,hit.x,hit.z)
 const velocity=Math.abs(s.speed)
 const impact=velocity>.6&&!s.groundLock
 // Stop the drive, recover into deep water, allow turning in place.
 // A beached stationary hull may be eased free without repeated hits.
 s.sail=s.speed=0
 if(!impact){
  s.x+=out.x*dt*4;s.z+=out.z*dt*4
  resolvePier(g,s,shores)
  return
 }
 s.groundLock=3.5
 s.recoil=.62
 const kick=4+velocity*.76
 s.recoilX=out.x*kick;s.recoilZ=out.z*kick
 s.x+=out.x*.7;s.z+=out.z*.7
 resolvePier(g,s,shores)
 const damage=Math.ceil(s.max*clamp(.009+velocity*velocity*.00165,.012,.38))
 s.hp=Math.max(0,s.hp-damage)
 if(velocity>6.5){
  const side=Math.sign(bottom.across)||Math.sign(Math.sin(s.a)*out.z-Math.cos(s.a)*out.x)||1
  // Open the planking just inside the bows or transom so carpenters
  // and a captain working below can reach it from the lower gun deck.
  const z=clamp(bottom.along,-s.length*.35,s.length*.35)
  const half=s.beam*(z<-.3*s.length?.37:.45)
  breach(s,half*side,1.78,z,clamp(.42+velocity*.037,.52,1.22))
 }
 if(lead){
  g.course=null;g.fast=false
  note?.('Grounded on '+bottom.port.name+' reef · −'+damage+' hull'+(velocity>6.5?' · Breach! Send carpenters':' · Steer into deeper water'))
 }
 if(lead||g.emit&&dist(flagship(g),s)<300){
  const spray={x:out.x,y:.85,z:out.z}
  g.emit?.('water',{...hit,y:.2},spray,1.6)
  g.emit?.('wood',{...hit,y:1.3},spray,1)
 }
}
export const breachDeck=(s,h)=>clamp(Math.round((s.deck+.92-h.y)/2.65),1,s.rows)
export function nearestBreach(s,hero){
 let best=null
 for(const h of s.holes){
  if(h.patched||breachDeck(s,h)!==hero.level)continue
  if(!best||dist(h,hero)<dist(best,hero))best=h
 }
 return best
}
export function damageControl(s,dt,workers,wood,world){
 // Most of a large fleet is still watertight. Keep wet compartments
 // draining even when the aggregate flood gauge has already reached zero.
 if(!s.fire&&!s.localHeat&&!s.holes.length&&!s.fires?.length&&!s.flood&&s.rig===1&&
    !s.water.some(w=>w!==0)){
  s.list=0
  return 0
 }
 const duty=dutyCounts(s)
 const pumping=duty.split?duty.pumps>0:s.order==='Pumps'
 const repair=duty.split?duty.repair>0:s.order==='Repair'
 workers=repair?Math.min(workers,duty.split?duty.repair:duty.free):0
 const strength=repair?Math.min(1,(duty.split?duty.repair:duty.free)/6):0
 s.hp-=dt*s.fire*4
 s.fire=Math.max(s.localHeat||0,s.fire-dt*(.011+.087*strength))
 workers=fightFires(s,dt,workers,world)
 let used=0
 let leaks=0,moment=0
 // A pooled repair party tackles the deepest inflow first. Visible hands
 // still have to reach the corresponding station before work counts.
 const jobs=repair&&s.holes.length>1?s.holes.slice().sort((a,b)=>a.y-b.y):s.holes
 for(const h of jobs){
  if(h.patched){h.progress+=dt;continue}
  let level=breachDeck(s,h)
  let i=(level-1)*3+clamp(Math.floor(1.5+3*h.z/s.length),0,2)
  let depth=2.35+s.flood*s.deck-h.y
  // Only submerged damage admits water. Limit the pressure increase as the
  // ship settles, so the watch has time to reach the lower compartments.
  // A partially secured patch restricts flow before the last nail goes in.
  const flow=h.size*clamp(depth,0,1.25)*.018*(1-.85*clamp(h.progress||0))
  leaks+=flow;moment+=flow*Math.sign(h.x)
  s.water[i]=Math.min(1,s.water[i]+dt*flow*2.7)
  if(repair&&workers&&wood>used){
   const n=Math.min(3,workers,h.workers??workers)
   h.progress+=dt*n*.135;workers-=n
   if(h.progress>=1){h.patched=true;used++;s.hp=Math.min(s.max,s.hp+Math.min(10,s.max*.004))}
  }
 }
 s.list=moment*2.1
 const pumpRate=duty.split?.0025+.0355*clamp(duty.pumps/Math.max(4,s.rows*3)):pumping?.0025+.0355*clamp(1-missingHands(s,'pumps')/Math.max(4,s.rows*3)):repair?.012:.0025
 let pump=pumpRate*(1+s.refit[4]*.3)*clamp(s.crew/8,0,1)
 pump*=1-.75*clamp(s.parts?.pumps||0)
 s.flood=clamp(s.flood+dt*(leaks*3/s.water.length-pump))
 for(let i=0;i<s.water.length;i++){
  let w=s.water[i]
  if(w>.65&&i+3<s.water.length)s.water[i+3]=Math.min(1,s.water[i+3]+dt*.05)
  s.water[i]=clamp(w+dt*((s.flood-w)*.06-pump))
 }
 if(repair)s.rig=Math.min(1,s.rig+dt*.016*strength)
 return used
}

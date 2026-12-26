import {ammo,active,dist} from './voyage.js'
import {swivel,gatlingPrice,incendiaryPrice} from './mounts.js'
import {gunsOnSide} from './stations.js'

// price per tube, minimum hull length, shot, force, reload multiplier, tons
export const iron=[
 ['Service gun',0,0,[0,1,2],1,1,0],
 ['Light six',350,0,[0,2,9],.79,.65,.1],
 ['Naval twelve',650,0,[0,2,1,6],1.1,.94,.25],
 ['Heavy twenty-four',1400,40,[0,2,4],1.32,1.2,.7],
 ['Imperial thirty-six',2600,62,[4,7],1.58,1.48,1.3],
 ['Carronade',1100,30,[4,2,9],1.27,.92,.55],
 ['Long nine',1500,34,[0,1,7],1.15,1.04,.46],
 ['Swivel',450,0,[2,9],.87,.49,.12],
 ['Flame cannon',2800,40,[0,3],1.26,1.13,.4],
 ['Siege mortar',3500,46,[8,5,3],1.4,1.6,.99],
 ['Fortress breaker',4500,56,[4,5,7],1.68,1.69,1.2],
 ['Scatter gun',2200,35,[2,9,10],1.54,1.06,.52],
 ['Royal culverin',3800,54,[7,4,1],1.5,1.2,.92],
 ['Thunder mortar',6500,66,[8,5,10],1.97,1.82,1.65],
 ['Dragon’s breath',8000,73,[3,10],2.1,1.52,1.34],
 ['Leviathan',15000,89,[4,7,8],2.45,2.3,2.06]
]
export const typeOf=(s,v)=>s.artillery?.[v.id]??0
const navalService=['Naval service',0,0,[0,1,2,4],1,1,0]
const capitalService=['Capital battery',0,0,ammo.map((_,i)=>i),1,1,0]
export const weapon=(s,v)=>s.faction&&s.rows>=2&&!s.artillery?
 (s.prizeOnly?capitalService:navalService):iron[typeOf(s,v)]
// The trunnions sit inside the jamb. The same limit applies to the cast
// barrel and the projectile, including mixed batteries and saved angles.
const serviceArc=[-7,11],heavyArc=[-5,9],mortarArc=[-2,15],lightArc=[-8,13]
export function batteryArc(s,v){
 const kind=typeOf(s,v)
 return kind===9||kind===13?mortarArc:kind===1||kind===7?lightArc:
  kind===4||kind===10||kind===15?heavyArc:serviceArc
}
export function layAngle(s,v,angle){
 const [low,high]=batteryArc(s,v)
 return Math.max(low,Math.min(high,angle))
}
export const supports=(s,v,i)=>weapon(s,v)[3].includes(i)
export const loads=s=>[...new Set([0,...Object.values(s.artillery||{})].filter(id=>id||Object.keys(s.artillery||{}).length<s.guns).flatMap(id=>iron[id][3]))].sort((a,b)=>a-b)
export function refitGuns(g,s,side,row,index,id){
 const spec=iron[id]
 if(!spec||!active(s)||s.faction||g.captains&&s.owner!==g.seat||s.length<spec[2])return 'Incompatible hull'
 const slots=gunsOnSide(s,side).filter(v=>(!row||v.level===row)&&(index<0||v.index===index)&&typeOf(s,v)!==id)
 if(!slots.length)return 'No mounts to change'
 const cost=slots.length*spec[1],credit=slots.reduce((n,v)=>n+Math.floor(weapon(s,v)[1]*.5),0)
 if(g.gold+credit<cost)return 'Insufficient gold'
 g.gold+=credit-cost
 s.artillery??={}
 for(const v of slots){
  if(id)s.artillery[v.id]=id
  else delete s.artillery[v.id]
 }
 s.ironLoad=Object.values(s.artillery).reduce((n,i)=>n+iron[i][6],0)/s.guns
 if(s.id===g.flag&&!loads(s).includes(g.ammo))g.ammo=loads(s)[0]
 return slots.length+' × '+spec[0]+' installed · '+(credit-cost)+' g'
}
export function fittingRoom(g,p,pick,row,btn){
 const ships=g.ships.filter(s=>!s.faction&&(!g.captains||s.owner===g.seat)&&active(s)&&s.guns&&(s.id===g.flag||dist(p,s)<p.r+115))
 if(!ships.length)return ''
 const s=ships.find(s=>s.id===pick.ship)||ships[0],side=pick.side||-1,deck=pick.deck<=s.rows?pick.deck:0
 const slots=gunsOnSide(s,side).filter(v=>!deck||v.level===deck)
 const index=deck&&slots[pick.index]?pick.index:-1
 const group=index<0?slots:[slots[index]],counts={}
 for(const v of group)counts[weapon(s,v)[0]]=(counts[weapon(s,v)[0]]||0)+1
 const choose=(name,k,n,on)=>btn(name,'rig:'+k+':'+n,on?'on':'')
 const rails=[-1,1].map(n=>({n,v:swivel(s,n),rail:n<0?'Port':'Starboard'}))
 const installed=rails.filter(({v})=>v?.type==='gatling')
 return '<h3>Armament · '+s.name+'</h3>'+ships.map(v=>choose(v.name,'ship',v.id,v===s)).join('')+
 (s.kind===20?'':row('Tempest Gatling · Upper deck','48 rounds · Solid and scatter · Strong against sailors, very weak against hulls',
  rails.map(({v,n,rail})=>!v?'':v.type==='gatling'?'<b>'+rail+' installed</b>':
   btn(rail+' · '+gatlingPrice.toLocaleString('en-US')+' g','gatling:'+s.id+':'+n)).join(' ')))+
 (installed.length?row('Incendiary feed · Gatling','Permanent upgrade per gun · Select shot 3 for a chance to ignite timber',
  installed.map(({v,n,rail})=>v.incendiary?'<b>'+rail+' fitted</b>':
   btn(rail+' · '+incendiaryPrice.toLocaleString('en-US')+' g','incendiary:'+s.id+':'+n)).join(' ')):'')+
 row('Battery','Choose a side, deck or individual port',[-1,1].map(n=>choose(n<0?'Port':'Starboard','side',n,n===side)).join(''))+
 Array.from({length:s.rows+1},(_,i)=>choose(i?'Deck '+i:'All decks','deck',i,i===deck)).join('')+
 (deck?'<p>'+choose('All guns','index',-1,index<0)+slots.map(v=>choose('#'+(v.index+1),'index',v.index,index===v.index)).join('')+'</p>':'')+
 '<p>'+Object.entries(counts).map(([k,n])=>n+' × '+k).join(' · ')+' — Replaced guns sell for 50%. Heavy loads reduce speed.</p>'+
 iron.map(([name,price,size,shots,power,reload],id)=>{
  const changed=group.filter(v=>typeOf(s,v)!==id)
  const net=changed.reduce((n,v)=>n+price-Math.floor(weapon(s,v)[1]*.5),0)
  return row(name,shots.map(i=>ammo[i]).join(' / ')+' · ×'+power+' damage · ×'+reload+' reload',
   size>s.length?'Needs '+size+' m':!changed.length?'Fitted':btn((net<0?'Sell +':'Fit ')+Math.abs(net)+' g','fit:'+[s.id,side,deck,index,id].join(':')))
 }).join('')
}

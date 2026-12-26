import {boardingPanel,defencePanel} from './boarding-command.js'
import {loads} from './batteries.js'
import {dutyCounts} from './duties.js'
import {ammo,classes,breachDeck,clamp,orders,rate} from './voyage.js'
import {gunManned,gunsOnSide,assaultLimit} from './stations.js'
import {boardingHands,boardingAssault} from './brawl.js'
import {gunRange,maxGunRange,sideMode} from './battle.js'
import {orderSoldiers} from './soldiers.js'
import {veteranSummary} from './volunteers.js'
import {badge} from './ship-plate.js'
import {icon} from './icons.js'

const pct=n=>Math.round(100*clamp(n))+'%'
const leaksLabel=n=>n?' · '+n+(n===1?' leak':' leaks'):''
const button=(label,action,on,attr='aria-pressed')=>
 '<button data-do="'+action+'"'+(on==null?'':' '+attr+'="'+on+'"')+(on?' class="on"':'')+'>'+label+'</button>'
const row=(label,info,actions)=>'<div class="row"><span>'+label+'<small>'+info+'</small></span>'+actions+'</div>'
const symbols=['gun','canvas','mallet','swords','water']
const shots=['Hull','Rigging','Crew','Fire','Hull · Hit the side squarely inside 100 m for maximum damage',
 'Explosive','Rigging','Waterline · Floods armored hulls','Forts','Close defense','Shrapnel against gun crews']

function boarding(s,party){
 if(party){
  if(party.defending)return party.allies+' defending'
  if(party.released)return party.allies+' boarding'
  const atRail=party.members.filter(u=>!u.foe&&u.hp>0&&u.readyToJump).length
  return atRail+' / '+party.allies+' at rail'
 }
 if(s.crew<5)return 'Need 5 crew'
 // Grappling sets Board before muster, regardless of the current watch.
 const first=boardingAssault(s),reserve=Math.min(s.assault||0,assaultLimit(s))-first
 const ready=boardingHands({...s,order:'Board'})+first+
  (s.soldierOrder==='board'?(s.musketeers||0):0)
 return ready+' ready to board'+(reserve>0?' · '+reserve+' assault in reserve':'')
}

function deckDetails(g,s,sides,holes){
 let html='<h3>Gun decks</h3>'
 for(let l=1;l<=s.rows;l++){
  const leaks=holes.filter(h=>breachDeck(s,h)===l)
  const info=[]
  for(const {name,silent} of sides){
   const ports=silent.filter(v=>v.level===l).map(v=>v.index+1)
   if(ports.length)info.push('<em>'+name+' silent</em> · '+ports.join(', ')+' from bow')
  }
  info.push(s.water.slice(l*3-3,l*3).map((v,i)=>['Bow','Center','Stern'][i]+' '+pct(v)).join(' · '))
  for(const h of leaks)info.push((h.x<0?'Port':'Starboard')+' patch '+pct(h.progress))
  html+=row('Gun deck '+l+leaksLabel(leaks.length),info.join('<br>'),
   s.kind===20?'':button('Fire this row','deck:'+l,g.decks===l))
 }
 return s.kind===20?html:html+button('All gun decks','deck:0',!g.decks)
}

function watches(s,g){
 const {repair,pumps,free,split}=dutyCounts(s)
 const damaged=Object.values(s.sceneryDamage||{}).filter(v=>v>0).length
 const info=split?free+' at '+s.order.toLowerCase()+' stations · '+repair+' repairing · '+pumps+' pumping':'All hands on '+s.order.toLowerCase()+' duty'
 const adjust=(field,count,title,info)=>row(title+' · '+count,info,
  [-5,-1,1,5].map(n=>button((n>0?'+':'−')+Math.abs(n),'duty:'+field+':'+n)).join(''))
 return '<h3>Split the watch</h3>'+row('Crew assignments',info,
   button('Damage control','duty:damage')+button('Reset','duty:reset'))+
  adjust('repair',repair,'Repairs',g.wood+' timber · Douse fires, seal leaks and restore '+damaged+' damaged deck fixture'+(damaged===1?'':'s'))+
  adjust('pumps',pumps,'Pumps',pct(s.flood)+' water · Full flow at '+Math.max(4,s.rows*3)+' hands')+
  '<small>Reserved hands leave gun and boarding duty. Choose Repair or Pumps above to put the entire watch on one job.</small>'
}

export function setFireOrder(s,group,mode){
 if(group==='deck')return ['free','hold','boats'].includes(mode)&&orderSoldiers(s,mode)
 if(s.kind===20||!['port','starboard'].includes(group)||!['command','auto','hold'].includes(mode))return false
 const side=group==='port'?-1:1
 s.sideOrders??={}
 s.sideOrders[group]=mode
 if(mode==='hold'&&s.roll){
  s.roll=s.roll.filter(shot=>{
   if(shot.side!==side)return true
   if(s.batteries?.[shot.id])delete s.batteries[shot.id].queued
   return false
  })
  if(!s.roll.length)delete s.roll
 }
 return true
}

export function renderOrders(g,s,party,detail,section){
 const show=name=>!section||section===name
 const complement=classes[s.kind].crew,holes=s.holes.filter(h=>!h.patched)
 const sides=[-1,1].map(side=>{
  const guns=gunsOnSide(s,side)
  return {name:side<0?'Port':'Starboard',total:guns.length,silent:guns.filter(v=>!gunManned(s,v))}
 })
 const status={
  Battle:'Battle stations · '+(s.kind===20?11:Number(rate(s).toFixed(1)))+' s to reload',
  Sail:'Trimming sails for 25% more speed',
  Repair:(s.fires?.length?'Dousing '+s.fires.length+(s.fires.length===1?' fire':' fires'):holes.length?(s.workers||0)+' patching leaks':'Hull sealed')+' · '+g.wood+' repair timber left',
  Board:!g.link?'Grapple within '+(s.role==='galley'?85:68)+' m':party?.released?'Boarding underway':'Gathering the boarding party',
  Pumps:'Pumping water · '+pct(s.flood)+' flooded'
 }
 const hint=s.crew<Math.ceil(complement*.67)?'Recruit at a tavern':
  Object.keys(s.vacancies||{}).length?'Relief gunners on the way':''
 const load=detail==='loads',decks=detail==='decks'||section==='Damage'
 const fighters=veteranSummary(s,'assault'),marksmen=veteranSummary(s,'musketeers')
 const rankInfo=summary=>summary?'<small>'+summary+'</small>':''
 let html='<div class="watch-summary'+(fighters||marksmen?' ranked':'')+'"><span>'+icon('crew')+s.crew+' / '+complement+' crew</span>'+
  '<span>'+icon('sword')+(s.assault||0)+' assault'+rankInfo(fighters)+'</span>'+
  '<span>'+icon('musket')+(s.musketeers||0)+(s.musketeers===1?' musketeer':' musketeers')+rankInfo(marksmen)+'</span></div>'
 html+='<div class="stations">'+orders.map((o,i)=>button(badge(symbols[i])+o,'order:'+i,s.order===o)).join('')+'</div>'
 html+='<p aria-live="polite">'+status[s.order]+(hint?' · '+hint:'')+'</p>'
 if(show('Boarding')){
 if(!g.link)html+=g.target>0||detail==='raid'?boardingPanel(g):
  row('Boarding','Target a ship to send raiders.',button('Choose target','detail:raid',false,'aria-expanded'))
 if(g.link&&!g.incoming&&g.launchRaid==null&&g.cutOff==null)html+=row('Boarding support','Nearby escorts · 250 m',
  button('Reinforce this attack','boarding:supportFleet:1'))
 html+=defencePanel(s,detail==='guard')
 }
 if(s.fires?.length&&show('Damage')){
  const sites=s.fires.map(f=>{
   const level=f.level?'Gun deck '+f.level:'Main deck'
   const side=f.x<0?'port':'starboard',part=f.z<-s.length/6?'bow':f.z>s.length/6?'stern':'midships'
   return level+' · '+side+' '+part
  })
  html+=row('Fire aboard',sites.join('<br>')+'<br>Order Repairs or hold Douse nearby with your blade drawn. Water costs no timber.','')
 }
 if(show('Guns')||show('Crew')){
 if(s.kind===20){
  const cannon=s.topGuns?.[0]
  const status=cannon?.damage>=1?'Disabled':cannon?.ready>g.t?'Reload · '+Math.ceil(cannon.ready-g.t)+' s':'Ready'
  html+=row('Kraken siege cannon',status+' · Single bow gun. Aim the bow at your target. Tap Q or E to fire, or take the gun with F for 360° aim on deck.','')
 }else html+='<div class="watch-status">'+sides.map(({name,total,silent})=>
  '<span>'+name+'<b>'+(total-silent.length)+' / '+total+' guns</b>'+(silent.length?'<em>'+silent.length+' silent</em>':'')+'</span>').join('')+
  '<span>Boarding<b>'+boarding(s,party)+'</b></span></div>'
 html+=row('Top deck','Musketeers, deck cannons and Gatlings. You can still fire a gun yourself.',
  button('Fire at will','fireOrder:deck:free',s.deckOrder==='Nearest'&&s.musketOrder!=='Hold'&&s.soldierOrder!=='boats')+
  button('Repel boats','fireOrder:deck:boats',s.soldierOrder==='boats')+
  button('Hold fire','fireOrder:deck:hold',s.soldierOrder==='hold'))
 }
 if(show('Guns')&&s.kind!==20)for(const [side,name,key] of [[-1,'Port','Q'],[1,'Starboard','E']]){
  const prefix='fireOrder:'+name.toLowerCase()+':',mode=sideMode(s,side)
  html+=row(name+' cannons · '+key,'Fire at will targets enemy ships in line. Hold fire locks this side.',
   button('On command',prefix+'command',mode==='command')+
   button('Fire at will',prefix+'auto',mode==='auto')+
   button('Hold fire',prefix+'hold',mode==='hold'))
 }
 if(!g.link&&show('Crew')){
  html+=row('Fleet signals','Signal available escorts within 500 m. Follow replaces their orders. Loot is temporary.',
   button('Follow me','followNearby')+button('Loot nearby','lootNearby'))
  const boats=g.cuttings?.some(b=>b.search&&b.salvaging)
  const ships=g.ships.some(v=>v.search&&!v.faction)
  html+=row('Floating treasure','Search within 500 m, then return to normal duties.',
    button(ships?'Stop looting':'Loot with escorts',ships?'cmd:StopLoot:0':'cmd:Loot:0',ships)+
    button(boats?'Recall loot boats':'Send loot boats',boats?'cmd:RecallLoot:0':'cmd:LootBoats:0',boats))
 }
 if(show('Crew')||show('Damage'))html+=watches(s,g)
 if(show('Guns')&&s.kind===20){
  html+=row('Below deck',holes.length+' open breaches',button('Inspect damage','detail:decks',decks,'aria-expanded'))
 }else if(show('Guns'))html+=row(ammo[g.ammo]+' shot',g.decks?'Gun deck '+g.decks:'All gun decks',
  button('Ammunition','detail:loads',load,'aria-expanded')+
  button('Gun decks'+leaksLabel(holes.length),'detail:decks',decks,'aria-expanded'))
 const parts=Object.entries(s.parts||{}).filter(([,value])=>value>0)
 const guns=(s.topGuns||[]).filter(v=>v.damage>=1).length
 if((parts.length||guns)&&show('Damage'))html+=row('Component damage',
   [...parts.map(([key,value])=>key+' '+pct(value)),...(guns?[guns+' broken deck guns']:[])].join(' · '),
   button('Send carpenters','order:'+orders.indexOf('Repair'),s.order==='Repair'))
 if(show('Guns')&&decks&&s.kind!==20)html+='<small>Tap Q / E to range. Hold and release for '+(s.rolling?'rolling':'full')+' fire. J changes pattern. Walk to a deck gun and press F to take over. Y on deck changes gunner orders.</small>'
 if(show('Guns')&&load&&s.kind!==20)html+=ammo.map((a,i)=>!loads(s).includes(i)?'':row(a,shots[i]+' · '+maxGunRange(i)+' m',
  button(i===g.ammo?'Loaded':'Load','ammo:'+i,g.ammo===i))).join('')
 if(decks)html+=deckDetails(g,s,sides,holes)
 if(show('Guns'))html+=row('Gun sights · '+gunRange(s,g.ammo)+' m','Lead the target. [ / ] set range.',
  button('− 25 m','sight:-1')+button('+ 25 m','sight:1'))
 if(show('Guns')&&s.musketeers)html+=row('Musket orders','Choose a target for the musketeers.',
  ['Deck','Ports','Hold'].map((o,i)=>button(['Sailors','Gunports','Hold fire'][i],'marks:'+o,(s.musketOrder||'Deck')===o)).join(''))
 return html
}

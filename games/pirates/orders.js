import {ammo,classes,breachDeck,clamp,orders,rate} from './voyage.js'
import {gunManned,gunsOnSide,assaultLimit} from './stations.js'
import {boardingHands} from './brawl.js'
import {gunRange,maxGunRange} from './battle.js'
import {veteranSummary} from './volunteers.js'
import {icon} from './icons.js'

const pct=n=>Math.round(100*clamp(n))+'%'
const leaksLabel=n=>n?' · '+n+(n===1?' leak':' leaks'):''
const button=(label,action,on,attr='aria-pressed')=>
 '<button data-do="'+action+'"'+(on==null?'':' '+attr+'="'+on+'"')+(on?' class="on"':'')+'>'+label+'</button>'
const row=(label,info,actions)=>'<div class="row"><span>'+label+'<small>'+info+'</small></span>'+actions+'</div>'
const symbols=['port','sail','hammer','swing','leak']
const shots=['Hull','Rigging','Crew','Fire','Hull · Hit the side squarely inside 100 m for maximum damage',
 'Explosive','Rigging','Waterline · Floods armored hulls','Forts']

function boarding(s,party){
 if(party){
  if(party.defending)return party.allies+' defending'
  if(party.released)return party.allies+' boarding'
  const atRail=party.members.filter(u=>!u.foe&&u.hp>0&&u.readyToJump).length
  return atRail+' / '+party.allies+' at rail'
 }
 if(s.crew<5)return 'Need 5 crew'
 // Grappling sets Board before muster, regardless of the current watch.
 const ready=boardingHands({...s,order:'Board'})+Math.min(s.assault||0,assaultLimit(s))
 return ready+' ready to board'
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
   button('Fire this row','deck:'+l,g.decks===l))
 }
 return html+button('All gun decks','deck:0',!g.decks)
}

export function renderOrders(g,s,party,detail){
 const complement=classes[s.kind].crew,holes=s.holes.filter(h=>!h.patched)
 const sides=[-1,1].map(side=>{
  const guns=gunsOnSide(s,side)
  return {name:side<0?'Port':'Starboard',total:guns.length,silent:guns.filter(v=>!gunManned(s,v))}
 })
 const status={
  Battle:'Battle stations · '+Number(rate(s).toFixed(1))+' s to reload',
  Sail:'Trimming sails for 25% more speed',
  Repair:(holes.length?(s.workers||0)+' patching leaks':'Hull sealed')+' · '+g.wood+' repair timber left',
  Board:!g.link?'Grapple within 68 m':party?.released?'Boarding underway':'Gathering the boarding party',
  Pumps:'Pumping water · '+pct(s.flood)+' flooded'
 }
 const hint=s.crew<Math.ceil(complement*.67)?'Recruit at a tavern':
  Object.keys(s.vacancies||{}).length?'Relief gunners on the way':''
 const load=detail==='loads',decks=detail==='decks'
 const fighters=veteranSummary(s,'assault'),marksmen=veteranSummary(s,'musketeers')
 const rankInfo=summary=>summary?'<small>'+summary+'</small>':''
 let html='<div class="watch-summary'+(fighters||marksmen?' ranked':'')+'"><span>'+icon('crew')+s.crew+' / '+complement+' crew</span>'+
  '<span>'+icon('sword')+(s.assault||0)+' assault'+rankInfo(fighters)+'</span>'+
  '<span>'+icon('musket')+(s.musketeers||0)+(s.musketeers===1?' musketeer':' musketeers')+rankInfo(marksmen)+'</span></div>'
 html+='<div class="stations">'+orders.map((o,i)=>button(icon(symbols[i])+o,'order:'+i,s.order===o)).join('')+'</div>'
 html+='<p aria-live="polite">'+status[s.order]+(hint?' · '+hint:'')+'</p>'
 html+='<div class="watch-status">'+sides.map(({name,total,silent})=>
  '<span>'+name+'<b>'+(total-silent.length)+' / '+total+' guns</b>'+(silent.length?'<em>'+silent.length+' silent</em>':'')+'</span>').join('')+
  '<span>Boarding<b>'+boarding(s,party)+'</b></span></div>'
 html+=row(ammo[g.ammo]+' shot',g.decks?'Gun deck '+g.decks:'All gun decks',
  button('Ammunition','detail:loads',load,'aria-expanded')+
  button('Gun decks'+leaksLabel(holes.length),'detail:decks',decks,'aria-expanded'))
 if(load)html+=ammo.map((a,i)=>row(a,shots[i]+' · '+maxGunRange(i)+' m',
  button(i===g.ammo?'Loaded':'Load','ammo:'+i,g.ammo===i))).join('')
 if(decks)html+=deckDetails(g,s,sides,holes)
 html+=row('Gun sights · '+gunRange(s,g.ammo)+' m','Lead the target. [ / ] set range.',
  button('− 25 m','sight:-1')+button('+ 25 m','sight:1'))
 if(s.musketeers)html+=row('Musket orders','Choose a target for the musketeers.',
  ['Deck','Ports','Hold'].map((o,i)=>button(['Sailors','Gunports','Hold fire'][i],'marks:'+o,(s.musketOrder||'Deck')===o)).join(''))
 return html
}

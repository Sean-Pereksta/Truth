import {classes,flagship,clamp,ammo,fleet} from './voyage.js'
import {dutyCounts} from './duties.js'
import {objective} from './admiralty.js'
import {yardStatus} from './harbor.js'
import {icon} from './icons.js'
import {badge,shipPlate} from './ship-plate.js'
import {safe} from './chart-cards.js'

const n=x=>Math.round(x).toLocaleString('en-US')
const art={sail:'sails',chart:'map',crew:'captain',anchor:'anchor',orders:'log'}
const control=(label,action,mark='',cls='')=>'<button class="'+cls+'" data-do="'+action+'" title="'+safe(label)+'" aria-label="'+safe(label)+'">'+
 (mark?badge(art[mark])||icon(mark):'')+'<span>'+safe(label)+'</span></button>'
const option=(label,action,active)=>{
 const art=({Overview:'log',Crew:'captain',Guns:'gun',Boarding:'swords',Damage:'mallet','Command chart':'map','Ship orders':'flags',Directory:'log',Controls:'helm',Graphics:'spyglass','Game & sound':'scroll'})[label]
 return '<button class="'+(active?'on':'')+'" data-do="'+action+'">'+badge(art)+label+'</button>'
}
const system=['Voyage','Controls','Graphics']
const ship=['Ship','Orders','Invasion']
const command=['Council','Factions']
export function bookHeader(g,tab,town,atlas,local){
 const entry=(name,mark,to,on)=>control(name,'show:'+to,mark,'book-page'+(on?' selected':''))
 const brand=atlas?'The Caribbean':town?.name||flagship(g).name
 return '<div class="book-main">'+entry('Ship','sail','Ship',ship.includes(tab))+entry('Map','chart','Chart',tab==='Chart'||tab==='Fleet')+entry('Council','crew','Council',command.includes(tab))+
  (town?entry('Port','anchor','Market',['Market','Shipyard','Refit','Governor','Armament'].includes(tab)):'')+'</div>'+
  '<div class="book-brand">'+safe(brand)+'</div>'+
  '<div class="book-gold">'+badge('coins')+n(g.gold)+'</div>'+
  '<div class="book-main book-util">'+(atlas&&!local?control('Live','clock','','map-live'):'')+
  control('Find commands','finder','search','book-icon')+control('Settings','show:Voyage','sliders','book-icon'+(system.includes(tab)?' selected':''))+
  control('Resume','close','close','book-icon resume')+'</div>'
}
export function bookTabs(tab,section){
 if(system.includes(tab))return system.map((t,i)=>option(['Game & sound','Controls','Graphics'][i],'show:'+t,tab===t)).join('')
 if(ship.includes(tab)&&tab!=='Invasion')return option('Overview','show:Ship',tab==='Ship')+
  ['Crew','Guns','Boarding','Damage'].map(t=>option(t,'station:'+t,tab==='Orders'&&t===section)).join('')+
  '<button data-do="locker">'+badge('coat')+'Gear</button>'
 if(tab==='Chart'||tab==='Fleet')return [option('Command chart','show:Chart',false),option('Ship orders','register:Fleet',tab==='Fleet'),option('Directory','register:Chart',tab==='Chart')].join('')
 return ''
}
const bar=(label,ratio,stat)=>'<div><b>'+label+'</b>'+safe(stat)+'<i><u style="width:'+Math.round(100*clamp(ratio))+'%"></u></i></div>'
const link=(label,action,mark,sub)=>'<button class="ship-link" data-do="'+action+'">'+badge(mark)+'<div><b>'+safe(label)+'</b><small>'+safe(sub)+'</small></div></button>'
export function shipBook(g,s,local){
 const k=classes[s.kind],open=s.holes.filter(h=>!h.patched).length,{repair,pumps}=dutyCounts(s)
 const shipyard=yardStatus(g)
 const threat=s.fires?.length?'Fire aboard':open?open+' open breach'+(open>1?'es':''):s.flood>.05?'Taking water':'Damage control'
 const count=fleet(g).length
 return '<div class="ship-banner">'+shipPlate(s.kind)+'<div class="ship-name"><small>'+safe(k.name)+' · '+k.length+' m</small><h2>'+safe(s.name)+'</h2>'+
  '<div>'+s.crew+' crew &nbsp; · &nbsp; '+k.guns+' guns &nbsp; · &nbsp; '+k.rows+' gun deck'+(k.rows===1?'':'s')+'</div></div>'+
  '<div class="ship-bars">'+bar('Hull',s.hp/s.max,n(s.hp)+' / '+n(s.max))+bar('Sails',s.rig,n(s.rig*100)+'%')+bar('Flooding',s.flood,n(s.flood*100)+'%')+'</div></div>'+
  '<div class="ship-links">'+
  link(s.order+' stations','station:Crew','captain',repair+' repairing · '+pumps+' pumping')+
  link(ammo[g.ammo]+' shot','station:Guns','gun',s.rolling?'Rolling broadside':'Full broadside')+
  link(threat,'station:Damage','mallet',g.wood+' timber aboard')+
  link('Boarding','station:Boarding','swords',(s.assault||0)+' raiders · '+(s.musketeers||0)+' marksmen')+
  link('Fleet orders','register:Fleet','flags',count+' vessel'+(count!==1?'s':'')+' · Prizes & loot')+
  link('Weapons & clothing','locker','coat','Loadout & equipment')+'</div>'+
  '<div class="log-line"><div><small>'+(g.quickBattle?'Practice session':'Chapter '+(g.chapter+1))+'</small><strong>'+safe(g.quickBattle?.title||objective(g))+'</strong><small>'+g.prizes+' prizes · '+g.kills+' ships sunk · '+g.ports.filter(p=>p.owned).length+' ports held</small></div>'+
  (shipyard?control(shipyard,'council:tab:yards','dock'):'')+
  (g.quickBattle?control('Quick battle','show:Voyage','swords'):local?control('Shared voyage','show:Voyage'):control('Save voyage','save','orders','save'))+'</div>'
}
// Destinations, never purchases or live fire. Only surface local services
// at a port, and use the ordinary navigation handlers for every result.
const destinations=[
 ['Crew assignments','station:Crew','crew','hands watch sailors orders pumps repair battle sail stations loot treasure'],
 ['Guns & ammunition','station:Guns','port','artillery broadside automatic fire hold repel boats soldiers elevation target deck musketeers shells'],
 ['Boarding party','station:Boarding','sword','grapple board attack raiders defend guard'],
 ['Hull & damage','station:Damage','hammer','fire leak pump water wood breach decks repair'],
 ['Gear','locker','pistol','armor clothing outfits loadout locker arms equipment pistol rifle musket sword weapon inventory'],
 ['Ship orders & prizes','register:Fleet','fleet','division escorts transfer flagship take command group select battle line formation strategy patrol trade protect loot'],
 ['Caribbean map','show:Chart','chart','fleets routes fast travel course ships defend capture attack island order broadside general command wheel siege bombard blockade'],
 ['Battles & sieges','battles','sword','find action battle conflict combat war fleet relief intercept join invasion fast travel'],
 ['Island directory','register:Chart','compass','bounties world regions voyage legends hunt'],
 ['Captains','council:tab:captains','crew','hire ship squadron attach assign rank captain'],
 ['Captain missions','council:tab:missions','flag','commission dispatch recall blockade contracts'],
 ['War room','council:tab:war','orders','overview policy grand strategy'],
 ['Diplomacy','show:Factions','trade','factions truce peace war relations'],
 ['Island government','council:tab:islands','fort','governor upgrades taxes guard defense income construction building trade shipment cargo escort territory shipyard fleet plan delegation'],
 ['Shipyards','council:tab:yards','dock','build hull queue blueprint construct'],
 ['Wanted fleets','council:tab:wanted','claim','hunt bounties warrants'],
 ['Reports','council:tab:reports','orders','log dispatches journal results'],
 ['Game & sound','show:Voyage','sliders','save settings audio music effects volume voices difficulty fullscreen title resolution auto performance'],
 ['Controls','show:Controls','helm','keyboard mouse pad remap controller camera bindings sensitivity guide help'],
 ['Graphics','show:Graphics','eye','video performance rendering resolution reduced shake flash bob quality']
]
export function finder(town){
 const list=[...destinations]
 if(town)for(const [name,term] of [['Market','buy sell supplies cargo stores'],['Shipyard','lifeboats repair'],['Refit','upgrade armor'],['Armament','cannons gatling incendiary'],['Tavern','crew recruit jobs hire'],['Governor','charter']]){
  list.push([name+' · '+town.name,'show:'+name,'anchor',term])
 }
 const html='<label>'+icon('search')+'<input id="book-search" aria-label="Find commands" autocomplete="off" placeholder="Find a command or setting"></label>'
 return html+'<div class="finder-list">'+list.map(([label,action,mark,words])=>
  '<button data-do="'+action+'" data-find="'+safe((label+' '+words).toLowerCase())+'">'+icon(mark)+safe(label)+'</button>').join('')+'</div><p hidden>No matching command. Try “crew”, “guns” or “shipyard”.</p>'
}

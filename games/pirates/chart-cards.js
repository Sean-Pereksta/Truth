import {badge} from './ship-plate.js'
import {icon} from './icons.js'
import {active,hostile,houses,goods} from './voyage.js'
import {headland} from './headlands.js'
import {assessment,defenses,duration,hullCount,orderTitle,normalize,huntBrief,lootBrief} from './flotillas.js'
export const safe=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const key=(action,label,style='',off=false)=>'<button class="'+style+'" data-map="'+safe(action)+'"'+(off?' disabled':'')+'>'+safe(label)+'</button>'
export const go=(act,label,style='')=>'<button class="'+style+'" data-do="'+act+'">'+safe(label)+'</button>'
const sub=text=>'<small>'+safe(text)+'</small>'
const heading=(title,caption)=>'<div class="chart-caption">'+sub(caption)+'<b>'+safe(title)+'</b></div>'
const command=(id,title,style='')=>key('order:'+id,title||orderTitle(id),style)
const fastKey='<kbd data-short="7">T</kbd>'
export function portWheel(p,group,fast=false){
 const links=[
  ['Shipyard','yard','yards'],['Defenses','fort','defenses'],['Governor','crown','governor'],
  ['Defend','flags',null,'muster:Defend'],
  ['Inspect','island',null,'detail'],['Develop','mallet','economy']
 ]
 if(fast)links.push(['Fast travel ×5','compass',null,'travel:fast'])
 return links.map(([label,image,pane,fn],i)=>{
  const data=pane?'data-do="council:harbor:'+p.id+':'+pane+'"':'data-map="'+fn+'"'
  const a=i*Math.PI*2/links.length
  return '<button '+data+' class="port-petal p'+i+'" style="left:'+(50+45*Math.sin(a))+'%;top:'+(50-45*Math.cos(a))+'%">'+
   badge(image)+'<b>'+label+'</b>'+(fn==='travel:fast'?fastKey:'')+'</button>'
 }).join('')+'<button data-map="orders" class="port-center" title="Harbor details"><strong>'+safe(p.name)+'</strong>'+sub('Tier '+p.level+' · '+Math.round(p.fort)+'% fort')+sub(group?'Fleet orders':'Travel & orders')+'</button>'
}
export function fleetButton(row,term,selected,i){
 const q=normalize(term)
 const {title,name,ships,order,destination,portrait}=row
 const match=q&&ships.find(s=>normalize(s.name).includes(q)&&s.name!==title)
 const orders=order+(destination?' → '+destination:'')
 const detail=name+' · '+hullCount(ships.length)
 return '<button role="option" tabindex="-1" aria-selected="'+selected+'" data-fleet="'+row.key+'" data-index="'+i+'" id="fleet-'+row.key+
  '" title="'+safe([title,detail,orders,match?.name].filter(Boolean).join(' · '))+'" style="top:var(--offset);--offset:calc(var(--row) * '+i+')">'+
  '<i aria-hidden="true" style="background-position:'+(portrait%4)*100/3+'% '+(portrait>3?100:0)+'%"></i>'+
  '<span><b>'+safe(title)+'</b>'+sub(detail)+sub(orders)+(match?'<em>'+safe(match.name)+'</em>':'')+'</span></button>'
}
function stat(value,label){return '<span><b>'+safe(value)+'</b>'+safe(label)+'</span>'}
export function card(g,rows,port,target,mark,plan,open,clear=true){
 const lead=rows.length===1&&rows[0].lead
 const row=rows.length===1?rows[0]:null
 const captain=row?.captain,mission=captain?.mission
 const hunting=mission?.kind==='Privateer'
 const ships=rows.flatMap(r=>r.ships)
 const withFlag=rows.some(r=>r.lead),mixed=withFlag&&!lead
 const fast=!withFlag||clear
 const {guns,condition,troops,eta}=assessment(ships,mission&&row.end)
 const foe=port&&hostile(g,port),intel=port&&defenses(g,port)
 const group=row?.title||hullCount(ships.length)+' selected'
 const place=port?.name||target?.name||(mark?'Open water':group)
 const flag=port?port.owned?'Your territory':(foe?'Hostile':'At peace')+' · '+houses[port.faction]:target?houses[target.faction]:mark?'Chart mark':row?.name||'Combined fleet'
 const stats='<div class="chart-stats">'+stat(ships.length,'Ships')+stat(guns,'Guns')+stat(troops,'Landing')+stat(condition+'%','Hull')+'</div>'
 let html=key('clear','×','chart-close')+heading(place,flag)
 const approach=withFlag&&!plan&&(port||target&&active(target)&&hostile(g,target))
 const passage=approach?'<div class="chart-actions passage-actions">'+key('travel:normal','Travel')+
  '<button data-map="travel:fast"'+(fast?'':' disabled title="Fast travel unavailable during combat"')+'>'+
  badge('compass')+'Fast travel ×5'+fastKey+'</button></div>':''
 if(port){
  const q=headland(port)
  html+=sub(q.name+' · '+(intel?intel.guns.length+' guns · '+intel.garrison+' troops · '+intel.guards+' guards':'Uncharted defenses'))
  if(intel&&!plan)html+=sub(q.intel)
  html+=passage
  if(!plan)html+='<div class="chart-actions">'+(foe?key('muster:Siege','Call for siege','seal'):key('muster:Defend','Call to defend','seal'))+key('detail','Inspect coast')+key('post','Set fleet post')+(port.owned?go('council:port:'+port.id,'Govern'):'')+'</div>'
 }else if(target)html+=sub((active(target)?Math.round(100*target.hp/target.max)+'% hull · '+target.guns+' guns':'Lost contact'))
 if(target?.consignment){
  const q=target.consignment
  html+=sub(q.crates+' '+goods[q.product]+' · '+g.ports[q.from].name+' → '+g.ports[q.to].name)+
   sub((target.faction?'Cargo value':'On delivery')+' · '+q.value+' g')
 }
 if(target)html+=passage
 if(!lead&&(port||target||mark)&&rows.length)html+='<div class="chart-owner">'+(row?safe(group)+' · ':'')+hullCount(ships.length)+' selected · '+troops+' troops</div>'
 if(mixed)html+=sub('Travel includes the flagship. Other orders go to escorts only.')
 if(plan){
  const {kind,error}=plan
  html+='<div class="chart-review"><b>'+safe(orderTitle(kind))+'</b>'
  if(plan.risk&&kind!=='Recall')html+=sub('Replaces current orders for the selected ships.')
  if(plan.paths){
   if(kind==='Move'&&!error){
    html+=sub(Math.round(plan.distance)+' m · '+duration(plan.eta)+' at normal speed')
    html+=sub(fast?'Fast travel slows near danger.':'Fast travel unavailable during combat.')
    return html+'</div><div class="chart-actions travel-actions">'+key('undo','Back')+
     key('confirm:normal','Travel')+key('confirm:fast','Fast travel ×5','seal',!fast)+'</div>'
   }
   if(plan.eta!=null)html+=sub('ETA ≈ '+duration(plan.eta)+' at normal speed · Fallback to '+plan.fallback)
   if(!error)html+=key('pace',plan.fast?'Fast travel ×5 in clear water':'Travel at normal speed')
   if(plan.chance!=null)html+=sub('Estimated success '+plan.chance+'% · '+troops+' troops at risk')
   if(plan.beach)html+=sub('Land at '+plan.beach)
  }
  if(kind==='Invade')html+=key('after',plan.hold?'After capture · Defend port':'After capture · Return to flagship')
  if(kind==='Defend'&&!error)html+=sub(hullCount(plan.roster.length)+' will guard this island until recalled.')+'<label>Patrol radius <output>'+plan.radius+' m</output><input data-plan="radius" type="range" min="200" max="1000" step="20" value="'+plan.radius+'"></label>'+
    '<label>Pursuit limit <output>'+plan.pursuit+' m</output><input data-plan="pursuit" type="range" min="'+plan.radius+'" max="1800" step="20" value="'+plan.pursuit+'"></label>'
  if(error)html+='<p role="alert">'+safe(error)+'</p>'
  if(kind==='Invade'||kind==='Land')html+=key('beach',plan.flank===false?'Try flank beach':'Use main approach')
  return html+'</div><div class="chart-actions">'+key('undo','Back')+key('confirm','Confirm '+orderTitle(kind),'seal',!!error)+'</div>'
 }
 let actions=''
 const travel=key('travel:normal','Travel')+key('travel:fast','Fast travel ×5','',!fast)
 if(!port&&!target&&!mark){
  html+=stats
  if(row){
   html+=sub((hunting?row.order+' · ':'')+(mission?.phase||row.order)+(row.destination?' · '+row.destination:'')+(eta&&!hunting?' · ETA ≈ '+duration(eta):''))
   if(captain&&ships.length){
    html+=sub(huntBrief(mission))+'<div class="chart-actions">'+
     (hunting?command('Recall','Recall squadron','seal'):key('huntGold','Hunt for gold','seal'))+
     key('lootNearby','Loot nearby')+command('Follow')+'</div>'+sub(lootBrief)
   }
   if(!lead&&ships.length)html+='<details'+(open?' open':'')+'><summary>Ships in command</summary>'+ships.map(s=>key('reveal:'+s.id,s.name+' · '+Math.round(s.hp/s.max*100)+'%')).join('')+'</details>'
  }
  if(captain)actions+=go('council:officer:'+captain.id,'Manage')+go('council:officer:'+captain.id+':missions','Missions')
  if(!lead&&ships.length)actions+=(captain?'':command('Follow'))+command('Protect')+command('Regroup')+command('Hold','Hold')+command('Loot',captain?'Loot with squadron':'Loot nearby')
  if(lead)actions+=go('show:Orders','Crew orders','seal')+go('council:tab:captains','Captains')
 }
 if(port){
  if((lead||!ships.length)&&!foe)actions+=key('defendAll','Defend with all escorts','seal')
  if(!lead&&ships.length){
   actions+=foe?command('Invade','Capture','seal')+command('Bombard')+command('Blockade')+command('Land','Land troops'):command('Defend','Defend','seal')+command('Patrol','Patrol 90s')
   if(captain)actions+=command('Scout')
   actions+=command('Salvage')
  }
  if(!ships.length)actions+=go('council:tab:captains','Assign ships')
  else if(!withFlag)actions+=travel
  if(!foe&&!port.owned)actions+=go('show:Factions','Diplomacy')
 }
 if(target){
  if(hostile(g,target)){
   if(target.consignment)actions+=key('muster:Raid','Raid shipment','seal')
   actions+=key('muster:Capture','Capture ship','seal')+key('signal','Fleet signals')+key('lock','Mark target')
   if(!lead&&ships.length)actions+=command('Attack')+command('Grapple','Board together')+command('Capture','Take prize')+command('Raid','Send raiders')
  }else if(target.consignment&&!target.faction)actions+=go('council:harbor:'+target.consignment.from+':shipping','Trade route')
  else actions+=go('show:Factions','Diplomacy')
 }
 if(mark&&ships.length)actions+=travel+(!lead?command('Guard','Guard')+command('Advance','Attack move'):'')
 if(!lead&&ships.length&&(!hunting||port||target||mark))actions+=command('Recall','Recall')
 if(!lead&&!ships.length&&captain)html+=sub('Assign ships in Captains to send orders.')
 return html+(actions?'<div class="chart-actions">'+actions+'</div>':'')
}

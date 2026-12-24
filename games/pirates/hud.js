import {nearLaunch} from './landfall.js'
import {keyLabel} from './preferences.js'
import {readyCount} from './boarding.js'
import {icon} from './icons.js'
import {broadside,gunRange} from './battle.js'
import {dutyCounts} from './duties.js'
import {draft} from './depth.js'
import {nearbyFire} from './hull-damage.js'
import {nearestBreach,breachDeck,fleet,hostile,dist,houses,clamp,canDock,pierDistance} from './voyage.js'
import {guards} from './empire.js'
import {yardStatus} from './harbor.js'
import {launchSeats} from './launch.js'

const pct=v=>Math.round(100*clamp(v))+'%'
const metres=(a,b)=>Math.round(dist(a,b))+' m'
const meter=(amount,label)=>'<span class="gauge" aria-label="'+label+' '+pct(amount)+'"><b style="width:'+pct(amount)+'"></b></span>'
const glyphs=new Map()
function symbol(name){
 if(!glyphs.has(name))glyphs.set(name,icon(name))
 return glyphs.get(name)
}
function shortcut(item,names,g){
 const {key,glyph,label,cool,button,held}=item
 const hot=names?names[button]:keyLabel(g,key)
 const description=(held?'Hold ':'')+hot+' · '+label+(cool?' in '+cool+' seconds':'')
 const cap='<kbd class="cap'+(names?' pad-key pad-'+button:'')+'">'+hot+'</kbd>'
 return '<button type="button" class="cmd'+(cool?' charging':'')+'" title="'+description+'" aria-label="'+description+'" data-do="key:'+key+'"'+(held?' data-hold="true"':'')+'>'+
  '<span class="sigil">'+symbol(glyph)+(cool?'<b>'+cool+'</b>':'')+'</span>'+cap+
  '<span class="verb">'+(held&&key==='r'?'Hold · ':'')+label+'</span></button>'
}

export function renderHUD(put,ctx,deck,names){
 const {g,s,p,b,l,hero,fight,crossing,boatTarget,canEscape,shore}=ctx
 const boat=hero?.launch,solo=g.launchRaid!=null,cutOff=!!fight?.cutOff
 const fire=nearbyFire(s,hero)
 const holes=s.holes.filter(h=>!h.patched).length
 const health=fight?hero.hp/100:s.hp/s.max
 const alarm=holes||s.fire||s.flood>.01
 const depth=s.depth<16&&!hero&&g.dock==null?'<small class="'+(s.depth<draft(s)+1.6?'shoal':'')+'">'+symbol('leak')+s.depth.toFixed(1)+' m depth · '+draft(s).toFixed(1)+' m draft</small>':''
 const {repair,pumps,split}=dutyCounts(s)
 const teams=split&&!fight?'<small>'+symbol('hammer')+repair+' repairing · '+pumps+' pumping</small>':''
 const damage=alarm?'<em>'+symbol('leak')+holes+(holes===1?' leak · ':' leaks · ')+pct(s.flood)+' water'+(s.fires?.length?' · FIRE ×'+s.fires.length:s.fire?' · FIRE':'')+'</em>':''
 const missing=Object.keys(s.vacancies||{}).length
 const duty=(!hero&&!fight&&(s.musketeers||s.assault||missing))?'<small>'+
  [s.musketeers?symbol('musket')+s.musketeers+' '+({Deck:'Sailors',Ports:'Gunports',Hold:'Holding'}[s.musketOrder||'Deck']):'',
   s.assault?symbol('sword')+s.assault:'',missing?missing+' guns silent':''].filter(Boolean).join(' · ')+'</small>':''
 const demand=g.treaties?.pending,construction=yardStatus(g)
 const call=demand&&!fight&&!l?'<button class="ultimatum" data-do="show:Factions">'+houses[demand.flag]+' · '+Math.ceil(demand.until-g.t)+'s</button>':''
 const status=fight?.raising?'<span>Raising colors · '+Math.ceil(4-fight.raising)+'s</span>':
  fight?.siege?'<span>'+(fight.allies+1)+' vs '+fight.foes+'</span><span>'+(fight.contested?'Contested':fight.hold.toFixed(1)+' / 10 s')+'</span>':cutOff?'<span>Lines cut</span><span>'+fight.foes+' '+(ctx.defence?'raider':'defender')+(fight.foes===1?'':'s')+' left</span>':
  fight?'<span>'+(solo||hero.ashore?1:fight.allies)+' vs '+fight.foes+(fight.members?.some(u=>u.hp&&u.foe&&u.entering)?' · Reinforcements':'')+'</span><span>Resolve '+Math.ceil(fight.resolve)+'%</span>':
  '<span title="Crew">'+symbol('crew')+s.crew+'</span><span title="Fleet">'+symbol('fleet')+fleet(g).length+'</span><span title="Timber">'+symbol('timber')+g.wood+'</span><span title="Gold">'+symbol('gold')+g.gold.toLocaleString('en-US')+'</span>'
 if(boat){
  const hull=boat.hp/boat.max
  put('#bars','<div class="vessel">'+symbol(deck.mark)+'<b>Lifeboat</b><strong>'+pct(hull)+'</strong></div>'+
   meter(hull,'Lifeboat hull')+'<div class="stores"><span>Captain '+pct(hero.hp/100)+'</span><span>Exposed</span></div>')
 }else put('#bars','<div class="vessel">'+symbol(deck.mark)+'<b>'+(fight?'Captain':s.name)+'</b><strong>'+pct(health)+'</strong></div>'+
   meter(health,fight?'Health':'Hull')+'<div class="stores">'+status+'</div>'+duty+damage+teams+depth+
   (construction&&!fight?'<small>'+symbol('hammer')+construction+'</small>':'')+call)
 const helm=boat||s
 const heading=(360+Math.round(-helm.a*180/Math.PI)%360)%360
 const headingText=heading+'° · '+(helm.speed*1.944).toFixed(1)+' kn'+(boat?'':' · '+pct(s.sail)+' sail')
 put('#compass','<strong>'+deck.role+'</strong>'+(boat||!hero&&!l?' '+headingText:'')+
  (g.course&&!hero?'<small>'+g.course.name+' · '+metres(g.course,s)+(g.fast?' ×5':'')+'</small>':''))
 put('#tools',deck.tools.map(a=>shortcut(a,names,g)).join(''))
 put('#controls',deck.actions.map(a=>shortcut(a,names,g)).join(''))
 const move=hero?.swimming?'Swim':hero&&!boat?'Move':'Steer'
 const canMove=!hero?.shoreStep&&!hero?.boardClimb&&!hero?.mount&&!crossing&&!hero?.stair&&!hero?.climb&&(!s.sinking||hero?.swimming||boat||solo||cutOff||hero?.ashore)
 put('#motion',canMove?(names?'<b>LS</b> '+move+'　<b>RS</b> Look':'<b>WASD</b> '+move+'　Drag to look')+
  (hero&&!boat&&!hero.swimming&&!hero.musket&&!fight?' <b>'+(names?names[10]:keyLabel(g,'shift'))+'</b> Sprint':''):'')
 const glass=hero?.musket&&hero.aiming&&!hero.reload&&!hero.mount&&!hero.climb&&!hero.shoreStep&&(hero.scopeZoom||hero.weapon?.scope)
 put('#glass',glass?'<b>'+glass+'×</b>'+(hero.weapon.scope>=10?'<i class="etched"></i>':''):'')
 put('#reticle',hero?.mount||hero?.musket?'<span class="'+(hero.reload>0?'busy':hero.aiming?'fine':'')+'"></span>':'')
 let info=''
 if(hero?.shoreStep)info=hero.shoreStep.returning?'Boarding lifeboat':'Landing at '+hero.shoreStep.port.name
 else if(hero?.boardClimb)info='Climbing aboard '+hero.boardClimb.target.name+meter(hero.boardClimb.p,'Ascent')
 else if(boat&&boat.lowering)info='Lowering lifeboat'
 else if(canEscape&&!boat&&!solo&&!cutOff)info='<strong>'+(names?names[3]:keyLabel(g,'h'))+' · Escape by lifeboat</strong>'
 else if(hero?.swimming)info=hero.swimming.climbing?'Climbing aboard':'Swim to a ladder · '+Math.max(0,Math.ceil(hero.swimming.air))+' s'
 else if(crossing)info='Boarding '+l.name
 else if(hero?.onSteps)info=hero.onSteps.dir>0?'Descending · Move forward or back':'Climbing · Move forward or back'
 else if(hero?.mount)info=''
 else if(hero?.musket&&hero.reload>0)info='Reload · '+hero.reload.toFixed(1)+' s '+meter(1-hero.reload/(hero.loadTime||hero.weapon.reload),'Reload')
 else if(hero?.musket&&hero.aiming)info=hero.sight||'Aiming'
 else if(boat&&shore)info=(shore.pier?'Pier':'Beach')+' · '+shore.port.name+(hostile(g,shore.port)?' · Hostile':'')
 else if(boat){
  const action=deck.map[3]
  info=!boatTarget?'Approach a rail, beach or pier':action?action.label+' '+boatTarget.name:
   boatTarget.moored||boatTarget.detached?'Boarding in progress':'Neutral vessel'
 }
 else if(hero?.ashore&&!fight)info=hero.host.name+' · '+(nearLaunch(hero)?'Lifeboat ready':'Lifeboat '+Math.ceil(dist(hero,hero.ashore))+' m')
 else if(cutOff)info='<strong>Fight to the death</strong> · '+(fight.allies?fight.allies+(fight.allies===1?' ally':' allies'):'You stand alone')
 else if(hero?.musket)info=''
 else if(fight)info=fight.zones.map(z=>'<span class="zone">'+z.name+meter(z.progress,z.name)+'</span>').join('')
 else if(hero?.host.r)info=hero.host.name+' · '+houses[hero.host.faction]
 else if(fire)info='Hold Douse · '+Math.ceil(fire.heat*100)+'% fire left'
 else if(hero?.level){
  const leak=nearestBreach(s,hero)
  if(leak){
   const side=leak.x<0?'Port':'Starboard'
   const action=!g.wood?'Need timber':dist(hero,leak)<3?'Hold repair · '+Math.floor(100*leak.progress)+'%':
    metres(hero,leak)+(leak.z<hero.z?' toward bow':' toward stern')
   info=side+' breach · '+action
  }else if(holes)info='Breach on gun deck '+breachDeck(s,s.holes.find(h=>!h.patched))+' · Hold repair to pump'
  else info='Hold repair to pump'
 }
 else if(l){
  const ready=Math.max(0,Math.ceil(g.winched-g.t))
  info=l.name+' · '+(ctx.party?readyCount(ctx.party)+' at rail':pct(l.hp/l.max)+' hull')+' · '+(ready?'Winching '+ready+' s':
   hero?.route?'Moving to the rail':ctx.party?'Board when ready':(l.crew||l.musketeers||l.assault)?'Board or cut lines':'Board to secure the ship')
 }
 else if(!hero&&canDock(s,p)&&(!b||g.course?.berth))info=p.name+' · Alongside the pier'
 else if(!hero&&g.course?.berth)info=g.course.name+' · '+Math.ceil(pierDistance(s,g.ports[g.course.portId]))+' m to pier'
 else if(!hero&&hostile(g,p)&&dist(p,s)<p.r+180&&!guards(g,p).length)info=p.name+(canDock(s,p)?' · Dock to claim':' · Approach the pier to claim')
 else if(!hero&&b){
  const {side,error,distance,aligned}=broadside(s,b)
  const order=s.kind===20&&distance>320?'Close to 320 m':aligned?(side===0?'Bow lined up':side<0?'Port':'Starboard'):'Turn '+(error>0?'left ':'right ')+Math.round(Math.abs(error)*180/Math.PI)+'°'
  const silent=Object.keys(b.vacancies||{}).length
  info=b.name+' · '+(b.r?'Fort '+Math.ceil(b.fort)+'%':pct(b.hp/b.max))+
   (silent?' · '+silent+' silent':'')+' · '+Math.round(distance)+' m · '+order+' · Sights '+gunRange(s,g.ammo)+' m'
 }
 if(!hero&&!l&&!canEscape){
  if(s.heavyUntil>g.t)info='<em>Heavy hit · '+pct(s.hp/s.max)+' hull</em>'
  else if(b?.heavyUntil>g.t)info='<strong>Heavy hit</strong> '+b.name+' · '+pct(b.hp/b.max)+' hull'
 }
 const statusLine=[]
 if(hero?.weapon&&!hero.shoreStep&&!hero.mount&&!crossing&&!hero.swimming&&(!boat||hero.musket)){
  statusLine.push('<b>'+hero.weapon.name+'</b>')
  if(hero.musket)statusLine.push((hero.loaded??hero.equipped?.rounds??0)+' / '+hero.weapon.capacity)
  if(!boat&&(!hero.musket||hero.weapon.style==='bayonet')){
   statusLine.push('Guard '+meter((hero.guardStrength??100)/100,'Guard'))
   if(hero.charging)statusLine.push('<strong>'+(hero.charge>=1?'Full power':'Charge')+'</strong>'+meter(hero.charge||0,'Charge'))
   else if(hero.riposte>0)statusLine.push('<strong>Riposte!</strong>')
   else if(hero.guarding&&!hero.bashWait&&hero.guardStrength>=26)statusLine.push('Strike to shove')
   else if(hero.comboTime>0)statusLine.push(hero.combo===2?'<strong>Finisher ready</strong>':'Chain ×1')
  }
  if(!fight&&!boat)statusLine.unshift(pct(hero.hp/100)+' HP')
 }
 if(!boat&&!solo&&(!canEscape||cutOff)){
  if(ctx.artillery)statusLine.push(ctx.artillery)
  if(ctx.boarding&&!cutOff)statusLine.push(ctx.boarding)
  if(hero&&deck.actions.some(a=>a.key==='h')){
   const count=launchSeats(hero.host).length
   statusLine.push(count+(count===1?' lifeboat':' lifeboats'))
  }
 }
 if(g.hookWarning)info='<em>⚓ Enemy grapples in '+Math.max(0,Math.ceil(g.hookWarning.cast-g.t))+' s · Sail clear or fortify</em>'
 if(g.incoming&&l&&!cutOff&&!hero?.level)statusLine.push(g.cutAt?'Cutting lines · '+Math.ceil(Math.max(0,g.cutAt-g.t))+' s':'G · Cut enemy lines')
 if(info)statusLine.push(info)
 if(!info&&!hero&&ctx.objective)statusLine.push(ctx.objective)
 put('#combat',statusLine.join(' <span class="sep">·</span> '))
}

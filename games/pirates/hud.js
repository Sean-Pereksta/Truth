import {readyCount} from './boarding.js'
import {crewProfile} from './opposition.js'
import {defenderCount,boardingHands} from './brawl.js'
import {assaultLimit} from './stations.js'
import {volleyReport} from './firearms.js'
import {lineRisk,lineWarning} from './lines.js'
import {icon} from './icons.js'
import {broadside,gunRange} from './battle.js'
import {keyName} from './controls.js'
import {draft} from './depth.js'
import {nearestBreach,breachDeck,fleet,hostile,dist,houses,clamp,canDock,pierDistance} from './voyage.js'
import {guards} from './empire.js'
import {yardStatus} from './harbor.js'

const pct=v=>Math.round(100*clamp(v))+'%'
const metres=(a,b)=>Math.round(dist(a,b))+' m'
const meter=(amount,label)=>'<span class="gauge" aria-label="'+label+' '+pct(amount)+'"><b style="width:'+pct(amount)+'"></b></span>'
const glyphs=new Map()
function symbol(name){
 if(!glyphs.has(name))glyphs.set(name,icon(name))
 return glyphs.get(name)
}
function shortcut(item,names){
 const {key,glyph,label,cool,button,held}=item
 const hot=names?names[button]:keyName(key)
 const description=(held?'Hold ':'')+hot+' · '+label+(cool?' in '+cool+' seconds':'')
 const cap='<kbd class="cap'+(names?' pad-key pad-'+button:'')+'">'+hot+'</kbd>'
 return '<button type="button" class="cmd'+(cool?' charging':'')+'" title="'+description+'" aria-label="'+description+'" data-do="key:'+key+'"'+(held?' data-hold="true"':'')+'>'+
  '<span class="sigil">'+symbol(glyph)+(cool?'<b>'+cool+'</b>':'')+'</span>'+cap+
  '<span class="verb">'+(held&&key==='r'?'Hold · ':'')+label+'</span></button>'
}

function matchup(g,s,b,info){
 const {tier,name}=crewProfile(b),defenders=defenderCount(b)
 const party=boardingHands({...s,order:'Board'})+Math.min(s.assault||0,assaultLimit(s))
 const hit=volleyReport(g,b),risk=lineRisk(s,b,hit)
 const warning=risk?(risk.delay?'Cutters delayed '+risk.delay+'s':risk.fast?'Cutters · Match speed':'Rope cutters'):''
 const threat='<span class="crew-rank rank'+tier+'">'+(defenders?name+' · '+defenders+' defending':'Empty deck')+'</span>'
 const guns=b.musketeers?'<span>'+symbol('musket')+b.musketeers+(b.musketeers===1?' marksman':' marksmen')+'</span>':''
 const losses=hit?'<span class="loss">'+hit.losses+' down</span>':''
 return '<div class="matchup">'+info+'<div class="scout"><span>'+(s.crew<5?'Need 5 hands':party+' ready')+'</span>'+threat+guns+
  (warning?'<span class="risk">'+symbol('cut')+warning+'</span>':'')+losses+'</div></div>'
}

export function renderHUD(put,ctx,deck,names){
 const {g,s,p,b,l,hero,fight,crossing}=ctx
 const holes=s.holes.filter(h=>!h.patched).length
 const health=fight?hero.hp/100:s.hp/s.max
 const alarm=holes||s.fire||s.flood>.01
 const depth=s.depth<16&&!hero&&g.dock==null?'<small class="'+(s.depth<draft(s)+1.6?'shoal':'')+'">'+symbol('leak')+s.depth.toFixed(1)+' m depth · '+draft(s).toFixed(1)+' m draft</small>':''
 const damage=alarm?'<em>'+symbol('leak')+holes+' leaks · '+pct(s.flood)+' water'+(s.fire?' · FIRE':'')+'</em>':''
 const missing=Object.keys(s.vacancies||{}).length
 const duty=(!hero&&!fight&&(s.musketeers||s.assault||missing))?'<small>'+
  [s.musketeers?symbol('musket')+s.musketeers+' '+({Deck:'Sailors',Ports:'Gunports',Hold:'Holding'}[s.musketOrder||'Deck']):'',
   s.assault?symbol('sword')+s.assault:'',missing?missing+' guns silent':''].filter(Boolean).join(' · ')+'</small>':''
 const casualties=!fight&&volleyReport(g,s)
 const loss=casualties?'<em>'+symbol('musket')+'Under fire · '+casualties.losses+' lost</em>':''
 const demand=g.treaties?.pending,construction=yardStatus(g)
 const call=demand&&!fight&&!l?'<button class="ultimatum" data-do="show:Factions">'+houses[demand.flag]+' · '+Math.ceil(demand.until-g.t)+'s</button>':''
 const status=fight?'<span>'+fight.allies+' vs '+fight.foes+(fight.members?.some(u=>u.hp&&u.foe&&u.entering)?' · Reinforcements':'')+'</span><span>Resolve '+Math.ceil(fight.resolve)+'%</span>':
  '<span title="Crew">'+symbol('crew')+s.crew+'</span><span title="Fleet">'+symbol('fleet')+fleet(g).length+'</span><span title="Timber">'+symbol('timber')+g.wood+'</span><span title="Gold">'+symbol('gold')+g.gold.toLocaleString('en-US')+'</span>'
 put('#bars','<div class="vessel">'+symbol(deck.mark)+'<b>'+(fight?'Captain':s.name)+'</b><strong>'+pct(health)+'</strong></div>'+
   meter(health,fight?'Health':'Hull')+'<div class="stores">'+status+'</div>'+duty+loss+damage+depth+
   (construction&&!fight?'<small>'+symbol('hammer')+construction+'</small>':'')+call)
 const heading=(360+Math.round(-s.a*180/Math.PI)%360)%360
 const headingText=heading+'° · '+(s.speed*1.944).toFixed(1)+' kn · '+pct(s.sail)+' sail'
 put('#compass','<strong>'+deck.role+'</strong>'+(!hero&&!l?' '+headingText:'')+
  (g.course&&!hero?'<small>'+g.course.name+' · '+metres(g.course,s)+(g.fast?' ×4':'')+'</small>':''))
 put('#tools',deck.tools.map(a=>shortcut(a,names)).join(''))
 put('#controls',deck.actions.map(a=>shortcut(a,names)).join(''))
 const move=hero?'Move':'Steer'
 const canMove=!crossing&&!hero?.stair&&!hero?.climb&&!s.sinking
 put('#motion',canMove?(names?'<b>LS</b> '+move+'　<b>RS</b> Look':'<b>WASD</b> '+move+'　Drag to look')+
  (hero&&!hero.musket&&!fight?'　<b>'+(names?names[6]:'Shift')+'</b> Sprint':''):'')
 put('#reticle',hero?.musket?'<span class="'+(hero.reload>0?'busy':hero.aiming?'fine':'')+(hero.hitMark>0?' struck':'')+'"></span>':'')
 let info=''
 if(crossing)info='Boarding '+l.name
 else if(hero?.onSteps)info=hero.onSteps.dir>0?'Descending · Move forward or back':'Climbing · Move forward or back'
 else if(hero?.musket)info=hero.reload>0?'Reloading · '+hero.reload.toFixed(1)+' s':hero.aiming?(hero.sight?hero.sight+' · ':'')+'Release to fire':'Hold Aim · Release to fire'
 else if(fight)info=fight.zones.map(z=>'<span class="zone">'+z.name+meter(z.progress,z.name)+'</span>').join('')
 else if(hero?.host.r)info=hero.host.name+' · '+houses[hero.host.faction]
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
  const warning=lineWarning(g)
  if(warning)info='<div class="matchup">'+info+'<div class="scout"><span class="risk">'+symbol('cut')+warning+'</span></div></div>'
 }
 else if(!hero&&canDock(s,p)&&(!b||g.course?.berth))info=p.name+' · Alongside the pier'
 else if(!hero&&g.course?.berth)info=g.course.name+' · '+Math.ceil(pierDistance(s,g.ports[g.course.portId]))+' m to pier'
 else if(!hero&&hostile(g,p)&&dist(p,s)<p.r+180&&!guards(g,p).length)info=p.name+(canDock(s,p)?' · Dock to claim':' · Approach the pier to claim')
 else if(!hero&&b){
  const {side,error,distance,aligned}=broadside(s,b)
  const order=aligned?(side<0?'Port':'Starboard'):'Turn '+(error>0?'left ':'right ')+Math.round(Math.abs(error)*180/Math.PI)+'°'
  const silent=Object.keys(b.vacancies||{}).length
  info=b.name+' · '+(b.r?'Fort '+Math.ceil(b.fort)+'%':pct(b.hp/b.max))+
   (silent?' · '+silent+' silent':'')+' · '+Math.round(distance)+' m · '+order+' · Sights '+gunRange(s,g.ammo)+' m'
 }
 if(!hero&&!l){
  if(s.heavyUntil>g.t)info='<em>Heavy hit · '+pct(s.hp/s.max)+' hull</em>'
  else if(b?.heavyUntil>g.t)info='<strong>Heavy hit</strong> '+b.name+' · '+pct(b.hp/b.max)+' hull'
 }
 if(!hero&&!l&&b?.deck&&hostile(g,b)&&dist(s,b)<200)info=matchup(g,s,b,info)
 put('#combat',info)
}

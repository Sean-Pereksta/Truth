import {icon} from './icons.js'
import {keyName} from './controls.js'
import {draft} from './depth.js'
import {fleet,hostile,dist,houses,local,clamp} from './voyage.js'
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

export function renderHUD(put,ctx,deck,names){
 const {g,s,p,b,l,hero,fight,crossing}=ctx
 const holes=s.holes.filter(h=>!h.patched).length
 const health=fight?hero.hp/100:s.hp/s.max
 const alarm=holes||s.fire||s.flood>.01
 const depth=s.depth<16&&!hero&&g.dock==null?'<small class="'+(s.depth<draft(s)+1.6?'shoal':'')+'">'+symbol('leak')+s.depth.toFixed(1)+' m depth · '+draft(s).toFixed(1)+' m draft</small>':''
 const damage=alarm?'<em>'+symbol('leak')+holes+' leaks · '+pct(s.flood)+' water'+(s.fire?' · FIRE':'')+'</em>':''
 const demand=g.treaties?.pending,construction=yardStatus(g)
 const call=demand&&!fight&&!l?'<button class="ultimatum" data-do="show:Factions">'+houses[demand.flag]+' · '+Math.ceil(demand.until-g.t)+'s</button>':''
 const status=fight?'<span>'+fight.allies+' vs '+fight.foes+'</span><span>Resolve '+Math.ceil(fight.resolve)+'%</span>':
  '<span title="Crew">'+symbol('crew')+s.crew+'</span><span title="Fleet">'+symbol('fleet')+fleet(g).length+'</span><span title="Timber">'+symbol('timber')+g.wood+'</span><span title="Gold">'+symbol('gold')+g.gold.toLocaleString('en-US')+'</span>'
 put('#bars','<div class="vessel">'+symbol(deck.mark)+'<b>'+(fight?'Captain':s.name)+'</b><strong>'+pct(health)+'</strong></div>'+
   meter(health,fight?'Health':'Hull')+'<div class="stores">'+status+'</div>'+damage+depth+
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
 else if(hero?.musket)info=hero.reload>0?'Reloading · '+hero.reload.toFixed(1)+' s':hero.aiming?'Aiming':'Musket ready'
 else if(fight)info=fight.zones.map(z=>'<span class="zone">'+z.name+meter(z.progress,z.name)+'</span>').join('')
 else if(hero?.host.r)info=hero.host.name+' · '+houses[hero.host.faction]
 else if(hero?.level)info=holes?'Hold to patch nearby breaches or pump':'Hold repair to pump'
 else if(l)info=l.name+' · '+pct(l.hp/l.max)+' hull'+(l.hp>l.max*.3&&l.crew?' · Claim at 30%':'')
 else if(!hero&&hostile(g,p)&&dist(p,s)<p.r+180&&!guards(g,p).length)info=p.name+' · Dock to claim'
 else if(!hero&&b){
  const side=local(s,b).x
  info=b.name+' · '+metres(s,b)+' · '+(b.r?'Fort '+Math.ceil(b.fort)+'%':pct(b.hp/b.max))+
   ' · '+(Math.abs(side)<dist(s,b)*.574?'Turn broadside':side<0?'Port':'Starboard')
 }
 if(!hero&&!l){
  if(s.heavyUntil>g.t)info='<em>Heavy hit · '+pct(s.hp/s.max)+' hull</em>'
  else if(b?.heavyUntil>g.t)info='<strong>Heavy hit</strong> '+b.name+' · '+pct(b.hp/b.max)+' hull'
 }
 put('#combat',info)
}
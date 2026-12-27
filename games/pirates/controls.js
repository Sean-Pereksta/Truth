import {canDuck} from './stance.js'
import {nearbyFire} from './hull-damage.js'
import {nearLaunch} from './landfall.js'
import {ammo,dist,hostile,rate,canDock,visitingPort} from './voyage.js'
import {guards} from './empire.js'
import {canJumpBoat,launchSeat} from './launch.js'

// Buttons use the browser's standard gamepad order. Prompt and input consumers
// share these records, including commands that change on the same physical key.
const xbox=['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS','RS','↑','↓','←','→']
const ps=['×','○','□','△','L1','R1','L2','R2','Share','Options','L3','R3','↑','↓','←','→']
const nintendo=['B','A','Y','X','L','R','ZL','ZR','−','+','LS','RS','↑','↓','←','→']
export function padNames(id=''){
 if(/dualsense|dualshock|playstation|054c|sony interactive/i.test(id))return ps
 if(/nintendo|joy-con|057e/i.test(id))return nintendo
 return xbox
}
export const keyName=k=>({' ':'Space',shift:'Shift',tab:'Tab'})[k]||k.toUpperCase()
export function firstPad(list){
 for(const p of list||[])if(p&&p.connected!==false&&p.buttons?.length>=10)return p
 return null
}
export function commands({g,s,p,b,l,aiming,hero,fight,crossing,defence,boatTarget,canEscape,shore,raiders,party}){
 const actions=[],tools=[],map=[]
 let role='Helm',mark='helm'
 function bind(key,button,glyph,label,cool=0,held=false,group=actions){
  const item={key,button,glyph,label,cool:Math.max(0,Math.ceil(cool)),held}
  if(group)group.push(item)
  map[button]=item
 }
 function tool(key,id,glyph,label){bind(key,id,glyph,label,0,false,tools)}
 function battery(side){
  if(s.kind===20){
   if(side<0)bind('q',4,'port','Bow gun',(s.topGuns?.[0]?.ready||0)-g.t,true)
   return
  }
  const left=side<0,wait=rate(s)-g.t+(left?s.lastPort:s.lastStarboard)
  bind(left?'q':'e',left?4:5,left?'port':'starboard',left?'Port':'Starboard',wait,true)
 }
 const view=()=>bind('v',11,'eye','View')
 const helm=()=>bind('f',1,'helm','Helm')
 const swap=()=>bind('x',14,hero.musket?'sword':'musket','Swap')
 const solo=g.launchRaid!=null,cutOff=!!fight?.cutOff
 const canCross=fight&&l&&!solo&&!cutOff
 if(hero?.shoreStep){
  tool('p',9,'menu','Menu')
  return {actions,tools,map,role:hero.shoreStep.returning?'Launching':'Landing',mark:'walk'}
 }
 if(hero?.boardClimb){
  tool('p',9,'menu','Menu')
  return {actions,tools,map,role:'Climbing aboard',mark:'climb'}
 }
 if(hero?.launch){
  if(boatTarget&&!hero.launch.lowering&&!boatTarget.moored&&!boatTarget.detached&&(!boatTarget.faction||hostile(g,boatTarget)))
   bind('e',3,boatTarget.faction?'swing':'climb',boatTarget.faction?'Raid':'Board')
  if(shore)bind(map[3]?'h':'e',map[3]?1:3,'walk',hostile(g,shore.port)?'Assault':'Land')
  bind(' ',0,'jump','Bail')
  if(!hero.launch.lowering&&g.loot?.some(q=>q.collected==null&&dist(q,hero.launch)<500))
   bind('y',15,'chest',hero.launch.chest!=null?'Cancel loot':'Loot')
  bind('shift',10,'sail','Boost',0,true)
  if(hero.musket){
   bind('attack',7,'musket','Fire',0,true);bind('guard',6,'eye','Aim',0,true)
   bind('r',2,'ammo','Reload',hero.reload||0)
  }
  swap();view();tool('i',8,'chest','Inventory');tool('p',9,'menu','Menu')
  return {actions,tools,map,role:'Lifeboat',mark:'sail'}
 }
 if(s.sinking&&!solo&&!cutOff&&!hero?.ashore){
  if(canEscape)bind('h',3,'sail','Escape')
  return {actions,tools,map,role:hero?.swimming?'Overboard':'Sinking',mark:'leak'}
 }
 if(!hero&&!l&&aiming){
  bind('guard',6,'eye','Aim',0,true)
  bind('attack',7,'port','Fire')
  bind(' ',0,'starboard','Volley')
  bind(']',12,'up','Raise',0,true);bind('[',13,'down','Lower',0,true)
  bind('q',4,'port','Port');bind('e',5,'starboard','Starboard')
  bind('j',3,'starboard','Pattern');bind('l',14,'ammo','Shot')
  bind('\\',15,'anchor','Waterline')
  tool('m',8,'chart','Map');tool('p',9,'menu','Menu')
  return {actions,tools,map,role:'Broadside',mark:'port'}
 }
 const launch=hero?.host===s&&!fight&&!l&&!hero.level&&launchSeat(s)
 const wait=launch?(hero.host.boatDrop?.at??-5)+5-g.t:0
 const jump=()=>bind(' ',0,'jump',launch&&wait<=0&&canJumpBoat(hero)?'Launch':'Jump')
 const below=()=>bind('j',2,'down','Below')
 const riding=hero?.climb
 if(!crossing&&!hero?.stair&&!hero?.onSteps){
  if(!fight&&!l&&!hero){
   tool('m',8,'chart','Chart')
   tool('tab',13,'fleet','Fleet')
  }
  if(hero&&!hero.mount)tool('i',8,'chest','Inventory')
  if(hero&&!hero.mount&&!cutOff){if(raiders)bind('t',13,'crew','Call +'+raiders,(party.nextCall||0)-party.elapsed)
   else if(!solo&&!hero.ashore)tool('c',13,'crew','Crew')}
  if((!fight||defence)&&!cutOff&&!hero?.mount&&!hero?.ashore)tool('o',fight?15:12,'orders','Orders')
  tool('p',9,'menu','Menu')
 }
 if(hero?.swimming){role='Overboard';mark='leak'}
 else if(crossing){role='Boarding';mark='swing'}
 else if(hero?.stair||hero?.onSteps){role='Stairs';mark=(hero.stair||hero.onSteps).level>hero.level?'down':'up'}
 else if(hero?.mount){
  role='Deck gun';mark='port'
  const crank=hero.mount.type==='gatling'
  bind(' ',7,'port',crank?'Crank':'Fire',0,crank);bind('aim',6,'eye','Aim',0,true)
  bind(']',12,'up','Raise',0,true);bind('[',13,'down','Lower',0,true)
  bind('l',4,'ammo','Shot');bind('r',2,'hammer','Reload')
  bind('f',1,'walk','Leave');view()
 }else if(hero&&(fight||!l&&hero.musket||hero.host.r)&&!hero.climb){
  role=cutOff?'Last stand':solo?'Solo raid':fight?defence?'Repel boarders':hero.host.r?'Landing party':'Boarding':hero.host.r?'Ashore':'On deck'
  mark=hero.musket?'musket':'sword'
  bind('attack',7,mark,hero.musket?'Fire':'Strike',0,true)
  bind('guard',6,hero.musket?'eye':'shield',hero.musket?'Aim':'Block',0,true)
  bind('alt',4,'dodge','Dodge',fight?.cd?.dash||0);jump()
  if(hero.musket)bind('r',2,'ammo','Reload',hero.reload||0)
  if(hero.weapon?.style==='bayonet'){
   bind('bayonet',5,'sword','Thrust',0,true);bind('brace',3,'shield','Block',0,true)
   if(cutOff){
    bind('q',13,'rally','Rally',fight.cd?.rally||0)
    if(!hero.level)bind('k',12,'climb','Lookout')
   }
   if(hero.ashore&&!fight&&!nearLaunch(hero))bind('e',15,'trade','Search')
  }else{
   if(fight&&!solo&&!hero.ashore)bind('q',5,'rally','Rally',fight.cd?.rally||0)
   if(hero.host.r&&!fight&&!nearLaunch(hero))bind('e',3,'trade',hero.ashore||hero.z<hero.host.r*.8?'Search':'Market')
   else if(canCross)bind('b',3,'swing','Cross')
   else if(cutOff&&hero.level)bind('u',3,'up','Up')
   else if(!hero.host.r)bind('k',3,'climb','Lookout')
  }
  if(canCross){
   tool('g',12,'cut','Cut line')
   if(hero.weapon?.style==='bayonet')bind('b',10,'swing','Cross')
   if(!hero.musket)bind('k',2,'climb','Climb')
  }
  if(fight&&!cutOff&&!defence&&!hero.ashore)bind('n',15,'retreat',solo?'Swim away':'Recall')
  if(hero.host.r&&!fight&&visitingPort(g)?.id===hero.host.id)bind('h',12,'dock','Port')
  if(hero.ashore)bind('f',1,'sail',nearLaunch(hero)?'Embark':'Find boat')
  else if(!solo&&(!cutOff||!hero.host.faction&&!hero.level))bind('f',1,'helm',fight?'Use gun':hero.host.r?'Return':'Use / helm')
  view()
 }else if(l&&!hero?.level&&!riding){
  role='Grappled';mark='grapple'
  bind('t',0,'rally','Prepare')
  bind('m',5,'crew','Send',g.winched-g.t)
  bind('b',2,'swing',g.t<g.winched?'Winching':'Board',g.winched-g.t)
  bind('g',1,'cut','Cut lines')
  if(hero)view()
 }else if(hero){
  if(riding){
   role='Lookout';mark='climb'
   bind('k',3,'down','Descend');view()
   if(!cutOff)helm()
   if(hero.climb.p===1&&hero.musket){
    bind('attack',7,'musket','Fire',0,true);bind('guard',6,'eye','Aim',0,true)
    bind('r',2,'ammo','Reload',hero.reload||0)
   }
  }else if(hero.level){
   role='Gun deck '+hero.level;mark='port'
   battery(-1);battery(1)
   if(nearbyFire(s,hero))bind('r',7,'leak','Douse',0,true)
   else bind('r',7,'hammer','Repair',0,true)
   if(hero.level<s.rows)below()
   bind('u',3,'up','Up')
   view();helm()
  }else{
   role='Main deck';mark='walk'
   jump();below();bind('k',3,'climb','Lookout')
   bind('attack',7,'sword','Strike',0,true)
   bind('guard',6,'shield','Block',0,true)
   if(b?.deck)bind('g',4,'grapple','Grapple')
   view();helm()
  }
 }else{
  battery(-1)
  if(s.kind!==20){
   bind('guard',6,'eye','Aim',0,true)
   if(b)bind(' ',0,'port','Volley')
   else bind(' ',0,'port','Volley',0,false,null)
  }
  battery(1)
  if(s.kind!==20)bind('l',14,'ammo',ammo[g.ammo])
  bind('r',7,s.sail?'anchor':'sail',s.sail?'Anchor':'Sail')
  bind('f',1,'walk','Deck')
  if(b?.deck)bind('g',2,'grapple','Grapple')
  const near=canDock(s,p)
  const dock=near?(hostile(g,p)?guards(g,p).length?p.fort?'Guards':'Invade':'Claim':'Dock'):'Find port'
  bind('h',3,dock==='Claim'?'claim':'dock',dock)
  if(g.loot.some(q=>q.collected==null&&dist(q,s)<500))bind('y',15,'chest','Loot')
  if(g.course&&!g.course.operation&&!g.course.lineSide)
   bind('6',10,'sail',g.fast?'Slow':g.course.departing?'Stay slow':'Sail ×5')
  else if(!g.course&&g.pausedBattle)bind('6',10,'sail','Resume')
  view()
 }
 if(hero&&!hero.mount&&!hero.swimming&&!riding&&!hero.stair&&!hero.onSteps&&!crossing){
  if((!hero.level||fight)&&nearbyFire(s,hero)){
   const key=[5,4,15,10].find(i=>!map[i])
   if(key!=null)bind('r',key,'leak','Douse',0,true)
  }
  swap()
  if(!map[10])bind('shift',10,'walk','Sprint',0,true,null)
  if(launch)bind('h',map[5]?15:5,'sail','Lifeboat',wait)
  if(!map[15]&&!fight&&!hero.host.r&&!l&&!hero.level)bind('y',15,'orders','Gunners')
  if(canDuck(hero))bind('crouch',!fight||map[12]?'stance':12,'down',hero.duck?.on?'Stand':'Crouch')
 }
 return {actions,tools,map,role,mark}
}

// Capture a key on the leading edge only. Holding a button across a role
// change cannot immediately activate the new meaning of that button.
export class PadState{
 constructor(){this.reset()}
 reset(){this.last=[];this.held=new Set();this.source=null}
 read(p,map){
  this.held.clear()
  if(!p){this.reset();return []}
  if(p.index!==this.source){this.last=[];this.source=p.index}
  const pressed=[]
  for(let i=0;i<p.buttons.length;i++){
   const isDown=p.buttons[i].pressed
   if(!isDown){this.last[i]=null;continue}
   if(!this.last[i]){this.last[i]=map[i]?.held?map[i].glyph:'-';pressed.push(i)}
   if(map[i]?.held&&map[i].glyph===this.last[i])this.held.add(map[i].key)
  }
  return pressed
 }
}

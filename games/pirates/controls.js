import {ammo,dist,hostile,rate,canDock} from './voyage.js'
import {swings} from './traversal.js'
import {guards} from './empire.js'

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
export function commands({g,s,p,b,l,hero,fight,crossing,defence}){
 const actions=[],tools=[],map=[]
 let role='Helm',mark='helm'
 function bind(key,button,glyph,label,cool=0,held=false,group=actions){
  const item={key,button,glyph,label,cool:Math.max(0,Math.ceil(cool)),held}
  if(group)group.push(item)
  map[button]=item
 }
 function tool(key,id,glyph,label){bind(key,id,glyph,label,0,false,tools)}
 function battery(side){
  const left=side<0,wait=rate(s)-g.t+(left?s.lastPort:s.lastStarboard)
  bind(left?'q':'e',left?4:5,left?'port':'starboard',left?'Port':'Starboard',wait)
 }
 const view=()=>bind('v',11,'eye','View')
 const helm=()=>bind('f',1,'helm','Helm')
 const jump=()=>bind(' ',0,'jump','Jump')
 const below=()=>bind('j',2,'down','Below')
 const riding=hero?.climb
 if(!crossing&&!hero?.stair&&!hero?.onSteps&&!s.sinking){
  if(!fight&&!l){
   tool('m',8,'chart','Chart')
   tool('tab',13,'fleet','Fleet')
  }
  if(!fight)tool('o',12,'orders','Orders')
  tool('p',9,'menu','Menu')
 }
 if(s.sinking){role='Sinking';mark='leak'}
 else if(crossing){role='Boarding';mark='swing'}
 else if(hero?.stair||hero?.onSteps){role='Stairs';mark=(hero.stair||hero.onSteps).level>hero.level?'down':'up'}
 else if(hero?.musket){
  role='Musket';mark='musket'
  bind('q',6,'eye',hero.aiming?'Release':'Aim',0,true)
  bind('e',7,'musket',hero.reload>0?'Loading':'Fire',hero.reload)
  bind('x',14,'sword',fight?'Cutlass':'Stow')
  bind('z',0,'jump','Jump')
  if(fight){
   bind(' ',2,'dodge','Dodge',fight.cd.dash)
   bind('r',3,'rally','Rally',fight.cd.rally)
   if(!defence)bind('n',1,'retreat','Recall')
  }else helm()
 }
 else if(fight){
  role=defence?'Repel boarders':hero.host.r?'Landing party':'Boarding'
  mark='sword'
  const stroke=hero.attack?.cut?.name||'slash'
  bind('j',0,'sword',stroke[0].toUpperCase()+stroke.slice(1),0,true)
  bind('q',4,'shield','Guard',0,true)
  bind('e',5,'pistol','Pistol',fight.cd.shoot)
  bind(' ',6,'dodge','Dodge',fight.cd.dash)
  bind('z',2,'jump','Jump')
  bind('r',7,'rally','Rally',fight.cd.rally)
  if(!defence)bind('n',1,'retreat','Recall')
 }else if(hero?.host.r){
  role='Ashore';mark='dock'
  bind('h',3,'trade','Market')
  jump();view()
  bind('f',1,'sail','Return')
 }else if(l&&!hero?.level&&!riding){
  role='Grappled';mark='grapple'
  bind('t',0,'rally','Prepare')
  bind('b',2,'swing',g.t<g.winched?'Winching':'Board',g.winched-g.t)
  bind('r',5,'swing',swings[g.swingStyle||0])
  bind('g',1,'cut','Cut lines')
  if(hero)view()
 }else if(hero){
  if(riding){
   role='Lookout';mark='climb'
   bind('k',3,'down','Descend');view();helm()
  }else if(hero.level){
   role='Gun deck '+hero.level;mark='port'
   battery(-1);battery(1)
   bind('r',7,'hammer','Repair',0,true)
   if(hero.level<s.rows)below()
   bind('u',3,'up','Up')
   view();helm()
  }else{
   role='Main deck';mark='walk'
   jump();below();bind('k',3,'climb','Lookout')
   if(b?.deck)bind('g',7,'grapple','Grapple')
   view();helm()
  }
 }else{
  battery(-1)
  if(b)bind(' ',0,'port','Volley')
  else bind(' ',0,'port','Volley',0,false,null)
  battery(1)
  bind('l',14,'ammo',ammo[g.ammo])
  bind('r',7,s.sail?'anchor':'sail',s.sail?'Anchor':'Sail')
  bind('f',1,'walk','Deck')
  if(b?.deck)bind('g',2,'grapple','Grapple')
  const near=canDock(s,p)
  const dock=near?(hostile(g,p)?guards(g,p).length?p.fort?'Guards':'Invade':'Claim':'Dock'):'Find port'
  bind('h',3,dock==='Claim'?'claim':'dock',dock)
  if(g.loot.some(q=>q.collected==null&&dist(q,s)<500))bind('y',15,'chest','Loot')
  if(g.course?.portId!=null)bind('6',10,'sail',g.fast?'Slow':'Sail ×4')
  view()
 }
 if(hero&&!hero.level&&!riding&&!hero.stair&&!hero.onSteps&&!crossing&&!hero.musket&&!s.sinking&&(fight||!l))
  bind('x',14,'musket',g.hasMusket?'Musket':'Buy gun')
 if(hero&&!hero.musket&&!riding&&!fight&&!crossing&&!hero.stair)bind('shift',6,'walk','Sprint',0,true,null)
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

// One input owns the sight until release. A second fire command consumes
// the hold so it cannot fire another shot after a long reload.
export class AimHold{
 constructor(trigger){this.trigger=trigger}
 start(hero,source){
  if(this.hero||!hero?.musket||hero.stun>0||hero.attack||hero.pull)return false
  this.source=source;this.hero=hero;hero.aiming=true;hero.aimTime=0
  return true
 }
 fire(hero){
  if(!hero?.musket)return
  this.trigger(hero)
  if(hero===this.hero)this.cancel()
 }
 release(hero,source){
  if(!this.hero||source!==this.source)return
  if(hero===this.hero&&hero.aiming&&hero.musket&&hero.hp>0&&!(hero.stun>0))this.fire(hero)
  else this.cancel()
 }
 cancel(){
  if(this.hero){this.hero.aiming=false;this.hero.aimTime=0;this.hero.sight=''}
  this.hero=null;this.source=null
 }
}

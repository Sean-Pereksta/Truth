import {renderOrders} from './orders.js'
import {firearms,volleyReport} from './firearms.js'
import {armCutters,severLine} from './lines.js'
import {commands,firstPad,padNames,PadState,AimHold} from './controls.js'
import {renderHUD} from './hud.js'
import {upgradeVoyage,guards,surrender,safePassage,recover} from './empire.js'
import {initDiplomacy} from './diplomacy.js'
import {world} from './ocean.js'
import {Sound,voyageMusic} from './sound.js'
import {ground} from './islands.js'
import {awardPrize,landCaptain,muster,releaseParty,advanceParty,standDown} from './boarding.js'
import {runStairs,walkDeck,freePoint,pathTo,jump,swingRoute,swingSample,swings,crossingTime,landing,lookout} from './traversal.js'
import {fire,adjustRange,gunRange} from './battle.js'
import {begin,strike,fightTick} from './brawl.js'
import {harbor,purchase,initYards,yardReport,yardStatus} from './harbor.js'
import {command,issue} from './command.js'
import {simulate,objective} from './admiralty.js'
import {nearestBreach,newGame,classes,houses,flagship,orders,clamp,dist,local,point,ammo,rate,pier,pierDistance,canDock,dockingReach,active,hostile,fleet,wrap} from './voyage.js'

const $=s=>document.querySelector(s),canvas=$('#ocean'),sound=new Sound(),saveKey='pirates.meridian.1'
const keys=new Set(),g=newGame(),w=world(canvas,g)
const c={title:true,yaw:-.72,pitch:.21,zoom:1.31,walkRange:4.6,shake:0,first:false}
const ship=()=>flagship(g),near=(ls,at=ship())=>ls.reduce((a,b)=>!a||dist(b,at)<dist(a,at)?b:a,null)
const port=()=>near(g.ports),linked=()=>g.ships.find(s=>s.id===g.link)
const quarry=()=>g.ships.find(s=>s.id===g.target&&active(s)&&hostile(g,s)&&dist(ship(),s)<480)||
 (g.target<0&&g.ports[-1-g.target].fort>0&&dist(ship(),g.ports[-1-g.target])<480&&hostile(g,g.ports[-1-g.target])?g.ports[-1-g.target]:null)||
 near(g.ships.filter(s=>hostile(g,s)&&active(s)&&dist(ship(),s)<330))
const metres=b=>Math.round(dist(ship(),b))+' m'
const btn=(text,doit,cls='')=>'<button class="'+cls+'" data-do="'+doit+'">'+text+'</button>'

const row=(a,b,act)=>'<div class="row"><span>'+a+'<small>'+b+'</small></span>'+act+'</div>'
const put=(sel,html)=>{let node=$(sel);if(node._html!==html){node.innerHTML=html;node._html=html}}
const muskets=firearms(g,w,c,fx,melee,note)
const aim=new AimHold(muskets.trigger)
let party=null,crossing=0,locals=[],defence=false
let audition=false,orderDetail=''
let panel='',hero=null,fight=null,down=0,quality=1,music=.68,effects=.72,timer,flash=0,pointer,before,auto=0,lastUI=-1,lastTime=0
let save=null
try{save=JSON.parse(localStorage.getItem(saveKey))}catch{}
function noteClear(){clearTimeout(timer);$("#toast").textContent=""}
function note(text){
 if(!text)return
 $('#toast').textContent=text;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',3100)
}
function saveNow(show=true){
 if(c.title||fight||g.link||ship().sinking){if(show)note('Finish the encounter before saving');return}
 try{localStorage.setItem(saveKey,JSON.stringify({...g,dock:null,settings:{music,effects,quality}}));if(show)note('Voyage saved on this device')}
 catch{note('Cannot save in this browser')}
}
function fx(kind,p,d,k){
 if(dist(ship(),p)>340)return
 w.burst(kind,p,d,k)
 let range=dist(ship(),p)
 if(range<ship().length*.52&&kind==='wood'){flash=Math.max(flash,k>=1.5?.58:.22);c.shake=Math.max(c.shake,k>=1.5?.4:.13)}
 if(kind!=='sink')sound.play(({wood:'hit',water:'splash',shot:'pistol'})[kind]||kind,clamp(1-range/320,.04,.85))
}
function melee(kind,a,target){
 if(kind==='musket')return muskets.crewFire(a,target)
 if(kind==='blood')w.fall(a)
 sound.play(kind,a.hero?1:.45)
 if(kind==='hit'&&a.hero){flash=.8;c.shake=.24}
 if(['hit','blood','parry','pistol'].includes(kind)){
  let p=a.host.deck?point(a.host,a.x,a.z):{x:a.host.x+a.x,z:a.host.z+a.z}
  w.burst(kind==='pistol'?'shot':kind==='blood'?'blood':'spark',{...p,y:a.y+1.2},{x:-Math.sin(a.a),y:.35,z:-Math.cos(a.a)},.78)
 }
}
function launch(resume){
 if(resume){
  // Keep the coast array referenced by the sea shader.
  upgradeVoyage(save)
  // Captains who owned a musket before the armory opened keep it.
  save.hasMusket??=true
  let ports=g.ports;ports.splice(0,ports.length,...save.ports)
  Object.assign(g,save,{ports})
  if(save.settings){({music=.68,effects=.72,quality=1}=save.settings)}
 }else Object.assign(g,{t:0,ships:newGame().ships})
 initDiplomacy(g);initYards(g);g.emit=fx;g.link=null;g.dock=null
 Object.assign(c,{title:false,yaw:-.35,pitch:.4,zoom:1.38})
 $('#title').hidden=true;$('#hud').hidden=false
 sound.start();sound.volume(music,effects);w.size(quality)
 if(resume)note('Welcome back, Captain')
 refresh()
}
function helm(){
 aim.cancel()
 standDown(party);party=null
 if(defence||g.link)g.repelled=g.t+45
 hero=null;fight=null;crossing=0;defence=false;locals=[];g.dock=null;g.link=null;delete g.grappleAt;delete g.incoming;delete g.cutters;c.followRails=false;c.first=false;c.yaw=-.22;c.pitch=.41;c.zoom=1.32
 keys.clear();down=0
}
function stepAboard(host,island=false,assault=false){
 aim.cancel()
 let z=island?(assault?host.r*.75:host.r+24):host.length*(assault?.25:.255)
 hero={host,hero:true,color:ship().color,x:0,z,y:island?ground(host,0,z):host.deck,a:0,level:0,hp:100,stun:0,action:'idle',phase:0,move:0}
 if(!island)Object.assign(hero,freePoint(host,0,.17*host.beam,host.length*.235))
 if(island&&!assault){
  locals=Array.from({length:10},(_,i)=>({host,variant:i,color:i%2?0x92543c:host.color,x:i%2?2:-2,z:host.r*(.35+.04*i),y:1,a:0,action:'idle',move:0,phase:0}))
 }
 c.yaw=host.a||0;c.pitch=.21;c.first=false;noteClear()
 if(assault){fight=begin(host,ship(),hero,island);c.pitch=.36;c.yaw+=.43;note('Break their resolve  ·  Hold two zones or defeat the defenders')}
}
function grapple(){
 let s=ship(),b=quarry()
 if(g.link){s.order="Battle";helm();note('Lines released');return}
 if(hero?.level||hero?.climb||hero?.stair||hero?.onSteps)return note('Grapple from the main deck')
 if(!b||!b.deck)return note('Select a hostile ship to grapple')
 if(dist(s,b)>68)return note('Close to 68 m to grapple')
 if(s.crew<5)return note('Recruit five or more sailors')
 g.link=b.id;g.side=local(s,b).x<0?-1:1;g.winched=g.t+1.65;g.course=null
 g.grappleAt=g.t;g.incoming=false;c.followRails=!hero
 armCutters(g,s,b,volleyReport(g,b))
 s.order='Board';sound.play('grapple')
 note(g.cutters?'Rope cutters on deck · Launch before both lines snap':'Winching alongside…')
}
function prepareBoarding(){
 const b=linked()
 if(!b||fight||party)return
 party=muster(ship(),b,g.side)
 c.followRails=!hero
 note('All hands to the rail · Board when ready')
}
function board(){
 let b=linked()
 if(!b)return grapple()
 if(g.t<g.winched)return note('Wait for the winch')
 if(hero&&(hero.level||hero.climb||hero.stair||hero.air||hero.route))return note('Return to the weather deck before boarding')
 const jumpTo=swingRoute(ship(),b,g.side,hero?.z)
 if(!jumpTo)return note('No clear crossing between these rails')
 if(!party)prepareBoarding()
 if(!hero)stepAboard(ship())
 approach(jumpTo.from,()=>{
  releaseParty(party)
  if(g.cutters)g.cutters.stopped=true
  jumpTo.style=g.swingStyle||0
  hero.swing=jumpTo;crossing=.001;c.first=false
  c.yaw=ship().a-g.side*.25;c.pitch=.43;sound.play('grapple')
  noteClear()
 })
}
function approach(target,onArrival){
 let h=hero
 if(!h||!target||h.air||h.stair||h.climb||h.route||h.swing)return
 const path=pathTo(h.host,h.level,h,target)
 if(!path)return note('Step out into the aisle and try again')
 h.route={path,onArrival}
}
function takePrize(){
 const f=ship(),b=fight.opponent,defended=g.ports[b.guard]
 const taken=awardPrize(g,fight)
 f.order='Battle';helm()
 if(!taken)return note('Boarding ended without a prize')
 note(b.name+' joins your fleet  ·  +240 gold'+(defended&&!guards(g,defended).length?'  ·  Dock to claim '+defended.name:''))
}
function dock(){
 if(hero?.host.r){show('Market');return}
 if(g.link)return note('Cut the lines first')
 let p=port(),s=ship()
 if(!canDock(s,p)){
  g.course={...pier(p,s),berth:true,portId:p.id,name:p.name}
  return note('Approaching '+p.name+' · Dock within '+dockingReach+' m of the pier')
 }
 let secured=false
 if(hostile(g,p)){
  let defenders=guards(g,p)
  if(!defenders.length)secured=surrender(g,p,()=>{})
  else if(p.fort>0){
   let target=near(defenders)
   g.target=target.id
   return note('Take the '+defenders.length+' guard ship'+(defenders.length>1?'s':'')+' or bombard the fort  ·  '+target.name+' '+metres(target))
  }
 }
 g.course=null;s.sail=0;s.speed=0;s.x=p.x;s.z=p.z+p.r+29+s.beam*.5;s.a=-Math.PI/2;g.dock=p.id
 sound.play('bell');stepAboard(p,true,hostile(g,p))
 if(!fight){if(!g.visit.includes(p.id))g.visit.push(p.id);show(secured?'Governor':'Market');if(secured)note(p.name+' surrendered  ·  +550 gold')}
}
function stairs(dir){
 if(!hero||hero.host!==ship())return
 let s=ship(),level=clamp(hero.level+dir,0,s.rows)
 if(level===hero.level)return note('No further deck')
 hero.route=null
 approach(landing(s,dir),()=>{
  hero.stair={level,from:hero.level,t:0}
  c.yaw=s.a+(dir>0?Math.PI:0);c.first=true;c.pitch=.35
 })
}
function walk(dt,x,z){
 let h=hero,s=h.host,land=s.r!=null
 if(crossing){
  let b=linked()
  if(!b||!active(b)){helm();return}
  const a=h.swing
  a.p=crossing=clamp(crossing+dt/crossingTime(s,b,a.style))
  h.action='swing';h.phase=a.p;h.move=0;h.a=-g.side*Math.PI/2
  Object.assign(h,swingSample(s,b,a.from,a.to,a.p,a.style))
  if(crossing===1){
   crossing=0
   if(!landCaptain(party,h)){helm();return}
   fight=party
   c.yaw=b.a-g.side*.47;c.pitch=.41
   note('Defeat the defenders or hold two zones and break their resolve')
  }
  return
 }
 if(h.route){
  if(x||z)h.route=null
  else{
   const r=h.route,p=r.path[0],d=dist(h,p),step=Math.min(1,7.2*dt/(d||1))
   h.move=1;h.a=Math.atan2(h.x-p.x,h.z-p.z)
   h.x+=(p.x-h.x)*step;h.z+=(p.z-h.z)*step
   if(step===1||d<.001){
    r.path.shift()
    if(!r.path.length){h.route=null;r.onArrival()}
   }
   return
  }
 }
 for(let [i,a] of locals.entries()){
  let z=s.r*.53+Math.sin(g.t*.32+i*2.3)*s.r*.194
  if(ground(s,a.x,z)!=null)a.z=z
  a.y=ground(s,a.x,a.z)??a.y;a.move=.65;a.a=Math.cos(g.t*.32+i*2.3)>0?Math.PI:0
 }
 if(h.climb){
  let l=h.climb
  l.p=clamp(l.p+dt*.48*l.dir)
  h.a=0;h.y=s.deck+(s.length*.5+6)*l.p;h.move=l.p<1?1:0
  if(l.p===0){h.climb=null;c.first=false}
  return
 }
 if(h.stair){
  let b=h.stair,k=b.level-b.from
  b.t=clamp(b.t+dt*.93)
  h.z=s.length*.22+k*(2*b.t-1)*1.43;h.a=k>0?Math.PI:0
  h.y=s.deck-(b.from+k*clamp((b.t-.14)/.72))*2.65;h.move=1
  if(b.t===1){
   h.level=b.level;h.stair=null;c.yaw=s.a;c.pitch=.12
   if(h.level===0)c.first=false
   if(k>0){
    // Clear the stair before facing forward, so W goes into the aisle.
    const side=freePoint(s,h.level,s.beam*.164,s.length*.22-1.6)
    approach(side,()=>{h.a=0;h.move=0})
   }
  }
  return
 }
 let yaw=c.yaw-(s.a||0),u=x*Math.cos(yaw)-z*Math.sin(yaw),v=-x*Math.sin(yaw)-z*Math.cos(yaw)
 let d=Math.hypot(u,v),speed=(activeKey('shift')?9:5.7)*dt/Math.max(d,1)
 if(fight&&(h.stun>0||h.attack))speed*=.21
 if(h.musket)speed*=h.aiming?.44:.72
 h.move=Math.min(d,1)
 if(!fight||!h.attack){if(d)h.a=Math.atan2(-u,-v);else if(c.first||fight)h.a=yaw}
 if(land){
  if(ground(s,h.x+u*speed,h.z)!=null)h.x+=u*speed
  if(ground(s,h.x,h.z+v*speed)!=null)h.z+=v*speed
  const groundY=ground(s,h.x,h.z)??h.y
  if(h.air){
   h.air.v-=15*dt;h.air.t+=dt;h.y+=h.air.v*dt
   if(h.y<=groundY){h.y=groundY;h.air=null}
  }else h.y=groundY
 }else{
  if(!fight&&runStairs(s,h,u*speed,v*speed,dt)){
   h.action='idle'
   if(h.musket){aim.cancel();h.musket=false;h.pull=0}
   return
  }
  walkDeck(s,h,u*speed,v*speed,dt)
  if(h.level&&activeKey('r')){
   const leak=nearestBreach(s,h)
   if(leak&&dist(h,leak)<3&&g.wood>0){
    h.action='repair';h.phase=(g.t*2)%1;leak.progress+=dt*.48
    if(leak.progress>=1){leak.patched=true;g.wood--;sound.play('repair');note('Patch secured')}
   }else{s.flood=clamp(s.flood-dt*.028);h.action='load'}
  }else if(!fight)h.action='idle'
 }
 if(!fight&&land&&!h.air)h.action='idle'
 if(h.air&&!fight){h.action='jump';h.phase=clamp(h.air.t/.79)}
 if(fight){
  h.guarding=!h.musket&&activeKey('q')
  if(!h.musket&&activeKey('j')&&!h.attack){h.a=yaw;strike(fight,'slash',melee)}
  let result=fightTick(fight,dt,melee)
  if(result==='win'){
   if(land){
    surrender(g,s,note,true);fight=null;g.target=null
    if(!g.visit.includes(s.id))g.visit.push(s.id)
    show('Governor')
   }else if(defence){
    let b=linked()
    if(b){b.hp=Math.max(1,b.hp-60);b.rig*=.68}
    helm();note('Raid repelled  ·  Their rigging is damaged')
   }else takePrize()
  }else if(result==='lose'){if(defence)ship().hp-=65;ship().order='Battle';helm();g.gold=Math.max(0,g.gold-100);note('Repelled! The first mate took command.')}
 }
}
function salvo(side){
 let s=ship(),target=quarry()
 let original=g.decks
 if(hero?.level)g.decks=hero.level
 let err=fire(g,s,side,target,fx)
 g.decks=original
 if(err)note(err);else c.shake=.19
}
function act(k,source='keyboard'){
 if(panel||c.title||ship().sinking||crossing)return
 let s=ship()
 if(k==='escape'||k==='p'){show('Voyage');return}
 if(hero?.stair||hero?.onSteps)return
 if(fight&&k===' '){
  // A stationary dodge steps back. A held direction carries the dash.
  const facing=hero.a
  if(!hero.move)hero.a=c.yaw-(hero.host.a||0)+Math.PI
  strike(fight,'dash',melee);hero.a=facing;return
 }
 if(k==='x'&&hero&&!hero.level&&!hero.climb&&!hero.route&&(fight||!g.link)){
  if(!g.hasMusket){
   if(g.dock!=null&&!fight)return show('Tavern')
   return note('Buy a musket at a port Tavern · 160 gold')
  }
  if(hero.attack||hero.stun>0)return
  hero.musket=!hero.musket;hero.aiming=false;hero.pitch=0;hero.pull=0;hero.aimTime=0;hero.sight=''
  hero.action=hero.musket?'musket':'idle';c.first=false
  if(hero.musket)c.pitch=.025
  refresh();return
 }
 if(hero?.musket){
  if(k==='q'){aim.start(hero,source);refresh();return}
  if(k==='e'||k===' '){aim.fire(hero);return}
  if(['j','k','v','g','b'].includes(k))return
 }
 if(hero&&!hero.level&&!hero.climb&&(k==='z'||k===' '&&!fight)){
  if(!fight&&g.link)board();else jump(hero)
  return
 }
 if(k==='v'&&hero){c.first=!c.first;return}
 if(fight){
  if(k==='n'){if(defence)return note('Repel the attackers first');ship().order="Battle";helm();note('Boarders recalled');return}
  let a=({j:'slash',e:'shoot',q:'guard',r:'rally'})[k]
  if(a){if(a==='shoot'||a==='slash')hero.a=c.yaw-(hero.host.a||0);strike(fight,a,melee)}
  return
 }
 if(k==='6'&&g.course&&!hero){
  if(g.fast)g.fast=false
  else if(safePassage(g))g.fast=true
  else note('Fast sailing needs clear water and a sealed hull')
 }
 else if(k==='y'&&!hero&&!g.link){if(!recover(g))note('No wreckage in sight')}
 else if(k==='m')show('Chart')
 else if(k==='tab'||k==='t'&&!g.link)show('Fleet')
 else if(k==='o')show('Orders')
 else if(k==='h')dock()
 else if(k==='f'){
  if(hero){let land=hero.host.r;helm();if(land){s.z+=7;s.a=-Math.PI/2}}
  else stepAboard(s)
 }
 else if(hero?.host.r)return
 else if(k==='g')grapple()
 else if(k==='b')board()
 else if(k==='t'&&g.link)prepareBoarding()
 else if(k==='r'&&g.link&&!hero?.level){
  g.swingStyle=((g.swingStyle||0)+1)%swings.length
  note('Crossing · '+swings[g.swingStyle])
 }
 else if(k==='k'&&hero&&!hero.level&&!hero.stair){
  if(hero.climb)hero.climb.dir=-1
  else approach(lookout(s),()=>{hero.climb={p:0,dir:1};c.yaw=s.a;c.pitch=.22;c.first=true})
 }
 else if(k==='j'&&!hero?.climb)stairs(1)
 else if(k==='u')stairs(-1)
 else if(k==='v'){c.followRails=false;c.zoom=c.zoom>2?1.38:3.4;c.pitch=c.zoom>2?1.15:.41;c.yaw=0}
 else if(k==='q'||k==='e')salvo(k==='q'?-1:1)
 else if(k===' '){let b=quarry();if(!b){salvo(-1);salvo(1)}else salvo(local(s,b).x<0?-1:1)}
 else if((k==='x'||k==='r')&&!hero){s.sail=s.sail?0:1;s.speed=0;g.course=null}
 else if(k==='['||k===']')note('Gun sights · '+adjustRange(s,g.ammo,k==='['?-1:1)+' m')
 else if(k==='l'){g.ammo=(g.ammo+1)%ammo.length;note(ammo[g.ammo]+' · '+gunRange(s,g.ammo)+' m')}
 else if(['1','2','3','4','5'].includes(k)){s.order=orders[+k-1];note(s.order+' stations')}
 refresh()
}

const harbors=['Market','Shipyard','Refit','Tavern','Governor']
const tabs=['Voyage','Orders','Fleet','Factions','Chart','Controls']
function content(tab,s){
 if(harbors.includes(tab))return harbor(g,g.ports[g.dock],tab)
 if(['Fleet','Factions','Chart'].includes(tab))return command(g,tab)
 if(tab==='Orders')return renderOrders(g,s,party,orderDetail)
 if(tab==='Controls')return '<h3>Take the helm</h3><p>W / S trim sail speed. A / D steer. R sets anchor or full sail. Drag to look, scroll to zoom. V switches tactical view. Turn until the ship is broadside. Guns shoot straight from each port. Lead moving targets and set distance with [ / ] or Orders. Q fires port, E starboard, Space fires the facing battery. L cycles shot. Close to 100 m and fire heavy shot square into the enemy’s side to smash through the hull. O opens orders. 1–5 choose crew stations.</p><h3>Go below</h3><p>F leaves or returns to the helm. Walk with WASD, Shift to sprint. K climbs to the lookout and back. Run aft into the stair opening to descend and forward to climb. J and U also guide you down and up. Space jumps on deck or ashore. During combat jump with Z. V changes perspective. Hold R beside a breach to patch with timber or pump anywhere below. On a gun deck Q / E fire that row.</p><h3>Board and capture</h3><p>Close to 68 m and press G. T calls your party up the stairs. R cycles Swing, High arc and Vault. B leads the crossing from your nearest clear rail. G cuts the lines. Check the crew count and rope cutters before grappling. Match their speed or shoot exposed defenders to delay the cutters. Launch before both ropes snap. Hold J or chain clicks for a slash, backhand, thrust and heavy overhead. Space dodges, Q guards, E fires a pistol, R rallies and N recalls. Land on the enemy deck. Defeat all defenders or hold two zones and break their resolve. Your flag rises automatically when you win. Defeat the Admiral aboard or sink the flagship.</p><h3>Musket</h3><p>Buy a musket in the Tavern. X draws or stows it on deck or ashore and switches back to cutlass and pistol in a fight. Hold Q, either mouse button or the Aim button. Drag to track your target and release to fire. E fires immediately. X stows without firing. A fresh charge takes 3.9 seconds after recoil. On a controller use D-pad left to equip and hold the left trigger to aim. Release to shoot or use the right trigger for quick fire. Hire assault sailors to lead boarding parties and musketeers to fire from your rail. Select an enemy ship to focus your volleys on its exposed crew. In Orders choose Sailors, Gunports or Hold fire. To silence a cannon, shoot through the small gap beside or above its barrel. A spare hand can replace the gunner after 18 seconds.</p><h3>Trade and conquest</h3><p>Ask for trade news in a friendly Tavern. Compare the offers, load cargo, then set a course directly from a tip. M charts a course, Tab opens fleet command. H plots a course to the nearest pier. Press H within 18 m of its tip to dock. Close the shop to walk ashore. F returns to sea. Capture or sink the guard fleet and press H to claim the port. Alternatively, select the fort, bombard it, then land. Use Siege to send escorts. Sail over chests or press Y to steer to the nearest. Choose Sail ×4 on the chart or press 6 while underway. Combat slows time back to normal. Governors earn gold each minute.</p><p>Gamepad · Press a button to connect. Follow the icons for each station. The left stick steers or moves and the right stick looks. In menus use the D-pad to move, bottom face button to select, right face button to close and shoulders to change tabs. The right stick scrolls.</p>'
 return '<h3>Chapter '+(g.chapter+1)+'  ·  '+objective(g)+'</h3><p>'+classes[s.kind].name+'  ·  '+g.prizes+' prizes  ·  '+g.kills+' ships sunk  ·  '+g.ports.filter(p=>p.owned).length+' territories</p>'+
 yardReport(g)+row('Captain’s log','Autosaves every 35 seconds at sea. Classic saves stay separate.',btn('Save voyage','save')+btn('Resume','close','gold'))+
 row('Music','<span id="music-status" aria-live="polite">'+(music?'Sailing and battle themes':'Music is muted')+'</span>','<input type="range" aria-label="Music" data-vol="music" value="'+music+'" min="0" max="1" step=".01">'+btn(audition?'Stop test':'Test battle music','testMusic'))+
 row('Effects','Waves, cannon fire and combat','<input type="range" aria-label="Effects" data-vol="effects" value="'+effects+'" min="0" max="1" step=".01">')+
 row('Resolution','Reduce for large fleet engagements',[.55,.8,1].map((q,i)=>btn(['Low','Medium','High'][i],'quality:'+q,quality===q?'on':'')).join(''))+
 row('Display','Press Esc to leave fullscreen',btn('Fullscreen','full'))+btn('Return to title','exit')
}
function show(tab,keep=false){
 aim.cancel();holds.clear();pointer=null
 if(tab!=='Voyage')audition=false
 if(tab!=='Orders')orderDetail=''
 keys.clear()
 let old=$('article').scrollTop
 panel=tab;$('#panel').hidden=!tab
 if(tab)$('nav').after($('#toast'))
 else document.body.append($('#toast'))
 if(!tab){refresh();return}
 if(tab==='Chart')noteClear()
 let p=g.ports[g.dock],inport=harbors.includes(tab)
 $('header').innerHTML='<span>'+(inport?p.name:tab)+'  ·  '+g.gold+' g</span>'+(names?'<small class="pad-help">D-pad · '+names[0]+' Select · '+names[1]+' Back</small>':'')+btn(inport?'Walk ashore':'Close','close')
 $('nav').innerHTML=(inport?[...harbors,'Voyage']:p&&!fight?[...tabs,'Market']:tabs).map(t=>btn(t,'show:'+t,t===tab?'on':'')).join('')
 $('article').innerHTML=content(tab,ship());$('article').scrollTop=keep?old:0
 if(names)selectField($('nav .on'))
}
function action(data){
 let [what,a,n]=data.split(':')
 if(what==='start')return launch(a==='continue')
 if(what==='new')return put('#welcome',btn('Start over','start:fresh')+btn('Keep voyage','start:continue')+'<p>This replaces the 3D save on autosave.</p>')
 if(what==='salvage'&&!hero&&!g.link){recover(g,+a);return}
 if(what==='key'){
  // A touch Aim command is handled by pointerdown/up, never its trailing click.
  if(a==='q'&&hero?.musket)return
  return act(a)
 }
 if(what==='close')return show('')
 if(what==='target'){g.target=g.target===+a?null:+a;refresh();return}
 if(what==='show'&&!crossing)return show(a)
 if(what==='testMusic'){
  audition=!audition
  sound.start()
  sound.update(g.t,audition?'audition':'pause',g.weather,ship().speed)
  show('Voyage',true);return
 }
 if(what==='save')return saveNow()
 if(what==='full')return document.documentElement.requestFullscreen?.().catch(()=>note('Fullscreen unavailable'))
 if(what==='exit'){if(fight||g.link||ship().sinking)return note('Finish the encounter first');saveNow(false);return location.reload()}
 if(what==='quality'){quality=+a;w.size(quality)}
 if((what==='tradeRoute'||what==='crewRoute')&&g.dock!=null&&!fight){
  const destination=g.ports[+a]
  if(!destination||hostile(g,destination))return note('That port is no longer friendly')
  helm()
  ship().z+=7
  note(issue(g,'course',destination.id))
  return show('')
 }
 if(what==='harbor'&&g.dock!=null&&!hostile(g,g.ports[g.dock])){note(purchase(g,g.ports[g.dock],a,+n));if(!['news','list','lot','volunteer'].includes(a))sound.play('coin')}
 if(what==='cmd'){
  if(fight||g.link)return note('Finish boarding first')
  if(a==='flag'&&hero)return note('Return to the helm first')
  if(['course','fast'].includes(a)&&hero)helm()
  if(a==='war'&&hero?.host.r&&hero.host.faction===+n)return note('Leave the harbor before declaring war')
  note(issue(g,a,+n))
  if(['course','fast'].includes(a))return show('')
 }
 if(what==='detail')orderDetail=orderDetail===a?'':a
 if(what==='order')ship().order=orders[+a]
 if(what==='ammo'){g.ammo=+a;orderDetail=''}
 if(what==='sight')adjustRange(ship(),g.ammo,+a)
 if(what==='marks'&&['Deck','Ports','Hold'].includes(a))ship().musketOrder=a
 if(what==='deck')g.decks=+a
 if(panel)show(panel,!(what==='cmd'&&['world','region','inspect','here'].includes(a)))
}
function context(){
 return {g,s:ship(),p:port(),b:quarry(),l:linked(),hero,fight,party,crossing,defence}
}

function refresh(){
 if(c.title)return
 const ctx=context(),{s,b,l}=ctx
 const locked=!!(crossing||hero?.stair||s.sinking||hero?.climb)
 if($('#hud').dataset.locked!==String(locked))$('#hud').dataset.locked=locked
 renderHUD(put,ctx,commands(ctx),names)
 let tag=''
 if(!hero&&!l)for(let chest of g.loot){
  if(chest.collected!=null||dist(s,chest)>420)continue
  const v=w.project(chest,3.8)
  if(v&&v.y>90&&v.y<innerHeight-76)tag+='<button class="salvage" data-do="salvage:'+chest.id+'" style="left:'+Math.round(v.x)+'px;top:'+Math.round(v.y)+'px">◆ '+chest.coins+' g · '+metres(chest)+'</button>'
 }
 if(!hero&&!l)for(let o of [b,...g.ships,...g.ports].filter((v,i,all)=>v&&v!==s&&!v.sinking&&(i===0||v!==b)&&(v.r||hostile(g,v)||dist(s,v)<90)&&dist(s,v)<(v.r?530:300)).sort((a,d)=>a===b?-1:d===b?1:dist(s,a)-dist(s,d)).slice(0,innerWidth<720?2:5)){
  if(o===s||o.sinking||dist(s,o)>(o.r?530:300)||(!o.r&&!hostile(g,o)&&dist(s,o)>115))continue
  let v=w.project(o,o.r?28:o.deck+o.length*.39)
  if(!v||v.x<36||v.x>innerWidth-36||v.y<78||v.y>innerHeight-112||v.y<124&&v.x<240)continue
  tag+='<button data-do="'+(hostile(g,o)?'target:'+(o.r?-1-o.id:o.id):'show:'+(o.r?'Chart':'Fleet'))+'" class="'+(hostile(g,o)?'foe ':'')+(o===b?'selected':'')+'" style="left:'+Math.round(v.x)+'px;top:'+Math.max(52,Math.round(v.y))+'px">'+o.name+'  ·  '+metres(o)+(o.r&&hostile(g,o)?' · '+guards(g,o).length+' guards':'')+'</button>'
 }
 if(fight){
  const edges=new Map()
  for(const u of fight.members||fight.units){
   if(!u.hp)continue
   const v=w.locate(u)
   v.below=u.foe&&u.level>0;v.last=u.foe&&fight.foes===1
   if(v.edge){
    if(u.foe){
     const k=Math.round(v.angle*6)
     if(!edges.has(k)||edges.get(k).d>v.d)edges.set(k,v)
    }
   }else if(u.foe||!u.entering){
    const label=v.below&&v.last?'Coming up':v.last?'Last defender':''
    tag+='<span class="pip'+(u.foe?' enemy':'')+'" style="left:'+(v.x-10)+'px;top:'+v.y+'px;width:'+Math.max(3,20*u.hp/u.max)+'px;background:'+(u.foe?'var(--red)':'var(--mint)')+'">'+
     (label?'<b>'+label+'</b>':'')+'</span>'
   }
  }
  for(const v of edges.values()){
   const label=v.last?(v.below?'Coming up':'Last defender')+' · ':''
   tag+='<span class="bearing" style="--label-offset:'+(clamp(v.x,78,innerWidth-78)-v.x)+'px;left:'+v.x+'px;top:'+v.y+'px"><i style="transform:rotate('+v.angle+'rad)">➤</i>'+
    (v.last?'<b>'+label+Math.ceil(v.d)+' m</b>':'')+'</span>'
  }
 }
 put('#markers',tag)
}

function resumeAudio(){if(!c.title)sound.unlock()}
for(const event of ['keydown','pointerup','click'])document.addEventListener(event,resumeAudio,true)
document.addEventListener('click',e=>{
 let btn=e.target.closest('[data-do]')
 if(btn){btn.blur?.();action(btn.dataset.do)}
 else if(e.target===$('#panel'))show('')
})
document.addEventListener('input',e=>{
 if(e.target.dataset.vol==='music')music=+e.target.value
 if(e.target.dataset.vol==='effects')effects=+e.target.value
 sound.volume(music,effects)
})
function look(dx,dy){
 if(dx||dy)c.followRails=false
 const scale=hero?.aiming?.30:1
 c.yaw-=dx*.005*scale;c.pitch=clamp(c.pitch+dy*.004*scale,hero?-.88:.045,hero?.98:1.42)
}
const norm=k=>({arrowup:'w',arrowleft:'a',arrowright:'d',arrowdown:'s'})[k]||k
addEventListener('keydown',e=>{
 if(touch){touch=false;setMode(names)}
 let k=norm(e.key.toLowerCase())
 if(e.ctrlKey||e.metaKey||e.altKey)return
 if(panel){if(k==='escape'||(k==='tab'&&panel==='Fleet')){e.preventDefault();show('')}return}
 if(c.title){if(k==='enter'&&e.target===document.body)launch(!!save);return}
 if(['tab',' ','w','a','s','d'].includes(k))e.preventDefault()
 keys.add(k);if(!e.repeat)act(k)
})
addEventListener('keyup',e=>{
 const k=norm(e.key.toLowerCase())
 keys.delete(k)
 if(k==='q')aim.release(hero,'keyboard')
})
addEventListener('blur',()=>{aim.cancel();holds.clear();keys.clear();pointer=null;if(audition){audition=false;show('Voyage',true)}else if(!c.title&&!panel)show('Voyage')})
addEventListener('pagehide',()=>saveNow(false))
addEventListener('resize',()=>w.size(quality))
canvas.addEventListener('contextmenu',e=>{if(hero?.musket)e.preventDefault()})
canvas.addEventListener('wheel',e=>{c.followRails=false;if(hero)c.walkRange=clamp(c.walkRange+e.deltaY*.008,2,7);else c.zoom=clamp(c.zoom+e.deltaY*.001,.55,4.5)})
const holds=new Map()
document.addEventListener('pointerdown',e=>{
 let el=e.target.closest('button')
 if(e.pointerType==='touch'&&!touch){touch=true;setMode(names)}
 if(c.title||panel)return
 if(hero?.musket&&((e.target===canvas&&e.pointerType==='mouse'&&(e.button===2||e.button===0))||el?.dataset.do==='key:q')){
  // Capture on the stable canvas. The HUD buttons are rebuilt while aiming.
  e.preventDefault()
  canvas.setPointerCapture(e.pointerId)
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,aim:true}
  act('q',e.pointerId)
  return
 }
 if(el){
  let k=el.dataset.key||el.dataset.do?.split(':')[1]
  if(el.dataset.key||el.dataset.hold){
   keys.add(k);holds.set(e.pointerId,k)
  }
 }else if(e.target===canvas){
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false}
  canvas.setPointerCapture(e.pointerId)
 }
})
addEventListener('pointermove',e=>{
 if(pointer?.id!==e.pointerId)return
 let dx=e.clientX-pointer.x,dy=e.clientY-pointer.y
 if(Math.abs(dx)+Math.abs(dy)>1)pointer.moved=true
 look(dx,dy);pointer.x=e.clientX;pointer.y=e.clientY
})
function release(e){
 if(holds.has(e.pointerId)){keys.delete(holds.get(e.pointerId));holds.delete(e.pointerId)}
 if(aim.source===e.pointerId){
  if(e.type==='pointerup')aim.release(hero,e.pointerId)
  else aim.cancel()
 }
 if(pointer?.id===e.pointerId){
  if(!pointer.aim&&(fight||hero?.musket)&&e.button===0&&!pointer.moved&&e.type==='pointerup')act(hero?.musket?'e':'j')
  pointer=null
 }
}
addEventListener('pointerup',release);addEventListener('pointercancel',release)
canvas.addEventListener('lostpointercapture',release)
const controller=new PadState()
let names=null,touch=matchMedia('(pointer:coarse)').matches,lastMenuMove=0
function setMode(next){
 names=next
 const mode=names?'pad':touch?'touch':'keys'
 if($('#hud').dataset.input!==mode){
  $('#hud').dataset.input=mode
  if(!c.title&&!panel)refresh()
 }
}
function activeKey(k){return keys.has(k)||controller.held.has(k)}
const availableFields=()=>[...document.querySelectorAll('#panel button:enabled,#panel input:enabled')].filter(n=>n.offsetWidth)
function selectField(n){
 if(!n)return
 $('#panel .pad-focus')?.classList.remove('pad-focus')
 n.classList.add('pad-focus')
 n.focus({preventScroll:true})
 n.scrollIntoView({block:'nearest',inline:'nearest'})
}
function menuPad(i){
 if(i===1||i===9){show('');return}
 const choices=availableFields()
 let selected=choices.includes(document.activeElement)?document.activeElement:choices[0]
 if(!selected)return
 if(i===0){
  const action=selected.dataset.do
  if(selected.tagName==='BUTTON')selected.click()
  if(panel)selectField(availableFields().find(n=>action&&n.dataset.do===action)||$('nav .on')||availableFields()[0])
  return
 }
 if(i===4||i===5){
  const nav=[...document.querySelectorAll('#panel nav button')]
  if(nav.length){nav[(nav.indexOf($('nav .on'))+nav.length+(i===4?-1:1))%nav.length].click();selectField($('nav .on'))}
  return
 }
 if(i<12||i>15)return
 if(selected.type==='range'&&i>=14){
  selected.value=clamp(+selected.value+(i===14?-.05:.05))
  selected.dispatchEvent(new Event('input',{bubbles:true}))
  return
 }
 const origin=selected.getBoundingClientRect()
 const vertical=i<=13,sign=i===12||i===14?-1:1
 let best=null,cost=Infinity
 for(const n of choices){
  const r=n.getBoundingClientRect()
  const dx=r.x+r.width*.5-origin.x-origin.width*.5,dy=r.y+r.height*.5-origin.y-origin.height*.5
  const ahead=sign*(vertical?dy:dx),side=Math.abs(vertical?dx:dy)
  if(ahead<=4||(!vertical&&side>Math.max(20,Math.abs(dx)*.5)))continue
  const score=ahead+side*(vertical?.55:2.5)
  if(score<cost){best=n;cost=score}
 }
 selectField(best||selected)
}
function pad(dt){
 const p=firstPad(navigator.getGamepads?.())
 const layout=p?padNames(p.id):null
 if(layout!==names)setMode(layout)
 const bindings=p&&!panel?commands(context()).map:[]
 const pressed=controller.read(p,bindings)
 if(aim.source==='pad'){
  if(!p||aim.padIndex!==p.index||bindings[6]?.glyph!=='eye')aim.cancel()
  else if(!p.buttons[6].pressed)aim.release(hero,'pad')
 }
 if(!p)return [0,0]
 const axis=i=>Math.abs(p.axes[i])>.17?p.axes[i]:0
 if(panel){
  if(pressed.length)menuPad(pressed[0])
  else if(performance.now()-lastMenuMove>175){
   const x=axis(0),z=axis(1)
   if(Math.max(Math.abs(x),Math.abs(z))>.58){
    menuPad(Math.abs(x)>Math.abs(z)?x>0?15:14:z>0?13:12)
    lastMenuMove=performance.now()
   }
  }
  if(panel&&axis(3))$('article').scrollTop+=axis(3)*dt*410
  return [0,0]
 }
 look(axis(2)*dt*450,axis(3)*dt*360)
 for(const i of pressed)if(bindings[i]){
  act(bindings[i].key,'pad')
  if(aim.source==='pad')aim.padIndex=p.index
  if(panel)break
 }
 return [axis(0),-axis(1)]
}
function tick(dt,x,z){
 let f=ship()
 if(party){
  if(defence&&g.t>=g.winched)releaseParty(party)
  advanceParty(party,dt)
 }
 // Staged boarders cannot fight back until the captain lands.
 muskets.prepare(hero,fight)
 if(hero)walk(dt,x,z)
 else if(!g.link){
  if(x||z){g.course=null;f.sail=clamp(f.sail+z*dt*.8);f.a-=x*dt*1.08*(.85-.025*f.kind)*(1+.13*f.refit[3])}
 }
 if(aim.hero&&(hero!==aim.hero||hero.stun>0||hero.hp<=0||!hero.musket||f.sinking))aim.cancel()
 muskets.pose(hero,dt)
 muskets.update(dt)
 if(g.link&&!fight)dt*=.85
 simulate(g,dt,note,sound)
 if(g.cutters&&!fight&&!crossing&&f===ship()&&active(f)){
  const b=linked(),cut=severLine(g,b,party,volleyReport(g,b))
  if(cut){
   sound.play('snap')
   c.shake=.15
   if(cut===1)note('One rope left · Board now')
   else{
    f.sail=g.cutters.sail;f.order='Battle'
    helm();note('They cut both ropes · Match speed or clear their deck with muskets')
   }
  }
 }
 if(hero&&!fight&&hero.hp<=0){helm();note('Wounded · The first mate has the helm')}
 if(g.invasion&&!g.link&&!fight&&!f.sinking&&g.dock==null){
  let b=g.ships.find(v=>v.id===g.invasion&&active(v))
  if(b&&hostile(g,b)&&dist(f,b)<55){
   g.link=b.id;g.side=local(f,b).x<0?-1:1;g.course=null;g.winched=g.t+2
   g.grappleAt=g.t;g.incoming=true;sound.play('grapple')
   stepAboard(f);defence=true
   party=muster(f,b,g.side,true);fight=party;fight.hero=hero
   hero.foe=false;hero.stun=0
   note('Incoming boarders · Defend the rail')
  }
 }
 g.invasion=null
 if(f!==ship()||g.link&&(!linked()||!active(linked())))helm()
 if(g.t-auto>35&&!fight&&!g.link){auto=g.t;saveNow(false)}
}
function frame(now){
 let dt=Math.min(.115,(now-lastTime)*.001);lastTime=now
 if(c.title){
  const p=firstPad(navigator.getGamepads?.())
  if(p&&controller.read(p,[]).some(i=>i===0||i===9)){setMode(padNames(p.id));launch(!!save);requestAnimationFrame(frame);return}
  g.t+=dt;c.yaw=-.72+.115*Math.sin(g.t*.14)
  w.draw(dt,c,[])
 }else{
  let [x,z]=pad(dt)
  if(!panel){
   x+=Number(keys.has('d'))-Number(keys.has('a'));z+=Number(keys.has('w'))-Number(keys.has('s'))
   let count=Math.ceil(dt/.034)
   if(g.fast&&(hero||x||z||!safePassage(g)))g.fast=false
   for(let j=0;j<(g.fast?4:1);j++){
    for(let i=0;i<count;i++)tick(dt/count,clamp(x,-1,1),clamp(z,-1,1))
    if(g.fast&&!safePassage(g))g.fast=false
   }
   let actors=[...(hero?[hero]:[]),...(party?party.members.filter(u=>u.hp>0):fight?fight.units.filter(u=>u.hp>0):locals)]
   w.draw(dt,c,actors,linked())
   if(now-lastUI>115){refresh();lastUI=now}
   flash=Math.max(0,flash-dt*1.6);$('#injury').style.opacity=flash
  }
  sound.update(g.t,audition?'audition':voyageMusic(g,ship(),fight,panel),g.weather,ship().speed)
  if(panel==='Voyage'){
   const status=$('#music-status')
   const text=!music?'Music is muted':!audition?'Sailing and battle themes':
    sound.c?.state!=='running'||sound.score==='blocked'?'Tap or press a key to enable sound':
    sound.score==='theme'?'Playing piratetheme.mp3':
    sound.score==='error'?'Could not load piratetheme.mp3 · Tap to retry':'Loading battle music…'
   if(status&&status.textContent!==text)status.textContent=text
  }
 }
 requestAnimationFrame(frame)
}
setMode(null)
const hudSize=new ResizeObserver(entries=>{
 for(const {target} of entries)$('#hud').style.setProperty(target.id==='bars'?'--stores':'--rail',target.offsetHeight+'px')
})
hudSize.observe($('#controls'))
hudSize.observe($('#bars'))
ship().sail=1;ship().speed=7;g.t=8
w.draw(.01,c,[])
put('#welcome',save?btn('Continue voyage','start:continue')+btn('New voyage','new'):btn('New voyage','start:fresh'))
requestAnimationFrame(frame)

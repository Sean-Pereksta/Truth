import {aimOrder,cancelArea,panFleet} from './tactics.js'
import {badge} from './ship-plate.js'
import {safe} from './chart-cards.js'
import {quickBattle,actions as encounters} from './quick-battle.js'
import {bookHeader,bookTabs,shipBook,finder} from './logbook.js'
import {councilPanel,councilAction,councilTabs} from './council.js'
import {initLook,lookPanel,toggleView,freeLook,sensitivity,mouseFilter} from './look.js'
import {storesPanel,sellStore} from './spoils.js'
import {targetChest} from './salvage.js'
import {showPrize,prizeGold} from './colors.js'
import {prizeColors} from './fort.js'
import {fitGatling,fitIncendiary} from './mounts.js'
import {loads,fittingRoom,refitGuns} from './batteries.js'
import {sendBoats,joinBattle,leaveBattle,archive,secure,ready,complement} from './shore-war.js'
import {advanceShoreStep,launchSave,nearLaunch,restoreLanding,startShoreStep} from './landfall.js'
import {shoreLanding,launchSeat,lowerBoat,launchTick,canJumpBoat,alongside,recoverBoat} from './launch.js'
import {startRaid,catchLadder,scaleLadder} from './raid.js'
import {legendPanel,challenge} from './legends.js'
import {assignHands,allHands} from './duties.js'
import {bountyPanel,bountyAction,bountyTick,bountyOfficer} from './bounties.js'
import {initArmory,selectSlot,cycleSlot,giveLoot} from './armory.js'
import {openLocker,lockerOpen} from './locker.js'
import {crewWheel,wheelOpen,orderSoldiers} from './soldiers.js'
import {captainAction,captainTick} from './brawl.js'
import {syncWeapon} from './firearms.js'
import {batteryAim} from './battery-aim.js'
import {createOrdnance} from './ordnance.js'
import {steer,anchorTurn} from './sailing.js'
import {hookRange,haulTime,capital,clearAdvantage} from './grapple-watch.js'
import {cutSpeed} from './defenses.js'
import {raidActors} from './raid-boats.js'
import {seaTags} from './sea-tags.js'
import {canDuck,crouch,stanceStep} from './stance.js'
import {padWriting} from './pad-writing.js'
import {siegeMenu} from './siege-menu.js'
import {mountChart,chartPage} from './navigator.js'
import {followNearby} from './expedition.js'
import {lootNearby} from './salvage.js'
import {wireTactics,issueBoarding} from './command.js'
import {boardingHint,changeDeck,runningLeap,cutLine,leaveNetwork,enlist,prizeDesk,managePrize} from './flotilla.js'
import {climbRoute,climbStep,splash,swim} from './traversal.js'
import {autoResolution} from './resolution.js'
import {initPreferences,graphicsPanel,changeGraphics,bindKey,logicalKey,controlsPanel} from './preferences.js'
import {quartermaster} from './callouts.js'
import {renderOrders,setFireOrder} from './orders.js'
import {firearms} from './firearms.js'
import {douse,nearbyFire} from './hull-damage.js'
import {splitScreen} from './local.js'
import {readPad,helmFrame,seating,prompts,padPanel,remapPad} from './pads.js'
import {commands,PadState} from './controls.js'
import {renderHUD} from './hud.js'
import {upgradeVoyage,guards,safePassage,recover} from './empire.js'
import {initDiplomacy} from './diplomacy.js'
import {world} from './ocean.js'
import {stereoPosition} from './foley.js'
import {Sound,voyageMusic} from './sound.js'
import {ground} from './islands.js'
import {sendParty,landedOnEnemy,severBoarding,callRaiders,raidersReady,awardPrize,landCaptain,muster,releaseParty,advanceParty,standDown} from './boarding.js'
import {runStairs,walkDeck,freePoint,pathTo,jump,swingRoute,swingSample,landing} from './traversal.js'
import {fire,adjustRange,gunRange} from './battle.js'
import {begin,fightTick} from './brawl.js'
import {tavern,tavernRoster,harbor,purchase,initYards,yardReport,yardStatus} from './harbor.js'
import {command,issue,transferCommand} from './command.js'
import {sailToReport} from './battle-reports.js'
import {simulate,objective,checkTravel} from './admiralty.js'
import {capacity,commission,nearestBreach,newGame,classes,houses,flagship,orders,clamp,dist,local,point,ammo,rate,pier,pierDistance,canDock,dockingReach,active,hostile,fleet,wrap,visitingPort} from './voyage.js'

const $=s=>document.querySelector(s),canvas=$('#ocean'),sound=new Sound(),saveKey='pirates.meridian.1'
const keys=new Set(),g=newGame(),w=world(canvas,g)
let adaptive=false,pixels=autoResolution()
const resolution=()=>adaptive?pixels.scale:quality
function setResolution(choice){
 adaptive=choice==='auto'
 quality=adaptive?1:+choice
 pixels=autoResolution()
 w.size(resolution())
}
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
import {quickDeck} from './quick.js'
const writing=padWriting()
const quick=quickDeck($('#quick'),act)
const ord=createOrdnance(g,c,fx,note)
const battery=batteryAim(g,c,fx,note,quarry,$('#battery-aim'))
const herald=quartermaster(g,sound)
const muskets=firearms(g,w,c,fx,melee,note)
let fit={},landingSize=Infinity,sendPress=null
let party=null,crossing=0,locals=[],defence=false,anchorDamaged=false
const swimmers=[]
g.manOverboard=(s,side)=>{
 if(!s.crew||s.detached||dist(s,ship())>160||swimmers.length>=16)return
 const u={host:s,hp:65,x:0,z:0,color:s.color,a:0,y:s.deck,phase:0,move:1}
 splash(u,side);swimmers.push(u);s.crew--
}
let audition=false,orderDetail='',scoreMode
function score(){
 if(!scoreMode||!panel&&!modal&&!siege.open)scoreMode=voyageMusic(g,hero?.ashore?hero.host:hero?.launch||ship(),fight,false)
 return audition?'audition':scoreMode
}
let panel='',hero=null,fight=null,down=0,quality=1,music=.68,effects=.72,timer,flash=0,pointer,auto=0,lastUI=-1,lastTime=0
let save=null
try{save=JSON.parse(localStorage.getItem(saveKey))}catch{}
function noteClear(){clearTimeout(timer);$("#toast").textContent=""}
function note(text){
 if(!text)return
 $('#toast').textContent=text;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',3100)
}
function saveNow(show=true){
 if(helmFrame||hosting||g.quickBattle)return
 if(c.title||fight||g.link||ship().sinking){if(show)note('Finish the encounter before saving');return}
 try{localStorage.setItem(saveKey,JSON.stringify({...g,ports:archive(g),launchAfloat:undefined,launchBoat:undefined,atLaunch:launchSave(hero),shoreVisit:undefined,dock:null,settings:{music,effects,quality,adaptive}}));if(show)note('Voyage saved on this device');return true}
 catch{note('Cannot save in this browser')}
}
function listenerAt(){
 return hero?.ashore?hero.host:hero?.launch||hero?.swimming||(g.launchRaid||g.cutOff?hero.host:ship())
}
function fx(kind,p,d,k){
 peer?.burst(kind,p,d,k)
 const listener=listenerAt()
 if(dist(listener,p)>620)return
 w.burst(kind,p,d,k)
 if(kind==='flame')return
 let range=dist(listener,p)
 if(range<ship().length*.52&&kind==='wood'){flash=Math.max(flash,k>=1.5?.58:.22);c.shake=Math.max(c.shake,k>=1.5?.4:.13)}
 if(kind!=='sink'){
  const yaw=c.yaw+(hero?0:ship().a)
  const ear=hero?.host?.deck&&!hero.launch&&!hero.swimming?point(hero.host,hero.x,hero.z):listener
  const pan=stereoPosition(ear,p,yaw)
  if(kind==='cannon'&&range>85)return herald.thunder(range,k,pan)
  sound.play(({wood:'timber',water:'splash',shot:'pistol'})[kind]||kind,clamp(1-range/320,.04,.85),pan,range)
 }
}
function melee(kind,a,target){
 if(kind==='musket')return muskets.crewFire(a,target)
 if(kind==='blood'){
  if(!a.launch)w.fall(a,target)
  if(a.foe&&a.officer){const reward=bountyOfficer(g,a);if(reward)note(reward)}
 }
 sound.play(kind,a.hero?1:.45)
 if(kind==='hit'&&a.hero){flash=.8;c.shake=.24}
 if(['hit','blood','parry','pistol'].includes(kind)){
  let p=a.launch?a:a.host.deck?point(a.host,a.x,a.z):{x:a.host.x+a.x,z:a.host.z+a.z}
  w.burst(kind==='pistol'?'shot':kind==='parry'?'spark':'blood',{...p,y:a.y+1.2},{x:-Math.sin(a.a),y:.35,z:-Math.cos(a.a)},.78)
 }
}
function launch(resume,practice=null){
 scoreMode=null
 if(resume){
  // Keep the coast array referenced by the sea shader.
  upgradeVoyage(save)
  // Captains who owned a musket before the armory opened keep it.
  save.hasMusket??=true
  let ports=g.ports;ports.splice(0,ports.length,...save.ports)
  Object.assign(g,save,{ports})
  if(save.settings){({music=.68,effects=.72,quality=1,adaptive=false}=save.settings)}
 }else{
  Object.assign(g,{t:0,ships:newGame().ships})
  commission(g)
  if(practice&&save){
   // Carry accessibility and input choices into practice, never progress.
   for(const key of ['graphics','view','bindings','difficulty','voices','assist'])if(save[key]!=null)g[key]=structuredClone(save[key])
   if(save.settings)({music=.68,effects=.72,quality=1,adaptive=false}=save.settings)
  }
 }
 initPreferences(g,quality);initLook(g)
 g.flyby=(b,from,to)=>{
  const listener=listenerAt()
  if(b.source===ship().id||!listener)return false
  const dx=listener.x-from.x,dz=listener.z-from.z,dist2=dx*dx+dz*dz
  if(dist2>34*34||to.y>(listener.deck||0)+15)return false
  if(dx*(to.x-from.x)+dz*(to.z-from.z)<0)return false
  sound.play('whistle',.85*(1-Math.sqrt(dist2)/34),stereoPosition(listener,from,c.yaw+(hero?0:ship().a)))
  return true
 }
 g.hitCue=kind=>sound.play(kind==='kill'?'coin':kind==='critical'?'parry':'hit',.22)
 initArmory(g)
 g.reward=(source,key)=>giveLoot(g,source,key)
 initDiplomacy(g);initYards(g);g.emit=fx;g.link=null;g.dock=null
 Object.assign(c,{title:false,yaw:.58,pitch:.247,zoom:1.07})
 if(practice&&quickBattle(g,practice)){
  Object.assign(c,{yaw:.27,pitch:.32,zoom:1.44})
  note(g.quickBattle.title+' · '+g.quickBattle.ships+' ships · Steer to take over')
 }
 $('#title').hidden=true;$('#hud').hidden=false
 sound.start();sound.volume(music,effects);w.size(resolution())
 if(resume&&g.atLaunch){
  const {boat,hp,ashore}=g.atLaunch
  if(ashore){
   stepAboard(g.ports[ashore.portId],true)
   restoreLanding(g,hero,g.atLaunch)
   if(!hostile(g,hero.host))g.shoreVisit=ashore.portId
   c.yaw=hero.a
  }else{
   stepAboard(ship())
   Object.assign(hero,{launch:boat,x:boat.x,y:boat.y+.38,z:boat.z,a:boat.a,hp})
   c.yaw=boat.a
  }
  g.launchAfloat=true;c.pitch=.28
  delete g.atLaunch
 }
 if(resume)note('Welcome back, Captain')
 refresh()
}
function helm(){
 releaseCursor()
 leaveBattle(fight)
 if(fight?.raising){delete fight.opponent.lowerColors;delete fight.opponent.hoisted}
 leaveNetwork(g);delete g.swimmerUntil;delete g.launchAfloat;delete g.launchRaid;delete g.cutOff;delete g.shoreVisit
 standDown(party);party=null
 if(defence||g.link)g.repelled=Math.max(g.repelled||0,g.t+(defence?90:45))
 delete g.cutAt
 hero=null;fight=null;crossing=0;defence=false;locals=[];g.dock=null;g.link=null;delete g.grappleAt;delete g.incoming;c.followRails=false;c.first=false;c.yaw=.58;c.pitch=.247;c.zoom=1.07
 keys.clear();down=0
}
function stepAboard(host,island=false,assault=false){
 if(c.battery)battery.close()
 let z=island?(assault?host.r*.75:host.r+24):host.length*(assault?.25:.255)
 hero={host,hero:true,color:ship().color,x:0,z,y:island?ground(host,0,z):host.deck,a:0,level:0,hp:100,stun:0,action:'idle',phase:0,move:0}
 syncWeapon(g,hero)
 if(!island)Object.assign(hero,freePoint(host,0,.17*host.beam,host.length*.235))
 if(island&&!assault)townspeople(host)
 c.yaw=(host.a||0)+(island||assault?0:-.174);c.pitch=island?.21:.122;c.first=!island&&!assault;noteClear()
 if(assault){fight=begin(host,ship(),hero,island);c.pitch=.36;c.yaw+=.43;note('Break their resolve  ·  Hold two zones or defeat the defenders')}
}
function grapple(b=quarry()){
 let s=ship()
 if(g.link){s.order="Battle";helm();note('Lines released');return}
 if(hero?.level||hero?.climb||hero?.stair||hero?.onSteps)return note('Grapple from the main deck')
 if(!b||!b.deck)return note('Select a hostile ship to grapple')
 if(g.captains?.some(v=>v.link===b.id))return note('Another captain is already boarding')
 if(s.parts?.ropes>=1)return note('Repair your severed grapnels first')
 if(dist(s,b)>hookRange(s,true))return note('Close to '+hookRange(s,true)+' m to grapple')
 if(s.crew<5)return note('Recruit five or more sailors')
 g.link=b.id;g.side=local(s,b).x<0?-1:1;g.winched=g.t+haulTime(s);g.course=null
 g.grappleAt=g.t;g.incoming=false;anchorDamaged=b.parts?.ropes>=1;c.followRails=!hero
 s.order='Board';sound.play('grapple');note('Winching alongside…')
}
function breakGrapple(){
 if(!severBoarding(g,fight)){
  helm();note('Boarding lines severed')
  return
 }
 leaveNetwork(g)
 // The captain may have just started swinging back to the flagship.
 // A cut rope drops them in the water beside the deck they left.
 if(hero.swing){
  splash(hero,Math.sign(hero.swing.from.x)||1)
  crossing=0
 }
 c.followRails=false
 sound.play('grapple')
 note(defence?'Lines cut · Kill the remaining raiders':'Lines cut · No retreat or reinforcements')
 refresh()
}
function prepareBoarding(){
 const b=linked()
 if(!b||fight||party)return
 party=muster(ship(),b,g.side)
 c.followRails=!hero
 note('All hands to the rail · Board when ready')
}
function sendRaiders(){
 if(!linked()||fight)return
 if(g.t<g.winched)return note('Wait for the winch')
 if(hero&&(hero.level||hero.climb||hero.stair||hero.air||hero.route||hero.mount))return note('Return to the main deck')
 if(!party)prepareBoarding()
 if(!hero)stepAboard(ship())
 if(!sendParty(party,hero))return note('No boarding party ready')
 fight=party;c.followRails=false
 sound.play('grapple');note('Boarders away · Support them from your deck or cross at the rail')
 refresh()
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
  hero.swing=jumpTo;crossing=.001;c.first=false
  c.yaw=ship().a-g.side*.25;c.pitch=.43;sound.play('swing')
  note('Boarding '+b.name)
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
 const gold=prizeGold(b),taken=awardPrize(g,fight)
 f.order='Battle'
 const aboard=hero.host===b,captain=hero,view={yaw:c.yaw,pitch:c.pitch,first:c.first}
 helm()
 if(taken){
  hero=captain;hero.mount=null;hero.hp=Math.max(1,hero.hp);hero.attack=null;hero.action='idle'
  Object.assign(c,view)
  if(aboard)transferCommand(g,b)
 }
 if(!taken)return note('Boarding ended without a prize')
 const reward=g.reward(capital(b)?'legend':(b.rank??b.kind)>=12?'elite':'captain','ship:'+b.id)
 note(b.name+' joins your fleet  ·  +'+gold+' gold'+(gold>240?' with cargo':'')+(reward?' · '+reward:'')+(defended&&!guards(g,defended).length?'  ·  Invade '+defended.name:''))
}
function goAshore(site){
 if(!site)return note('Bring the lifeboat close to a beach or pier')
 if(site.port.battle?.hero?.hp>0)return note('Your partner is leading this assault')
 if(!startShoreStep(hero,site))return
 clearInput()
 Object.assign(c,{yaw:hero.shoreStep.yaw+Math.PI,pitch:.24,first:false})
 noteClear();refresh()
}
function pushOff(){
 const h=hero
 if(!nearLaunch(h))return note('Return to your lifeboat · '+Math.ceil(dist(h,h.ashore))+' m')
 if(!startShoreStep(h))return
 delete g.shoreVisit
 clearInput()
 Object.assign(c,{yaw:h.shoreStep.yaw,pitch:.23,first:false})
 if(fight){leaveBattle(fight);fight=null}
 locals=[]
 noteClear();refresh()
}
function shoreTick(dt){
 const h=hero,step=h.shoreStep,p=step.port
 if(h.launch.hp<=0){
  delete h.shoreStep;h.host=ship()
  return bailOut()
 }
 const state=advanceShoreStep(h,dt,w.height,ship())
 if(!state)return
 if(state==='landed'){
  const enemy=hostile(g,p)
  if(!enemy){
   if(!g.visit.includes(p.id))g.visit.push(p.id)
   g.shoreVisit=p.id;townspeople(p)
   note(p.name+' · Choose Port for the market, tavern and governor')
  }else{
   fight=joinBattle(g,p,h)
   note('Hold the government square for 10 seconds · F to return at the boat')
  }
  sound.play('bell')
 }else{
  c.yaw=h.launch.a
  note(state==='blocked'?'No clear footing · Try another stretch of beach':'Back aboard the lifeboat')
  sound.play('splash')
 }
 refresh()
}
function townspeople(host){
 locals=Array.from({length:10},(_,i)=>{
  const x=i%2?2:-2,z=host.r*(.35+.04*i)
  return {host,variant:i,color:i%2?0x92543c:host.color,x,z,y:ground(host,x,z)??1,a:0,action:'idle',move:0,phase:0}
 })
}
function nextLanding(){
 const site=shoreLanding(g,hero)
 return site&&(!hero.launch.jump&&!hero.shoreStep)?site:null
}
function dock(invade=false){
 if(hero?.host.r){
  if(!fight&&visitingPort(g)===hero.host)return show('Market')
  return note('Secure the port before visiting town')
 }
 if(g.link)return note('Cut the lines first')
 let p=port(),s=ship()
 if(!canDock(s,p)){
  g.course={...pier(p,s),berth:true,portId:p.id,name:p.name}
  return note('Approaching '+p.name+' · Dock within '+dockingReach+' m of the pier')
 }
 const enemy=hostile(g,p)
 if(enemy&&p.battle?.hero?.hp>0)return note('Your partner is leading this assault')
 if(enemy&&!invade)return show('Invasion')
 g.course=null;s.sail=0;s.speed=0;s.x=p.x;s.z=p.z+p.r+29+s.beam*.5;s.a=-Math.PI/2;g.dock=p.id
 sound.play('bell');stepAboard(p,true)
 if(enemy){
  locals=[]
  hero.z=p.r+29;hero.y=s.deck;hero.gangway={t:0,y:s.deck}
  fight=joinBattle(g,p,hero)
  const n=sendBoats(g,p,false,true,landingSize)
  note(n+' troops assigned · Hold the flag outside government for 10 s')
 }else{
  if(!g.visit.includes(p.id))g.visit.push(p.id)
  show('Market')
 }
}
function stairs(dir){
 if(!hero?.host.deck)return
 let s=hero.host,level=clamp(hero.level+dir,0,s.rows)
 if(level===hero.level)return note('No further deck')
 hero.route=null
 approach(landing(s,dir),()=>{
  hero.stair={level,from:hero.level,t:0}
  c.yaw=s.a+(dir>0?Math.PI:0);c.first=true;c.pitch=.35
 })
}
function canEscape(s){
 return !!(s.sinking&&s.sinking<4&&launchSeat(s)&&!fight&&!g.link&&!hero?.launch&&
  (!hero||hero.host===s&&(!hero.swimming||dist(hero.swimming,s)<s.length*.57+5)))
}
function deployLaunch(s,jumping=false){
 const emergency=canEscape(s)
 if(fight||g.link||s.sinking&&!emergency)return
 const old=hero
 if(emergency){
  stepAboard(s)
  hero.hp=old?.hp??100
 }
 if(!hero||hero.host!==s)return
 const error=lowerBoat(g,hero,jumping)
 if(error){if(emergency)hero=old;return note(error)}
 clearInput()
 delete g.swimmerUntil
 g.launchAfloat=true
 Object.assign(c,{yaw:hero.launch.a,pitch:.28,first:false,followRails:false})
 note('Lifeboat away · Come alongside, then E to board')
 refresh()
}
function bailOut(){
 const h=hero,b=h.launch
 if(b){
  delete h.boardClimb;delete h.launch;delete g.launchAfloat
  splash(h,1)
  Object.assign(h.swimming,{x:b.x,y:Math.max(0,b.y),z:b.z})
 }else{
  const side=Math.sign(h.x)||1
  helm();hero=h
  splash(h,side)
 }
 if(ship().sinking)g.swimmerUntil=g.t+h.swimming.air
 swim(h,[],0,g.t)
 c.first=false;c.pitch=.22
 note('Swim to a friendly ladder')
 refresh()
}
function boardAlongside(){
 const h=hero,s=alongside(g,h)
 if(!s)return note('Come within 4 m of the rail')
 if(!s.faction&&g.captains&&!fleet(g).includes(s))return note('That ship belongs to the other captain')
 if(!s.faction&&s!==ship()&&!ship().sinking&&capacity(s)<g.cargo.reduce((a,b)=>a+b,0))return note('Your cargo needs a larger hold')
 if(!catchLadder(g,h))return note('Find a clear rail on your own ship or an enemy vessel')
 clearInput()
 c.first=false;noteClear();sound.play('grapple');refresh()
}
function finishClimb(h){
 const {target:s,side,deck}=h.boardClimb
 if(s!==alongside(g,h)){delete h.boardClimb;return note('Lost the ladder')}
 if(s.faction){
  const raid=startRaid(g,h,s)
  if(!raid){delete h.boardClimb;return note('Lost the ladder')}
  party=fight=raid;defence=false
  note('Solo raid · Break their resolve or press N to jump overboard')
 }else{
  delete h.boardClimb
  const error=recoverBoat(g,h,s)
  if(error)return note(error)
  transferCommand(g,s)
  Object.assign(h,deck,{host:s,y:s.deck,a:side*Math.PI/2,level:0,action:'idle',move:0,phase:0})
  note('Aboard '+s.name+' · F to take the helm')
 }
 delete g.launchAfloat
 clearInput()
 Object.assign(c,{first:false,yaw:s.a+h.a,pitch:.28})
 refresh()
}
function pilot(dt,x,z){
 if(hero.shoreStep)return shoreTick(dt)
 const h=hero,b=h.launch,before=b.a
 if(h.boardClimb){
  h.stun=Math.max(0,h.stun-dt)
  const state=scaleLadder(g,h,dt,w.height)
  if(state==='landed')return finishClimb(h)
  if(state==='lost')note('Lost the ladder')
  if(!b.hp)return bailOut()
  return
 }
 if(launchTick(g,h,dt,x,z,activeKey('shift'),w.height)==='swim')return bailOut()
 if(!h.aiming&&!h.musket)c.yaw+=b.a-before
 h.stun=Math.max(0,h.stun-dt)
 if(!h.musket&&!b.jump)h.action='idle'
}
function walk(dt,x,z){
 let h=hero,s=h.host,land=s.r!=null
 if(h.gangway){
  const ramp=h.gangway,q=ramp.t=clamp(ramp.t+dt/2.35)
  h.y=ramp.y+(2.15-ramp.y)*q;h.z=s.r+29-q*5;h.move=1
  if(q===1)delete h.gangway
  return
 }
 if(h.swimming){
  const yaw=c.yaw
  const result=swim(h,fight?.cutOff?[fight.host]:g.ships.filter(b=>!b.faction||b===fight?.host),dt,g.t,
    {x:x*Math.cos(yaw)-z*Math.sin(yaw),z:-x*Math.sin(yaw)-z*Math.cos(yaw)})
  if(result==='aboard'){
   if(!fight&&!h.host.faction){
    transferCommand(g,h.host);delete g.swimmerUntil
   }
   if(fight)landedOnEnemy(fight,h)
   note('Back aboard '+h.host.name)
  }
  return
 }
 if(crossing){
  let b=h.swing.target
  if(!b||!active(b)){helm();return}
  const a=h.swing
  a.p=crossing=clamp(crossing+dt/(a.duration||1.14+Math.abs(s.deck-b.deck)*.06))
  const side=Math.sign(a.from.x)
  h.action=a.leap?'jump':'swing';h.phase=a.p;h.move=0;h.a=-side*Math.PI/2
  Object.assign(h,swingSample(s,b,a.from,a.to,a.p))
  if(crossing===1){
   crossing=0
   if(a.transit){
    Object.assign(h,a.to,{host:b,y:b.deck,swing:null,action:'idle',phase:0})
    if(fight)landedOnEnemy(fight,h)
    c.yaw=b.a-side*.47;c.pitch=.41
    note('Aboard '+b.name);return
   }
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
  climbStep(h,dt)
  if(!h.climb)c.first=false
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
 const d=Math.hypot(u,v)
 h.strafe=x;h.forward=z;h.heading=yaw
 h.sprinting=!!d&&activeKey('shift')&&!h.charging&&!h.guarding&&!h.aiming&&!h.attack
 let speed=(h.sprinting?9:h.duck?.on?2.85:5.7)*dt/Math.max(d,1)*(h.weapon?.movement||1)*(h.gear?.speed||1)
 speed*=h.mount||h.evade||h.stun>0?0:h.charging?.76:h.guarding?.65:h.attack?.5:1
 if(h.musket)speed*=h.aiming?.44:1
 h.move=h.mount?0:Math.min(d,1)
 if(!h.attack&&!h.mount){
  if(h.charging||h.guarding||h.musket||c.first||fight||!d)h.a=yaw
  else h.a=Math.atan2(-u,-v)
 }
 if(land){
  if(ground(s,h.x+u*speed,h.z)!=null)h.x+=u*speed
  if(ground(s,h.x,h.z+v*speed)!=null)h.z+=v*speed
  const groundY=ground(s,h.x,h.z)??h.y
  if(h.air){
   h.air.v-=15*dt;h.air.t+=dt;h.y+=h.air.v*dt
   if(h.y<=groundY){h.y=groundY;h.air=null}
  }else h.y=groundY
 }else{
  if(runStairs(s,h,u*speed,v*speed,dt)){
   h.action='idle'
   h.aiming=false
   return
  }
  walkDeck(s,h,u*speed,v*speed,dt)
  const fire=activeKey('r')&&!h.mount&&!h.attack&&!h.stun&&nearbyFire(s,h)
  if(fire){
   h.action='pump';h.phase=(g.t*2)%1
   if(fire.dousing==null)Object.defineProperty(fire,'dousing',{value:0,writable:true})
   fire.dousing=g.t+.15
   if(douse(s,fire,dt)){sound.play('splash');note('Fire out')}
  }else if(h.level&&!h.musket&&!s.faction&&activeKey('r')){
   const leak=nearestBreach(s,h)
   if(leak&&dist(h,leak)<3&&g.wood>0){
    h.action='repair';h.phase=(g.t*2)%1;leak.progress+=dt*.48
    if(leak.progress>=1){leak.patched=true;g.wood--;sound.play('repair');note('Patch secured')}
   }else{s.flood=clamp(s.flood-dt*.028);h.action='load'}
  }else if(!fight)h.action='idle'
 }
 if(!fight&&land&&!h.air)h.action='idle'
 if(h.air&&!fight){h.action='jump';h.phase=clamp(h.air.t/.79)}
}
function fightStep(dt){
 if(fight){
  const s=hero.host,land=s.r!=null
  fight.difficulty=g.difficulty
  let result=fightTick(fight,dt,melee)
  if(result==='win'){
   if(land){
    secure(g,s,note);fight=null;g.target=null
    if(hero.ashore)g.shoreVisit=s.id
    if(!g.visit.includes(s.id))g.visit.push(s.id)
    sound.play('victory');townspeople(s)
   }else if(defence){
    let b=linked()
    const isolated=fight.cutOff
    if(b&&!isolated){b.hp=Math.max(1,b.hp-60);b.rig*=.68}
    helm();note(isolated?'Deck secured · Last raider defeated':'Raid repelled  ·  Their rigging is damaged')
   }else{
    if(!fight.raising){noteClear();hero.aiming=false}
    if(prizeColors(fight,dt,ship().color))takePrize()
   }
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
let crewPress
function cancelCrewPress(){
 if(crewPress)clearTimeout(crewPress.timer)
 crewPress=null
}
function holdOrders(trigger){
 cancelCrewPress()
 crewPress={...trigger,timer:setTimeout(()=>{
  crewPress=null
  if(trigger.pad!=null&&!readPad()?.buttons[trigger.pad]?.pressed)return
  act('c',trigger)
 },235)}
}
function clearInput(){
 cancelCrewPress()
 viewPending=false;rangeDirection=0;padHeld.clear();remapping=null
 sendPress=null
 quick.close()
 keys.clear();pointer=null;holds.clear();mouseHeld.clear()
 if(hero){captainAction(hero,fight,'cancel',melee);hero.aiming=false}
 ord.cancel?.()
 battery.close()
}
function locker(){
 if(hero?.shoreStep||hero?.mount||hero?.boardClimb||crossing||hero?.swing)return
 clearInput()
 const shop=fight?null:visitingPort(g)
 openLocker(g,shop,()=>{
  if(hero)syncWeapon(g,hero)
  if(panel)show(panel,true)
  refresh()
 })
}
function equip(key){
 if(!hero||hero.boardClimb||hero.shoreStep||hero.mount||hero.stun>0||hero.attack||hero.swimming)return
 captainAction(hero,fight,'cancel',melee)
 if(key==='x'||key==='next'||key==='prev')cycleSlot(g,key==='prev'?-1:1)
 else selectSlot(g,+key)
 syncWeapon(g,hero);hero.aiming=false;hero.pull=0;hero.aimTime=0;hero.sight=''
 if(hero.musket)c.pitch=.025
 refresh()
}
function act(k,trigger){
 if(!k||panel||c.title||lockerOpen()||wheelOpen()||siege.open||crossing)return
 const s=ship()
 if(fight?.raising||hero?.gangway)return
 if((k==='8'||k==='9')&&!fight&&!g.link&&!hero?.mount){
  const searching=k==='8'?fleet(g).some(v=>v.search):g.cuttings?.some(b=>b.salvaging&&b.search&&(!g.captains||b.source===g.flag))
  return note(issue(g,k==='8'?(searching?'StopLoot':'Loot'):(searching?'RecallLoot':'LootBoats')))
 }
 if(k==='repelBoats'&&!hero?.launch&&!hero?.ashore&&!s.sinking){
  const repel=s.soldierOrder!=='boats'
  orderSoldiers(s,repel?'boats':'free')
  return note(repel?'Top deck · Repel boats':'Top deck · Fire at will')
 }
 if(k==='.'&&!hero&&!g.link&&!fight)return note(issue(g,'cover'))
 if(k==='0'){battery.close();refresh();quick.toggle();refresh();return}
 if(!hero&&!g.link&&s.kind!==20){
  if(k==='guard'){
   if(!quick.open&&battery.begin('hold')){
    ord.cancel()
    chooseIsland(null)
    battery.render(names)
   }
   return
  }
  if(c.battery&&battery.key(k,activeKey('shift'))){battery.render(names);return}
 }
 if(k==='escape'&&quick.open){quick.close();return}
 if(hero?.weapon?.scope&&(k==='zoomIn'||k==='zoomOut')){
  hero.scopeZoom=clamp(hero.scopeZoom+(k==='zoomIn'?1:-1),1.5,hero.weapon.scope)
  refresh();return
 }
 if(hero?.mount&&(k==='['||k===']'))return ord.look(hero,0,k===']'?-9:9)
 if(fight?.cutOff&&['n','t','b','g','c','o','h'].includes(k))return note('Lines cut · Fight to the death')
 if(k==='h'&&canEscape(s))return deployLaunch(s)
 if(s.sinking&&!hero?.launch&&!hero?.ashore&&!g.launchRaid&&!fight?.cutOff&&k!=='p'&&k!=='escape')return
 if(hero?.launch){
  if((hero.shoreStep||hero.boardClimb||hero.launch.jump)&&k!=='p'&&k!=='escape')return
  if(k==='y'){
   if(hero.launch.chest!=null){delete hero.launch.chest;return note('Loot course cancelled')}
   return note(targetChest(g,hero.launch)?'Rowing to treasure · Steer to cancel':'No treasure within 500 m')
  }
  if(k==='h')return goAshore(nextLanding())
  if(k==='e'){
   const target=alongside(g,hero),site=nextLanding()
   if(site&&(!target||target.moored||target.detached||target.faction&&!hostile(g,target)))return goAshore(site)
   return boardAlongside()
  }
  if(k===' '||k==='z')return bailOut()
  if(!['i','x','1','2','3','4','prev','next','5','v','escape','p','r'].includes(k)&&
    !(hero.musket&&(k==='attack'||k==='guard')))return
 }else if(hero?.mount&&k==='o')return show('Orders')
 else if(ord.key(hero,k,true))return
 if(k==='escape'||k==='p'){show('Ship');return}
 if(hero?.stair||hero?.onSteps||hero?.mount)return
 if(hero&&(k==='crouch'||k==='brace'&&hero.weapon?.style!=='bayonet')){
  if(crouch(hero))refresh()
  return
 }
 if(hero?.ashore){
  if(k==='f'||k==='n'&&fight||k==='e'&&nearLaunch(hero)&&!fight)return pushOff()
  if(k==='h'&&!fight)return dock()
  if(k==='q'||k==='c'||k==='o')return
 }
 if(k==='t'&&fight&&party&&!defence&&!g.launchRaid){
  const n=callRaiders(party)
  if(n){sound.play('bell');note(n+' sailors called to the rail')}
  else note(party.nextCall>party.elapsed?'Next wave is mustering':'No spare sailors available')
  return refresh()
 }
 // Boarding interactions
 if(hero?.swimming)return
 if(g.launchRaid){
  if(k==='n')return bailOut()
  if(['g','b','q','c'].includes(k))return
 }
 if(hero&&!hero.host.r&&!hero.launch){
  const host=hero.host
  if(host===s&&!g.link&&!fight&&(k==='h'||(k===' '||k==='z')&&!(s.boatDrop?.at+5>g.t)&&canJumpBoat(hero)))return deployLaunch(s,k!=='h')
  if((k===' '||k==='z')&&g.link&&!g.launchRaid&&!fight?.cutOff){
   const leap=runningLeap(g,hero)
   if(leap&&(fight||leap.target===linked())){
    if(!party)prepareBoarding()
    releaseParty(party);hero.swing={...leap,transit:!!fight};crossing=.001;c.first=false
    return
   }
  }
  if(k==='k'&&!hero.level){
   if(hero.climb){hero.climb.dir=-1;return}
   const climb=climbRoute(hero)
   if(!climb)return note('No intact mast in reach')
   return approach(climb.base,()=>{hero.climb=climb;c.yaw=host.a+Math.PI;c.pitch=.39;c.first=true})
  }
  if(k==='u'&&!hero.climb)return stairs(-1)
  if(k==='e'&&hero.level===1&&hero.z>host.length*.32&&host.prize){
   return note(g.reward('chest','quarters:'+host.id)||'The captain’s chest is empty')
  }
  if(fight&&k==='g'){
   if(defence&&!fight.cutOff&&hero.host===s&&!hero.level){
    g.cutAt??=g.t+(linked()?.role==='galley'?5:2.5)/cutSpeed(s)
    return note('Cutting the grappling ropes · Hold the deck')
   }
   if(!cutLine(g,hero))return note('On the flagship or prize, move to a reinforcing ship’s rail')
   sound.play('grapple');return note('Reinforcements cut off')
  }
  if(fight&&k==='b'&&party?.released){
   const lane=changeDeck(g,hero)
   if(!lane)return note('Approach a connected rail on the weather deck')
   return approach(lane.from,()=>{
    if(!active(lane.target))return
    hero.swing={...lane,transit:true};crossing=.001;c.first=false;sound.play('swing')
   })
  }
 }
 if(k==='m'&&g.link&&!fight)return sendRaiders()
 if(k==='o')return show('Orders')
 if(k==='i')return locker()
 if(k==='c'){clearInput();return crewWheel(s,note,{...trigger,matches:e=>logicalKey(g,norm(e.key.toLowerCase()))==='c'})}
 if(hero){
  if(['1','2','3','4','x','prev','next'].includes(k))return equip(k)
  if(k==='v'){c.first=!c.first;return}
  if(k===' '||k==='z'){jump(hero);return}
  if(hero.level&&!fight&&!hero.musket&&hero.host===s&&(k==='q'||k==='e'))return salvo(k==='q'?-1:1)
  if(k==='alt'||k==='q'){captainAction(hero,fight,k==='alt'?'dash':'rally',melee);return}
  if(k==='5'&&hero.musket){
   if(hero.aiming){hero.aiming=false;hero.aimTime=0;hero.sight=''}
   else if(!hero.reload&&!hero.attack&&!hero.evade&&!hero.swimming&&!hero.swing)act('guard')
   return
  }
  if(k==='r'&&hero.musket){muskets.reload(hero);return}
  if(k==='attack'||k==='guard'||k==='bayonet' ||k==='brace'||(fight&&k==='j')){
   if(hero.route||hero.stun>0||hero.climb&&(hero.climb.p<1||!hero.musket))return
   if(k==='bayonet'||k==='brace'){if(hero.weapon?.style!=='bayonet')return}
   else if(hero.musket){
    if(k==='guard')hero.aiming=true
    else muskets.trigger(hero)
    return
   }
   hero.a=hero.heading=c.yaw-(hero.host.a||0)
   captainAction(hero,fight,k==='guard'||k==='brace'?'guard':'press',melee);return
  }
  if(k==='e'){
   if(hero.host.r&&!fight){
    const p=hero.host
    if(hero.ashore||hero.z<p.r*.8){
     const reward=g.reward('island','island:'+p.id)
     return note(reward?'Found '+reward+' · I to equip':'Already searched '+p.name)
    }
    return dock()
   }
   if(hero.weapon?.style==='bayonet')return act('bayonet')
   if(fight)return act('attack')
   if(g.link&&!g.launchRaid)return board()
   if(hero.level)return stairs(-1)
   return stairs(1)
  }
 }
 if(fight){
  if(k==='n'){if(defence)return note('Repel the attackers first');ship().order="Battle";helm();note('Boarders recalled');return}
  return
 }
 if(k==='6'&&!hero&&!g.course&&g.pausedBattle&&!g.link){
  checkTravel(g,note)
  if(!g.pausedBattle)return note('Course no longer available')
  note(sailToReport(g,g.pausedBattle.key))
  checkTravel(g,note)
 }
 else if(k==='6'&&g.course&&!hero){
  if(g.course.operation||g.course.lineSide)return note('Steer to resume manual control')
  if(g.fast||g.course.departing){
   g.fast=false;delete g.course.departing;delete g.course.nextCheck;delete g.course.resuming
   note('Normal sailing speed')
  }else if(safePassage(g))g.fast=true
  else note('Fast sailing needs clear water and a sealed hull')
 }
 else if(k==='y'&&!hero&&!g.link){if(!recover(g))note('No wreckage in sight')}
 else if(k==='m')show('Chart')
 else if(k==='tab'||k==='t'&&!g.link)show('Fleet')
 else if(k==='h')dock()
 else if(k==='f'){
  if(hero){let land=hero.host.r;helm();if(land){s.z+=7;s.a=-Math.PI/2}}
  else stepAboard(s)
 }
 else if(hero?.host.r)return
 else if(k==='g')grapple()
 else if(k==='b')board()
 else if(k==='t'&&g.link)prepareBoarding()
 else if(k==='j'&&!hero?.climb)stairs(1)
 else if(k==='v'){c.followRails=false;c.zoom=c.zoom>2?1.07:3.4;c.pitch=c.zoom>2?1.15:.247;c.yaw=c.zoom>2?0:.58}
 else if(k==='q'||k==='e')salvo(k==='q'?-1:1)
 else if(k===' '){let b=quarry();if(!b){salvo(-1);salvo(1)}else salvo(local(s,b).x<0?-1:1)}
 else if((k==='x'||k==='r')&&!hero){note(anchorTurn(g,s));g.course=null}
 else if(k==='['||k===']')note('Gun sights · '+adjustRange(s,g.ammo,k==='['?-1:1)+' m')
 else if(k==='l'){const choices=loads(s);g.ammo=choices[(choices.indexOf(g.ammo)+1)%choices.length]??0;note(ammo[g.ammo]+' · '+gunRange(s,g.ammo)+' m')}
 else if(['1','2','3','4','5'].includes(k)){allHands(s,orders[+k-1]);note(s.order+' stations')}
 refresh()
}

let tavernTab='Hire',candidate=0
const tavernTabs=['Hire','Hands','News','Work']
function back(){
 if(panel==='Council'&&$('.harbor-return')&&!$('nav [data-do="council:tab:yards"].on')){
  const port=$('#harbor-select')?.value
  action('council:tab:islands')
  if(names&&port)selectField($('[data-do="council:harbor:'+port+':economy"]'))
  return
 }
 if(panel==='Find')return show(lastPanel)
 if(register)return show('Chart')
 if(panel==='Tavern')return show('Market')
 if(panel==='Armament')return show('Shipyard')
 if(harbors.includes(panel))return returnToBoat()
 show('')
}
function returnToBoat(){
 show('')
 if(hero?.ashore){
  // Use the same parked launch, including damage, even from the town centre.
  const {x,z}=hero.ashore
  Object.assign(hero,{x,z,y:ground(hero.host,x,z)??hero.y,air:null,stun:0,attack:null})
  return pushOff()
 }
 if(hero?.host.r&&!fight)act('f')
}
const harbors=['Market','Shipyard','Refit','Tavern','Governor']
let station='Crew',lastPanel='Ship'
let chart=null,register=''
function content(tab,s,p){
 if(tab==='Ship')return shipBook(g,s,helmFrame)
 if(tab==='Find')return finder(p)
 if(tab==='Fleet'||tab==='Chart'){
  if(!register)return chartPage()
  return (tab==='Chart'?legendPanel(g)+bountyPanel(g,null):'')+command(g,tab)+(tab==='Fleet'?prizeDesk(g):'')
 }
 if(tab==='Tavern')return tavern(g,p,s,tavernTab,candidate)+(tavernTab==='Work'?btn('Wanted fleets','council:notices:warrants')+bountyPanel(g,p):'')
 if(tab==='Council')return councilPanel(g)
 if(tab==='Armament'&&p)return fittingRoom(g,p,fit,row,btn)
 if(tab==='Invasion'){
  const target=port()
  return '<h3>Land at '+target.name+'</h3>'+row('Landing strength',ready(s)+' available · Pump crews, repair hands and four sailors stay aboard',
   [8,16,32,64,Infinity].map(n=>btn(isFinite(n)?n:'All','party:'+n,n===landingSize?'on':'')).join(''))+
   row('Storm the pier','Lead your troops down the gangway. Hold the government square for 10 uninterrupted seconds.',btn('Disembark','invade','gold'))+
   row('Beach assault',complement(s)+' boats · Eight places each · Repeat trips for reserves',btn('Send boats','boats:ship')+btn('Send fleet','boats:fleet'))
 }
 if(tab==='Shipyard')return (p.owned?btn('Manage island','council:port:'+p.id):'')+row('Armament','Fit guns by ship, side, deck and port',btn('Rig cannons','show:Armament','gold'))+harbor(g,p,tab)
 if(harbors.includes(tab))return (tab==='Market'?storesPanel(g):'')+(tab==='Governor'&&p.owned?btn('Manage island','council:port:'+p.id):'')+(tab==='Market'?row('Arms dealer','Weapons, clothing and gear',btn('Browse stock','locker','gold')):'')+harbor(g,p,tab)
 if(tab==='Factions')return command(g,tab)
 if(tab==='Orders')return renderOrders(g,s,party,orderDetail,station)
 if(tab==='Controls')return padPanel()+lookPanel(g)+controlsPanel(g)
 if(tab==='Graphics')return graphicsPanel(g)
 return '<h3>'+(g.quickBattle?'Quick battle · '+g.quickBattle.title:'Chapter '+(g.chapter+1)+'  ·  '+objective(g))+'</h3><p>'+classes[s.kind].name+'  ·  '+g.prizes+' prizes  ·  '+g.kills+' ships sunk  ·  '+g.ports.filter(p=>p.owned).length+' territories</p>'+
 yardReport(g)+(g.quickBattle?row('Practice session','Your saved voyage is unchanged.',btn('End quick battle','exit')+btn('Resume','close','gold')):helmFrame?row('Local voyage · P'+(g.seat+1),'Shared treasury · Independent fleets · Session only',btn('Resume','close','gold')):row('Captain’s log','Autosaves every 35 seconds at sea. Classic saves stay separate.',btn('Save voyage','save')+btn('Resume','close','gold')))+
 row('Music','<span id="music-status" aria-live="polite">'+(music?'Sailing and battle themes':'Music is muted')+'</span>','<input type="range" aria-label="Music" data-vol="music" value="'+music+'" min="0" max="1" step=".01">'+btn(audition?'Stop test':'Test battle music','testMusic'))+
 row('Effects','Waves, cannon fire and combat','<input type="range" aria-label="Effects" data-vol="effects" value="'+effects+'" min="0" max="1" step=".01">')+
 row('Crew voices','Spoken alerts with captions',btn(g.voices?'On':'Off','graphics:voices'))+
 row('Difficulty','Enemy timing and coordination',['Apprentice','Captain','Veteran'].map((name,i)=>btn(name,'graphics:difficulty:'+i,g.difficulty===i?'on':'')).join(''))+
 row('Trajectory guide','Dotted gun sights · Aim at the helm on any difficulty',btn(g.assist===false?'Off':'On','assist'))+
 row('Resolution',adaptive?'Auto · Scene at '+Math.round(100*pixels.scale)+'% · Menus stay sharp':'Auto adjusts scene resolution in busy fights and ports.',
  [.55,.8,1,'auto'].map((q,i)=>btn(['Low','Medium','High','Auto'][i],'quality:'+q,(adaptive?'auto':quality)===q?'on':'')).join(''))+
 row('Display','Press Esc to leave fullscreen',btn('Fullscreen','full'))+(g.quickBattle?'':helmFrame?btn('End split screen','endLocal'):btn('Return to title','exit'))
}
function show(tab,keep=false,book=false){
 const p=fight?null:visitingPort(g),inport=harbors.includes(tab)||tab==='Armament'
 if(inport&&!p)return note('Visit a friendly port first')
 writing.close(false);siege.close()
 chart?.close();chart=null
 if(!book&&(!keep||tab!==panel))register=''
 if(book)register=tab
 const atlas=!register&&(tab==='Fleet'||tab==='Chart')
 $('#panel').classList.toggle('chart-open',atlas)
 if(tab!=='Voyage')audition=false
 if(tab!=='Orders')orderDetail=''
 clearInput()
 const old=$('article').scrollTop,queueScroll=$('.yard-jobs')?.scrollTop
 const opened=keep&&tab===panel?[...document.querySelectorAll('article details[open]')].map(d=>d.querySelector('summary')?.textContent):[]
 if(tab){releaseCursor();chooseIsland(null)}
 if(tab!=='Fleet')cancelArea(g,true)
 if(tab==='Tavern'&&panel!==tab){tavernTab='Hire';candidate=0}
 document.body.classList.toggle('inn',tab==='Tavern')
 panel=tab;$('#panel').dataset.page=tab;$('#panel').hidden=!tab
 if(tab)$('nav').after($('#toast'))
 else document.body.append($('#toast'))
 if(!tab){refresh();return}
 if(tab==='Chart')noteClear()
 const tavernOpen=tab==='Tavern'
 const head=$('header'),nav=$('nav'),body=$('article')
 head.classList.toggle('book',!tavernOpen)
 head.innerHTML=tavernOpen?'<span>'+p.name+' · '+g.gold+' g</span><div class="harbor-actions">'+btn('‹ Back','back')+btn('To boat','toBoat')+'</div>':bookHeader(g,tab,p,atlas,helmFrame)
 nav.innerHTML=atlas?'':tavernOpen?tavernTabs.map(t=>btn(t,'inn:'+t,t===tavernTab?'on':'')).join(''):
  inport?harbors.map((t,i)=>btn(badge(['coins','yard','mallet','captain','crown'][i])+t,'show:'+t,(t===tab||tab==='Armament'&&t==='Shipyard')?'on':'')).join('')+btn(tab==='Armament'?'‹ Back':'To boat','back'):
  tab==='Council'||tab==='Factions'?councilTabs(g,tab==='Factions'):bookTabs(tab,station)
 nav.hidden=!nav.innerHTML
 body.innerHTML=content(tab,ship(),p)
 if(opened.length)for(const d of body.querySelectorAll('details'))if(opened.includes(d.querySelector('summary')?.textContent))d.open=true
 body.scrollTop=keep?old:0
 if(keep&&queueScroll&&$('.yard-jobs'))$('.yard-jobs').scrollTop=queueScroll
 if(tab==='Find')$('#book-search').focus()
 if(atlas){
  chart=mountChart(g,$('article'),note,()=>!!fight||!!g.link,
   ()=>!hero?.launch&&!hero?.ashore&&!hero?.swimming&&active(ship()),
   message=>{
    if(hero||g.dock!=null)helm()
    if(c.battery)battery.close()
    show('');note(message);checkTravel(g,note)
   },writing)
  if(names)chart.activatePad(names)
  return
 }
 if(names&&tab!=='Find')selectField($('nav .on')||$('header .selected')||availableFields()[0])
 if(tab==='Fleet')wireTactics(g,$('article'),()=>show('Fleet',true),note,(ids,point,island)=>{
  show('Chart');chart.direct(ids,point,island)
 })
 if(names)selectField($('nav .on')||$('header .selected')||$('header button'))
}
function action(data){
 if(hosting)return
 let [what,a,n]=data.split(':')
 if(what==='station'){
  station=a;orderDetail='';return show('Orders')
 }
 if(what==='finder'){
  if(panel==='Find')return back()
  lastPanel=panel||'Ship';return show('Find')
 }
 if(what==='battles'){show('Chart');return chart?.battles()}
 if(what==='muster'){show('Chart');return chart?.muster(a,g.ports[+n])}
 if(what==='shipment'){
  const s=g.ships.find(s=>s.id===+a&&s.consignment&&active(s))
  if(!s)return note('Shipment no longer at sea')
  show('Chart');return chart.track(s)
 }
 if(what==='register')return show(a,false,true)
 if(what==='clock'&&chart){
  chart.setLive(!chart.live)
  $('[data-do="clock"] span').textContent=chart.live?'Pause':'Live'
  $('[data-do="clock"]').setAttribute('aria-pressed',String(chart.live))
  return
 }
 if(what==='setup'){
  if(!setup.change(a,+n)){$('#welcome')._html=null;welcome()}
  return
 }
 if(what==='endLocal'){
  $('article').innerHTML='<h3>End both voyages?</h3><p>This local session will be lost.</p>'+btn('Keep playing','show:Voyage')+btn('End for both','quitLocal')
  return
 }
 if(what==='quitLocal'&&helmFrame)return parent.location.reload()
 if(what==='remap'){
  if(a==='reset'||a==='sticks'){remapPad(a);return show('Controls',true)}
  if(!readPad())return note('Connect a controller to this seat first')
  remapping=+a;note('Press a new button · Esc cancels')
  return
 }
 if(what==='back')return back()
 if(what==='toBoat')return returnToBoat()
 if(what==='inn'){tavernTab=a;return show('Tavern')}
 if(what==='browse'){
  const count=tavernRoster(g,visitingPort(g)).list.length
  candidate=count?(candidate+Number(a)+count)%count:0
  return show('Tavern')
 }
 if(what==='island')return chooseIsland(g.ports[+a])
 if(what==='dismiss')return chooseIsland(null)
 if(what==='travel'&&!hero&&!g.link&&destination){
  const p=destination
  chooseIsland(null)
  note(issue(g,a==='fast'?'fast':'course',p.id))
  checkTravel(g,note)
  return refresh()
 }
 if(what==='council'){
  if((fight||g.link)&&['assign','dispatch','contract','track','recall','huntGold','lootNearby'].includes(a))return note('Finish boarding first')
  if(a==='track'&&hero)return note('Take the helm to track a fleet')
  const msg=councilAction(g,...data.split(':').slice(1))
  if(msg)note(msg)
  if(a==='track'&&g.course?.warrant===+n)return show('')
  return show('Council',!['tab','notices','port','officer','harbor','fleetPlan','focus','yardFor','plan'].includes(a))
 }
 if(what==='vision'){toggleView(g,a);return show('Controls',true)}
 if(what==='sellStore'){
  if(!visitingPort(g))return note('Visit a friendly port to sell salvage')
  note(sellStore(g,a));return show(panel,true)
 }
 if(what==='rig'&&panel==='Armament'){
  fit[a]=+n
  if(a!=='index')fit.index=-1
  return show(panel,true)
 }
 if((what==='gatling'||what==='incendiary')&&panel==='Armament'){
  const install=what==='gatling'?fitGatling:fitIncendiary
  note(install(g,g.ships.find(v=>v.id===+a),+n))
  return show(panel,true)
 }
 if(what==='fit'&&panel==='Armament'&&visitingPort(g)){
  const s=g.ships.find(v=>v.id===+a)
  if(s)note(refitGuns(g,s,...data.split(':').slice(2).map(Number)))
  return show(panel,true)
 }
 if(what==='party'){landingSize=+a;return show('Invasion',true)}
 if(what==='invade'){show('');return dock(true)}
 if(what==='boats'){
  if(panel)show('')
  return dispatch(a==='fleet',port())
 }
 if(what==='prize'){
  if(hero?.host.id===+n&&hero.host.deck)return note('Leave the prize first')
  note(managePrize(g,a,+n));return show('Fleet',true)
 }
 if(what==='hunt'&&(panel==='Chart'||panel==='Council')){
  const previous=g.course
  if(hero||g.link||fight)return note('Take the helm in open water to hunt')
  note(challenge(g,+a))
  if(g.course!==previous&&g.course?.hunt)return show('')
  return show(panel,true)
 }
 if(what==='bounty'&&(panel==='Tavern'||panel==='Chart'&&a==='track')){
  note(bountyAction(g,a,+n));return show(panel,true)
 }
 if(what==='locker'||what==='harbor'&&a==='musket')return locker()
 if(what==='bind')return bindKey(g,a,()=>show('Controls',true))
 if(what==='assist'){g.assist=g.assist===false;return show(panel,true)}
 if(what==='graphics'){changeGraphics(g,a,n);w.size(resolution());return show(panel,true)}
 if(what==='practice'&&c.title){
  if(a==='back'){welcome();$('[data-do="practice:open"]')?.focus();return}
  if(a==='open'){
   put('#welcome','<p class="practice-note">Quick battle · Practice without saving</p>'+
    encounters.map(t=>btn(badge(t.icon)+'<span>'+t.label+'<small>'+t.ships+' ships</small></span>','practice:'+t.id,'encounter')).join('')+
    btn('‹ Back','practice:back','practice-back'))
   $('#welcome button')?.focus({preventScroll:true})
  }else if(encounters.some(t=>t.id===a))launch(false,a)
  return
 }
 if(what==='start')return launch(a==='continue')
 if(what==='new')return put('#welcome',btn('Start over','start:fresh')+btn('Keep voyage','start:continue')+'<p>This replaces the 3D save on autosave.</p>')
 if(what==='salvage'&&!g.link){
  if(!hero)recover(g,+a)
  else if(hero.launch&&!hero.boardClimb&&!hero.shoreStep)targetChest(g,hero.launch,+a)
  return
 }
 if(what==='key')return act(a)
 if(what==='close')return show('')
 if(what==='target'){chooseIsland(null);g.target=g.target===+a?null:+a;refresh();return}
 if(what==='show'&&!crossing)return show(a)
 if(what==='testMusic'){
  audition=!audition
  sound.start()
  sound.update(g.t,score(),g.weather,ship().speed)
  show('Voyage',true);return
 }
 if(what==='save')return saveNow()
 if(what==='full')return (helmFrame?parent.document:document).documentElement.requestFullscreen?.().catch(()=>note('Fullscreen unavailable'))
 if(what==='exit'&&g.quickBattle)return location.reload()
 if(what==='exit'){if(fight||g.link||ship().sinking)return note('Finish the encounter first');if(saveNow(false))location.reload();return}
 if(what==='quality'){setResolution(a);return show(panel,true)}
 const town=fight?null:visitingPort(g)
 if((what==='tradeRoute'||what==='crewRoute')&&town){
  const destination=g.ports[+a]
  if(!destination||hostile(g,destination))return note('That port is no longer friendly')
  if(!hero?.ashore){helm();ship().z+=7}
  note(issue(g,'course',destination.id))
  return show('')
 }
 if(what==='harbor'&&town){note(purchase(g,town,a,+n));if(!['news','list','lot','volunteer'].includes(a))sound.play('coin')}
 if(what==='boarding'){
  if(a==='hook'){
   const target=g.ships.find(v=>v.id===g.target&&active(v)&&hostile(g,v))
   if(!target||hero?.launch||hero?.ashore||g.link||fight||g.dock!=null)return note('Choose a hostile ship in open water')
   show('');return grapple(target)
  }
  if(fight&&!['stance','keep','supportFleet'].includes(a))return note('Finish boarding first')
  note(issueBoarding(g,a,+n))
  return show(panel,true)
 }
 if(what==='followNearby'||what==='lootNearby'){
  if(fight||g.link)return note('Finish boarding first')
  note(what==='lootNearby'?lootNearby(g,note):followNearby(g,note))
  return
 }
 if(what==='cmd'){
  const reports=a==='intercept'||a==='relief',course=reports||a==='course'||a==='fast'
  if((hero?.launch||hero?.ashore)&&(course||a==='flag'))return note('Climb aboard a ship to take command')
  if(fight||g.link)return note('Finish boarding first')
  if(a==='flag'&&hero)return note('Return to the helm first')
  if(reports){
   if(!active(ship()))return note('Your flagship cannot sail')
   const previous=g.course,message=issue(g,a,+n)
   note(message)
   if(previous===g.course)return
   if(data.endsWith(':normal')){g.fast=false;delete g.course.departing}
   if(hero||g.dock!=null)helm()
   checkTravel(g,note)
   return show('')
  }
  if(course&&(hero||g.dock!=null))helm()
  if(a==='war'&&hero?.host.r&&hero.host.faction===+n)return note('Leave the harbor before declaring war')
  note(issue(g,a,+n))
  if(course)return show('')
 }
 if(what==='detail')orderDetail=orderDetail===a?'':a
 if(what==='order')allHands(ship(),orders[+a])
 if(what==='fireOrder')setFireOrder(ship(),a,n)
 if(what==='duty')assignHands(ship(),a,+n)
 if(what==='ammo'&&loads(ship()).includes(+a)){g.ammo=+a;orderDetail=''}
 if(what==='sight')adjustRange(ship(),g.ammo,+a)
 if(what==='marks'&&['Deck','Ports','Hold'].includes(a)){
  if(ship().soldierOrder==='hold')note('Top deck holding fire · Select Fire at will first')
  else ship().musketOrder=a
 }
 if(what==='deck')g.decks=+a
 if(panel)show(panel,!(what==='cmd'&&['world','region','inspect','here'].includes(a)))
}
function context(){
 return {g,s:ship(),p:port(),b:quarry(),l:linked(),hero,fight,party,crossing,defence,
  raiders:fight&&party&&!defence&&!g.launchRaid?raidersReady(party):0,
  shore:hero?.launch?nextLanding():null,canEscape:canEscape(ship()),boatTarget:hero?.launch?alongside(g,hero):null,
  aiming:!!c.battery,artillery:hero?.launch?null:ord.hud(hero),boarding:hero?.ashore||hero?.launch||hero?.swimming||g.launchRaid?null:boardingHint(g,hero,party),objective:g.quickBattle?'Quick battle · '+g.quickBattle.title:objective(g)}
}

function dispatch(all,p){
 if(!p||!hostile(g,p)||g.link||ship().sinking)return
 const n=sendBoats(g,p,all,false,landingSize)
 note(n?(all?'Fleet':'Ship')+' · '+n+' assigned to '+p.name:'No fresh troops or boats available')
}
function dispatchTarget(all,p){
 if(!p?.deck)return dispatch(all,p)
 if(hero||g.link||p.id!==g.target||!hostile(g,p)||!active(p))return note('Select a hostile ship')
 note(issueBoarding(g,all?'capture':'send',all?1:0))
}
function landingTarget(){
 if(!hero&&!g.link&&g.target>0){
  const b=g.ships.find(v=>v.id===g.target&&active(v)&&hostile(g,v))
  // A ship order must never fall through to an island just off its bow.
  if(b)return dist(ship(),b)<=350?b:null
 }
 const p=hero?.host?.r?hero.host:near(g.ports,hero?.launch||ship())
 return !g.link&&hostile(g,p)&&dist(p,hero?.host?.r?p:hero?.launch||ship())<=p.r+350?p:null
}
function pressSend(){
 const p=landingTarget()
 if(p&&!sendPress)sendPress={p,at:performance.now()}
}
function sendRelease(){
 const order=sendPress;sendPress=null
 if(order&&!panel&&!c.title)dispatchTarget(performance.now()-order.at>=1000,order.p)
}
const siege=siegeMenu($('#siege-menu'),g,note,()=>{releaseCursor();clearInput();chooseIsland(null)})
const sendButton=$('#send-boats')
sendButton.onpointerdown=e=>{sendButton.setPointerCapture(e.pointerId);pressSend()}
sendButton.onpointerup=sendRelease
sendButton.onpointercancel=()=>{sendPress=null}
sendButton.onclick=e=>{if(!e.detail)dispatchTarget(false,landingTarget())}
let destination=null
function chooseIsland(p){
 const box=$('.destination')
 destination=!hero&&!g.link&&!panel?p:null
 box.hidden=!destination
 box.innerHTML=destination?'<b>'+p.name+'</b>'+btn('Travel','travel')+btn('Fast travel ×5','travel:fast','gold')+
  (hostile(g,p)?btn('Target fort','target:'+(-1-p.id)):'')+btn('Cancel','dismiss'):''
}
function refresh(){
 if(destination&&(hero||g.link||panel))chooseIsland(null)
 if(c.title)return
 const ctx=context(),{s,b,l}=ctx
 siege.render(names)
 const goal=landingTarget()
 sendButton.hidden=!goal
 if(goal){
  const all=sendPress&&performance.now()-sendPress.at>=1000
  const label=goal.deck?(all?'Capture':'Raid'):(all?'Send fleet':'Send boats')
  const hint=all?'Release to send':goal.deck?'Hold 1s for escorts':'Hold 1s for fleet'
  put('#send-boats',badge(goal.deck?'hook':'boat')+'<span><b>'+label+' · '+safe(goal.name)+'</b><small>'+hint+'</small></span><kbd>'+(names?names[8]+' + '+names[5]:'7')+'</kbd>')
 }
 if(s.kind!==20&&!loads(s).includes(g.ammo))g.ammo=loads(s)[0]??0
 const locked=!!(crossing||hero?.stair||s.sinking&&!hero?.swimming&&!hero?.launch&&!hero?.ashore&&!g.launchRaid&&!fight?.cutOff&&!ctx.canEscape||hero?.climb||hero?.mount)
 if($('#hud').dataset.locked!==String(locked))$('#hud').dataset.locked=locked
 $('#hud').classList.toggle('raising',!!fight?.raising)
 showPrize(g,fight,$('#prize-ribbon'))
 renderHUD(put,ctx,commands(ctx),names)
 quick.update(g,hero,s,crossing||hero?.swimming||hero?.stair||hero?.shoreStep||hero?.boardClimb||hero?.climb||hero?.swing||hero?.launch?.jump||(!hero&&s.sinking),gunRange(s,g.ammo),ammo[g.ammo])
 let tag=''
 if(hero?.ashore&&!nearLaunch(hero)){
  const spot=hero.ashore,b=spot.boat,v=w.project(b,b.y+2.4),range=Math.ceil(dist(hero,spot))
  const angle=wrap(c.yaw-Math.atan2(hero.x-spot.x,hero.z-spot.z))
  if(v&&v.x>62&&v.x<innerWidth-62&&v.y>95&&v.y<innerHeight-125)
   tag+='<button class="salvage" data-do="key:f" style="left:'+Math.round(v.x)+'px;top:'+Math.round(v.y)+'px">Lifeboat · '+range+' m</button>'
  else tag+='<span class="bearing" style="left:'+(angle>0?91:9)+'%;top:47%"><i style="transform:rotate('+(angle-Math.PI/2)+'rad)">➤</i><b>Boat '+range+' m</b></span>'
 }
 const collector=!hero?s:!hero.shoreStep&&!hero.boardClimb&&hero.launch
 if(!l&&(!hero||collector))tag+=seaTags(g,s,b,collector,!hero,w.project,innerWidth,innerHeight,$('#hud').dataset.input==='touch')
 if(fight&&!fight.raising){
  const edges=new Map(),lastFoe=defence?'Last raider':'Last defender'
  for(const u of fight.members||fight.units){
   if(!u.hp||!u.host.view)continue
   const v=w.locate(u)
   v.below=u.foe&&u.level>0;v.last=u.foe&&fight.foes===1
   if(v.edge){
    if(u.foe){
     const k=Math.round(v.angle*6)
     if(!edges.has(k)||edges.get(k).d>v.d)edges.set(k,v)
    }
   }else if(u.foe&&(v.last||u.hp<u.max&&v.d<11)){
    const label=v.below&&v.last?'Coming up':v.last?lastFoe:''
    tag+='<span class="pip'+(u.foe?' enemy':'')+'" style="left:'+(v.x-10)+'px;top:'+v.y+'px;width:'+Math.max(3,20*u.hp/u.max)+'px;background:'+(u.foe?'var(--red)':'var(--mint)')+'">'+
     (label?'<b>'+label+'</b>':'')+'</span>'
   }
  }
  for(const v of edges.values()){
   const label=v.last?(v.below?'Coming up':lastFoe)+' · ':''
   tag+='<span class="bearing" style="--label-offset:'+(clamp(v.x,78,innerWidth-78)-v.x)+'px;left:'+v.x+'px;top:'+v.y+'px"><i style="transform:rotate('+v.angle+'rad)">➤</i>'+
    (v.last?'<b>'+label+Math.ceil(v.d)+' m</b>':'')+'</span>'
  }
 }
 put('#markers',tag)
}

function resumeAudio(){if(!hosting&&!c.title)sound.unlock()}
for(const event of ['keydown','pointerup','click'])document.addEventListener(event,resumeAudio,true)
document.addEventListener('click',e=>{
 if(lockerOpen()||wheelOpen())return
 let btn=e.target.closest('[data-do]')
 if(btn?.dataset.hold&&e.detail)return
 if(btn){btn.blur?.();action(btn.dataset.do)}
 else if(e.target===$('#panel'))back()
})
document.addEventListener('input',e=>{
 if(e.target.id==='book-search'){
  const query=e.target.value.toLowerCase().trim().split(/\s+/)
  for(const n of document.querySelectorAll('[data-find]'))n.hidden=!query.every(w=>n.dataset.find.includes(w))
  $('.finder-list + p').hidden=!!$('[data-find]:not([hidden])')
  return
 }
 if(e.target.id==='harbor-select')return action('council:focus:'+e.target.value)
 if(e.target.dataset.look){
  g.view[e.target.dataset.look]=+e.target.value
  e.target.nextElementSibling.value=e.target.value
  return
 }
 if(e.target.dataset.vol==='music')music=+e.target.value
 if(e.target.dataset.vol==='effects')effects=+e.target.value
 sound.volume(music,effects)
})
const filterMouse=mouseFilter()
function canLook(){return !siege.open&&freeLook(hero)&&!c.title&&!panel&&!lockerOpen()&&!wheelOpen()&&!quick.open}
function releaseCursor(){
 if(document.pointerLockElement===canvas)document.exitPointerLock()
}
function captureCursor(){
 if(canLook()&&g.view?.capture&&!touch&&!document.pointerLockElement){
  try{canvas.requestPointerLock?.()?.catch(()=>{})}catch{}
 }
}
// Lock needs a user gesture. Relative hover still works if the browser refuses it.
document.addEventListener('pointerlockchange',()=>{
 if(!document.pointerLockElement)clearInput()
 else if(!canLook())releaseCursor()
})
addEventListener('keyup',e=>{
 if(['f','b','e','p','tab','enter','0','h','n','g','c','i'].includes(logicalKey(g,e.key.toLowerCase()))&&!e.ctrlKey)captureCursor()
})
document.addEventListener('click',e=>{
 if(e.target===canvas||e.target.closest?.('[data-do],[data-key]'))captureCursor()
})
function look(dx,dy,pad=false){
 const scale=sensitivity(g.view,hero,pad)
 if(g.view.invert)dy=-dy
 if(ord.look(hero,dx*scale,dy*scale))return
 if(dx||dy)c.followRails=false
 c.yaw-=dx*.005*scale;c.pitch=clamp(c.pitch+dy*.004*scale,hero?-.88:.045,hero?.98:1.42)
}
const norm=k=>({arrowup:'w',arrowleft:'a',arrowright:'d',arrowdown:'s','{':'[','}':']','|':'\\'})[k]||k
addEventListener('keydown',e=>{
 if(hosting||helmFrame&&Number(helmFrame.dataset.device)>=0)return
 if(e.key==='Escape')releaseCursor()
 if(touch){touch=false;setMode(names)}
 if(lockerOpen()||wheelOpen()||e.defaultPrevented||e.ctrlKey&&e.key!=='Control'&&!(panel==='Fleet'&&/^[1-9]$/.test(e.key))||e.metaKey)return
 let k=logicalKey(g,norm(e.key.toLowerCase()))
 if(remapping!=null&&k==='escape'){remapping=null;noteClear();return}
 if(e.target.id==='book-search'){
  if(k==='escape'){e.preventDefault();back()}
  if(k==='enter'||e.key==='ArrowDown'){
   e.preventDefault();const item=$('[data-find]:not([hidden])')
   if(k==='enter')item?.click();else item?.focus()
  }
  return
 }
 if(panel&&e.key==='/'&&!e.target.matches('input,select')){
  e.preventDefault();return action('finder')
 }
 if(!chart&&panel==='Fleet'&&!fight&&!g.link&&!e.target.matches('input,select,textarea')&&
    !e.shiftKey&&!e.ctrlKey&&['w','a','s','d'].includes(norm(e.key.toLowerCase()))){
  e.preventDefault();panFleet(g,norm(e.key.toLowerCase()))
  return show('Fleet',true)
 }
 if(!chart&&panel==='Fleet'&&!fight&&!g.link&&!e.repeat){
  if(['-','+','='].includes(e.key)){
   e.preventDefault()
   return action('cmd:zoom:'+(e.key==='-'?0:1))
  }
  if(/^[1-9]$/.test(e.key)){
   e.preventDefault();return action('cmd:'+(e.ctrlKey?'storeGroup':'group')+':'+(+e.key-1))
  }
  const shortcut={a:'zone:3',g:'zone:2',v:'cover:0',h:'signal:10',r:'signal:13',l:'Loot:0'}[k]
  if(shortcut){e.preventDefault();return action('cmd:'+shortcut)}
 }
 if(panel){if(k==='escape'||(k==='tab'&&panel==='Fleet'&&!chart)){e.preventDefault();back()}return}
 if(c.title){
  if($('#welcome .practice-note')){if(k==='escape')action('practice:back');return}
  if(k==='enter'&&!setup.open&&e.target===document.body)launch(!!save)
  return
 }
 if(['tab',' ','w','a','s','d','alt','guard','attack','brace','bayonet'].includes(k))e.preventDefault()
 if(!e.repeat&&siege.key(k)||siege.open){e.preventDefault();return}
 if(k==='7'&&!g.link&&landingTarget()){pressSend();return}
 // Tap the existing crew key on foot to crouch. Holding it still opens
 // orders where there is a crew to command.
 if(k==='c'&&canDuck(hero)&&!crossing){
  if(!e.repeat){
   if(hero.ashore||g.launchRaid||fight?.cutOff)act('crouch')
   else holdOrders({code:e.code})
  }
  return
 }
 keys.add(k);if(!e.repeat)act(k,k==='c'?{code:e.code}:undefined)
})
function lift(k){
 if(k==='guard')battery.release()
 if(k==='7'&&sendPress)return sendRelease()
 keys.delete(k)
 if(panel||c.title||wheelOpen()||lockerOpen()||!hero?.launch&&ord.key(hero,k,false)||!hero||hero.mount)return
 if(k==='guard'||k==='brace'){
  hero.aiming=false;captainAction(hero,fight,'unguard',melee)
 }
 if(k==='attack'||k==='bayonet'||k==='j'&&fight||k==='e')captainAction(hero,fight,'release',melee)
}
addEventListener('keyup',e=>{
 if(hosting)return
 if(crewPress?.code&&crewPress.code===e.code){cancelCrewPress();act('crouch')}
 lift(logicalKey(g,norm(e.key.toLowerCase())))
})
addEventListener('blur',()=>{if(hosting)return;clearInput();if(helmFrame)return;if(lockerOpen()||wheelOpen())return;if(audition){audition=false;show('Voyage',true)}else if(!c.title&&!panel)show('Voyage')})
addEventListener('pagehide',()=>saveNow(false))
addEventListener('resize',()=>{if(!hosting)w.size(resolution())})
canvas.addEventListener('contextmenu',e=>{e.preventDefault()})
canvas.addEventListener('wheel',e=>{
 if(panel||c.title||lockerOpen()||wheelOpen()||!e.deltaY)return
 e.preventDefault()
 if(c.battery){battery.adjust(-Math.sign(e.deltaY)*((e.shiftKey||activeKey('shift'))?.1:.5));battery.render(names);return}
 if(ord.wheel(hero,e.deltaY))return
 if(hero?.aiming&&hero.weapon?.scope){
  hero.scopeZoom=clamp((hero.scopeZoom||hero.weapon.scope)+(e.deltaY<0?.5:-.5),1.5,hero.weapon.scope)
  return
 }
 c.followRails=false;if(hero&&!e.shiftKey)equip(e.deltaY>0?'next':'prev');else if(hero)c.walkRange=clamp(c.walkRange+e.deltaY*.008,2,7);else c.zoom=clamp(c.zoom+e.deltaY*.001,.55,4.5)})
// Pointer events only report the first press and the final release of a
// mouse chord. Track both buttons so a shot can be fired while aiming.
const holds=new Map(),mouseHeld=new Map()
canvas.addEventListener('mousedown',e=>{
 if(panel||c.title||lockerOpen()||wheelOpen()||!pointer||e.button!==0&&e.button!==2)return
 const k=hero?.mount?(e.button===2?'aim':' '):logicalKey(g,e.button===2?'mouse2':'mouse1')
 if(!hero){
  if(!k||k==='attack'&&!c.battery)return
  pointer.command=true
 }
 mouseHeld.set(e.button,k);act(k)
})
addEventListener('mouseup',e=>{
 if(!mouseHeld.has(e.button))return
 const k=mouseHeld.get(e.button)
 mouseHeld.delete(e.button);lift(k)
})
document.addEventListener('pointerdown',e=>{
 let el=e.target.closest('button')
 if(e.pointerType==='touch'&&!touch){touch=true;setMode(names)}
 if(hosting||c.title||panel||lockerOpen()||wheelOpen()||siege.open)return
 if(el){
  let k=el.dataset.key||el.dataset.do?.split(':')[1]
  if(el.dataset.do==='key:o'||el.dataset.do==='key:c'){
   if(e.button===0)holdOrders({id:e.pointerId,x:e.clientX,y:e.clientY})
  }
  if(el.dataset.key||el.dataset.hold){
   keys.add(k);holds.set(e.pointerId,k)
   if(!hero&&!g.link&&ship().kind!==20&&(k==='q'||k==='e'))battery.startDrag(e,k)
   if(el.dataset.hold)act(k)
  }
 }else if(e.target===canvas){
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,button:e.button,at:performance.now(),moved:false}
  if(!document.pointerLockElement)canvas.setPointerCapture(e.pointerId)
 }
})
addEventListener('pointermove',e=>{
 if(panel||c.title||lockerOpen()||wheelOpen())return
 if(battery.drag(e)){
  // Convert the touch press to a slider before releasing the battery.
  // Do not release the ordinary tap/hold command underneath it.
  keys.delete(holds.get(e.pointerId));holds.delete(e.pointerId);ord.cancel()
  battery.render(names)
  return
 }
 if(canLook()&&e.pointerType==='mouse'){
  if(document.pointerLockElement===canvas||e.target===canvas)look(...filterMouse(e.movementX,e.movementY,e.timeStamp,g.view))
  return
 }
 if(pointer?.id!==e.pointerId)return
 let dx=e.clientX-pointer.x,dy=e.clientY-pointer.y
 if(Math.hypot(e.clientX-pointer.x0,e.clientY-pointer.y0)>6)pointer.moved=true
 look(dx,dy);pointer.x=e.clientX;pointer.y=e.clientY
})
function release(e){
 if(crewPress?.id===e.pointerId)cancelCrewPress()
 if(e.type==='pointercancel'){clearInput();return}
 battery.drop(e)
 if(holds.has(e.pointerId)){
  lift(holds.get(e.pointerId))
  holds.delete(e.pointerId)
 }
 if(pointer?.id===e.pointerId){
  if(!hero&&!c.battery&&!pointer.command&&!g.link&&!panel&&!pointer.moved&&Math.hypot(e.clientX-pointer.x0,e.clientY-pointer.y0)<=6&&pointer.button===0&&performance.now()-pointer.at<550)
   chooseIsland(w.islandAt(e.clientX,e.clientY))
  pointer=null
 }
}
addEventListener('pointerup',release);addEventListener('pointercancel',release)
const controller=new PadState(),padHeld=new Map()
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
let remapping=null,viewPending=false,rangeDirection=0,rangeDelay=0
// View by itself is still a tap for the map. The chord takes ownership of
// both buttons until release, even at the nearest/farthest range stop.
function viewRange(p,dt){
 const up=p.buttons[12]?.pressed,down=p.buttons[13]?.pressed
 const dir=Number(!!up)-Number(!!down)
 if(up||down)viewPending=false
 if(!dir){rangeDirection=0;return}
 if(dir!==rangeDirection){
  rangeDirection=dir;rangeDelay=.34
  act(dir>0?']':'[')
  return
 }
 // In the rail sights battery.tick already owns D-pad auto-repeat.
 if(c.battery)return
 if(hero?.mount)return ord.look(hero,0,-dir*dt*210)
 if(hero||g.link)return
 rangeDelay-=dt
 if(rangeDelay<=0){
  rangeDelay+=.14
  act(dir>0?']':'[')
 }
}
const availableFields=()=>[...document.querySelectorAll('#panel button:enabled,#panel input:enabled,#panel select:enabled,#panel summary')].filter(n=>n.offsetWidth)
function selectField(n){
 if(!n)return
 $('#panel .pad-focus')?.classList.remove('pad-focus')
 n.classList.add('pad-focus')
 if(!helmFrame||+helmFrame.dataset.device<0)n.focus({preventScroll:true})
 n.scrollIntoView({block:'nearest',inline:'nearest'})
}
function menuPad(i){
 if(i===1||i===9){back();return}
 if(i===8)return chart?back():show('Chart')
 if(i===3)return selectField($('header .selected')||$('header button'))
 const choices=availableFields()
 const focused=$('#panel .pad-focus')
 let selected=choices.includes(focused)?focused:choices.includes(document.activeElement)?document.activeElement:choices[0]
 if(!selected)return
 if(i===6||i===7)return selectField(choices[(choices.indexOf(selected)+choices.length+(i===6?-1:1))%choices.length])
 if(selected.tagName==='SELECT'&&(i===0||i===14||i===15)){
  selected.selectedIndex=(selected.selectedIndex+selected.length+(i===14?-1:1))%selected.length
  selected.dispatchEvent(new Event('input',{bubbles:true}))
  return selectField(document.getElementById(selected.id))
 }
 if(i===0){
  if(selected.matches('input[type="text"],input:not([type]),input[type=search]')){
   writing.open(selected,names,save=>{
    const first=save&&selected.id==='book-search'&&$('[data-find]:not([hidden]) button:enabled')
    selectField(first||selected)
   })
   return
  }
  const action=selected.dataset.do
  if(selected.tagName==='SUMMARY'){selected.click();return selectField(selected)}
  if(selected.matches('button,input[type=checkbox],input[type=radio]'))selected.click()
  if(panel&&!chart&&!lockerOpen()&&!writing.active){
   const updated=availableFields()
   const matching=updated.find(n=>action&&n.dataset.do===action)
   const section=action?.startsWith('council:harbor:')||action?.startsWith('council:fleetPlan:')
   const office=action?.startsWith('council:fleetPlan:')&&$('article [data-do="council:duty:4"]:enabled')||
    section&&$('article .domain-tabs .active')
   const first=panel==='Find'&&$('#book-search')
   selectField(first||office||matching||$('nav .on')||updated[0])
  }
  return
 }
 if(i===4||i===5){
  const nav=[...document.querySelectorAll('#panel nav button')]
  if(nav.length){nav[(nav.indexOf($('nav .on'))+nav.length+(i===4?-1:1))%nav.length].click();if($('nav .on'))selectField($('nav .on'))}
  return
 }
 if(i<12||i>15)return
 if(selected.type==='range'&&i>=14){
  selected.value=clamp(+selected.value+(i===14?-1:1)*(selected.dataset.look?5:.05),+selected.min,+selected.max)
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
 const p=readPad()
 const layout=p?prompts(p.id):null
 if(helmFrame&&+helmFrame.dataset.device>=0)lost.hidden=!!p
 if(layout!==names){
  setMode(layout)
  if(layout)chart?.activatePad(layout)
  else chart?.releasePad()
 }
 let bindings=p&&!panel?commands(context()).map:[]
 const pressed=controller.read(p,bindings)
 if(!p?.buttons[8]?.pressed||panel||quick.open||destination)rangeDirection=0
 for(const [id,k] of padHeld)if(!p?.buttons[id]?.pressed){
  if(!p&&(!hero||k==='guard')){ord.cancel();battery.close()}
  else lift(k)
  padHeld.delete(id)
 }
 if(crewPress?.pad!=null&&!p?.buttons[crewPress.pad]?.pressed){
  cancelCrewPress()
  if(p){act('8');return [0,0]}
 }
 if(!p){viewPending=false;remapping=null;if(sendPress?.pad)sendPress=null;writing.close(false);return [0,0]}
 if(remapping!=null){
  if(pressed.length){
   remapPad(remapping,pressed[0]);remapping=null;noteClear()
   controller.reset();controller.read(readPad(),[])
   setMode(prompts(p.id));show('Controls',true)
  }
  return [0,0]
 }
 const axis=i=>Math.abs(p.axes[i])>.17?p.axes[i]:0
 if(panel){
  if(writing.input(pressed,axis))return [0,0]
  if(chart?.pad(pressed,axis,dt,p.buttons[0]?.pressed,layout,p.buttons[2]?.pressed))return [0,0]
  if(pressed.length)menuPad(pressed[0])
  else if(performance.now()-lastMenuMove>175){
   const x=axis(0),z=axis(1)
   if(Math.max(Math.abs(x),Math.abs(z))>.58){
    menuPad(Math.abs(x)>Math.abs(z)?x>0?15:14:z>0?13:12)
    lastMenuMove=performance.now()
   }
  }
  const zone=panel==='Fleet'&&$('#place-zone')
  if(zone&&(axis(2)||axis(3)))aimOrder(g,zone,axis(2)*dt*300,axis(3)*dt*300)
  else if(panel&&axis(3))$('article').scrollTop+=axis(3)*dt*410
  return [0,0]
 }
 if(siege.pad(pressed,axis)){viewPending=false;return [0,0]}
 if(quick.open||destination){
  viewPending=false
  const list=Array.from(document.querySelectorAll(quick.open?'#deck-actions button':'.destination button'))
  const selected=list.findIndex(el=>el.classList.contains('pad-focus'))
  const i=pressed[0]
  if(i===1||i===8||i===9){quick.close();chooseIsland(null)}
  else if(i===0)list[Math.max(0,selected)]?.click()
  else{
   const step=i===13||i===15?1:i===12||i===14?-1:0
   const at=selected<0?0:(selected+list.length+step)%list.length
   list.forEach((v,n)=>v.classList.toggle('pad-focus',n===at))
   if(step)list[at]?.scrollIntoView({block:'nearest'})
  }
  return [0,0]
 }
 if(pressed.includes(8))viewPending=true
 if(p.buttons[8].pressed){
  viewRange(p,dt)
  for(const i of pressed)if(i!==8&&i!==12&&i!==13){
   viewPending=false
   if(i===1&&g.operations?.length)siege.toggle()
   else if(i===3&&hero)act('crouch')
   else if(i===3&&!hero&&!g.link)chooseIsland(w.islandAt(innerWidth/2,innerHeight/2)||port())
   else if((i===14||i===15)&&!hero&&!g.link){
    const choices=g.ships.filter(s=>active(s)&&hostile(g,s)&&dist(ship(),s)<480).sort((a,b)=>dist(ship(),a)-dist(ship(),b))
    if(!choices.length){note('No hostile sails nearby');continue}
    const at=choices.findIndex(s=>s.id===g.target)
    const next=choices[at<0?0:(at+choices.length+(i===14?-1:1))%choices.length]
    g.target=next.id;note(next.name+' · '+metres(next))
   }
   else if(i===4)holdOrders({pad:4,chord:true})
   else if(i===5){pressSend();if(sendPress)sendPress.pad=true}
   else if(i===6&&hero?.aiming&&hero.weapon?.scope)hero.scopeZoom=clamp((hero.scopeZoom||hero.weapon.scope)-.5,1.5,hero.weapon.scope)
   else if(i===7&&hero?.aiming&&hero.weapon?.scope)hero.scopeZoom=clamp((hero.scopeZoom||hero.weapon.scope)+.5,1.5,hero.weapon.scope)
   else act(({0:'0',2:'9',14:'prev',15:'next',10:'c',11:'i'})[i],i===10?{pad:i}:undefined)
  }
  if(sendPress&&!p.buttons[5].pressed)sendRelease()
  return [0,0]
 }
 if(sendPress&&!p.buttons[5].pressed&&sendPress.pad)sendRelease()
 if(viewPending){viewPending=false;if(bindings[8])act(bindings[8].key);return [0,0]}
 if(hero?.mount&&(controller.held.has(']')||controller.held.has('[')))ord.look(hero,0,(controller.held.has(']')?-1:1)*dt*210)
 // Handle LT before the look axes and fire buttons, including when the
 // captain aims, ranges and shoots in a single frame.
 const aimPress=pressed.indexOf(6)
 if(aimPress>=0&&!hero&&bindings[6]?.key==='guard'){
  pressed.splice(aimPress,1)
  padHeld.set(6,'guard')
  act('guard')
  bindings=commands(context()).map
 }
 const ranging=c.battery&&controller.held.has('guard')
 if(ranging)battery.stick(axis(3),dt)
 look(axis(2)*dt*450,ranging?0:axis(3)*dt*360,true)
 for(const i of pressed)if(bindings[i]){
  if(bindings[i].held)padHeld.set(i,bindings[i].key)
  const aiming=!!c.battery
  act(bindings[i].key,bindings[i].key==='c'?{pad:i}:undefined)
  if(panel||wheelOpen())break
  if(aiming!==!!c.battery)bindings=commands(context()).map
 }
 return [axis(0),-axis(1)]
}
function tick(dt,x,z){
 let f=ship()
 for(let i=swimmers.length-1;i>=0;i--){
  const u=swimmers[i]
  if(!u.host.view||!g.ships.includes(u.host)||dist(f,u.host)>280){swimmers.splice(i,1);continue}
  const result=swim(u,g.ships.filter(s=>s.faction===u.host.faction),dt,g.t)
  if(result==='aboard')u.host.crew=Math.min(classes[u.host.kind].crew,u.host.crew+1)
  if(result)swimmers.splice(i,1)
 }
 if(party){
  if(!party.raising&&!g.launchRaid&&!party.cutOff)enlist(g,party)
  if(defence&&g.t>=g.winched)releaseParty(party)
  advanceParty(party,dt)
 }
 // Board waits for a landing. Send starts combat with the captain on the home deck.
 const piloting=!!hero?.launch
 if(piloting)pilot(dt,x,z)
 g.scoutingScope=!!(hero?.aiming&&hero.weapon?.scope)
 g.sightRange=g.scoutingScope?hero.weapon.range+20:0
 const observer=hero?.launch||hero?.swimming||hero?.host
 g.observer=observer?{x:observer.x,z:observer.z}:null
 muskets.prepare(hero,fight)
 if(hero){
  if(hero.mount){
   const pitch=z+Number(keys.has(']'))-Number(keys.has('['))
   if(x||pitch)ord.look(hero,x*dt*620,-clamp(pitch,-1,1)*dt*215)
  }
  if(!piloting)walk(dt,hero.mount?0:x,hero.mount?0:z)
  stanceStep(hero,dt,hero?.sprinting)
  if(hero&&!fight&&!hero.launch)captainTick(hero,dt,melee)
  fightStep(dt)
  sound.foley?.step(hero,g.t)
 }
 else if(!g.link){
  if(x||z){g.course=null;f.sail=clamp(f.sail+z*dt*.8)}
  if(!g.course)steer(g,f,x,dt)
 }
 ord.update(hero,dt,fight)
 muskets.pose(hero,dt,activeKey('shift'))
 muskets.update(dt)
 return f
}
function afterOcean(f){
 checkTravel(g,note)
 bountyTick(g,note)
 // Keep a swimmer visible when the wreck they jumped from is culled.
 // Swim coordinates stay in world space until they catch a ladder.
 if(hero?.swimming&&!g.ships.includes(hero.host))hero.host=ship()
 if(g.link&&!g.launchRaid&&!g.cutOff){
  const b=linked(),thrower=g.incoming?b:f,anchor=g.incoming?f:b
  // Previously destroyed grapnels on the receiving ship cannot snap a
  // fresh line. A new break at either rail does sever the current tow.
  const broken=anchor?.parts?.ropes>=1
  if(thrower?.parts?.ropes>=1||broken&&!anchorDamaged||g.t>=g.cutAt){
   delete g.cutAt
   breakGrapple()
  }
  anchorDamaged=broken
 }
 if(hero?.host.sinking&&!hero.swimming&&!hero.launch){
  const h=hero
  helm();hero=h;h.mount=null
  splash(h,Math.sign(h.x)||1)
  if(f.sinking)g.swimmerUntil=g.t+Math.min(28,h.swimming.air)
  note(canEscape(f)?'Abandon ship! H to board a lifeboat':'Abandon ship! Swim to a friendly rope ladder')
 }
 if(hero&&!fight&&hero.hp<=0){helm();note('Wounded · The first mate has the helm')}
 const canDefend=!hero||hero.host===f&&!hero.swimming&&!hero.climb&&!hero.mount&&
  !hero.onSteps&&!hero.stair&&!hero.air&&!hero.launch&&!hero.ashore
 if(g.invasion&&canDefend&&!g.link&&!fight&&!f.sinking&&g.dock==null){
  let b=g.ships.find(v=>v.id===g.invasion&&active(v))
  if(b&&clearAdvantage(g,b,f)&&dist(f,b)<=hookRange(b)){
   g.link=b.id;g.side=local(f,b).x<0?-1:1;g.course=null;g.winched=g.t+haulTime(b)+.35
   g.grappleAt=g.t;g.incoming=true;anchorDamaged=f.parts?.ropes>=1;sound.play('grapple')
   if(!hero)stepAboard(f)
   hero.route=null
   defence=true
   party=muster(f,b,g.side,true);fight=party;fight.hero=hero
   hero.foe=false;hero.stun=0
   note('Incoming boarders · Defend the rail')
  }
 }
 g.invasion=null
 // Losing a distant attacking ship cannot erase the raiders left on our deck.
 if(f!==ship()&&hero?.host!==ship()||g.link&&!(defence&&fight?.cutOff)&&(!linked()||!active(linked()))){
  helm()
  if(panel&&harbors.includes(panel))show('')
 }
 if(!helmFrame&&!g.quickBattle&&g.t-auto>35&&!fight&&!g.link){auto=g.t;saveNow(false)}
}
let hosting=false,peer=null,x=0,z=0,prior,modal=false,paused=false
const lost=document.createElement('div')
lost.className='pad-lost';lost.hidden=true
if(helmFrame){
 lost.textContent='Reconnect pad '+(Number(helmFrame.dataset.device)+1)
 document.body.append(lost)
}
const setup=seating((devices,flags,axis)=>{
 hosting=true
 w.dispose()
 splitScreen(devices,flags,axis)
})
function welcome(){
 put('#welcome',(save?btn(badge('helm')+'Continue voyage','start:continue')+btn(badge('sails')+'New voyage','new'):btn(badge('sails')+'New voyage','start:fresh'))+btn(badge('swords')+'Quick battle','practice:open')+btn(badge('flags')+'Split screen · 2 players','setup:open'))
}
function titlePad(){
 const p=readPad(),pressed=controller.read(p,[])
 if(!p)return
 const buttons=Array.from(document.querySelectorAll('#welcome button:enabled,#title a')).filter(b=>b.offsetWidth)
 const selected=Math.max(0,buttons.indexOf(document.activeElement))
 const index=pressed[0]
 if(index===0||index===9){
  setMode(prompts(p.id))
  buttons[selected]?.click()
  if(!hosting&&c.title)$('#welcome button')?.focus()
 }else if(index===1){
  if(setup.open)setup.change('cancel')
  $('#welcome')._html=null;welcome()
 }else{
  const stick=performance.now()-lastMenuMove>230?(p.axes[1]>.6?1:p.axes[1]<-.6?-1:0):0
  const step=[13,15,5].includes(index)?1:[12,14,4].includes(index)?-1:stick
  if(step){lastMenuMove=performance.now();buttons[(selected+step+buttons.length)%buttons.length]?.focus()}
 }
}
function input(dt){
 w.activate()
 if(document.pointerLockElement&&!canLook())releaseCursor()
 modal=lockerOpen()||wheelOpen()
 if(modal){
  controller.read(readPad(),[]);x=z=0;viewPending=false
 }else [x,z]=pad(dt)
 paused=!!panel&&!chart?.live||modal||lockerOpen()||wheelOpen()||siege.open
 if(chart){x=z=0;return}
 if(paused||!lost.hidden){x=z=0;return}
 x=clamp(x+Number(keys.has('d'))-Number(keys.has('a')),-1,1)
 z=clamp(z+Number(keys.has('w'))-Number(keys.has('s')),-1,1)
 if(c.battery){
  if(hero)battery.close()
  else battery.tick(dt,activeKey,activeKey('shift'))
 }
 if((g.fast||g.course?.departing)&&(hero||x||z||c.battery)){
  g.fast=false
  if(g.course){delete g.course.departing;delete g.course.nextCheck;delete g.course.resuming}
 }
}
function before(dt){
 w.activate()
 prior=tick(dt,x,z)
 g.launchBoat=hero?.shoreStep||hero?.boardClimb?null:hero?.launch
}
function ocean(dt){
 w.activate()
 simulate(g,g.link&&!fight&&!helmFrame?dt*.85:dt,note,sound,g.launchBoat)
}
function after(){afterOcean(prior)}
function paint(dt,now){
 w.activate()
 if(adaptive&&pixels.sample(now,!chart&&!paused&&!document.hidden))w.rescale(pixels.scale)
 if(!chart&&(!paused||helmFrame&&panel!=='Tavern')){
   let actors=[...(hero?[hero]:[]),...(party?party.members.filter(u=>u.hp>0):fight?fight.units.filter(u=>u.hp>0):locals)]
   for(const p of g.ports)if(p.battle&&p.battle!==fight&&dist(p,hero?.launch||hero?.host||ship())<p.r+420){
    actors.push(...p.battle.units.filter(u=>u.hp>0))
   }
   actors.push(...swimmers,...raidActors(g,hero?.launch||hero?.host||ship()))
   const other=peer?.captain()
   if(other&&!other.launch&&!other.swimming&&dist(other.host,hero?.host||ship())<250){
    // A separate key keeps the remote captain animated without letting
    // it take over this camera or acquire first-person equipment.
    Object.assign(remote,other,{hero:false})
    actors.push(remote)
   }
   w.draw(dt,c,actors,linked())
   if(c.battery)battery.render(names)
   if(now-lastUI>115){herald.update(hero,fight);refresh();lastUI=now}
   flash=Math.max(0,flash-dt*1.6);$('#injury').style.opacity=g.view?.flash===false?flash*.24:flash
  }
  sound.update(g.t,score(),g.weather,hero?.launch?.speed??ship().speed)
  if(panel==='Tavern')w.tavern(now*.001)
  if(panel==='Voyage'){
   const status=$('#music-status')
   const text=!music?'Music is muted':!audition?'Sailing and battle themes':
    sound.c?.state!=='running'||sound.score==='blocked'?'Tap or press a key to enable sound':
    sound.score==='theme'?'Playing piratetheme.mp3':
    sound.score==='error'?'Could not load piratetheme.mp3 · Tap to retry':'Loading battle music…'
   if(status&&status.textContent!==text)status.textContent=text
  }

}
function frame(now){
 if(hosting)return
 const dt=Math.max(0,Math.min(.115,(now-lastTime)*.001));lastTime=now
 if(c.title){
  titlePad()
  if(hosting)return
  if(c.title){g.t+=dt;c.yaw=-.84+.145*Math.sin(g.t*.095);w.draw(dt,c,[])}
 }else{
  input(dt)
  const count=Math.ceil(dt/.034)
  if(!paused)for(let i=0;i<count;i++){before(dt/count);ocean(dt/count);after()}
  paint(dt,now)
 }
 requestAnimationFrame(frame)
}
setMode(null)
new ResizeObserver(entries=>{
 if(hosting)return
 const height=entries[0].target.offsetHeight
 $('#hud').style.setProperty('--rail',height+'px')
}).observe($('#controls'))
const remote={}
if(helmFrame){
 launch(false)
 g.note=note
 parent.joinHelm(helmFrame,{g,input,before,ocean,after,paint,captain:()=>hero,
  burst(kind,p,d,k){if(dist(listenerAt(),p)<=620)w.burst(kind,p,d,k)},ready(other){
  peer=other
  if(g.seat===1){music=0;sound.volume(0,effects)}
  setResolution(.8)
  controller.read(readPad(),[])
  refresh();note('Player '+(g.seat+1)+' · '+houses[g.league])
 }})
}else{
 // Demo positions are discarded by launch() for both fresh and saved games.
 const harbor=g.ports[0]
 Object.assign(ship(),{sail:1,speed:7,x:harbor.x-125,z:harbor.z+harbor.r+39})
 Object.assign(g.ships[1],{x:ship().x+118,z:ship().z-15,speed:6,sail:.8})
 Object.assign(c,{pitch:.162,zoom:1.19})
 g.t=8
 w.draw(.01,c,[])
 welcome();requestAnimationFrame(frame)
}

import {farmView,farmVillages,trainingFactor,MANPOWER_RESERVE,KEEP_YIELD,CITY_YIELD} from './farms.js';
import {manpowerCost} from './recruitment.js';
import {FLAG_PERKS} from './flag-economy.js';
import {createFieldWheel,structureQuote,farmAt} from './field-wheel.js';
import {installBannerCommands} from './banner-command.js';
import {bindWorldSettings,battlefieldPixelRatio} from './living-world.js';

import {siegePanel} from './siege-panel.js';
import {Game,HOUSES,UNIT_DEFS,BUILD_DEFS,HOUSE_CONTENT,houseRoster,houseBuildings} from './core.js';
import {unitPresentationMix} from './local-presentation.js';
import {Renderer,worldToScreen,screenToWorld} from './render.js';
import {BattleAudio} from './battle-audio.js';
import {readSoundSettings,wireSoundSettings} from './sound-settings.js';
import {loadMaterials} from './materials.js';
import {drawLandscape} from './landscape-preview.js';
import {LAND_MAPS,isPassableTile,tileTravelCost,forestDepth} from './lands.js';
import {regimentForHouse,regimentRequiredBuilding,trebuchetOrderLocked} from './regiments.js';
import {createBattleHud} from './hud.js';
import {createFortPanel} from './fortification-ui.js';
import {MAX_RANKS} from './company-geometry.js';
import {formationCenter,sortFormationTroops,FORMATION_PRESETS,marchSpacing,fitQuickFormation,formationPreview,formationRole,placeFormation,formationStatus,drawFormationGround} from './formation-placement.js';
import {HERO_PROFILES,heroProfile} from './heroes.js';
import {setupMultiplayer} from './multiplayer/menu.js';
import {lastArtworkFailure,queueArtwork} from './asset-loader.js';
import {levyKit,tintLevyPixels} from './levy-art.js';
import {folkKit} from './folk-art.js';
import {regimentPortraits} from './regiment-portraits.js';
import {HOST_CONNECTION_MESSAGE} from './multiplayer/lobby-ui.js';
import {createTroopSelectionFilter,troopFilterShortcut} from './troop-selection.js';
import {installArmyCatalog,armyCatalog} from './army-catalog.js';

const $=id=>document.getElementById(id),canvas=$('battleCanvas'),field=$('battlefield');
bindWorldSettings(document);
const hudMarkup=new WeakMap();
function setHudHTML(element,markup){if(hudMarkup.get(element)!==markup){element.innerHTML=markup;hudMarkup.set(element,markup);}}
function setHudText(element,value){if(element.textContent!==value)element.textContent=value;}
const renderer=new Renderer(canvas),view={x:0,y:0,zoom:1,w:800,h:600,dpr:Math.min(window.devicePixelRatio||1,2)};
const ui={selected:new Set(),selectedBuildings:new Set(),rallyMode:false,teamOrderMode:null,advanceMode:false,advancePreview:null,facingMode:false,facingPreview:null,hover:null,drag:null,buildMode:null,standardMode:null,standardPreview:null,formStandard:null,orderMarker:null,showGrid:true,quality:'auto',formation:'line',formationOptions:{ranks:2,width:null,lockFacing:false},formMode:false,formPreview:null,faceInPlace:false};
let game=new Game({enemies:3,scale:'epic',seed:628410}),started=false,menuOpen=true,chosenHouse=0,orderMode='attack',speed=1;
let toastUntil=0,lastEvent=0,lastHud=0,lastMini=0,lastNow=performance.now(),accumulator=0,fps=60,frameMs=16.7,lastResult=null,wasPaused=false;
const keys=new Set(),groups=new Map(),pointers=new Map();let gesture=null,pinch=null,edgeMouse=null,allSelected=false,allBuildingsSelected=false;
let standardTapBlock=null;
const troopFilter=createTroopSelectionFilter();
const updateSiegeOrders=siegePanel(()=>game,()=>selected(),BUILD_DEFS,tone,toast);
const isLivingSelectedUnit=id=>{const u=game.byId.get(id);return !!(u&&u.team===(game.playerTeam??0)&&u.hp>0&&UNIT_DEFS[u.type]);};
let online=null,artworkReady=false,regimentAtlas=null;
const audioMix=readSoundSettings();
let audio=null,sound=!audioMix.muted,lastSfx=0,lastBattle=0,tab='army';
const icons={infantry:'shield',archer:'bow',cavalry:'horse',siege:'siege',barracks:'shield',range:'bow',stables:'horse',tower:'castle',workshop:'siege',weapons:'swords',armor:'shield',economy:'coin'};
const HOUSE_ART_SOURCES={troops:Object.fromEntries(HOUSES.map(h=>[h.sigil,`assets/houses/${h.sigil}-troops.png`])),castles:'assets/house-castles.png',production:'assets/house-production.png'};
const REGIMENT_ART_SOURCES={wolf:'assets/regiments/wolf-shield-bearer.png',lion:'assets/regiments/lion-shield-bearer.png',dragon:'assets/regiments/dragon-shield-bearer.png',rose:'assets/regiments/rose-shield-bearer.png',bear:'assets/regiments/bear-lance-champion.png',sun:'assets/regiments/sun-lance-champion.png',falcon:'assets/regiments/falcon-lance-champion.png'};
const REINFORCEMENT_ART_SOURCES={"stormbreaker": "assets/reinforcements/stormbreaker.png", "saltwind_axethrower": "assets/reinforcements/saltwind_axethrower.png", "tollhouse_crossbow": "assets/reinforcements/tollhouse_crossbow.png", "crannog_spearhand": "assets/reinforcements/crannog_spearhand.png", "hornhill_halberdier": "assets/reinforcements/hornhill_halberdier.png", "sun_horse_archer": "assets/reinforcements/sun_horse_archer.png", "buildings": "assets/reinforcements/buildings.png"};
const CONQUEST_ART_SOURCES={castles:'assets/conquest/castles.png',trebuchet:'assets/conquest/trebuchet.png',giant:'assets/conquest/giant.png',sharpshooter:'assets/conquest/sharpshooter.png',buildings:'assets/conquest/buildings.png'};
const PAINTED_TROOP_SOURCES=null;
const HERO_ART_SOURCES=Object.fromEntries(Object.values(HERO_PROFILES).map(p=>[p.sigil,p.artwork]));
const MENU_TAB_KEYS={u:'army',b:'build',c:'council',o:'orders',m:'map'};
const BUILD_HOTKEYS={b:'[data-build="barracks"]',a:'[data-build="range"]',s:'[data-build="stables"]',t:'[data-build="tower"]',w:'[data-build="workshop"]',h:'[data-special-build]',j:'[data-regiment-build]',k:'[data-horse-build]'};
const TYPE_HOTKEYS={i:'infantry',s:'spears',a:'archer',c:'cavalry',g:'siege',h:'hero',b:'shield_bearer',l:'lance_champion'};
const MENU_ACTIONS={
 army:['[data-recruit="infantry"]','[data-recruit="archer"]','[data-recruit="cavalry"]','[data-recruit="siege"]','[data-special-recruit]','[data-regiment-recruit]'],
 build:['[data-build="barracks"]','[data-build="range"]','[data-build="stables"]','[data-build="tower"]','[data-build="workshop"]','[data-special-build]','[data-regiment-build]'],
 council:['#housePowerButton','[data-upgrade="weapons"]','[data-upgrade="armor"]','[data-upgrade="economy"]','#compareHousesCouncilButton','#townHallUpgradeButton']
};
let assigningGroup=false;
const battleHud=createBattleHud({onOpen:()=>{
 if(battleHud.building){
  keys.clear();pointers.clear();gesture=pinch=edgeMouse=ui.drag=ui.hover=null;miniDragging=false;
 }
 updateHud();
},navigate:name=>{assigningGroup=false;$('assignGroupButton').setAttribute('aria-pressed','false');if(MENU_ACTIONS[name])showTab(name);else{cancelBuild();battleHud.open(name);if(name==='map')renderer.drawMinimap(game,$('minimap'),view);}},onClose:()=>{assigningGroup=false;$('assignGroupButton').setAttribute('aria-pressed','false');}});
const icon=name=>`<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
const houseEmblem=index=>`<span class="sigil house-sigil-art" aria-hidden="true" style="background-position:${index%4*100/3}% ${Math.floor(index/4)*100/3}%"></span>`;
const short=name=>name.replace('House ','');
const num=n=>Math.floor(n||0).toLocaleString('en-US');
const compactFormat=new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1});
function compactGold(value){return value<1000?num(value):compactFormat.format(value);}
function bonusText(value){
 const format=bonusText.format??=new Intl.NumberFormat('en-US',{maximumFractionDigits:1});
 return '+'+format.format(value*100)+'%';
}
function upgradeSummary(kind,details){const label={weapons:'Damage',armor:'Health',economy:'Income'}[kind];return details.level>=details.max?`${label} ${bonusText(details.currentBonus)} · maximum reached`:`${label} ${bonusText(details.currentBonus)} → ${bonusText(details.nextBonus)}`;}
function upgradeTooltip(kind,details){const label={weapons:'Army damage',armor:'Army health',economy:'Income'}[kind],current=`Level ${details.level} / ${details.max}. ${label}: ${bonusText(details.currentBonus)}.`;return details.level>=details.max?current+' Maximum level reached.':`${current} Next level: ${bonusText(details.nextBonus)} (${bonusText(details.nextBonus-details.currentBonus)} more). Cost: ${num(details.cost)} gold. ${kind==='economy'?'Treasury gains diminish at higher levels.':'Each level adds 2% of the base stat.'} Prices rise more steeply with each level.`;}
function specialistTooltip(type){const d=UNIT_DEFS[type];return d.impact?`${d.label} · ${d.impactName||'Specialist effect'}: ${d.impact}`:d.role;}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const iso=p=>({x:(p.x-p.y)*28,y:(p.x+p.y)*14});
const percent=s=>Math.round(s.tiles/game.playable*100);
const selected=()=>ui.selected.size?game.units.filter(u=>u.team===(game.playerTeam??0)&&u.hp>0&&ui.selected.has(u.id)):[];
const selectedBuildings=()=>ui.selectedBuildings.size?game.buildings.filter(b=>b.team===(game.playerTeam??0)&&b.hp>0&&ui.selectedBuildings.has(b.id)):[];
const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const houseData=team=>HOUSES[game.teams[team]?.house??0]||HOUSES[0];
const houseAdvantages=h=>Array.isArray(h.advantages)&&h.advantages.length?h.advantages:[h.trait||'Command your house to victory.'];
const houseWeaknesses=h=>Array.isArray(h.weaknesses)?h.weaknesses:[];
const powerData=h=>h.power||{name:'House power',description:'Your house has a unique battlefield power.',cooldown:45,cost:0};

const fortPanel=createFortPanel({field,gameOf:()=>game,
 paintFort:(canvas,type,team)=>renderer.drawFortPortrait(canvas,type,team),
 ready:()=>started&&!menuOpen&&game.winner===null&&!battleHud.isOpen&&!ui.formMode&&!ui.buildMode&&!ui.standardMode&&!ui.rallyMode&&!ui.teamOrderMode&&!ui.advanceMode&&!ui.facingMode,
 reset:()=>{cancelBuild();battleHud.close();},toast,redraw:updateHud,view,project:worldToScreen,selected,buildingAt});
const fieldWheel=createFieldWheel({shell:$('gameShell'),canvas,pickShape,structureOrder,economyOrder});
$('directionCue').querySelector('[aria-label]').onclick=()=>{cancelBuild();updateHud();};
function openBuildingWheel(b,mode){
 fortPanel.fold();
 const p=worldToScreen(b.x,b.y,view);
 fieldWheel.show({x:p.x,y:p.y-25*view.zoom},b.id,mode);
}
function openReserveWheel(){
 if(!started||menuOpen||game.winner!==null)return;
 cancelBuild();battleHud.close();
 fieldWheel.show({x:view.w/2,y:view.h*.48},null,'reserve');
 updateHud();
}
function pickSettlement(p,touch,labelsOnly=false){
 return farmAt(game,p,view,worldToScreen,{labelsOnly,precise:touch&&!!ui.selected.size,
  includeOthers:!ui.selected.size,low:renderer.lowDetail});
}
function openFarmWheel(f,p){
 if(!f||game.winner!==null)return;
 const team=game.playerTeam??0;
 if(f.ownerTeam!==team){
  const known=farmView(game,f,team);
  if(known.unseen)return toast('Scout this settlement to see who governs it.');
  const castle=(game.config?.fogOfWar?game.knownCastleSites(team):game.castles).find(c=>c.id===known.castleId);
  const name=castle?.name||'the governing castle';
  return toast(known.ownerTeam==null?'Restore '+name+' to manage this settlement.':
   known.ownerAlliance===game.teams[team].alliance?'Only the allied owner can upgrade this settlement.':'Capture '+name+' to manage this settlement.');
 }
 clearBuildingSelection();fortPanel.fold();
 fieldWheel.show(p,f.id,'farm');
 tone(430);updateHud();
}
function economyOrder(id,mode,choice,value){
 const team=game.playerTeam??0;
 if(!started||menuOpen||game.winner!==null)return;
 if((mode==='producer'||mode==='recruitment')&&(ui.selectedBuildings.size!==1||!ui.selectedBuildings.has(id)))return;
 // A capture, raid or purchase can invalidate a quote before pointer-up.
 const current=structureQuote(game,id,team,mode);
 if(!current?.[choice]?.available)return updateHud();
 let result;
 if(choice==='district'){
  const keepId=mode==='farm'?game.castles.find(c=>c.id===game.farms[id].castleId)?.buildingId:game.byId.get(id).recruitKeep;
  const keep=game.byId.get(keepId);
  if(!keep||keep.team!==team||keep.hp<=0)return;
  troopFilter.reset();ui.selected.clear();allSelected=false;clearBuildingSelection();ui.selectedBuildings.add(keep.id);
  focusPoint(keep.x,keep.y,Math.max(view.zoom,.95));
  openBuildingWheel(keep,mode==='farm'?'castle':'recruitment');
  return updateHud();
 }
 if(mode==='reserve')result=game.setReserve(choice==='custom'?value:Number(choice),team);
 else if(mode==='farm')result=game.upgradeFarm(id,choice,team);
 else{
  if(choice==='back'){openBuildingWheel(game.byId.get(id),'castle');return updateHud();}
  if(choice==='hire')return showTab('army');
  if(choice==='reserve')return openReserveWheel();
  if(choice==='rally')return beginRally();
  result=game.setRecruitment(id,choice,team);
 }
 if(result.message)toast(result.message,!result.ok);
 if(result.ok)tone(470);
 updateHud();
}
function structureOrder(id,choice){
 const team=game.playerTeam??0;
 if(!started||menuOpen||game.winner!==null||ui.selectedBuildings.size!==1||!ui.selectedBuildings.has(id))return;
 const details=structureQuote(game,id,team),b=game.byId.get(id);
 if(!details)return;
 if(Object.hasOwn(details,choice)&&!details[choice]?.available)return updateHud();
 let result;
 if(b.type==='tower'){
  if(choice==='details')return battleHud.open('orders');
  if(choice!=='upgrade')return;
  result=game.upgradeTower(id,team);
 }else if(b.fort){
  if(choice==='works'||choice==='defense')return fortPanel.open(choice==='works'?'build':'defense');
  const action=choice==='gate'?(b.open?'close':'open'):choice;
  if(!['upgrade','repair','open','close'].includes(action))return;
  result=game.fortify({keepId:b.fort,sectionId:b.id,action},team);
 }else{
  if(choice==='works')return fortPanel.open('build');
  if(choice==='rally')return beginRally();
  if(choice==='recruit'){openBuildingWheel(b,'recruitment');return updateHud();}
  if(choice==='hall')result=game.upgradeTownHall(team);
  else{
   const action={city:'developCity',defenses:'developDefenses',repair:'restoreCastle'}[choice];
   if(!action)return;
   result=game.fortify({keepId:id,action},team);
  }
 }
 if(result.message)toast(result.message,!result.ok);
 if(result.ok)tone(470);
 updateHud();
}
function resize(){const r=field.getBoundingClientRect();view.w=r.width;view.h=r.height;renderer.resize(view.w,view.h,view.dpr);}
new ResizeObserver(resize).observe(field);resize();
function minZoom(){return Math.max(.008,Math.min(.08,(view.w-36)/((game.W+game.H)*28+80),(view.h-100)/((game.W+game.H)*14+110)));}
function setCamera(x,y,zoom=view.zoom){view.x=x;view.y=y;view.zoom=clamp(zoom,minZoom(),2.6);boundCamera();}
function boundCamera(){view.x=clamp(view.x,-game.H*28,game.W*28);view.y=clamp(view.y,-80,(game.W+game.H)*14+80);}
function fitMap(){view.zoom=clamp(Math.min((view.w-60)/((game.W+game.H)*28+80),(view.h-180)/((game.W+game.H)*14+110)),minZoom(),1.2);view.x=(game.W-game.H)*14;view.y=(game.W+game.H)*7+25;}
function focusPoint(x,y,zoom=view.zoom){const p=iso({x,y});setCamera(p.x,p.y,zoom);}
function home(){const p=game.teams[game.playerTeam??0].home;focusPoint(p.x,p.y,1.3);}
function zoomAt(factor,sx=view.w/2,sy=view.h/2){const p=screenToWorld(sx,sy,view);view.zoom=clamp(view.zoom*factor,minZoom(),2.6);const q=iso(p);view.x=q.x-(sx-view.w/2)/view.zoom;view.y=q.y-(sy-view.h/2)/view.zoom;boundCamera();}
function toast(message,bad=false){$('toast').textContent=message;$('toast').style.borderColor=bad?'#b66c55':'#8d7c52';$('toast').classList.add('visible');toastUntil=performance.now()+3400;}
let soundscape=null;
function initAudio(){
 if(!sound)return;
 if(!audio)try{
  audio=new(window.AudioContext||window.webkitAudioContext)();
  soundscape=new BattleAudio(audio,audioMix);
 }catch{}
 if(audio?.state==='suspended'||audio?.state==='interrupted')audio.resume().catch(()=>{});
}
function tone(freq=240,kind='click',gain=.025){if(sound)soundscape?.play(kind,0,1,freq,gain);}

const campaignArmy=installArmyCatalog({paintTroop:paintTroopPortrait,paintHero:(canvas,sigil)=>renderer.drawHeroPortrait(canvas,sigil),escapeHTML});
function chooseHouse(index){
 chosenHouse=index;
 const h=HOUSES[index],power=powerData(h);
 $('houseChoices').querySelectorAll('.house-choice').forEach((button,i)=>{
  button.classList.toggle('active',i===index);
  button.setAttribute('aria-pressed',String(i===index));
  button.tabIndex=i===index?0:-1;
 });
 $('chosenTrait').textContent=`“${h.motto}.”`;
 $('menuOverlay').style.setProperty('--banner-color',h.color);
 $('chosenHouseName').textContent=h.name;$('menuSelectedHouse').textContent=h.name;$('chosenHouseEmblem').style.backgroundPosition=`${index%4*100/3}% ${Math.floor(index/4)*100/3}%`;$('chosenHouseEmblem').setAttribute('aria-label',h.name+' heraldry');
 $('chosenPlaystyle').textContent=h.playstyle||h.trait;$('menuHouseStyle').textContent=$('chosenPlaystyle').textContent;$('chosenAdvantages').innerHTML=houseAdvantages(h).map(text=>`<li>${escapeHTML(text)}</li>`).join('');
 $('chosenWeaknesses').innerHTML=houseWeaknesses(h).map(text=>`<li>${escapeHTML(text)}</li>`).join('');
 $('chosenPower').innerHTML=`<b>${escapeHTML(power.name)}</b><span>${escapeHTML(power.description)}</span><small>${power.cost?`${power.cost} gold · `:''}${power.cooldown}s cooldown · Activate with E</small>`;
 $('compareHousesButton').textContent='Compare houses';$('compareHousesCouncilButton').textContent=`Compare all ${HOUSES.length} houses →`;$('houseCountPromise').textContent=`${index+1} / ${HOUSES.length}`;
 campaignArmy.select(h);labelMenuHotkeys();paintHousePreview();
}
$('previousBanner').onclick=()=>chooseHouse((chosenHouse+HOUSES.length-1)%HOUSES.length);
$('nextBanner').onclick=()=>chooseHouse((chosenHouse+1)%HOUSES.length);
$('backToBanners').onclick=()=>{
 $('menuSetupContent').scrollTop=0;
 $('menuOverlay').firstElementChild.scrollTop=0;
 $('menuHouseTab').focus({preventScroll:true});
};
function chooseMenuTab(tab,focus=false){
 const selected=tab==='campaign'?'campaign':'house';$('menuOverlay').dataset.menuTab=selected;$('menuSetupContent').scrollTop=0;
 for(const [name,id]of [['house','menuHouseTab'],['campaign','menuCampaignTab']]){const button=$(id),active=name===selected;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;if(active&&focus)button.focus();}
}
for(const [name,id]of [['house','menuHouseTab'],['campaign','menuCampaignTab']]){
 $(id).addEventListener('click',()=>chooseMenuTab(name));
 $(id).addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();chooseMenuTab(e.key==='Home'?'house':e.key==='End'?'campaign':name==='house'?'campaign':'house',true);});
}
chooseMenuTab('house');
$('houseChoices').innerHTML=HOUSES.map((h,i)=>`<button class="house-choice${i===0?' active':''}" data-house="${i}" title="${h.motto}" style="--color:${h.color}">${houseEmblem(i)}${short(h.name)}</button>`).join('');
$('houseChoices').addEventListener('click',e=>{const b=e.target.closest('[data-house]');if(b)chooseHouse(+b.dataset.house);});chooseHouse(0);
$('houseChoices').addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return;
 const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4,Home:-chosenHouse,End:HOUSES.length-1-chosenHouse}[e.key];
 if(!Number.isInteger(delta))return;
 e.preventDefault();e.stopPropagation();
 chooseHouse((chosenHouse+delta+HOUSES.length)%HOUSES.length);
 $('houseChoices').querySelector('.active')?.focus();
});
const roleLabels={invader:'Opportunistic invader',counterweight:'Counterweight',expansionist:'Expansionist',raider:'Raider',siege:'Siege commander',defender:'Defender & counterattacker',objective:'Objective commander',rebuild:'Rebuilding'};
const difficultyDescriptions={
 relaxed:'Easy · Later attacks and smaller scouting parties give you time to prepare.',
 standard:'Normal · Rivals protect their homes, contest flags and raid nearby farms.',
 veteran:'Hard · Scouts revisit exposed districts. Raiders compare approaches and pull back from strong defenders.',
 warlord:'Warlord · Rivals probe defended crossings and coordinate a second front with their main army.',
 conqueror:'Conqueror · Scouts watch for departing guards. Fast raiders use cover, strike exposed workshops and break off when help arrives. Same gold, supply and fog rules.'
};
function updateDifficultyDescription(){$('difficultyDescription').textContent=difficultyDescriptions[$('difficultySelect').value]||difficultyDescriptions.standard;}
$('difficultySelect').addEventListener('change',updateDifficultyDescription);updateDifficultyDescription();
const modeDescriptions={conquest:'Conquest · Destroy every enemy castle. Ruins become new strongholds.',bannerfall:'Bannerfall · Reach 5 flag captures, or defeat every enemy castle. Flags grant Royal Guard.',dominion:'Dominion · Unite 65% of the realm after 90 seconds, or eliminate every enemy castle.','defend-king':'Defend the King · Four independent armies, one king each. Lose your king and your army falls. Capture central flags for 12 reinforcements beside your king; a new wave arrives every 45 seconds.','crown-control':'Crown Control · Hold the central crown for 120 cumulative uncontested seconds to win. Contested or empty ground pauses the clock.','blitz-flags':'Blitz Flags · First to 3 flag captures wins. Secure each flag in 10 seconds; captured flags reopen after 12 seconds.'};
function updateModeDescription(){
 const value=$('modeSelect').value,team=value.startsWith('team-'),base=value.replace('team-',''),select=$('enemySelect'),fixed=value==='defend-king';
 const wasFixed=select.dataset.fixedArmies==='true',prior=wasFixed?select.dataset.previousCount||'3':select.value;
 if(fixed&&!wasFixed)select.dataset.previousCount=prior;
 const options=fixed?[[3,'4 armies · 1 king each']]:team?[[3,'2 teams · 2 vs 2'],[5,'3 teams · 2 per team'],[7,'4 teams · 2 per team'],[11,'6 teams · 2 per team'],[15,'8 teams · 2 per team']]:[[1,'1 · Duel'],[3,'3 · War of four houses'],[5,'5 · Grand campaign'],[7,'7 · Eight-house war'],[11,'11 · Great host'],[15,'15 · Sixteen-house total war']];
 select.innerHTML=options.map(([v,label])=>'<option value="'+v+'">'+label+'</option>').join('');select.value=options.some(([v])=>String(v)===prior)&&!fixed?prior:'3';select.disabled=fixed;select.dataset.fixedArmies=String(fixed);
 $('factionCountLabel').textContent=fixed?'Battle setup · fixed':team?'Alliance setup':'Rival houses';
 $('modeDescription').textContent=(modeDescriptions[base]||modeDescriptions.conquest)+(fixed?' Kings have one life; castles do not determine survival.':team?' You lead one house with an allied bot. Keep at least one castle standing.':' Every house fights for itself. Keep at least one castle standing.');
}

$('modeSelect').addEventListener('change',updateModeDescription);updateModeDescription();
const landscapePreviewCache=new Map();
function updateLandscapeDescription(){
 const map=LAND_MAPS.find(m=>m.id===$('landscapeSelect').value)||LAND_MAPS[0];$('landscapeDescription').textContent=map.description;
 const preview=$('landscapePreview'),c=preview.getContext('2d'),key=map.id+':'+preview.width+'x'+preview.height,cached=landscapePreviewCache.get(key);$('landscapePreviewName').textContent=map.label;
 if(cached){c.putImageData(cached,0,0);return;}
 const sample=new Game({landscape:map.id,scale:'standard',enemies:3,seed:628410});
 drawLandscape(c,sample,preview.width,preview.height);
 landscapePreviewCache.set(key,c.getImageData(0,0,preview.width,preview.height));
}
$('landscapeSelect').innerHTML=LAND_MAPS.map(m=>'<option value="'+escapeHTML(m.id)+'">'+escapeHTML(m.label)+'</option>').join('');$('landscapeSelect').value='crownlands';$('landscapeSelect').addEventListener('change',updateLandscapeDescription);updateLandscapeDescription();
function summarizeCampaign(){
 const label=id=>$(id).selectedOptions[0].textContent.split(' · ')[0];
 $('menuMatch').textContent=[label('modeSelect'),label('landscapeSelect'),label('difficultySelect')].join(' · ');
}
$('menuCampaignPanel').addEventListener('change',summarizeCampaign);
summarizeCampaign();

function terrainDescription(t){
 if(!t)return 'Sea · choose a bridge or ford to cross';
 const label=t.feature==='bridge'?'Bridge':t.feature==='ford'?'Shallow ford':t.feature==='pass'?'Mountain pass':t.feature==='road'?'Road':({water:'Deep water',mountain:'Mountain',forest:'Forest',hill:'Highlands',grass:'Open ground'})[t.terrain]||'Ground';
 if(!isPassableTile(t))return label+(t.terrain==='mountain'?' · blocks movement and direct fire':' · impassable');
 if(t.feature==='bridge')return label+' · narrow crossing · keep approaches clear';
 if(t.feature==='ford')return label+' · slow crossing · exposed troops';
 if(t.feature==='pass')return label+' · the route through impassable peaks';
 if(t.feature==='road')return label+' · faster march · all houses';
 if(t.terrain==='forest'){
   const deep=forestDepth(game,t)===2;
   return (deep?'Dense forest':'Forest')+(game.config?.fogOfWar?(deep?' · 35% sight into cover':' · 60% sight into cover'):'')+' · 25% missile cover · slower march';
 }
 if(t.terrain==='hill')return label+' · archers gain 0.6 range · slower climb';
 const foot=tileTravelCost(t,'infantry'),horse=tileTravelCost(t,'cavalry');return label+(horse>foot+.1?' · cavalry moves slower':' · passable');
}
function knownOwner(t){return !t?-1:game.config?.fogOfWar?game.vision.ownersFor((game.playerTeam??0))[t.y*game.W+t.x]:t.owner;}
function configureArmySelection(sigil){
 const folk=sigil==='bone',dragon=sigil==='dragon';
 $('selectDragon').hidden=!dragon;
 $('selectShieldBearers').hidden=dragon||folk;
 $('patrolButton').hidden=$('mobilePatrol').hidden=folk;
 $('troopTypeButtons').querySelector('[data-select-type="lance_champion"]').hidden=folk;
 if(dragon){TYPE_HOTKEYS.d='dragon';delete TYPE_HOTKEYS.b;}
 else{TYPE_HOTKEYS.b='shield_bearer';delete TYPE_HOTKEYS.d;}
 // Keep command keys and the existing touch targets in sync when changing houses.
 for(const [key,type,label,folkType,folkLabel] of [
  ['a','archer','Archers','freefolk_archer','Archers'],
  ['c','cavalry','Cavalry','freefolk_slinger','Slingers'],
  ['g','siege','Siege','giant','Giants']
 ]){
  const button=$('troopTypeButtons').querySelector('[aria-keyshortcuts="Alt+'+key.toUpperCase()+'"]');
  TYPE_HOTKEYS[key]=button.dataset.selectType=folk?folkType:type;
  button.firstChild.nodeValue=(folk?folkLabel:label)+' ';
  button.title='Select all '+(folk?folkLabel:label).toLowerCase()+' · Alt+'+key.toUpperCase();
 }
 const third=$('troopFilterCavalry'),path=third.querySelector('path');
 path.dataset.mounted??=path.getAttribute('d');
 path.setAttribute('d',folk?'M3 3l7 12 6-10M8 13q2 6 4 0M14 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0':path.dataset.mounted);
 third.title=(folk?'Slingers':'Cavalry')+' · Shift+3';
 third.setAttribute('aria-label','Select '+(folk?'slingers':'cavalry')+' from this group (Shift+3)');
}
function buildDescription(type){
 if(type==='barricade')return 'L · Within 4 tiles of engineers · Shift-click to repeat';
 const d=BUILD_DEFS[type];
 if(!d.unit)return d.role;
 if(d.unit==='dragon')return d.role+' · '+manpowerCost('dragon')+' Manpower';
 const team=game.playerTeam??0,unit=game.productionUnit({type,team}),base=game.trainingRate({type,team,x:-999,y:-999});
 const label=d.batch===1&&unit==='siege'?'Catapult':UNIT_DEFS[unit].label;
 return `${d.batch} ${label} every ${Math.ceil(d.interval/base)}s · ${d.batch*manpowerCost(unit)} manpower`;
}
function buildActionLists(){
 const house=game.houseContent((game.playerTeam??0)),sigil=game.teams[game.playerTeam??0].sigil;
 configureArmySelection(sigil);
 $('recruitList').innerHTML=houseRoster(sigil).map(type=>{const d=type==='engineers'?game.recruitDetails(type,game.playerTeam??0):UNIT_DEFS[type],special=type===house.unit,drawn=special||d.regiment;return `<button class="action-card${drawn?' house-special-card':''}" data-recruit="${type}"${special?' data-special-recruit':''}${d.regiment?(type==='sun_horse_archer'?' data-horse-recruit':' data-regiment-recruit'):''} title="${escapeHTML(specialistTooltip(type))}"><span class="building-art" aria-hidden="true"><canvas data-unit-icon="${type}" width="96" height="96"></canvas></span><span class="action-copy"><span class="action-title"><b>${d.label}<span id="recruitBatch-${type}" class="recruit-batch"> ×${d.batch}</span></b></span><small>${special?`Requires ${BUILD_DEFS[house.building].label}`:d.regiment?`Requires ${BUILD_DEFS[regimentRequiredBuilding(type,sigil)].label}`:d.role}</small></span><span class="cost" id="recruitCost-${type}">${d.automatic?d.supply:d.cost}<small>${d.automatic?'SUPPLY':'GOLD'}</small></span></button>`;}).join('');
 const plans=houseBuildings(sigil);
 if(['beacon','bridge'].includes(sigil))plans.push('barricade');
 $('buildList').innerHTML=plans.map(type=>{const d=BUILD_DEFS[type];return `<button class="action-card building-card${type===house.building||(d.regimentBuilding||d.conquestBuilding||d.frontierBuilding)?' house-special-card':''}" data-build="${type}"${type===house.building?' data-special-build':''}${(d.regimentBuilding||d.conquestBuilding||d.frontierBuilding)?(type==='sunbow_corral'?' data-horse-build':' data-regiment-build'):''} title="${escapeHTML(buildDescription(type))}"><span class="building-art" aria-hidden="true"><canvas data-building-icon="${type}" width="96" height="96"></canvas></span><span class="action-copy"><span class="build-kind">${type==='barricade'?'Engineer':type===house.building||d.regimentBuilding||d.conquestBuilding||d.frontierBuilding?'House specialty':!d.unit?'Defense':'Training'}</span><span class="action-title"><b>${d.label}</b></span><small>${escapeHTML(buildDescription(type))}</small></span><span class="cost">${d.cost}<small>GOLD</small></span></button>`;}).join('');
 $('upgradeList').innerHTML=[['weapons','Tempered steel'],['armor','Reinforced armor'],['economy','Royal treasury']].map(([type,label])=>`<button class="action-card" data-upgrade="${type}">${icon(icons[type])}<span class="action-copy"><span class="action-title"><b>${label}</b></span><small id="upgradeEffect-${type}">${upgradeSummary(type,game.upgradeDetails(type,(game.playerTeam??0)))}</small></span><span class="cost" id="cost-${type}">200<small>0 / 500</small></span></button>`).join('');
 MENU_ACTIONS.army=['[data-recruit="infantry"]','[data-recruit="archer"]','[data-recruit="cavalry"]',sigil==='sun'?'[data-horse-recruit]':'[data-recruit="siege"]','[data-special-recruit]','[data-regiment-recruit]'];
 MENU_ACTIONS.build=['[data-build="barracks"]','[data-build="range"]','[data-build="stables"]','[data-build="tower"]',sigil==='sun'?'[data-horse-build]':'[data-build="workshop"]','[data-special-build]','[data-regiment-build]'];
 BUILD_HOTKEYS.b=sigil==='bone'?'[data-build="spear_camp"]':'[data-build="barracks"]';
 BUILD_HOTKEYS.w=sigil==='sun'?'[data-horse-build]':'[data-build="workshop"]';
 if(sigil==='bone'){
  MENU_ACTIONS.army=houseRoster(sigil).map(type=>'[data-recruit="'+type+'"]');
  MENU_ACTIONS.build=[BUILD_HOTKEYS.b,BUILD_HOTKEYS.a,BUILD_HOTKEYS.t,BUILD_HOTKEYS.h,BUILD_HOTKEYS.j];
 }
 labelMenuHotkeys();
}
function labelMenuHotkeys(){
 for(const [menu,actions]of Object.entries(MENU_ACTIONS))actions.forEach((selector,index)=>{
  const button=document.querySelector(selector);if(!button)return;
  const letter=menu==='build'?Object.keys(BUILD_HOTKEYS).find(key=>BUILD_HOTKEYS[key]===selector):null,shortcut=`Shift+${letter?letter.toUpperCase():index+1}`;button.setAttribute('aria-keyshortcuts',shortcut+(selector==='#housePowerButton'?' E':''));
  if(button.dataset.shortcutTitle===undefined)button.dataset.shortcutTitle=button.title;
  button.title=[button.dataset.shortcutTitle,shortcut].filter(Boolean).join(' · ');
  if(!button.querySelector('.menu-hotkey')){const badge=document.createElement('kbd');badge.className='menu-hotkey';badge.textContent=`⇧${letter?letter.toUpperCase():index+1}`;badge.setAttribute('aria-hidden','true');(button.querySelector('.action-title')||button).append(badge);}
 });
}
function paintBuildingIcons(){
 if(!renderer.structuresReady)return;
 for(const canvas of document.querySelectorAll('[data-building-icon]')){
  if(canvas.dataset.buildingIcon==='barricade')renderer.drawFortPortrait(canvas,'barricade',game.teams[game.playerTeam??0]);
  else paintStructurePortrait(canvas,canvas.dataset.buildingIcon,game.teams[game.playerTeam??0]);
 }
 for(const canvas of document.querySelectorAll('[data-unit-icon]'))paintTroopPortrait(canvas,canvas.dataset.unitIcon,game.teams[game.playerTeam??0]);
}
function paintStructurePortrait(canvas,type,house){
  if(renderer.campaignArtReady&&typeof renderer.drawStructurePortrait==='function'){renderer.drawStructurePortrait(canvas,type,house,1);return;}
  const frame=renderer.getStructureFrame(type,house.sigil),sprite=renderer.structureSprite(type,house.color,house.sigil);if(!frame||!sprite)return;
  const ctx=canvas.getContext('2d'),scale=Math.min(88/frame.drawWidth,88/frame.drawHeight),w=frame.drawWidth*scale,h=frame.drawHeight*scale;
  ctx.clearRect(0,0,96,96);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.drawImage(sprite,(70-frame.drawWidth/2)*2,(146-frame.drawHeight)*2,frame.drawWidth*2,frame.drawHeight*2,(96-w)/2,(96-h)/2,w,h);
}
function loadRegimentPortraits(){
 // Optional. Keep the existing portraits during loading or if the atlas is missing.
 const image=new Image(),{size,columns,rows}=regimentPortraits;
 image.onload=()=>{
  if(image.width!==size*columns||image.height!==size*rows)return;
  regimentAtlas=image;
  if(artworkReady){paintBuildingIcons();paintHousePreview();}
 };
 queueArtwork(image,'assets/portraits/regiments.webp');
}
function paintTroopPortrait(canvas,type,house){
 if(folkKit(type))return renderer.drawTroopPortrait(canvas,type,house);
 const {size,columns,slots}=regimentPortraits,slot=slots[levyKit({type},house.sigil)];
 if(regimentAtlas&&slot!==undefined){
  const ctx=canvas.getContext('2d',{willReadFrequently:true}),w=canvas.width,h=canvas.height;
  ctx.clearRect(0,0,w,h);
  ctx.drawImage(regimentAtlas,slot%columns*size,Math.floor(slot/columns)*size,size,size,0,0,w,h);
  const pixels=ctx.getImageData(0,0,w,h);
  tintLevyPixels(pixels.data,w,h,parseInt(house.color.slice(1),16));
  ctx.putImageData(pixels,0,0);
  return;
 }
 if(UNIT_DEFS[type]?.regiment||UNIT_DEFS[type]?.train){renderer.drawTroopPortrait(canvas,type,house);return;}
 const row=renderer.getTroopFrame(type,house.sigil),frame=row?.frames[0];if(!frame)return;
 const ctx=canvas.getContext('2d'),scale=Math.min(88/frame.width,88/frame.height),w=frame.width*scale,h=frame.height*scale;
 ctx.clearRect(0,0,96,96);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(frame.image,frame.left,frame.top,frame.width,frame.height,(96-w)/2,(96-h)/2,w,h);
}
function paintHousePreview(){
 const house=HOUSES[chosenHouse],content=HOUSE_CONTENT[house.sigil];
 $('chosenSpecialistName').textContent=UNIT_DEFS[content.unit].label;$('chosenProductionName').textContent=BUILD_DEFS[content.building].label;$('chosenCastleName').textContent=content.castleName;
 $('chosenSpecialistImpact').textContent=content.impact?`${content.impactName}: ${content.impact}`:'';
 if(!renderer.houseArtReady)return;
 paintTroopPortrait($('chosenTroopArt'),content.unit,house);paintStructurePortrait($('chosenProductionArt'),content.building,house);paintStructurePortrait($('chosenCastleArt'),'keep',house);
 if(artworkReady)campaignArmy.paint();
}
buildActionLists();
function showTab(name){if(!MENU_ACTIONS[name])return;cancelBuild();tab=name;document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('active',b.dataset.tab===name);b.setAttribute('aria-selected',String(b.dataset.tab===name));});['army','build','council'].forEach(n=>$(n+'Tab').hidden=n!==name);$('menuShortcutHint').textContent=name==='build'?game.teams[game.playerTeam??0].sigil==='bone'?'Shift + B / A / T / H / J · buildings':'Shift + B / A / S / T / W / H / J: buildings':`Shift+1–${name==='army'&&!regimentForHouse(game.teams[game.playerTeam??0].sigil)?5:MENU_ACTIONS[name].length}: ${name==='army'?'recruit companies':'Council actions'} · ⇧ means Shift`;battleHud.open(name);}
function activateMenuAction(selector,shortcutPane){
 // Opening Build already refreshed it. Number keys can target a closed tab.
 if(shortcutPane)updateHud(shortcutPane);
 const button=selector?document.querySelector(selector):null;
 if(!button)toast('No item is assigned to that shortcut.');
 else if(button.disabled)toast('This item is unavailable. Check gold, supply, required buildings or power cooldown.',true);
 else button.click();
}
function handleMenuHotkey(e){
 if(e.ctrlKey||e.metaKey||e.altKey)return false;
 const letter=e.key.toLowerCase();
 if(e.shiftKey&&BUILD_HOTKEYS[letter]){e.preventDefault();showTab('build');activateMenuAction(BUILD_HOTKEYS[letter]);return true;}
 const name=MENU_TAB_KEYS[letter];
 if(name){e.preventDefault();if(MENU_ACTIONS[name])showTab(name);else{cancelBuild();battleHud.open(name);}return true;}
 const digit=/^(?:Digit|Numpad)([1-6])$/.exec(e.code)?.[1];
 if(!e.shiftKey||!digit)return false;
 e.preventDefault();const activeTab=battleHud.isOpen?$('commandPanel').dataset.pane:tab;
 if(!MENU_ACTIONS[activeTab])return true;
 if(activeTab==='build'){toast(game.teams[game.playerTeam??0].sigil==='bone'?'Build with Shift + B / A / T / H / J.':'Build with Shift + B / A / S / T / W / H / J.');return true;}
 activateMenuAction(MENU_ACTIONS[activeTab][Number(digit)-1],activeTab);
 return true;
}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>showTab(b.dataset.tab));
$('recruitList').addEventListener('click',e=>{const b=e.target.closest('[data-recruit]');if(!b||b.disabled||!started||menuOpen)return;const r=game.recruit(b.dataset.recruit);toast(r.message,!r.ok);if(r.ok)tone(360);updateHud();});
$('buildList').addEventListener('click',e=>{
 const b=e.target.closest('[data-build]');if(!b||b.disabled||!started||menuOpen)return;
 cancelBuild();ui.buildMode=b.dataset.build;
 const prompt=ui.buildMode==='barricade'?'Barricade · '+BUILD_DEFS.barricade.cost+' gold each · Within 4 tiles of engineers · Shift-click to repeat':'Place '+BUILD_DEFS[ui.buildMode].label+' on your land';
 $('buildBanner').firstChild.textContent=prompt+' ';$('repeatBuild').checked=false;$('repeatBuildLabel').hidden=false;
 battleHud.close();$('buildBanner').hidden=false;document.body.classList.add('placing');toast(prompt);
});
$('upgradeList').addEventListener('click',e=>{const b=e.target.closest('[data-upgrade]');if(!b||b.disabled||!started||menuOpen)return;const r=game.upgrade(b.dataset.upgrade);toast(r.message,!r.ok);if(r.ok)tone(480);updateHud();});
function cancelBuild(){ui.attackKey=null;cancelFlick();fieldWheel.close();ui.aimShape=null;$('directionCue').hidden=true;ui.bannerTarget=null;ui.buildMode=null;ui.standardMode=null;ui.standardPreview=null;fortPanel.cancel();ui.formStandard=null;ui.rallyMode=false;ui.teamOrderMode=null;ui.advanceMode=false;ui.advancePreview=null;ui.facingMode=false;ui.facingPreview=null;ui.formMode=false;ui.formPreview=null;ui.faceInPlace=false;$('formationSheet').hidden=true;$('buildBanner').hidden=true;$('buildBanner').firstChild.textContent='Choose a clear tile in your territory ';document.body.classList.remove('placing','forming');$('repeatBuildLabel').hidden=true;}
$('cancelBuild').onclick=()=>{cancelBuild();updateHud();};
function beginTeamOrder(kind){
 if(!started||menuOpen||game.winner!==null||!game.teams[game.playerTeam??0].alive)return;
 cancelBuild();ui.teamOrderMode=kind;battleHud.close();$('buildBanner').firstChild.textContent=kind==='assault'?'Click a target for your allied assault ':'Click a position for allied defense ';$('buildBanner').hidden=false;document.body.classList.add('placing');canvas.focus();updateHud();
}
function placeTeamOrder(x,y){
 const kind=ui.teamOrderMode,r=game.callTeamOrder(kind,x,y,(game.playerTeam??0));toast(r.message,!r.ok);
 if(r.ok){ui.orderMarker={x,y,time:game.time,pending:!!game.remote,seq:game.lastPendingCommand,mode:'team-'+kind};cancelBuild();tone(kind==='assault'?240:430,kind==='assault'?'assault':'hold');}updateHud();
}
$('teamAssaultButton').onclick=()=>beginTeamOrder('assault');$('teamDefendButton').onclick=()=>beginTeamOrder('defend');
$('townHallUpgradeButton').onclick=()=>{if(!started||menuOpen)return;const r=game.upgradeTownHall((game.playerTeam??0));toast(r.message,!r.ok);if(r.ok){tone(470);paintTownHall();}updateHud();};
$('upgradeTowerButton').onclick=()=>{if(!started||menuOpen||game.winner!==null)return;const towers=selectedBuildings();if(towers.length!==1||towers[0].type!=='tower')return;const r=game.upgradeTower(towers[0].id,(game.playerTeam??0));toast(r.message,!r.ok);if(r.ok)tone(470);updateHud();};
$('objectiveList').addEventListener('click',e=>{const button=e.target.closest('[data-objective]');if(!button)return;const objective=game.objectives.find(o=>String(o.id)===button.dataset.objective);if(objective){focusPoint(objective.x,objective.y,Math.max(view.zoom,.9));battleHud.close();}});
$('castleList').addEventListener('click',e=>{const button=e.target.closest('[data-castle]');if(!button)return;const site=(game.castles||[]).find(o=>String(o.id)===button.dataset.castle);if(site){focusPoint(site.x,site.y,Math.max(view.zoom,.9));battleHud.close();}});
function setMode(mode){orderMode=mode;document.querySelectorAll('[data-order]').forEach(b=>b.classList.toggle('active',b.dataset.order===mode));}
document.querySelectorAll('[data-order]').forEach(b=>b.onclick=()=>{setMode(b.dataset.order);battleHud.close();toast(orderMode==='attack'?'Conquer: fight and capture along your route.':'Move: march directly to your destination.');});
document.querySelectorAll('[data-formation]').forEach(b=>b.onclick=()=>{chooseShape(b.dataset.formation);ui.flickShape={preset:ui.formation,...ui.formationOptions};document.querySelectorAll('[data-formation]').forEach(z=>z.classList.toggle('active',z===b));if(ui.selected.size)toast(`${FORMATION_PRESETS[b.dataset.formation]||b.dataset.formation} on your next order.`);});
function filterTroops(kind){
 if(!started||menuOpen||game.winner!==null)return;
 const next=troopFilter.apply(filterCategory(kind),ui.selected,isLivingSelectedUnit,id=>{
  const unit=game.byId.get(id);
  return unit.type==='freefolk_slinger'?'freefolk_slinger':game.unitClass(unit);
 });
 if(!next)return;
 ui.selected=next;allSelected=false;updateHud();
}
function filterCategory(kind){return kind==='cavalry'?TYPE_HOTKEYS.c:kind;}
for(const [id,kind] of [['troopFilterInfantry','infantry'],['troopFilterArchers','archer'],['troopFilterCavalry','cavalry'],['troopFilterAll','all']])$(id).onclick=()=>filterTroops(kind);
function clearBuildingSelection(){ui.selectedBuildings.clear();allBuildingsSelected=false;}
function selectArmy(){troopFilter.reset();cancelBuild();clearBuildingSelection();ui.selected=new Set(game.units.filter(u=>u.team===(game.playerTeam??0)&&u.hp>0).map(u=>u.id));allSelected=true;battleHud.close();tone(400);updateHud();}
function selectTroopType(type,add=false){troopFilter.reset();
 const matches=game.units.filter(u=>u.team===(game.playerTeam??0)&&u.hp>0&&(type==='spears'?(game.unitClass(u)==='infantry'&&(UNIT_DEFS[u.type].spearBrace||UNIT_DEFS[u.type].spearWeapon)):UNIT_DEFS[type]?.class?u.type===type:game.unitClass(u)===type));
 cancelBuild();clearBuildingSelection();if(!add)ui.selected.clear();for(const u of matches)ui.selected.add(u.id);allSelected=false;
 battleHud.close();toast(matches.length?`${matches.length} ${type==='spears'?'spearmen and pikemen':type==='hero'?'commanders':UNIT_DEFS[type]?.label.toLowerCase()||type} selected.`:'No living troops of that type.');updateHud();
}
function commandGroup(number,assign=false,add=false){
 const key=String(number);if(!/^[1-9]$/.test(key))return;
 if(assign){const ids=add?new Set(groups.get(key)||[]):new Set();for(const u of selected())ids.add(u.id);const living=[...ids].filter(id=>{const u=game.byId.get(id);return u?.team===(game.playerTeam??0)&&u.hp>0&&UNIT_DEFS[u.type];});groups.settings??=new Map();if(living.length){groups.set(key,living);groups.settings.set(key,{preset:ui.formation,...ui.formationOptions});}else{groups.delete(key);groups.settings.delete(key);}toast(living.length?`Group ${key} saved · ${living.length} soldiers.`:`Group ${key} cleared.`);}
 const previous=groups.lastRecall;
 groups.lastRecall=null;
 if(!assign){
  const ids=groups.get(key);
  if(!ids?.length){toast(`Select troops, then Ctrl+${key} to save this group.`);return;}
  const living=ids.filter(id=>isLivingSelectedUnit(id));
  if(!living.length){
   groups.delete(key);groups.settings?.delete(key);
   toast(`Group ${key} has fallen.`);return;
  }
  troopFilter.reset();cancelBuild();clearBuildingSelection();
  if(!add)ui.selected.clear();
  for(const id of living)ui.selected.add(id);
  const settings=groups.settings?.get(key);
  if(settings&&!add){
   const {preset,...preferences}=settings;
   ui.formation=preset;ui.formationOptions=preferences;ui.flickShape={...settings};
  }
  allSelected=false;
  const now=performance.now();
  if(!add&&previous?.ids===ids&&now-previous.time<420)$('locateSelection').click();
  else if(!add)groups.lastRecall={ids,time:now};
 }
 updateHud();
}
function beginFacing(){
 if(!started||menuOpen)return;const wasFacing=ui.facingMode;cancelBuild();if(wasFacing){updateHud();return;}
 if(!selected().length)return toast('Select soldiers before setting a facing.');clearBuildingSelection();ui.facingMode=true;
 battleHud.close();$('buildBanner').firstChild.textContent='Drag from the destination toward the direction to face ';document.body.classList.add('placing');$('buildBanner').hidden=false;canvas.focus();updateHud();
}
function chooseShape(preset){
 ui.formation=preset;
 ui.formationOptions={lockFacing:!!ui.formationOptions.lockFacing};
 refreshFormationPreview();
}
for(let i=1;i<=MAX_RANKS;i++)$('formRanks').add(new Option(i,i));
for(const [key,rows] of Object.entries({line:[8,8],dense:[5,5,5,5],column:[3,3,3,3,3,3],wedge:[1,3,5,7],loose:[4,4,4]})){
 const button=document.createElement('button');
 button.dataset.shape=key;
 const dots=rows.map((n,r)=>Array.from({length:n},(_,i)=>
  `<rect x="${16.5+(i-(n-1)/2)*(key==='loose'?8:4)}" y="${10.5+(r-(rows.length-1)/2)*4}" width="3" height="3" rx=".7"/>`).join('')).join('');
 button.innerHTML=`<svg viewBox="0 0 36 24" aria-hidden="true">${dots}</svg>${FORMATION_PRESETS[key]}`;
 button.onclick=()=>chooseShape(key);
 $('formShapes').append(button);
}
function refreshFormationPreview(){
 if(!ui.formMode||!ui.formPreview)return;
 const troops=selected().filter(u=>!trebuchetOrderLocked(u)&&(!ui.formStandard||u.type!=='hero')).sort((a,b)=>formationRole(game,a,UNIT_DEFS)-formationRole(game,b,UNIT_DEFS)||a.id-b.id);
 const {x,y,angle}=ui.formPreview;
 ui.formPreview=formationPreview(game,troops,{x,y,angle,preset:ui.formation,...ui.formationOptions,standardAnchor:ui.formStandard},UNIT_DEFS);
 for(const b of document.querySelectorAll('[data-shape]'))b.setAttribute('aria-pressed',String(b.dataset.shape===ui.formation));
 $('formAdvanceButton').hidden=!!(ui.faceInPlace||ui.formStandard);
 const settings=ui.formPreview;$('formPreset').value=settings.preset;$('formRanks').value=Number.isFinite(ui.formationOptions.width)?settings.ranks:ui.formationOptions.ranks||'';$('formWidth').min=Math.max(1,Math.ceil(troops.length/MAX_RANKS));$('formWidth').max=Math.max(1,troops.length);$('formWidth').value=settings.columns;$('formWidthValue').textContent=`${settings.columns} wide · ${settings.ranks} ranks`;$('formLockFacing').checked=ui.formationOptions.lockFacing;
 $('formPreviewStatus').textContent=settings.blocked?`${settings.blocked} blocked or unreachable slots`:`${settings.columns} wide × ${settings.ranks} deep · ${ui.formStandard?'Standard lane clear':FORMATION_PRESETS[settings.preset]}`;
}
function beginForm(faceInPlace=false){
 if(!started||menuOpen)return;const troops=selected().filter(u=>!trebuchetOrderLocked(u));if(!troops.length)return toast('Select mobile soldiers before forming up.');
 cancelBuild();clearBuildingSelection();battleHud.close();const center=troops.reduce((p,u)=>({x:p.x+u.x/troops.length,y:p.y+u.y/troops.length}),{x:0,y:0});
 const fx=troops.reduce((n,u)=>n+(u.order?.facingX??u.facingX??1),0),fy=troops.reduce((n,u)=>n+(u.order?.facingY??u.facingY??0),0);
 ui.formMode=true;ui.faceInPlace=faceInPlace;ui.formPreview={...center,angle:Math.atan2(fy,fx)};ui.formationOptions??={ranks:2,width:null,lockFacing:false};
 $('formDetails').open=view.w>820&&view.h>600;
 $('formationSheet').hidden=false;$('formationSheetTitle').textContent=faceInPlace?'Face in place':'Form up';document.body.classList.add('forming');refreshFormationPreview();canvas.focus();updateHud();
}
function openShapes(p){
 if(!started||menuOpen||game.winner!==null)return;
 if(!selected().some(u=>!trebuchetOrderLocked(u)))return toast('Select mobile troops first.');
 cancelBuild();battleHud.close();clearBuildingSelection();
 bannerBar.close();
 fieldWheel.show(p||{x:view.w/2,y:view.h*.48});
 updateHud();
}
function pickShape(preset,label){
 const troops=selected().filter(u=>!trebuchetOrderLocked(u));
 if(!troops.length)return;
 const center=formationCenter(game,troops);
 if(!center)return toast('Select troops on reachable ground.',true);
 const facing=troops.reduce((p,u)=>({x:p.x+(u.order?.facingX??u.facingX??1),y:p.y+(u.order?.facingY??u.facingY??0)}),{x:0,y:0});
 ui.aimShape={...center,preset,angle:Math.atan2(facing.y,facing.x),faceInPlace:true,lockFacing:true};
 for(const button of $('directionCue').querySelectorAll('[data-plan]')){
  button.onclick=()=>setQuickPlan(button.dataset.plan);
 }
 setQuickPlan(matchMedia('(pointer:coarse)').matches?'face':'move');
 $('directionCue').hidden=false;
 previewDirection();
 updateHud();
}
function setQuickPlan(mode){
 const plan=ui.aimShape;if(!plan)return;
 plan.action=mode;
 $('directionCue').querySelector('span').textContent=FORMATION_PRESETS[plan.preset]+' · '+(mode==='face'?'Aim':'Set goal');
 for(const button of $('directionCue').querySelectorAll('[data-plan]'))button.setAttribute('aria-pressed',String(mode===button.dataset.plan));
}
function previewDirection(w){
 const plan=ui.aimShape;
 if(w)plan.angle=Math.atan2(w.y-plan.y,w.x-plan.x);
 const troops=selected().filter(u=>!trebuchetOrderLocked(u));
 sortFormationTroops(game,troops,UNIT_DEFS,plan);
 const options=w&&plan.action!=='face'?{...plan,x:w.x,y:w.y,faceInPlace:false}:plan;
 ui.flickPreview=formationPreview(game,troops,options,UNIT_DEFS);
}
function commitDirection(w){
 const plan=ui.aimShape,ids=selected().filter(u=>!trebuchetOrderLocked(u)).map(u=>u.id);
 if(!plan||!ids.length||game.winner!==null)return cancelBuild();
 if(plan.action==='attack'){
  const result=game.advance(ids,plan.preset,{lockFacing:true},{x:w.x,y:w.y});
  if(!result.ok)return toast(result.message,true);
  ui.formation=plan.preset;ui.formationOptions={lockFacing:true};ui.flickShape={preset:plan.preset,lockFacing:true};
  ui.orderMarker={x:w.x,y:w.y,time:game.time,pending:!!game.remote,seq:game.lastPendingCommand,mode:'advance'};
  cancelBuild();tone(290,'advance');updateHud();return;
 }
 const options={x:plan.x,y:plan.y,preset:plan.preset,lockFacing:true,faceInPlace:plan.action==='face',angle:Math.atan2(w.y-plan.y,w.x-plan.x)};
 if(plan.action==='move'){options.x=w.x;options.y=w.y;}
 const result=game.remote?game.placeFormation(ids,options):placeFormation(game,ids,options,UNIT_DEFS);
 if(!result.ok){toast(result.message,true);previewDirection(w);return;}
 ui.formation=plan.preset;
 ui.formationOptions={lockFacing:true};
 ui.flickShape={preset:plan.preset,lockFacing:true};
 ui.orderMarker={x:options.x,y:options.y,time:game.time,pending:!!game.remote,seq:game.lastPendingCommand,mode:'move'};
 cancelBuild();tone(330,'hold');updateHud();
}
function advanceFromPreview(){
 if(!ui.formMode||!ui.formPreview||ui.faceInPlace||ui.formStandard)return;
 const {x,y}=ui.formPreview;
 // Advance automatically faces the direction of travel and keeps the chosen files.
 placeAdvance(x,y,true);
}
$('formAdvanceButton').onclick=advanceFromPreview;
function confirmFormation(){
 if(!ui.formMode||!ui.formPreview)return;
 const participants=selected().filter(u=>!trebuchetOrderLocked(u)&&(!ui.formStandard||u.type!=='hero')).map(u=>u.id);
 const {x,y,angle,ranks,width,lockFacing}=ui.formPreview;
 const options={x,y,angle,ranks,width,lockFacing,preset:ui.formation,faceInPlace:ui.faceInPlace,standardAnchor:ui.formStandard};
 const result=game.remote?game.placeFormation(participants,options):placeFormation(game,participants,options,UNIT_DEFS);
 toast(result.message,!result.ok);
 if(result.ok){ui.flickShape={preset:ui.formation,...ui.formationOptions};ui.orderMarker={x:result.formation.x,y:result.formation.y,time:game.time,pending:!!game.remote,seq:game.lastPendingCommand,mode:'move'};cancelBuild();tone(330);}updateHud();
}
let pendingFormPoint=null;
function formPointer(point,initial=false){
 pendingFormPoint=null;
 const preview=ui.formPreview;if(!preview)return;
 const w=screenToWorld(point.x,point.y,view);
 if(initial){
  const half=preview.width/2,handles=[-half,half].map(side=>worldToScreen(preview.x-preview.faceY*side,preview.y+preview.faceX*side,view));
  const front=preview.depth/2+1.45,arrow=worldToScreen(preview.x+preview.faceX*front,preview.y+preview.faceY*front,view);
  gesture.formAction=handles.some(p=>Math.hypot(p.x-point.x,p.y-point.y)<20)?'width':Math.hypot(arrow.x-point.x,arrow.y-point.y)<24||ui.faceInPlace||ui.formStandard?'angle':'position';
  return;
 }
 if(gesture.formAction==='width'){const side=(w.x-preview.x)*-preview.faceY+(w.y-preview.y)*preview.faceX;ui.formationOptions.width=Math.abs(side)*2;}
 else if(gesture.formAction==='angle')ui.formPreview.angle=Math.atan2(w.y-preview.y,w.x-preview.x);
 else{ui.formPreview.x=w.x;ui.formPreview.y=w.y;}
 refreshFormationPreview();
}
$('formUpButton').onclick=()=>beginForm();$('faceInPlaceButton').onclick=()=>beginForm(true);$('formConfirmButton').onclick=confirmFormation;$('formCancelButton').onclick=()=>{cancelBuild();updateHud();};
$('formPreset').onchange=e=>chooseShape(e.target.value);
$('formRanks').onchange=e=>{ui.formationOptions.ranks=+e.target.value||undefined;ui.formationOptions.width=null;refreshFormationPreview();};
$('formWidth').oninput=e=>{ui.formationOptions.width=(+e.target.value-1)*ui.formPreview.spacing;refreshFormationPreview();};
$('formLockFacing').onchange=e=>{ui.formationOptions.lockFacing=e.target.checked;refreshFormationPreview();};
$('lockFacingButton').onclick=()=>{ui.formationOptions.lockFacing=!ui.formationOptions.lockFacing;game.setFacingLock([...ui.selected],ui.formationOptions.lockFacing);updateHud();};
for(const [id,step]of [['formTurnLeft',-Math.PI/12],['formTurnRight',Math.PI/12]])$(id).onclick=()=>{ui.formPreview.angle+=step;refreshFormationPreview();};
for(const [id,action]of [['quickFormButton',()=>openShapes()],['quickHoldButton',hold],['quickAdvanceButton',advanceAttack],['quickRetreatButton',retreat],['quickExpandButton',expandNearby],['quickPatrolButton',patrolBorder]])$(id).onclick=action;
function selectAllBuildings(){troopFilter.reset();cancelBuild();ui.selected.clear();allSelected=false;ui.selectedBuildings=new Set(game.buildings.filter(b=>b.team===(game.playerTeam??0)&&b.hp>0).map(b=>b.id));allBuildingsSelected=true;tone(400);updateHud();battleHud.open('orders');}
function beginRally(){if(!selectedBuildings().length)return;cancelBuild();ui.rallyMode=true;battleHud.close();$('buildBanner').firstChild.textContent='Tap a rally point ';$('buildBanner').hidden=false;document.body.classList.add('placing');canvas.focus();updateHud();}
function setSelectedRally(x,y){const buildings=selectedBuildings();if(!buildings.length){cancelBuild();return;}const r=game.setRally(x,y,(game.playerTeam??0),allBuildingsSelected?null:buildings.map(b=>b.id));toast(r.message,!r.ok);if(r.ok){ui.orderMarker={x,y,time:game.time,pending:!!game.remote,seq:game.lastPendingCommand,mode:'rally'};cancelBuild();tone(380,'rally');}updateHud();}
function clearSelectedRally(){const r=game.clearRally((game.playerTeam??0),allBuildingsSelected?null:ui.selectedBuildings);toast(r.message,!r.ok);cancelBuild();updateHud();}
function findHero(){const u=game.mode?.kingSurvival?game.kingFor?.((game.playerTeam??0)):game.units.find(u=>u.team===(game.playerTeam??0)&&u.type==='hero'&&u.hp>0);if(!u){toast(game.mode?.kingSurvival?'Your king has fallen. Kings have one life.':'Your commander will return while a keep remains.');return;}troopFilter.reset();cancelBuild();clearBuildingSelection();ui.selected=new Set([u.id]);allSelected=false;battleHud.close();focusPoint(u.x,u.y,1.7);updateHud();}
function selectedHero(){return selected().find(u=>u.type==='hero')||null;}
function standardCommand(){
 if(!started||menuOpen||game.winner!==null||!game.teams[game.playerTeam??0].alive)return;
 const hero=selectedHero();if(!hero)return toast('Select your hero first. Press F to find them.');
 if(hero.standardAction)return toast('The standard order is underway. Move or press Escape to cancel.');
 const standard=game.standardFor((game.playerTeam??0));
 if(!standard||standard.hp<=0||standard.state==='destroyed')return performStandardAction('reforge');
 if(standard.carrierId!==hero.id)return performStandardAction('pickup');
 cancelBuild();ui.standardMode={heroId:hero.id};battleHud.close();
 $('buildBanner').firstChild.textContent='Choose reachable ground to plant the standard · 3 seconds after arrival ';
 $('buildBanner').hidden=false;document.body.classList.add('placing');canvas.focus();updateHud();
}
function performStandardAction(kind){
 const hero=selectedHero();if(!hero)return toast('Select your hero first. Press F to find them.');
 const method={pickup:'retrieveStandard',refit:'refitStandard',reforge:'reforgeStandard'}[kind];if(!method)return;
 const result=game[method](hero.id);toast(result.message,!result.ok);
 if(result.ok){cancelBuild();battleHud.close();tone(370);}updateHud();
}
function placeStandard(x,y){
 const mode=ui.standardMode;if(!mode)return;
 const hero=game.byId.get(mode.heroId);if(!hero||hero.hp<=0||hero.team!==(game.playerTeam??0)){cancelBuild();return;}
 const result=game.plantStandard(hero.id,x,y);toast(result.message,!result.ok);
 if(result.ok){ui.orderMarker={x,y,time:game.time,pending:!!game.remote,seq:game.lastPendingCommand,mode:'standard'};cancelBuild();tone(350);}updateHud();
}
function cancelStandardInteraction(){
 const hero=selectedHero();if(!hero?.standardAction)return false;
 const result=game.cancelStandard(hero.id);toast(result.message,!result.ok);cancelBuild();updateHud();return true;
}
function locateStandard(){
 const standard=game.standardFor((game.playerTeam??0));if(!standard)return;
 const point=standard.carrierId!=null?game.byId.get(standard.carrierId)||standard:standard;
 focusPoint(point.x,point.y,Math.max(view.zoom,1));battleHud.close();
}
function beginFormAtStandard(){
 const standard=game.standardFor((game.playerTeam??0)),troops=selected().filter(u=>u.type!=='hero'&&!trebuchetOrderLocked(u));
 if(!standard||standard.hp<=0||standard.carrierId!=null||!['planted','fallen'].includes(standard.state))return toast('Plant or recover a ground standard before forming at it.');
 if(!troops.length)return toast('Select soldiers to form at the standard. Your hero keeps their current order.');
 beginForm();ui.formStandard={id:standard.id,x:standard.x,y:standard.y,clearance:1};
 ui.formPreview.x=standard.x;ui.formPreview.y=standard.y;
 $('formationSheetTitle').textContent='Form at Standard';refreshFormationPreview();updateHud();
}
let heroPortraitKey='';
let heroHudPortraitKey='';
function updateHeroBeacon(){
 const button=$('heroHudButton');button.hidden=!started;if(!started)return;
 const team=game.teams[game.playerTeam??0],profile=heroProfile(team.sigil),hero=game.heroFor((game.playerTeam??0)),key=profile.id+'|'+!!renderer.heroArtReady;
 if(key!==heroHudPortraitKey){renderer.drawHeroPortrait?.($('heroHudPortrait'),profile.sigil);heroHudPortraitKey=key;}
 $('heroHudName').textContent=profile.name.replace(/^The /,'');
 const health=hero?clamp(hero.hp/hero.maxHp,0,1):0,state=hero?`${Math.ceil(hero.hp)} / ${Math.ceil(hero.maxHp)} HP`:game.mode.kingSurvival?'Fallen · one life':!team.alive?'Army defeated':team.heroTimer>0?`Returns in ${Math.ceil(team.heroTimer)}s`:'Awaiting owned keep';
 $('heroHudHealth').textContent=state;$('heroHudHealthFill').style.width=health*100+'%';$('heroHudHealthBar').setAttribute('aria-valuenow',String(Math.round(health*100)));
 button.classList.toggle('critical',!hero||health<.3);button.setAttribute('aria-label',`${profile.name} · ${state}. Select and find hero (F).`);button.title=`${profile.name} · ${state} · Click to select and find`;
}
function updateHeroHud(troops){
 const hero=troops.find(u=>u.type==='hero'),panel=$('heroPanel'),quick=$('quickStandardOrders');
 panel.hidden=!hero;quick.hidden=!hero||troops.length!==1||ui.formMode||selectedBuildings().length>0;
 if(!hero)return;
 const profile=heroProfile(game.teams[hero.team].sigil),status=game.standardStatus(hero.id),standard=status.standard||game.standardFor(hero.team),action=hero.standardAction;
 const carrying=standard?.carrierId===hero.id,ground=standard&&standard.hp>0&&standard.carrierId==null&&['planted','fallen'].includes(standard.state),destroyed=!standard||standard.hp<=0||standard.state==='destroyed';
 $('heroName').textContent=profile.name;$('heroHealth').textContent=`${Math.ceil(hero.hp)} / ${Math.ceil(hero.maxHp)} HP · ${hero.isKing?'One life':hero.heroMode==='carrying'?profile.sidearmName:profile.weapon.replaceAll('-',' ')}`;
 const key=profile.id+'|'+!!renderer.heroArtReady;if(key!==heroPortraitKey){renderer.drawHeroPortrait?.($('heroPortrait'),profile.sigil);heroPortraitKey=key;}
 const state=action?`${action.phase==='travel'?'Travelling to ':action.phase==='abort'?'Cancelling ':''}${{plant:'plant',pickup:'retrieve',refit:'refit',reforge:'reforge'}[action.kind]||action.kind}`:destroyed?'Destroyed · reforge at an owned keep':standard.dormant?'Dormant · retrieve and replant':standard.state==='fallen'?'Fallen · retrieve to carry':carrying?'Carrying':'Planted';
 $('heroStandardState').textContent=status.blocked?`${state} · route blocked`:state;
 $('heroStandardHealth').textContent=standard?`${Math.ceil(Math.max(0,standard.hp))} / ${standard.maxHp} standard HP`:'No standard';
 const progress=$('heroStandardProgress');progress.hidden=!action;progress.max=action?.duration||1;progress.value=action?.phase==='handling'?Math.min(action.duration,action.progress||0):0;
 $('heroStandardTimer').textContent=action?`${action.phase==='travel'?'After arrival: ':''}${action.phase==='handling'?Math.min(action.duration,action.progress||0).toFixed(1)+' / ':''}${action.duration.toFixed(1)}s${status.blocked?' · choose a clear route':''}`:'';
 const benefit=status.benefit||null;
 $('heroBenefitName').textContent=benefit?`${benefit.name} · ${carrying?3:5}-tile radius`:'Standard benefit inactive';
 $('heroBenefitDescription').textContent=benefit?benefit.description:standard?.dormant?'Retrieve and plant this standard again to restore its benefit.':destroyed?'Reforge at an owned keep. Your hero can still fight with their signature weapon.':action?'Handling suspends the standard benefit and hero attacks.':'Pick up the fallen standard to restore its carried benefit.';
 const label=destroyed?'Reforge Standard':carrying?'Plant Standard':'Retrieve Standard',disabled=!started||menuOpen||game.winner!==null||!!action;
 $('mobileStandard').textContent=destroyed?'Reforge Flag':carrying?'Plant Flag':'Retrieve Flag';$('mobileStandard').disabled=disabled;
 for(const id of ['standardButton','quickStandardButton']){const button=$(id);setHudHTML(button,`${label} <kbd>J</kbd>`);button.disabled=disabled;button.title=destroyed?'Travel to an owned keep and reforge for 8 seconds':carrying?'Choose ground, travel there and plant for 3 seconds':'Travel to this exact standard and retrieve for 2 seconds';}
 for(const id of ['refitStandardButton','quickRefitButton']){$(id).hidden=!carrying||!(standard.hp<standard.maxHp);$(id).disabled=disabled;}
 $('reforgeStandardButton').hidden=!destroyed;$('reforgeStandardButton').disabled=disabled;
 $('cancelStandardButton').hidden=!action;$('cancelStandardButton').disabled=action?.phase==='abort';
 $('locateStandardButton').disabled=!standard;$('formAtStandardButton').disabled=!ground||!troops.some(u=>u.type!=='hero')||disabled;
 if(troops.length===1){$('selectionTitle').textContent=profile.name;$('selectionDetail').textContent=`${Math.ceil(hero.hp)} / ${Math.ceil(hero.maxHp)} HP · ${state}`;}
}
$('standardButton').onclick=standardCommand;$('quickStandardButton').onclick=standardCommand;
$('refitStandardButton').onclick=()=>performStandardAction('refit');$('quickRefitButton').onclick=()=>performStandardAction('refit');
$('reforgeStandardButton').onclick=()=>performStandardAction('reforge');$('cancelStandardButton').onclick=cancelStandardInteraction;
$('locateStandardButton').onclick=locateStandard;$('formAtStandardButton').onclick=beginFormAtStandard;$('formTroopsAtStandardButton').onclick=beginFormAtStandard;
$('heroHudButton').onclick=findHero;
$('fieldObjective').onclick=()=>battleHud.open('realm');
$('manpowerButton').onclick=()=>{battleHud.open('realm');$('farmSection').scrollIntoView?.({block:'start'});};
$('reserveWheelButton').onclick=openReserveWheel;
$('supplyOverlayButton').onclick=()=>{
 game.supplyOverlay=!game.supplyOverlay;
 updateFarmLedger(game.teams[game.playerTeam??0]);
 if(game.supplyOverlay)toast('Supply map · Green linked · Amber at risk · Orange reduced · Red raided');
};
$('farmFilter').addEventListener('change',()=>{updateFarmLedger(game.teams[game.playerTeam??0]);$('farmList').scrollTop=0;});
$('farmList').addEventListener('click',e=>{
 const row=e.target.closest('[data-farm],[data-village]');
 if(!row)return;
 const village=row.dataset.village;
 const f=village?farmVillages(game)[Number(village)-1]:game.farms[Number(row.dataset.farm)];
 if(f){
  focusPoint(f.x,f.y,village?Math.min(1,view.w/560):Math.max(view.zoom,.95));battleHud.close();
  openFarmWheel(village?f.farms[0]:f,worldToScreen(f.x,f.y,view));
 }
});
$('touchMapDetails').onclick=()=>battleHud.open('map');
$('locateSelection').onclick=()=>{
 const troops=selected();if(!troops.length)return;
 let x=0,y=0;for(const troop of troops){x+=troop.x;y+=troop.y;}
 x/=troops.length;y/=troops.length;
 // Leave room to tap a destination around a selected formation, especially
 // when the landscape HUD and safe areas take up most of a short screen.
 let zoom=view.zoom;
 if(view.h<500&&view.w>view.h&&troops.length>1){
   const center=iso({x,y});
   let rx=0,ry=0;
   for(const u of troops){
     const p=iso(u);
     rx=Math.max(rx,Math.abs(center.x-p.x));
     ry=Math.max(ry,Math.abs(center.y-p.y));
   }
   // In landscape, keep a lane on either side of the ranks for a ground
   // order. Account for the tap radius and leave the command rows clear.
   // Distant detachments must not zoom the player out to the whole map.
   const fitWidth=.58*view.w/(2*rx+96),fitHeight=(view.h-108)/(2*ry+96);
   zoom=Math.min(zoom,Math.max(.72,Math.min(fitWidth,fitHeight)));
 }
 focusPoint(x,y,zoom);
};
$('battleAlert').onclick=()=>{
 const alert=$('battleAlert');if(!alert.hidden)focusPoint(Number(alert.dataset.x),Number(alert.dataset.y));
 alert.hidden=true;
};
$('connectionStatus').onclick=()=>online?.show();
// A touch release can expose the selection dock beneath that same finger.
// Consume only its immediate compatibility click, so it cannot clear selection.
document.addEventListener('click',e=>{if(standardTapBlock&&performance.now()<standardTapBlock.until&&Math.hypot(e.clientX-standardTapBlock.x,e.clientY-standardTapBlock.y)<14){standardTapBlock=null;e.preventDefault();e.stopImmediatePropagation();}},{capture:true});
function issue(x,y,mode=orderMode,facing=null,ids=ui.selected){
 if(!ui.selected.size){toast('Select soldiers first. Drag a box or press Q.');return false;}
 const t=game.tileAt(x,y),passable=isPassableTile(t);
 const crossing=!passable&&t?.terrain==='water'&&mode==='move'&&[...ids].some(id=>{
  const u=game.byId.get(id);
  return u?.type==='river_ranger'&&u.hp>0&&u.team===(game.playerTeam??0);
 });
 if(!passable&&!crossing){toast('Choose reachable ground, a bridge, a ford or a pass.',true);return false;}
 const sent=game.command(ids,x,y,mode,ui.formation,facing);
 if(mode==='attackRoute')mode='attack';
 if(sent?.ok===false){toast(sent.message,true);return false;}
 if(crossing&&sent?.message&&!sent.pending)toast(sent.message);
 ui.orderMarker={x,y,time:game.time,pending:!!game.remote,seq:game.lastPendingCommand,mode};
 tone(mode==='attack'?240:340,mode==='attack'?'attack':mode==='retreat'?'retreat':'move');return true;
}
function issueTarget(target){
 const result=game.attackTarget([...ui.selected],target.id,ui.formation);if(!result.ok){toast(result.message,true);return false;}
 ui.orderMarker={x:target.x,y:target.y,time:game.time,pending:!!game.remote,seq:game.lastPendingCommand,mode:'attack'};tone(240,'attack');return true;
}
function expandNearby(){
 if(!started||menuOpen||game.winner!==null||!game.teams[game.playerTeam??0].alive)return;
 const troops=selected();if(!troops.length)return toast('Select soldiers first. Drag a box or press Q.');
 cancelBuild();const result=game.expand(troops.map(u=>u.id));toast(result.message,!result.ok);if(result.ok){tone(310);battleHud.close();}updateHud();
}
function patrolBorder(){
 if(!started||menuOpen||game.winner!==null)return;
 const troops=selected();if(!troops.some(u=>game.unitClass(u)==='cavalry'))return toast('Select cavalry to patrol your territory’s edge.');
 cancelBuild();const result=game.patrol(troops.map(u=>u.id));toast(result.message,!result.ok);if(result.ok){tone(320);battleHud.close();}updateHud();
}
function attackNearest(){
 if(!started||menuOpen||game.winner!==null||!game.teams[game.playerTeam??0].alive)return;
 const troops=selected();if(!troops.length)return toast('Select soldiers first. Drag a box or press Q.');
 const result=game.attackNearest(troops.map(u=>u.id),ui.formation);
 if(!result.ok)return toast(result.message);
 cancelBuild();battleHud.close();setMode('attack');ui.orderMarker=null;tone(240,'attack');toast(result.message);
}
function advanceAttack(){
 if(!started||menuOpen||game.winner!==null||!game.teams[game.playerTeam??0].alive)return;
 if(!selected().length)return toast('Select soldiers first. Drag a box or press Q.');
 const wasTargeting=ui.advanceMode;cancelBuild();if(wasTargeting){updateHud();return;}
 ui.advanceMode=true;gesture=null;ui.drag=null;clearBuildingSelection();battleHud.close();
 $('buildBanner').firstChild.textContent='Click or tap where to advance and face ';
 $('buildBanner').hidden=false;document.body.classList.add('placing');canvas.focus();updateHud();
}
function placeAdvance(x,y,fromPreview=false){
 if((!ui.advanceMode&&!fromPreview)||!started||menuOpen||game.winner!==null||!game.teams[game.playerTeam??0].alive)return;
 const troops=selected();if(!troops.length){cancelBuild();updateHud();return;}
 if(!isPassableTile(game.tileAt(x,y)))return toast('Choose reachable ground, a bridge, a ford or a pass.',true);
 const options=Object.fromEntries(Object.entries(ui.formationOptions).filter(([,value])=>value!=null));
 const result=game.advance(troops.map(u=>u.id),ui.formation,options,{x,y});
 if(fromPreview&&result.ok)ui.flickShape={preset:ui.formation,...ui.formationOptions};
 toast(result.message,!result.ok);
 if(result.ok){ui.orderMarker={x,y,time:game.time,pending:!!game.remote,seq:game.lastPendingCommand,mode:'advance'};cancelBuild();tone(290,'advance');}
 updateHud();
}
function useHousePower(){
 if(!started||menuOpen||game.winner!==null||!game.teams[game.playerTeam??0].alive)return;
 if(typeof game.useHousePower!=='function')return toast('House powers are preparing.');
 const result=game.useHousePower([...ui.selected],(game.playerTeam??0));toast(result.message,!result.ok);if(result.ok)tone(540,'click',.035);updateHud();
}
function hold(){if(!ui.selected.size)return toast('Select troops to hold the line.');cancelBuild();battleHud.close();const result=game.hold(ui.selected);if(result?.ok===false)return toast(result.message,true);if(!game.remote)toast('Hold the line. Your troops will defend their facing.');tone(260,'hold');}
function retreat(){if(!ui.selected.size)return toast('Select troops to retreat.');const champions=selected().some(u=>UNIT_DEFS[u.type].lanceChampion);cancelBuild();battleHud.close();const result=game.retreat(ui.selected);if(result?.ok===false)return toast(result.message,true);toast(champions?'Champions are disengaging to their rally; other troops fall back to the keep.':'Fall back! Regroup at your keep. Right-drag for a facing retreat.');tone(190,'retreat');}
function setSelectedTrebuchetDeployment(deploy,queue=false){
 if(!started||menuOpen||game.winner!==null)return;
 const ids=selected().filter(u=>u.type==='trebuchet').map(u=>u.id);
 const result=game.setTrebuchetDeployment(ids,deploy,queue);
 toast(result.message,!result.ok);
 updateHud();
}
$('trebuchetSetupButton').onclick=e=>setSelectedTrebuchetDeployment(true,e.shiftKey);
$('trebuchetTakedownButton').onclick=()=>setSelectedTrebuchetDeployment(false);
$('allButton').onclick=selectArmy;$('heroButton').onclick=findHero;$('attackNearestButton').onclick=attackNearest;$('expandButton').onclick=expandNearby;$('holdButton').onclick=hold;$('retreatButton').onclick=retreat;
$('mobileAttack').onclick=()=>{ $('mobileOptionsMenu').hidden=true;attackNearest(); };
const bannerBar=installBannerCommands({
  getGame:()=>game,ui,view,selected,toast,tone,focusPoint,unitScreenFoot,updateHud,canvas,
  ready:()=>started&&!menuOpen&&game.winner===null&&!ui.formMode&&!battleHud.isOpen,
  reset:()=>{cancelBuild();battleHud.close();gesture=null;ui.drag=null;},
  select:ids=>{cancelBuild();troopFilter.reset();clearBuildingSelection();allSelected=false;ui.selected=new Set(ids);battleHud.close();updateHud();}
});
$('mobileOptions').onclick=()=>{const menu=$('mobileOptionsMenu');menu.hidden=!menu.hidden;$('mobileOptions').setAttribute('aria-expanded',String(!menu.hidden));};
for(const [id,action] of [['mobileExpand',expandNearby],['mobilePatrol',patrolBorder],['mobileStandard',standardCommand],['mobileMoreOrders',()=>battleHud.open('orders')],['mobileClear',()=>{$('clearSelection').click();}]])$(id).onclick=()=>{$('mobileOptionsMenu').hidden=true;$('mobileOptions').setAttribute('aria-expanded','false');action();};
document.addEventListener('pointerdown',e=>{if(!$('mobileTroopControls').contains(e.target)){$('mobileOptionsMenu').hidden=true;$('mobileOptions').setAttribute('aria-expanded','false');}});
$('mobileFindSelection').onclick=()=>{$('mobileOptionsMenu').hidden=true;$('mobileOptions').setAttribute('aria-expanded','false');$('locateSelection').click();};
$('mobileMapToggle').onclick=()=>{const open=document.body.classList.toggle('mobile-map-open');$('mobileMapToggle').setAttribute('aria-expanded',String(open));if(open)renderer.drawMinimap(game,$('minimap'),view);};
$('advanceButton').onclick=advanceAttack;
$('faceOrderButton').onclick=beginFacing;
$('patrolButton').onclick=patrolBorder;
$('troopTypeButtons').addEventListener('click',e=>{const button=e.target.closest('[data-select-type]');if(button)selectTroopType(button.dataset.selectType,e.shiftKey);});
$('commandGroups').innerHTML=Array.from({length:9},(_,i)=>`<button type="button" data-command-group="${i+1}" aria-label="Group ${i+1}: empty. Ctrl-click to assign." title="Group ${i+1} · click recalls · Ctrl-click saves · Ctrl+Shift-click adds">${i+1}<small>—</small></button>`).join('');
$('commandGroups').addEventListener('click',e=>{const button=e.target.closest('[data-command-group]');if(button){commandGroup(button.dataset.commandGroup,assigningGroup||e.ctrlKey||e.metaKey,e.shiftKey);if(assigningGroup){assigningGroup=false;$('assignGroupButton').setAttribute('aria-pressed','false');}else battleHud.close();}});
$('assignGroupButton').onclick=()=>{if(!selected().length)return toast('Select troops before assigning a group.');assigningGroup=!assigningGroup;$('assignGroupButton').setAttribute('aria-pressed',String(assigningGroup));toast(assigningGroup?'Tap a group slot to save your selected troops.':'Group assignment cancelled.');};
$('selectionCommands').onclick=()=>battleHud.open('orders');
$('clearSelection').onclick=()=>{troopFilter.reset();cancelBuild();ui.selected.clear();clearBuildingSelection();allSelected=false;updateHud();};
$('housePowerButton').onclick=useHousePower;
$('houseQuickPowerButton').onclick=useHousePower;
$('selectedPowerButton').onclick=useHousePower;$('selectBuildingsButton').onclick=selectAllBuildings;$('setRallyButton').onclick=beginRally;$('clearRallyButton').onclick=clearSelectedRally;
$('zoomIn').onclick=()=>zoomAt(1.2);$('zoomOut').onclick=()=>zoomAt(1/1.2);$('fitButton').onclick=()=>{fitMap();battleHud.close();};$('homeButton').onclick=()=>{home();battleHud.close();};
function toggleGrid(){ui.showGrid=!ui.showGrid;$('gridButton').classList.toggle('active',ui.showGrid);}$('gridButton').onclick=toggleGrid;
function togglePause(){if(game.remote)return toast('Online battles continue while menus are open. The host controls the match.');if(!started||menuOpen||game.winner!==null)return;game.paused=!game.paused;updatePause();toast(game.paused?'The war is paused. Plan your next move.':'The war continues.');}
function updatePause(){if(game.paused||menuOpen)soundscape?.quiet();document.body.classList.toggle('paused',game.paused);$('pauseButton').textContent=game.paused?'▶':'Ⅱ';$('pauseButton').setAttribute('aria-label',game.paused?'Resume game':'Pause game');}
$('pauseButton').onclick=togglePause;$('speedButton').onclick=()=>{if(game.remote)return;speed=speed===1?1.5:speed===1.5?2:1;$('speedButton').textContent=speed+'×';};
$('mobilePause').onclick=togglePause;
function showMenuSound(){
 $('menuSoundButton').setAttribute('aria-pressed',String(!audioMix.muted));
 $('menuSoundButton').title=audioMix.muted?'Turn sound on':'Mute sound';
}
$('menuSoundButton').onclick=()=>$('soundButton').click();
showMenuSound();
wireSoundSettings(audioMix,changed=>{
 showMenuSound();
 sound=!audioMix.muted;
 if(sound)initAudio();
 soundscape?.setMix(audioMix);
 if(changed==='muted'||changed==='bugles')tone(390,changed==='bugles'&&audioMix.bugles?'rally':'click');
});
// The online lobby may finish loading between gestures. Unlock on the next
// real input, including keyboard and HUD interaction on a touch device.
for(const event of ['pointerdown','keydown'])document.addEventListener(event,()=>{
 if(started&&!menuOpen&&sound&&audio?.state!=='running')initAudio();
},{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)soundscape?.quiet(true);});
$('fullscreenButton').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{toast('Use your browser’s fullscreen control.');}};
$('menuFullscreenButton').hidden=!document.fullscreenEnabled;
$('menuFullscreenButton').onclick=()=>$('fullscreenButton').click();
document.addEventListener('fullscreenchange',()=>$('menuFullscreenButton').setAttribute('aria-pressed',String(!!document.fullscreenElement)));
function openMenu(){if(!started)return;cancelBuild();battleHud.close();edgeMouse=null;wasPaused=game.paused;if(!game.remote)game.paused=true;menuOpen=true;$('menuOverlay').hidden=false;$('resumeButton').hidden=false;$('startButton').innerHTML='NEW CAMPAIGN <span aria-hidden="true">→</span>';$('menuOverlay').firstElementChild?.scrollTo(0,0);updatePause();}
function resume(){ui.quality=$('qualitySelect').value;menuOpen=false;$('menuOverlay').hidden=true;game.paused=wasPaused;updatePause();canvas.focus();}
$('settingsMenuButton').onclick=openMenu;$('menuButton').onclick=openMenu;$('campaignMenuButton').onclick=openMenu;$('resumeButton').onclick=resume;
let helpWasPaused=false;function showHelp(){helpWasPaused=game.paused;if(!game.remote)game.paused=true;$('helpDialog').showModal();updatePause();}
function closeHelp(){$('helpDialog').close();game.paused=helpWasPaused;updatePause();canvas.focus();}
$('helpButton').onclick=showHelp;$('closeHelp').onclick=closeHelp;$('helpDone').onclick=closeHelp;$('helpDialog').addEventListener('cancel',e=>{e.preventDefault();closeHelp();});
let housesWasPaused=false;
function renderHouseGuide(){
 $('houseGuideGrid').innerHTML=HOUSES.map((h,i)=>{
  const p=powerData(h),specialist=HOUSE_CONTENT[h.sigil],{field,train}=armyCatalog(h);
  const names=units=>units.map(u=>escapeHTML(u.label)).join(' · ');
  return `<article class="house-guide-card" data-house-guide="${i}" style="--house-accent:${h.color}">
    <div class="guide-house-heading"><span>${icon(h.sigil)}</span><div><h3>${escapeHTML(h.name)}</h3><p>${escapeHTML(h.playstyle||h.trait)}</p></div></div>
    <div class="specialist-impact"><b>${escapeHTML(UNIT_DEFS[specialist.unit].label)} · ${escapeHTML(specialist.impactName||'House specialist')}</b><p>${escapeHTML(specialist.impact||'')}</p></div>
    <div class="guide-muster"><b>Commander &amp; troops</b> ${names(field)}${train.length?`<b>Siege train</b> ${names(train)}`:''}</div>
    <div class="house-trait-label">BONUSES</div><ul>${houseAdvantages(h).map(a=>`<li>${escapeHTML(a)}</li>`).join('')}</ul>
    <div class="house-trait-label weakness-label">WEAKNESSES</div><ul class="house-weaknesses">${houseWeaknesses(h).map(a=>`<li>${escapeHTML(a)}</li>`).join('')}</ul>
    <div class="guide-house-power"><b>${escapeHTML(p.name)}</b><p>${escapeHTML(p.description)}</p><small>${p.cost?`${p.cost} gold · `:''}${p.cooldown}s cooldown · E</small></div>
    ${menuOpen?`<button type="button" data-choose-banner="${i}">Choose ${escapeHTML(h.name)}</button>`:''}
   </article>`;
 }).join('');
}
$('houseGuideGrid').addEventListener('click',event=>{
 const button=event.target.closest('[data-choose-banner]');
 if(!button||!menuOpen)return;
 chooseHouse(Number(button.dataset.chooseBanner));closeHouses();
 $('houseChoices').querySelector('.active')?.focus();
});
function showHouses(){housesWasPaused=game.paused;if(!game.remote)game.paused=true;keys.clear();renderHouseGuide();$('housesDialog').showModal();updatePause();}
function closeHouses(){$('housesDialog').close();game.paused=housesWasPaused;updatePause();if(started&&!menuOpen)canvas.focus();}
function showChosenHouse(){showHouses();$('houseGuideGrid').querySelector(`[data-house-guide="${chosenHouse}"]`)?.scrollIntoView({block:'start'});}
$('compareHousesButton').onclick=showChosenHouse;$('compareHousesCouncilButton').onclick=showHouses;$('houseCardButton').onclick=()=>showTab('council');$('closeHouses').onclick=closeHouses;$('houseGuideDone').onclick=closeHouses;$('housesDialog').addEventListener('cancel',e=>{e.preventDefault();closeHouses();});
function campaignObjectiveText(){
 const mode=game.mode;
 if(mode.kingSurvival)return 'Protect your king. Defeat the other three kings. Capture central flags for '+(mode.flagReinforcements||12)+' reinforcements beside your king.';
 if(mode.controlGoal)return 'Hold the central crown for '+mode.controlGoal+' cumulative uncontested seconds to win. Keep at least one castle standing.';
 return (mode.objectiveGoal?'Reach '+mode.objectiveGoal+' flag captures or eliminate enemy castles.':mode.id.endsWith('dominion')?'Hold 65% of the realm after 90 seconds or eliminate enemy castles.':'Destroy every enemy castle.')+(mode.teams?' Your alliance shares progress.':'')+' Keep at least one castle standing.';
}
function updateKingHud(){
 const enabled=!!game.mode?.kingSurvival;$('kingSection').hidden=!enabled;
 setHudHTML($('heroButton'),enabled?'Find king <kbd>F</kbd>':'Find hero <kbd>F</kbd>');$('heroButton').title=enabled?'Find your king · F':'Find '+heroProfile(game.teams[game.playerTeam??0].sigil).name+' · F';
 $('capitalRule').textContent='Tap a castle to improve its city or defenses. '+(enabled?'Your king has one life.':'Keep one castle standing to survive.');
 $('castleRule').textContent='Restore a ruin by controlling its ring for 60 seconds with 90% of the troops. Base supply is 280. Each extra castle adds 60 and each city upgrade adds 15. Farms and villages add up to 8 and 30 each.';
 if(!enabled)return;
 setHudHTML($('kingList'),game.teams.map(team=>{
  const king=game.kingFor?.(team.id),friendly=team.id===(game.playerTeam??0)||game.allied((game.playerTeam??0),team.id),known=friendly||!game.config?.fogOfWar||king&&game.isVisibleTo((game.playerTeam??0),king),vitality=!known?'Unseen · scout for the king':king?Math.ceil(king.hp)+' / '+Math.ceil(king.maxHp)+' HP':'Fallen · army defeated',health=king&&known?Math.max(0,Math.min(100,king.hp/king.maxHp*100)):null;
  return '<div class="king-status'+(team.id===(game.playerTeam??0)?' yours':'')+'" style="--king-color:'+(team.teamColor||team.color)+'"><span><b>'+escapeHTML(short(team.name))+(team.id===(game.playerTeam??0)?' · You':friendly?' · Ally':'')+'</b><small>'+vitality+'</small></span>'+(health===null?'':'<span class="king-vitality" role="meter" aria-label="'+escapeHTML(short(team.name))+' king health" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(health)+'"><i style="width:'+health+'%"></i></span>')+'</div>';
 }).join(''));
}
function start(){
 if(typeof window!=='undefined'&&window.__bannerlands?.online?.client?.session){window.__bannerlands.online.leave().then(()=>{window.__bannerlands.online.ui.hide();start();});return;}
 edgeMouse=null;
 game=new Game({house:chosenHouse,landscape:$('landscapeSelect').value,mode:$('modeSelect').value,enemies:+$('enemySelect').value,difficulty:$('difficultySelect').value,scale:$('scaleSelect').value,fogOfWar:$('fogSelect').value==='on',seed:Math.floor(Math.random()*1e9)});
 troopFilter.reset();ui.quality=$('qualitySelect').value;ui.selected.clear();clearBuildingSelection();ui.drag=null;ui.orderMarker=null;ui.hover=null;allSelected=false;groups.clear();keys.clear();started=true;menuOpen=false;speed=1;lastResult=null;lastEvent=game.eventId;lastBattle=0;accumulator=0;cancelBuild();$('battleAlert').hidden=true;
 $('menuOverlay').hidden=true;$('resultOverlay').hidden=true;$('speedButton').textContent='1×';$('mapTitle').textContent=game.landscape?.label||'The Shattered Realm';$('campaignLabel').textContent=game.mode.label.toUpperCase();$('landsStatus').textContent=(game.landmarks||[]).filter(l=>['bridge','ford','pass'].includes(l.kind)).length+' crossings & passes';$('objective').textContent=campaignObjectiveText();
 document.documentElement.style.setProperty('--house',game.teams[game.playerTeam??0].teamColor||game.teams[game.playerTeam??0].color);$('houseName').textContent=game.teams[game.playerTeam??0].name;$('houseTrait').textContent=houseData((game.playerTeam??0)).playstyle||game.teams[game.playerTeam??0].trait;$('houseCardButton').title='Bonuses: '+houseAdvantages(houseData((game.playerTeam??0))).join(' ')+'\nWeaknesses: '+houseWeaknesses(houseData((game.playerTeam??0))).join(' ')+'\nOpen Council for your house power.';
 document.querySelector('.house-card .crest use').setAttribute('href','#i-'+game.teams[game.playerTeam??0].sigil);
 buildActionLists();paintBuildingIcons();showTab('army');battleHud.close();home();updatePause();updateHud();initAudio();tone(390);canvas.focus();document.documentElement.dataset.catnmicePlaying='true';window.dispatchEvent(new Event('catnmice-game-started'));if(location.protocol==='https:'&&location.hostname.endsWith('.trycloudflare.com')){void import('https://www.catnmice.com/hub/community-activity.mjs').then(m=>m.recordCommunity('bannerlands')).catch(()=>{});}toast(game.mode.kingSurvival?'Protect your king. Press F to find him. Central flag waves bring reinforcements.':game.mode.controlGoal?'Hold the central crown for '+game.mode.controlGoal+' uncontested seconds.':game.mode.teams?'You share a color with your bot ally. Use Call assault or Call defense to coordinate.':'Capture ruined castles for +60 troop capacity each. Hold a ruin for 60 seconds.');
}
$('startButton').onclick=start;

function multiplayerConfig(){
 return {house:chosenHouse,landscape:$('landscapeSelect').value,mode:$('modeSelect').value,enemies:+$('enemySelect').value,difficulty:$('difficultySelect').value,scale:$('scaleSelect').value,fogOfWar:$('fogSelect').value==='on',seed:Math.floor(Math.random()*1e9)};
}
function enterOnlineCampaign(remote){
 document.documentElement.dataset.catnmicePlaying='true';window.dispatchEvent(new Event('catnmice-game-started'));if(location.protocol==='https:'&&location.hostname.endsWith('.trycloudflare.com')){void import('https://www.catnmice.com/hub/community-activity.mjs').then(m=>m.recordCommunity('bannerlands')).catch(()=>{});}
 game=remote;started=true;menuOpen=false;speed=1;lastResult=null;lastEvent=0;lastBattle=0;accumulator=0;edgeMouse=null;
 troopFilter.reset();ui.quality=$('qualitySelect').value;ui.selected.clear();clearBuildingSelection();ui.drag=null;ui.orderMarker=null;ui.hover=null;groups.clear();keys.clear();cancelBuild();
 $('menuOverlay').hidden=true;$('resultOverlay').hidden=true;$('inspectButton').textContent='Watch the battle';$('leaveOnlineButton').hidden=false;$('pauseButton').disabled=true;$('speedButton').disabled=true;$('speedButton').textContent='Online';
 $('mapTitle').textContent=game.landscape?.label||'The Shattered Realm';$('campaignLabel').textContent=game.mode.label.toUpperCase();$('landsStatus').textContent=(game.landmarks||[]).filter(l=>['bridge','ford','pass'].includes(l.kind)).length+' crossings & passes';$('objective').textContent=campaignObjectiveText();
 const team=game.teams[game.playerTeam];document.documentElement.style.setProperty('--house',team.teamColor||team.color);$('houseName').textContent=team.name;$('houseTrait').textContent=houseData(game.playerTeam).playstyle||team.trait;document.querySelector('.house-card .crest use').setAttribute('href','#i-'+team.sigil);
 buildActionLists();paintBuildingIcons();showTab('army');battleHud.close();home();updatePause();updateHud();canvas.focus();toast('You command '+team.name+'. Orders are confirmed by the host.');
}
function leaveOnlineCampaign(){
 $('connectionStatus').hidden=true;$('orderReceipt').hidden=true;$('battleAlert').hidden=true;
 if(game.remote){soundscape?.detach();troopFilter.reset();game=new Game(multiplayerConfig());started=false;menuOpen=true;lastResult=null;ui.selected.clear();clearBuildingSelection();groups.clear();cancelBuild();fitMap();}
 $('menuOverlay').hidden=false;$('resultOverlay').hidden=true;$('inspectButton').textContent='Inspect the battlefield';$('leaveOnlineButton').hidden=true;$('pauseButton').disabled=false;$('speedButton').disabled=false;$('speedButton').textContent='1×';
}
$('playAgain').onclick=()=>{$('resultOverlay').hidden=true;openMenu();};$('inspectButton').onclick=()=>{$('resultOverlay').hidden=true;if(!game.remote)game.paused=true;updatePause();};

function pointerPos(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};}
function rememberMouse(e){edgeMouse=e.pointerType==='mouse'?{clientX:e.clientX,clientY:e.clientY}:null;}
function mousePan(){
 if(!edgeMouse||!started||menuOpen||battleHud.isOpen||fieldWheel.open||ui.aimShape||gesture||pinch||pointers.size||miniDragging||document.hidden||!document.hasFocus()||$('helpDialog').open||$('housesDialog').open||!$('resultOverlay').hidden)return{x:0,y:0};
 const r=canvas.getBoundingClientRect(),x=edgeMouse.clientX-r.left,y=edgeMouse.clientY-r.top;
 const band=Math.min(32,r.width*.12,r.height*.12);
 // A center pointer can never pan. Avoid forcing a page hit test every frame.
 if(band<=0||x<0||y<0||x>r.width||y>r.height||x>=band&&x<=r.width-band&&y>=band&&y<=r.height-band)return{x:0,y:0};
 if(document.elementFromPoint(edgeMouse.clientX,edgeMouse.clientY)!==canvas)return{x:0,y:0};
 const axis=(p,size)=>p<band?-(1-p/band):p>size-band?1-(size-p)/band:0,dx=axis(x,r.width),dy=axis(y,r.height),length=Math.max(1,Math.hypot(dx,dy));
 return{x:dx/length,y:dy/length};
}
// Arm edge scrolling only after actual mouse input. A synthetic pointerenter at (0, 0) can pan a touch viewport off the map.
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{e.preventDefault();const p=pointerPos(e);zoomAt(Math.exp(-e.deltaY*.0013),p.x,p.y);},{passive:false});
// Defer only multi-soldier ground taps. Never send a speculative move to
// the simulation or server while the second touch can still change the order.
function cancelFlick(){
 if(ui.groundTap){clearTimeout(ui.groundTap.timer);ui.groundTap=null;}
 if(gesture?.flick){clearTimeout(gesture.holdTimer);gesture=null;}
 ui.flickPreview=null;
}
function queueGroundTap(p,anchor){
 const tap={p,anchor,game,selection:ui.selected,ids:[...ui.selected],time:performance.now()};
 ui.groundTap=tap;
 tap.commit=()=>{
  if(!menuOpen&&started&&game.winner===null&&sameSelection(tap)){
   const survivors=tap.ids.filter(isLivingSelectedUnit);
   if(survivors.length)issue(anchor.x,anchor.y,'move',null,survivors);
  }
 };
 tap.timer=setTimeout(()=>{
  if(ui.groundTap!==tap)return;
  ui.groundTap=null;
  tap.commit();
 },235);
}
function sameSelection(tap){
 // A casualty or a new automatic recruit during the double-tap window
 // must not swallow an army order. A different manual selection still cancels.
 if(game!==tap.game||tap.selection!==ui.selected)return false;
 let any=false;
 for(const id of tap.ids){
  if(!isLivingSelectedUnit(id))continue;
  if(!ui.selected.has(id))return false;
  any=true;
 }
 return any;
}
function flickFootprint(z,p){
 if(Math.hypot(p.x-z.x0,p.y-z.y0)<18)return null;
 z.aimed=true;
 const w=screenToWorld(p.x,p.y,view),angle=Math.atan2(w.y-z.anchor.y,w.x-z.anchor.x);
 const troops=selected().filter(u=>!trebuchetOrderLocked(u)).sort((a,b)=>formationRole(game,a,UNIT_DEFS)-formationRole(game,b,UNIT_DEFS)||a.id-b.id);
 return fitQuickFormation(game,troops,{...z.flick.anchor,...(ui.flickShape||{preset:'column'}),angle,lockFacing:true},UNIT_DEFS);
}
function finishFlick(z,p){
 if(!sameSelection(z.flick)||game.winner!==null)return;
 const preview=flickFootprint(z,p);
 if(!preview){
  if(!z.aimed)issue(z.flick.anchor.x,z.flick.anchor.y,'move');
  return;
 }
 const {x,y,angle,preset,ranks,width,lockFacing}=preview;
 const options={x,y,angle,preset,ranks,width,lockFacing};
 const ids=z.flick.ids.filter(isLivingSelectedUnit);
 const result=game.remote?game.placeFormation(ids,options):placeFormation(game,ids,options,UNIT_DEFS);
 if(!result.ok){toast(result.message,true);return;}
 if(preview.blocked)toast(`${preview.blocked} blocked slots · troops will seek open ground.`);
  ui.flickShape??={preset:'column'};
 const {preset:shape,...dimensions}=ui.flickShape;
 ui.formation=shape;ui.formationOptions={...dimensions,lockFacing:true};
 ui.orderMarker={x,y,time:game.time,pending:!!game.remote,seq:game.lastPendingCommand,mode:'move'};
 tone(330);updateHud();
}
document.addEventListener('pointerdown',e=>{if(e.target!==canvas)cancelFlick();},true);
window.addEventListener('keydown',function isolateBuildKeys(e){
 cancelFlick();
 if(!battleHud.building)return;
 // Keep native button activation and tab navigation, but isolate all global shortcuts.
 e.stopImmediatePropagation();
 if(e.ctrlKey||e.metaKey||e.altKey)return;
 const k=e.key.toLowerCase();
 if(k==='tab'){
  const choices=[...$('commandPanel').querySelectorAll('#closeDrawer, [data-build]:enabled')];
  const first=choices[0],last=choices.at(-1);
  if(e.shiftKey&&document.activeElement===first||!e.shiftKey&&document.activeElement===last){
   e.preventDefault();(e.shiftKey?last:first).focus();
  }
 }else if(k==='escape'||k==='b'&&!e.shiftKey){
  e.preventDefault();if(!e.repeat)battleHud.close(true);
 }else if(k==='l'){
  e.preventDefault();if(!e.repeat)document.querySelector('[data-build="barricade"]')?.click();
 }else if(e.shiftKey&&Object.hasOwn(BUILD_HOTKEYS,k)){
  e.preventDefault();if(!e.repeat)activateMenuAction(BUILD_HOTKEYS[k]);
 }
},true);
canvas.addEventListener('pointerdown',e=>{
 rememberMouse(e);if(menuOpen||!started)return;e.preventDefault();initAudio();canvas.focus();canvas.setPointerCapture(e.pointerId);const p=pointerPos(e);pointers.set(e.pointerId,p);
 const directed=(e.button===0||e.button===2)&&!!ui.attackKey;
 if(ui.attackKey)ui.attackKey=directed?'used':null;
 const tap=ui.groundTap;
 cancelFlick();
 if(pointers.size>2)return;
 if(pointers.size===2){if(ui.aimShape||fieldWheel.open)cancelBuild();const [a,b]=[...pointers.values()];pinch={dist:Math.hypot(a.x-b.x,a.y-b.y),zoom:view.zoom,anchor:screenToWorld((a.x+b.x)/2,(a.y+b.y)/2,view)};gesture=null;ui.drag=null;ui.facingPreview=null;return;}
 const dismissWheel=fieldWheel.open;
 const switchBuilding=dismissWheel&&fieldWheel.structureId!=null&&e.button===0&&
  (e.shiftKey||!!buildingAt(p)||!!pickSettlement(p,e.pointerType==='touch'));
 if(dismissWheel){fieldWheel.close();if(e.button===0&&!e.shiftKey)clearBuildingSelection();}
 const dismissOnly=(dismissWheel&&!switchBuilding)||battleHud.isOpen||!$('mobileOptionsMenu').hidden;battleHud.close();$('mobileOptionsMenu').hidden=true;$('mobileOptions').setAttribute('aria-expanded','false');
 if(ui.formMode&&e.button!==1){gesture={id:e.pointerId,button:e.button,x0:p.x,y0:p.y,x:p.x,y:p.y,form:true,moved:false};if(e.button!==2)formPointer(p,true);return;}
 const touch=e.pointerType==='touch',advance=ui.advanceMode,facing=!advance&&(e.button===2||touch&&ui.facingMode);
 gesture={id:e.pointerId,button:e.button,directed,x0:p.x,y0:p.y,x:p.x,y:p.y,anchor:screenToWorld(p.x,p.y,view),advance,facing,camX:view.x,camY:view.y,shift:e.shiftKey,moved:false,touch,downAt:performance.now(),pan:touch&&!facing,dismissOnly};
 if(ui.aimShape){
  gesture.direction=true;gesture.facing=false;gesture.pan=false;
  if(e.button===0)previewDirection(gesture.anchor);
  return;
 }
 if(tap&&touch&&!advance&&!facing&&!dismissOnly&&sameSelection(tap)&&performance.now()-tap.time<=235&&Math.hypot(p.x-tap.p.x,p.y-tap.p.y)<34){
  gesture.flick=tap;gesture.pan=false;
  const second=gesture;
  second.holdTimer=setTimeout(()=>{
   if(gesture!==second||second.aimed||second.moved||pointers.size!==1||!sameSelection(tap))return;
   // Consume this pointer before showing choices. Release cannot send a move.
   gesture=null;openShapes(p);
  },250);
 }else if(tap&&gesture.pan&&!dismissOnly){
  // Panning away immediately after a tap should keep the march order.
  // Wait for an actual pan so a pinch or a new selection can still cancel.
  gesture.beforePan=tap.commit;
 }
 ui.hover=screenToWorld(p.x,p.y,view);
});
canvas.addEventListener('pointermove',e=>{
 rememberMouse(e);const p=pointerPos(e);ui.hover=screenToWorld(p.x,p.y,view);if(pointers.has(e.pointerId))pointers.set(e.pointerId,p);
 if(pinch&&pointers.size>=2){const[a,b]=[...pointers.values()],sx=(a.x+b.x)/2,sy=(a.y+b.y)/2;view.zoom=clamp(pinch.zoom*Math.hypot(a.x-b.x,a.y-b.y)/Math.max(10,pinch.dist),minZoom(),2.6);const q=iso(pinch.anchor);view.x=q.x-(sx-view.w/2)/view.zoom;view.y=q.y-(sy-view.h/2)/view.zoom;boundCamera();return;}
 if(ui.aimShape&&(!gesture||gesture.direction)){
  if(gesture||e.pointerType==='mouse')previewDirection(ui.hover);
  return;
 }
 if(!gesture||gesture.id!==e.pointerId)return;gesture.x=p.x;gesture.y=p.y;if(Math.hypot(p.x-gesture.x0,p.y-gesture.y0)>(gesture.touch&&!gesture.facing?10:6)){if(!gesture.moved&&gesture.touch&&!gesture.facing&&!gesture.advance&&!ui.buildMode&&!ui.rallyMode&&!ui.teamOrderMode&&!ui.standardMode&&!gesture.dismissOnly&&performance.now()-gesture.downAt>=350)gesture.pan=false;gesture.moved=true;}
 if(gesture.pan&&gesture.moved&&gesture.beforePan){gesture.beforePan();gesture.beforePan=null;}
 if(gesture.flick){ui.flickPreview=flickFootprint(gesture,p);return;}
 if(gesture.form){if(gesture.button!==2)pendingFormPoint=p;return;}
 if(gesture.facing&&gesture.moved){
  const end=screenToWorld(p.x,p.y,view),dx=end.x-gesture.anchor.x,dy=end.y-gesture.anchor.y,length=Math.hypot(dx,dy);
  if(length>.001){
    const troops=selected();
    ui.facingPreview={...gesture.anchor,faceX:dx/length,faceY:dy/length,formation:ui.formation,count:troops.length,spacing:marchSpacing(ui.formation,troops)};
  }
 }
 else if(gesture.button===1||gesture.pan){if(gesture.moved){view.x=gesture.camX-(p.x-gesture.x0)/view.zoom;view.y=gesture.camY-(p.y-gesture.y0)/view.zoom;boundCamera();}}else if(gesture.moved&&!gesture.advance&&!gesture.directed){ui.drag={x0:gesture.x0,y0:gesture.y0,x1:p.x,y1:p.y};}
});
function buildingAt(p,enemy=false,precision=false){
 let target=null,best=Infinity;
 for(const b of game.buildings){if(b.hp<=0||(enemy?!game.hostile((game.playerTeam??0),b.team)||!game.teams[b.team]?.alive||!game.isVisibleTo((game.playerTeam??0),b):b.team!==(game.playerTeam??0)))continue;const s=worldToScreen(b.x,b.y,view),level=b.level||1,frame=renderer.getStructureFrame(b.type,game.teams[b.team].sigil,level),f=renderer.cityHitbox?.(b,frame)||frame,scale=b.type==='keep'&&!renderer.campaignArtReady?[0,.85,1,1.16][level]:1,w=Math.max((f?.drawWidth||60)*scale,b.type==='keep'&&!renderer.campaignArtReady?[0,70,126,180][level]:0)*view.zoom,h=(f?.drawHeight||70)*scale*view.zoom,bottom=(b.type==='keep'?(level>1?62:44):b.type==='tower'?30:12)*view.zoom;
  if(p.x<s.x-w*.5||p.x>s.x+w*.5||p.y<s.y+12*view.zoom-h||p.y>s.y+bottom)continue;
  // Large keep sprites have transparent corners over walkable ground.
  // With troops selected, only the solid center should intercept a move.
  if(precision){
   const top=s.y+12*view.zoom-h,base=s.y+bottom;
   const dx=(p.x-s.x)/Math.max(10,w*.43),dy=(p.y-(base+top)/2)/Math.max(10,(base-top)*.48);
   if(dx*dx+dy*dy>1)continue;
  }
  const d=Math.hypot((s.x-p.x)/Math.max(1,w),(s.y-h*.35-p.y)/Math.max(1,h));if(d<best){best=d;target=b;}
 }return target;
}
function standardAt(p){
 let target=null,best=Infinity;
 for(const standard of game.standards||[]){
  if(standard.hp<=0||standard.carrierId!=null||standard.state==='destroyed'||!game.hostile((game.playerTeam??0),standard.team)||!game.isVisibleTo((game.playerTeam??0),standard))continue;
  const foot=worldToScreen(standard.x,standard.y,view),distance=Math.hypot((foot.x-p.x)/Math.max(12,15*view.zoom),(foot.y-23*view.zoom-p.y)/Math.max(18,30*view.zoom));
  if(distance<=1&&distance<best){target=standard;best=distance;}
 }return target;
}
function unitScreenFoot(unit){
 const mix=unitPresentationMix(unit,ui.localPoseMix);
 const x=mix===1?unit.x:unit.previousRenderX+(unit.x-unit.previousRenderX)*mix;
 const y=mix===1?unit.y:unit.previousRenderY+(unit.y-unit.previousRenderY)*mix;
 const point=worldToScreen(x,y,view);
 if(unit.onWall)point.y-=(renderer.wallLift?.(game,unit)||0)*view.zoom;
 return point;
}
function unitAt(point,enemy=false,dragonOnly=false,reach=22,center=9){
 const player=game.playerTeam??0;
 let closest=null,best=reach,dragon=null;
 for(const u of game.units){
  if(u.hp<=0||dragonOnly&&u.type!=='dragon')continue;
  if(enemy?!game.hostile(player,u.team)||!game.teams[u.team]?.alive||!game.isVisibleTo(player,u):u.team!==player)continue;
  const foot=unitScreenFoot(u);
  if(u.type==='dragon'&&renderer.dragonContainsScreenPoint(u,game,foot,point,view.zoom)){
   if(!dragon||u.x+u.y>dragon.x+dragon.y)dragon=u;
  }else{
   const distance=Math.hypot(foot.x-point.x,foot.y-center*view.zoom-point.y);
   if(distance<best){closest=u;best=distance;}
  }
 }
 return dragon||closest;
}
function finishPointer(e,cancel=false){
 pointers.delete(e.pointerId);if(pinch){if(pointers.size<2)pinch=null;gesture=null;ui.drag=null;ui.facingPreview=null;return;}
 if(!gesture||gesture.id!==e.pointerId)return;const z=gesture;clearTimeout(z.holdTimer);gesture=null;ui.drag=null;ui.facingPreview=null;ui.flickPreview=null;if(cancel||menuOpen||!started){if(z.direction)cancelBuild();return;}const p=pointerPos(e),w=screenToWorld(p.x,p.y,view);
 if(z.direction){if(z.button===0)commitDirection(w);else cancelBuild();return;}
 if(z.flick){finishFlick(z,p);return;}
 if(z.advance&&ui.bannerTarget){
  if(z.button===2){cancelBuild();updateHud();}
  else if(z.button===0&&!z.moved)bannerBar.place(w,ui.bannerTarget==='charge'?(unitAt(p,true)||buildingAt(p,true)):null);
  return;
 }
 if(z.advance){if(ui.advanceMode&&z.button===2){cancelBuild();updateHud();}else if(ui.advanceMode&&z.button===0&&!z.moved)placeAdvance(w.x,w.y);return;}
 if(z.form){if(z.button===2){cancelBuild();updateHud();}else{gesture=z;formPointer(p);gesture=null;}return;}
 if(ui.standardMode){if(z.button===2){cancelBuild();updateHud();}else if(!z.moved&&z.button===0){if(z.touch)standardTapBlock={x:e.clientX,y:e.clientY,until:performance.now()+450};placeStandard(w.x,w.y);}return;}
 if(z.facing&&z.moved){const dx=w.x-z.anchor.x,dy=w.y-z.anchor.y,length=Math.hypot(dx,dy),facing=length>.001?{x:dx/length,y:dy/length}:null;if(issue(z.anchor.x,z.anchor.y,'move',facing)){cancelBuild();if(facing)toast('March to the line and keep this facing. Backward movement is slower.');updateHud();}return;}
 if(z.button===1||z.pan&&z.moved||z.dismissOnly&&!z.moved&&z.button===0&&!z.facing)return;if(z.button===2){if(!z.moved){if(ui.buildMode||ui.rallyMode||ui.teamOrderMode){cancelBuild();updateHud();}else if(ui.selectedBuildings.size)setSelectedRally(w.x,w.y);
    else if(z.directed){if(issue(w.x,w.y,'attackRoute'))toast('Attacking toward the marked point.');}
   else{const target=standardAt(p)||unitAt(p,true,true)||buildingAt(p,true);if(target)issueTarget(target);else issue(w.x,w.y,'move');}}return;}
 if(z.directed&&z.button===0){
  if(!ui.selected.size)return;
  const target=standardAt(p)||unitAt(p,true,false,clamp(15*view.zoom,8,22))||buildingAt(p,true,true);
  if(target)issueTarget(target);
  else issue(w.x,w.y,'attackRoute');
  return;
 }
 if(fortPanel.tap(p,w,z))return;
 if(ui.teamOrderMode&&!z.moved){placeTeamOrder(w.x,w.y);return;}
 if(ui.rallyMode&&!z.moved){setSelectedRally(w.x,w.y);return;}
 if(ui.buildMode&&!z.moved){
  const type=ui.buildMode,r=game.build(type,Math.floor(w.x)+.5,Math.floor(w.y)+.5);
  toast(r.message,!r.ok);if(r.ok)tone(200);
  if((r.ok&&!e.shiftKey&&!$('repeatBuild').checked)||(type==='barricade'&&game.teams[game.playerTeam??0].gold<BUILD_DEFS[type].cost))cancelBuild();
  updateHud();return;
 }
 if(!z.moved&&z.button===0&&!z.facing&&bannerBar.tap(p,z.shift))return;
 if(!z.moved&&ui.selected.size){const target=standardAt(p);if(target){issueTarget(target);updateHud();return;}}
 if(z.moved){troopFilter.reset();cancelBuild();clearBuildingSelection();if(!z.shift)ui.selected.clear();const x0=Math.min(z.x0,p.x),x1=Math.max(z.x0,p.x),y0=Math.min(z.y0,p.y),y1=Math.max(z.y0,p.y);for(const u of game.units){if(u.team!==(game.playerTeam??0)||u.hp<=0)continue;const s=unitScreenFoot(u);if(s.x>=x0&&s.x<=x1&&s.y>=y0&&s.y<=y1)ui.selected.add(u.id);}allSelected=false;tone(420);updateHud();return;}
 const commanding=z.touch&&!z.shift&&ui.selected.size>1;
 // Keep a generous first selection target, then let taps through between
 // the ranks at low zoom. A deliberate hit still selects a single soldier.
 const closest=unitAt(p,false,false,commanding?clamp(11*view.zoom,7,16):22),building=buildingAt(p,false,commanding);
 // Nameplates remain reachable even with soldiers standing on the site.
 const settlement=z.button===0&&!z.shift&&!z.facing&&game.winner===null&&
  pickSettlement(p,z.touch,!!building||!!closest);
 if(settlement)return openFarmWheel(settlement,p);
 if(building&&!(closest?.type==='dragon'&&closest.x+closest.y>=building.x+building.y)){troopFilter.reset();ui.selected.clear();allSelected=false;allBuildingsSelected=false;if(!z.shift)ui.selectedBuildings.clear();if(z.shift&&ui.selectedBuildings.has(building.id))ui.selectedBuildings.delete(building.id);else ui.selectedBuildings.add(building.id);
  const mode=building.fort?'fort':building.type==='tower'?'tower':building.type==='keep'?'castle':game.productionUnit(building)?'producer':null;
  if(mode&&!z.shift&&game.winner===null)openBuildingWheel(building,mode);
  tone(430);updateHud();return;}
 if(closest){troopFilter.reset();clearBuildingSelection();if(!z.shift)ui.selected.clear();if(z.shift&&ui.selected.has(closest.id))ui.selected.delete(closest.id);else ui.selected.add(closest.id);if(z.touch){const previous=ui.lastTouchTap,now=performance.now();if(previous&&previous.type===closest.type&&now-previous.time<450&&Math.hypot(p.x-previous.x,p.y-previous.y)<35){ui.selected=new Set(game.units.filter(u=>u.team===(game.playerTeam??0)&&u.hp>0&&u.type===closest.type).map(u=>u.id));ui.lastTouchTap=null;}else ui.lastTouchTap={type:closest.type,time:now,x:p.x,y:p.y};}allSelected=false;tone(430);updateHud();}
 else if(ui.selected.size){const enemy=z.touch&&(unitAt(p,true)||buildingAt(p,true));if(enemy)issueTarget(enemy);else if(z.touch&&!z.facing&&ui.selected.size>1)queueGroundTap(p,w);else issue(w.x,w.y,z.touch?'move':orderMode);}
 else{clearBuildingSelection();updateHud();const t=game.tileAt(w.x,w.y);if(t)toast(terrainDescription(t)+(knownOwner(t)>=0?' · '+game.teams[knownOwner(t)].name:''));}
}
canvas.addEventListener('pointerup',e=>finishPointer(e));canvas.addEventListener('pointercancel',e=>{edgeMouse=null;finishPointer(e,true);});canvas.addEventListener('pointerleave',()=>{edgeMouse=null;ui.hover=null;});
canvas.addEventListener('dblclick',e=>{if(!started||menuOpen||ui.buildMode||ui.standardMode||ui.rallyMode||ui.teamOrderMode||ui.advanceMode||ui.facingMode||ui.formMode||ui.aimShape||fieldWheel.open||e.sourceCapabilities?.firesTouchEvents)return;const p=pointerPos(e);if(bannerBar.hit(p))return;const target=unitAt(p,false,false,28,10),building=buildingAt(p);if(building&&!(target?.type==='dragon'&&target.x+target.y>=building.x+building.y))return;if(target){troopFilter.reset();clearBuildingSelection();allSelected=false;ui.selected=new Set(game.units.filter(u=>u.team===(game.playerTeam??0)&&u.hp>0&&u.type===target.type).map(u=>u.id));updateHud();}});

let miniDragging=false;function navigateMini(e){const m=renderer.minimapTransform;if(!m)return;const r=$('minimap').getBoundingClientRect();view.x=((e.clientX-r.left)-m.ox)/m.scale;view.y=((e.clientY-r.top)-m.oy)/m.scale;boundCamera();}
$('minimap').addEventListener('pointerdown',e=>{e.preventDefault();miniDragging=true;$('minimap').setPointerCapture(e.pointerId);navigateMini(e);});$('minimap').addEventListener('pointermove',e=>{if(miniDragging)navigateMini(e);});$('minimap').addEventListener('pointerup',()=>{miniDragging=false;});$('minimap').addEventListener('pointercancel',()=>miniDragging=false);
window.addEventListener('keydown',e=>{
 if(!e.repeat&&e.key.toLowerCase()!=='a'&&e.key!=='Shift')ui.attackKey=null;
 if(fortPanel.key(e))return;
 if(e.key==='Escape'&&(fieldWheel.open||ui.aimShape)){e.preventDefault();cancelBuild();gesture=null;updateHud();return;}
 if(bannerBar.key(e))return;
 if(ui.formMode&&e.key.toLowerCase()==='w'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!$('helpDialog').open&&!$('housesDialog').open){
  e.preventDefault();if(!e.repeat)advanceFromPreview();return;
 }
 if(ui.formMode&&['Escape','Enter'].includes(e.key)&&!$('helpDialog').open&&!$('housesDialog').open){e.preventDefault();if(e.key==='Enter')confirmFormation();else{cancelBuild();gesture=null;updateHud();}return;}
 if(e.defaultPrevented||e.isComposing||/INPUT|SELECT|TEXTAREA/.test(e.target?.tagName||'')||e.target?.isContentEditable||e.target?.closest?.('[contenteditable="true"],[contenteditable=""],[role="textbox"]')||$('helpDialog').open||$('housesDialog').open)return;
 if(e.key==='Escape'){if(ui.standardMode||ui.advanceMode){e.preventDefault();cancelBuild();gesture=null;updateHud();return;}if(started&&!menuOpen&&cancelStandardInteraction()){e.preventDefault();return;}if(battleHud.isOpen){e.preventDefault();battleHud.close(true);return;}if(ui.buildMode||ui.rallyMode||ui.teamOrderMode||ui.facingMode||ui.formMode||gesture?.facing){cancelBuild();gesture=null;updateHud();return;}if(started){if(menuOpen)resume();else{troopFilter.reset();ui.selected.clear();clearBuildingSelection();allSelected=false;updateHud();}}return;}
 if(!started||menuOpen||game.winner!==null||!$('resultOverlay').hidden)return;const k=e.key.toLowerCase(),digit=/^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1]||(/^[1-9]$/.test(k)?k:null);
 if(ui.formMode){if(k==='enter'){e.preventDefault();confirmFormation();return;}if(k==='['||k===']'){e.preventDefault();ui.formPreview.angle+=(k==='['?-1:1)*Math.PI/12;refreshFormationPreview();return;}if(digit&&+digit<=4&&!e.ctrlKey){e.preventDefault();ui.formationOptions.ranks=+digit;ui.formationOptions.width=null;refreshFormationPreview();return;}}
 const troopKind=troopFilterShortcut(e,{panelOpen:battleHud.isOpen,formationMode:ui.formMode,hasSelection:ui.selected.size>0||troopFilter.hasGroup});
 if(troopKind){e.preventDefault();if(!e.repeat)filterTroops(troopKind);return;}
 if(e.altKey&&!e.ctrlKey&&!e.metaKey&&TYPE_HOTKEYS[k]){e.preventDefault();if(!e.repeat)selectTroopType(TYPE_HOTKEYS[k],e.shiftKey);return;}
 if(e.metaKey||e.altKey||e.ctrlKey&&!digit)return;
 if(digit&&e.ctrlKey){e.preventDefault();if(!e.repeat)commandGroup(digit,true,e.shiftKey);return;}
 if([' ','tab','arrowup','arrowdown','arrowleft','arrowright','home','+','-','='].includes(k)||digit)e.preventDefault();
 if(e.repeat){keys.add(k);return;}
 if(k==='l'){
  e.preventDefault();
  const button=document.querySelector('[data-build="barricade"]');
  if(!button||button.disabled)return toast('Hightower or Frey engineers need '+BUILD_DEFS.barricade.cost+' gold per barricade.');
  button.click();return;
 }
 if(handleMenuHotkey(e))return;
 if(k==='j'&&!e.shiftKey){e.preventDefault();standardCommand();return;}
 keys.add(k);
 if(k===' '||k==='p')togglePause();else if(k==='w'){e.preventDefault();advanceAttack();}else if(k==='a'&&!e.shiftKey){
  e.preventDefault();
  if(!gesture&&!battleHud.isOpen&&!fieldWheel.open&&!ui.formMode&&!ui.aimShape&&!ui.buildMode&&!ui.standardMode&&!ui.rallyMode&&!ui.teamOrderMode&&!ui.advanceMode&&!ui.facingMode){
   ui.attackKey='tap';ui.attackPressedAt=performance.now();
  }
 }else if(k==='t'){e.preventDefault();expandNearby();}else if(k==='n'){e.preventDefault();patrolBorder();}else if(k==='e'&&!e.ctrlKey&&!e.metaKey){e.preventDefault();useHousePower();}else if(k==='q')selectArmy();else if(k==='f')findHero();else if(k==='h')hold();else if(k==='z'){e.preventDefault();beginForm();}else if(k==='d'){e.preventDefault();if(e.shiftKey)beginForm(true);else beginFacing();}else if(k==='r'){e.preventDefault();selectAllBuildings();}else if(k==='v')retreat();else if(k==='g')toggleGrid();else if(k==='tab')fitMap();else if(k==='home')home();else if(k==='+'||k==='=')zoomAt(1.2);else if(k==='-')zoomAt(1/1.2);else if(k==='x')setMode(orderMode==='attack'?'move':'attack');
 else if(digit&&!e.shiftKey)commandGroup(digit);
});
window.addEventListener('keyup',e=>{
 const k=e.key.toLowerCase();keys.delete(k);
 if(k!=='a')return;
 const tap=ui.attackKey==='tap'&&performance.now()-ui.attackPressedAt<260;
 ui.attackKey=null;
 if(tap&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.isComposing&&!document.hidden&&
    !$('helpDialog').open&&!$('housesDialog').open&&!/INPUT|SELECT|TEXTAREA/.test(e.target?.tagName||'')&&!e.target?.isContentEditable)attackNearest();
});
window.addEventListener('blur',()=>{ui.attackKey=null;cancelFlick();edgeMouse=null;keys.clear();gesture=null;ui.drag=null;ui.facingPreview=null;pointers.clear();pinch=null;});
document.addEventListener('visibilitychange',()=>{if(document.hidden){ui.attackKey=null;edgeMouse=null;cancelFlick();}if(document.hidden&&started&&!menuOpen&&game.winner===null){game.paused=true;updatePause();}lastNow=performance.now();accumulator=0;});

let townHallPortraitKey='';
let towerPortraitKey='';
function updateSelectedTower(buildings){
 const tower=buildings.length===1&&buildings[0].type==='tower'?buildings[0]:null;$('selectedTowerUpgrade').hidden=!tower;if(!tower)return;
 const details=game.towerDetails(tower.id,(game.playerTeam??0)),key=game.teams[game.playerTeam??0].color+':'+tower.id+':'+details.level+':'+!!renderer.campaignArtReady;
 $('selectedTowerName').textContent=details.label+' · Level '+details.level+' / 3';$('selectedTowerStats').textContent=num(details.hp)+' / '+num(details.maxHp)+' HP · '+details.damage+' damage · '+details.range+' range'+(game.config?.fogOfWar?' · '+game.vision.sightRadius(tower)+' sight':'');
 $('selectedTowerUpgradeDetail').textContent=details.maxed?'Maximum level · Your strongest tower.':'Next: level '+details.nextLevel+' · '+num(details.nextHp)+' maximum HP · stronger firepower and longer range.';$('upgradeTowerLabel').textContent=details.maxed?'Maximum level':'Upgrade to level '+details.nextLevel;$('upgradeTowerCost').textContent=details.maxed?'3 / 3':num(details.cost)+' gold';$('upgradeTowerButton').disabled=!started||menuOpen||game.winner!==null||!details.alive||details.maxed||game.teams[game.playerTeam??0].gold<details.cost;
 if(key!==towerPortraitKey&&renderer.structuresReady){if(typeof renderer.drawTowerPortrait==='function')renderer.drawTowerPortrait($('selectedTowerArt'),game.teams[game.playerTeam??0],details.level);else paintStructurePortrait($('selectedTowerArt'),'tower',game.teams[game.playerTeam??0]);towerPortraitKey=key;}
}
function paintTownHall(){
 const details=game.townHallDetails?.((game.playerTeam??0)),team=game.teams[game.playerTeam??0];if(!details||!renderer.structuresReady)return;
 const stage=game.buildings.find(b=>b.type==='keep'&&b.team===(game.playerTeam??0)&&b.hp>0)?.stage||1;
 const key=team.sigil+':'+stage+':'+details.level+':'+(team.teamColor||team.color)+':'+!!renderer.campaignArtReady+':'+!!renderer.cityDistricts?.atlas.frames;if(key===townHallPortraitKey&&renderer.houseArtReady)return;
 const portrait=$('townHallArt');if(typeof renderer.drawTownHallPortrait==='function')renderer.drawTownHallPortrait(portrait,team,details.level,stage);else paintStructurePortrait(portrait,'keep',team);townHallPortraitKey=key;
}
const farmLedgers=new WeakMap();
function updateFarmLedger(s){
 const income=s.manpowerRate*60,demand=s.manpowerDemand||0,net=income-demand;
 const speed=Math.round(trainingFactor(s)*100),reserve=s.manpowerReserve||0,free=Math.max(0,s.manpower-reserve);
 const seconds=net<-.01?Math.ceil(60*free/-net):0;
 const forecast=s.count>=s.cap?'Army at capacity':!demand?'No active queues':!free&&reserve?'Reserve protected':
   seconds?'Reserve in ~'+Math.floor(seconds/60)+'m '+seconds%60+'s':net<0?'Waiting for recruits':'Sustainable';
 const r=MANPOWER_RESERVE,keeps=s.keeps?KEEP_YIELD+(s.keeps-1)*3:0,cities=s.citySupply/15*CITY_YIELD;
 const fmt=v=>Number(v.toFixed(2));
 setHudText($('farmCount'),s.connectedFarms+' LINKED · '+s.farmCount+' ACTIVE');
 setHudHTML($('farmLedger'),`<b>${Math.floor(s.manpower)} / ${s.manpowerCap} Manpower</b><strong>${s.manpower>=s.manpowerCap?'Full':'+'+fmt(income)+'/min'}</strong>
  <span class="capacity-line">Demand ${fmt(demand)}/min · Net ${net>0?'+':''}${fmt(net)}/min · ${forecast}</span>
  <span>Castles +${keeps} · Cities +${cities} · Settlements +${fmt(Math.max(0,s.manpowerGross-keeps-cities))}/min</span>
  <span>${Math.round(s.manpowerEfficiency*1000)/10}% efficiency · ${s.heldVillages} village${s.heldVillages===1?'':'s'} · ${s.farmCapacity} farm slots</span>
  <span>Settlements · +${s.farmSupply} army supply · +${s.farmStorage} storage</span>`);
 setHudText($('reserveWheelButton'),'Reserve · '+reserve);
 setHudText($('farmBreakdown'),`Storage includes ${s.cap-s.farmSupply} base and city supply, ${r.base} reserve, ${s.keeps*r.castle} from castles, ${s.castleUpgrades*r.level} from upgrades and ${s.farmStorage} from allied settlements. Training speed is ${speed}% before local bonuses.`);
 $('supplyOverlayButton').setAttribute('aria-pressed',String(!!game.supplyOverlay));
 $('supplyKey').hidden=!game.supplyOverlay;
 const home=s.home,dist=f=>(f.x-home.x)**2+(f.y-home.y)**2;
 let ledger=farmLedgers.get(game);
 if(!ledger||ledger.x!==home.x||ledger.y!==home.y||ledger.first!==game.farms[0]){
   const sites=game.farms.filter(f=>!f.village).concat(farmVillages(game));
   ledger={x:home.x,y:home.y,first:game.farms[0],sites:sites.sort((a,b)=>dist(a)-dist(b))};
   farmLedgers.set(game,ledger);
 }
 const filter=$('farmFilter').value;
 const castles=game.config?.fogOfWar?game.knownCastleSites(s.id):game.castles;
 const rows=[];
 for(const site of ledger.sites){
   const v=site.farms;
   if(filter==='villages'&&!v||filter==='farms'&&v)continue;
   let f=farmView(game,v?v[0]:site,s.id);
   if(v&&f.unseen)for(const other of v){f=farmView(game,other,s.id);if(!f.unseen)break;}
   const mine=f.ownerAlliance===s.alliance,burnt=f.recoveryUntil>game.time,alert=f.contested||burnt;
   if(filter==='held'&&!mine||filter==='contested'&&!alert||filter==='cut'&&(!mine||!f.cut&&!f.excess&&f.cutAt==null))continue;
   const castle=castles.find(c=>c.id===f.castleId);
   const prefix=f.unseen?'':(f.ownerTeam===s.id?(burnt?'Rebuild · ':'Manage · '):'')+(f.prosperous?'★ ':'')+'Lv '+f.level+' · ';
   const label=f.unseen?'Scout to reveal':burnt?(f.recoveryBoosted?'2× rebuild · ':'Recovering · ')+Math.ceil(f.recoveryUntil-game.time)+'s':
     f.contested?'Raid · '+Math.floor(f.capture*100)+'%':mine?
       (f.cut?'Cut off':f.excess?'Over limit':f.cutAt!=null?'Link at risk':f.ownerTeam===s.id?'Linked':'Allied')+' · +'+fmt(f.yieldRate)+'/min':
       f.ownerTeam==null?'Restore castle':short(game.teams[f.ownerTeam].name);
   rows.push(`<button type="button" data-${v?'village':'farm'}="${site.id}" class="${alert?'contested':mine?(f.cut||f.excess?'isolated':'producing'):''}"><span>${prefix}${escapeHTML(site.name)}</span><small>${escapeHTML(label)}</small><small>${escapeHTML(castle?.name||Math.round(Math.sqrt(dist(site)))+' tiles away')}</small></button>`);
   if(filter==='near'&&rows.length===6)break;
 }
 setHudHTML($('farmList'),rows.join('')||'<small>No matching farms</small>');
}
function updateObjectivesHud(){
 const s=game.teams[game.playerTeam??0],mode=game.mode||{},teamMode=!!mode.teams,controlGoal=mode.controlGoal||0,goal=mode.objectiveGoal||0,waves=!!mode.flagWaves;
 if($('commandPanel').dataset.pane==='realm')updateFarmLedger(s);
 const objectives=(game.objectives||[]).map(o=>game.config?.fogOfWar&&!game.isVisibleTo((game.playerTeam??0),o)?{...o,progress:[],controller:null,contested:false,cooldownUntil:0,unseen:true}:o);
 $('objectiveSection').hidden=!objectives.length&&!waves;$('objectiveGoal').textContent=controlGoal?'FIRST TO '+controlGoal+'s':goal?'FIRST TO '+goal:waves?'CENTRAL FLAG WAVES':'GOLD & GUARDS';
 $('flagWaveStatus').hidden=!waves;$('flagWaveStatus').textContent=waves?'Next flag wave in '+Math.max(0,Math.ceil((game.nextFlagWaveAt||0)-game.time))+'s · '+objectives.length+' active':'';
 const rule=controlGoal?'Hold 90% of troops in the ring for cumulative crown time.':waves?'Hold a central flag for '+(mode.flagRequired||12)+'s with 90% dominance for '+(mode.flagReinforcements||12)+' troops beside your king.':(goal?'Score a point and call':'Call')+' 8 elite guards with 90% dominance for '+(mode.flagRequired||30)+'s. The guard timer rests for '+(mode.flagCooldown||20)+'s.';
 $('objectiveRule').textContent='More troops claim gold faster. Clear rival banners first. Contested flags pause income. Full rewards recover after 60s held. '+rule;
 const alliances=[...new Set(game.teams.map(t=>t.alliance))];setHudHTML($('objectiveScore'),alliances.map(a=>{const members=game.teams.filter(t=>t.alliance===a),lead=members[0],label=teamMode?'Team '+(a+1):short(lead.name),score=controlGoal?game.controlScores?.[a]:game.objectiveScores?.[a];return '<span style="--team-color:'+(lead.teamColor||lead.color)+'" title="'+escapeHTML(members.map(t=>t.name).join(' + '))+'">'+escapeHTML(label)+' <b>'+(score==null?'Unknown':controlGoal?score.toFixed(1)+' / '+controlGoal+'s':score+(goal?' / '+goal:''))+'</b></span>';}).join(''));
 const list=$('objectiveList'),buttons=[...list.querySelectorAll('[data-objective]')];
 if(buttons.length!==objectives.length||buttons.some((b,i)=>b.dataset.objective!==String(objectives[i].id))){list.innerHTML=objectives.map(o=>'<button class="objective-card" data-objective="'+escapeHTML(o.id)+'"><span class="objective-heading"><b></b><span></span></span><span class="objective-progress"><i></i></span><small class="objective-state"></small><small class="objective-rival"></small></button>').join('');}
 for(let i=0;i<objectives.length;i++){
  const o=objectives[i],button=list.children[i],yours=controlGoal?game.controlScores?.[s.alliance]||0:o.progress?.[s.alliance]||0,required=controlGoal||o.required||mode.flagRequired||30,cooldown=Math.max(0,(o.cooldownUntil||0)-game.time);
  const owner=game.teams.find(t=>t.alliance===o.ownerAlliance),perk=o.perk?FLAG_PERKS[o.perk]:null;
  const holder=owner?o.ownerAlliance===s.alliance?'Yours':teamMode?'Team '+(owner.alliance+1):short(owner.name):'Neutral';
  const claim=o.neutralize||o.capture||0;
  const status=[holder,o.contested?'Contested':null,claim?(o.neutralize?'Lowering ':'Claiming ')+Math.floor(claim*100)+'%':null,
    o.reward?'Up to '+o.reward+'g + '+o.stipend+'g/10s':null,perk?.[1],cooldown?'Guards in '+Math.ceil(cooldown)+'s':null];
  const state=o.unseen?'Outside sight · scout this standard':status.filter(Boolean).join(' · ');
  const progress=controlGoal?game.controlScores:o.progress,entries=alliances.filter(a=>(progress?.[a]||0)>0&&a!==s.alliance).sort((a,b)=>(progress[b]||0)-(progress[a]||0)),rival=entries[0],rivalTeam=game.teams.find(t=>t.alliance===rival),rivalText=rivalTeam?(teamMode?'Team '+(rival+1):short(rivalTeam.name))+': '+(progress[rival]||0).toFixed(1)+'s '+(controlGoal?'control':'saved'):'';
  button.classList.toggle('contested',!!o.contested);button.title='Click to locate '+o.name;button.querySelector('.objective-heading b').textContent=perk?o.name+' · '+perk[0]:o.name;button.querySelector('.objective-heading>span').textContent=yours.toFixed(1)+' / '+required+'s';button.querySelector('.objective-progress i').style.width=Math.min(100,yours/required*100)+'%';button.querySelector('.objective-state').textContent=state;button.querySelector('.objective-rival').textContent=rivalText;button.querySelector('.objective-rival').hidden=!rivalText;
 }
}
function updateHallHud(s){
 const hall=game.townHallDetails?.(s.id);
 if(hall){
  const health=Math.max(0,Math.min(100,hall.hp/Math.max(1,hall.maxHp)*100));$('townHallName').textContent=hall.label+' · Level '+hall.level+' / 3';$('townHallStats').textContent=num(hall.hp)+' / '+num(hall.maxHp)+' HP · '+num(hall.damage)+' damage · '+hall.range+' range';
  $('townHallHealth').style.width=health+'%';$('townHallHealth').parentElement.setAttribute('aria-valuenow',String(Math.round(health)));$('townHallHealth').classList.toggle('critical',health<30);
  $('townHallUpgradeDetail').textContent=!hall.alive?(game.mode?.kingSurvival?'No castle remains. Your army survives while your king lives.':'Your last castle has fallen.'):hall.maxed?'Maximum level · Your strongest castle.':'Next: level '+hall.nextLevel+' · '+num(hall.nextHp)+' maximum HP · +'+MANPOWER_RESERVE.level+' Manpower capacity.';
  $('townHallUpgradeLabel').textContent=hall.maxed?'Maximum level':'Upgrade to level '+hall.nextLevel;$('townHallUpgradeCost').textContent=hall.maxed?'3 / 3':num(hall.cost)+' gold';$('townHallUpgradeButton').disabled=!started||menuOpen||!s.alive||!hall.alive||hall.maxed||s.gold<hall.cost;paintTownHall();
 }
}
function updateAllianceHud(s){
 const teamMode=!!game.mode?.teams,allies=game.teams.filter(t=>t.id!==s.id&&t.alive&&game.allied(s.id,t.id));
 $('teamCommandSection').hidden=!teamMode;$('allianceName').textContent=s.teamName||'TEAM '+(s.alliance+1);$('teamAssaultButton').disabled=$('teamDefendButton').disabled=!started||menuOpen||game.winner!==null||!s.alive||!allies.length;
 $('teamAssaultButton').classList.toggle('active',ui.teamOrderMode==='assault');$('teamDefendButton').classList.toggle('active',ui.teamOrderMode==='defend');
 const order=[...(game.teamOrders||[])].reverse().find(o=>o.alliance===s.alliance&&o.expiresAt>game.time);
 $('teamOrderStatus').textContent=ui.teamOrderMode?'Click the battlefield · Esc cancels':!allies.length?'No living allied bot remains.':order?order.kind==='assault'?(order.launchAt>game.time?'Allies gathering · launch in '+Math.ceil(order.launchAt-game.time)+'s':'Allied assault underway')+' · '+Math.round(order.x)+', '+Math.round(order.y):'Allies defending · '+Math.round(order.x)+', '+Math.round(order.y):'Choose an order, then click the battlefield.';
}
function updateSitesHud(s){
 updateKingHud();
 updateObjectivesHud();
 const castles=game.config?.fogOfWar?game.knownCastleSites((game.playerTeam??0)):game.castles||[],owned=castles.filter(site=>!site.ruined&&site.team===s.id).length;
 $('castleSection').hidden=!castles.length;$('castleCount').textContent=owned+' OWNED · +'+(Math.max(0,owned-1)*60+(s.citySupply||0))+' SUPPLY';
 setHudHTML($('castleList'),castles.map(site=>{const keep=site.team===s.id&&game.byId.get(site.buildingId),progress=site.progress||[],leader=site.controller??progress.reduce((best,value,i)=>value>(progress[best]||0)?i:best,0),seconds=progress[leader]||0,owner=game.teams[site.team],claimant=game.teams.find(t=>t.alliance===leader),state=site.remembered?'Last seen · scout to confirm':!site.ruined?keep?'City '+(keep.cityLevel||1)+' · Defenses '+(keep.defenseLevel||1):owner?short(owner.name):'Owned':site.contested?'Contested · time frozen':site.controller!=null?(claimant?short(claimant.name):'Army')+' capturing':'Unoccupied ruin · time frozen';return '<button class="objective-card'+(site.contested?' contested':'')+'" data-castle="'+escapeHTML(site.id)+'" title="Locate '+escapeHTML(site.name)+'"><span class="objective-heading"><b>'+escapeHTML(site.name)+'</b><span>'+(!site.ruined?'CASTLE':seconds.toFixed(1)+' / 60s')+'</span></span>'+(site.ruined?'<span class="objective-progress"><i style="width:'+Math.min(100,seconds/60*100)+'%;background:'+(claimant?.teamColor||claimant?.color||'#c5b07b')+'"></i></span>':'')+'<small class="objective-state">'+escapeHTML(state)+'</small></button>';}).join(''));

}
function updateTrebuchetHud(troops){
 const engines=troops.filter(u=>u.trebuchetState);
 $('trebuchetOrders').hidden=!engines.length||!started||menuOpen||game.winner!==null;
 $('trebuchetSetupButton').hidden=!engines.some(u=>u.trebuchetState==='packed'&&!u.order?.setupOnArrival);
 $('trebuchetTakedownButton').hidden=!engines.some(u=>u.order?.setupOnArrival||['settingUp','deployed'].includes(u.trebuchetState));
 const parts=[];
 for(const [state,label] of [['queued','Set up at destination'],['packed','Packed'],['settingUp','Setting up'],['deployed','Deployed'],['takingDown','Taking down']]){
  const matching=engines.filter(u=>(u.order?.setupOnArrival?'queued':u.trebuchetState)===state);
  if(!matching.length)continue;
  const remaining=Math.max(...matching.map(u=>u.trebuchetRemaining||0));
  parts.push(`${engines.length>1?matching.length+' ':''}${label}${remaining>0?' '+Math.ceil(remaining)+'s':''}`);
 }
 $('trebuchetStatus').textContent=parts.join(' · ');
}
function updateProductionTimers(buildings){
 const list=$('buildingProductionTimers');
 if(!buildings.length&&list.hidden)return;
 const rows=[];
 for(const building of buildings){
  const status=game.productionStatus(building);
  if(!status)continue;
  const seconds=Math.ceil(Math.max(0,status.remaining));
  let state=seconds<60?`${seconds}s`:`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
  const unit=UNIT_DEFS[status.unit];
  let note=unit.label;
  if(status.blocked==='unique'){
   state='Dragon afield';
  }else if(status.blocked==='stopped'){
   state='Stopped';
   note+=building.trainingStopped?' · Facility paused':' · Castle paused';
  }else if(status.blocked==='reserve'){
   state='Reserved';
   note+=' · Needs '+status.manpowerCost+' above reserve';
  }else if(status.blocked==='manpower'){
   state='Waiting';
   note+=' · Needs '+status.manpowerCost+' Manpower';
  }else if(status.ready){
   state='Ready';
   if(status.blocked==='supply')note+=unit.supply>1?` · Needs ${unit.supply} free supply`:' · Waiting for free supply';
  }
  const name=buildings.length>1?BUILD_DEFS[building.type].label+' · '+note:note;
  rows.push(`<li${status.ready?' class="production-ready"':''}><span>${escapeHTML(name)}</span><strong>${state}</strong></li>`);
 }
 const empty=rows.length===0;
 if(list.hidden!==empty)list.hidden=empty;
 setHudHTML(list,rows.join(''));
}
function updateHud(shortcutPane){
 // Battlefield controls always refresh. Drawer details are also refreshed
 // synchronously on opening or invoking an action through a keyboard shortcut.
 const pane=typeof shortcutPane==='string'?shortcutPane:battleHud.isOpen?$('commandPanel').dataset.pane:null;
 const s=game.teams[game.playerTeam??0];
 setHudText($('gold'),compactGold(s.gold));
 const goldTitle=num(s.gold)+' gold';
 if($('gold').title!==goldTitle)$('gold').title=goldTitle;
 setHudText($('income'),`+${(s.income+(s.flagIncome||0)).toFixed(1)}/s`);
 setHudHTML($('army'),`${num(s.count)} <i>/ ${s.cap}</i>`);
 const stock=Math.floor(s.manpower),rate=Number((60*s.manpowerRate).toFixed(1));
 setHudHTML($('manpower'),`${stock}<i>/${s.manpowerCap}</i>`);
 const gain=stock>=s.manpowerCap?'Full':'+'+rate+'/min';
 setHudText($('manpowerIncome'),gain);
 const reserveLabel=`${stock}/${s.manpowerCap} Manpower · ${gain} · ${s.farmCount} active farms. Manage reserves and farms.`;
 if($('manpowerButton').title!==reserveLabel){
  $('manpowerButton').title=reserveLabel;
  $('manpowerButton').setAttribute('aria-label',reserveLabel);
 }
 $('manpowerButton').classList.toggle('scarce',stock<5);
 let held=0;
 for(const o of game.objectives||[])if(o.ownerAlliance===s.alliance)held++;
 const flags=held+'/'+(game.objectives?.length||0)+' flags';
 setHudText($('flagSummary'),game.objectives?.length?flags:'Objective');
 setHudText($('fieldTerritory'),percent(s)+'%');
 const incomeTitle='Average gold income · '+Math.round((s.flagIncome||0)*10)+' from flags every 10s';
 if($('income').title!==incomeTitle)$('income').title=incomeTitle;
 const mode=game.mode;
 setHudText($('fieldGoal'),mode.kingSurvival?'Protect your king':mode.controlGoal?`Crown ${Math.floor(game.controlScores?.[s.alliance]||0)}/${mode.controlGoal}s`:mode.objectiveGoal?`Flags ${game.objectiveScores?.[s.alliance]||0}/${mode.objectiveGoal}`:mode.id.endsWith('dominion')?'Hold 65%':'Take castles');
 updateHeroBeacon();
 if(pane==='settings')setHudText($('clock'),`${Math.floor(game.time/60).toString().padStart(2,'0')}:${Math.floor(game.time%60).toString().padStart(2,'0')}`);
 for(const id of ui.selected){const u=game.byId.get(id);if(!u||u.hp<=0)ui.selected.delete(id);}if(allSelected)for(const u of game.units)if(u.team===(game.playerTeam??0)&&u.hp>0)ui.selected.add(u.id);
 for(const id of ui.selectedBuildings){const b=game.byId.get(id);if(!b||b.hp<=0||b.team!==(game.playerTeam??0)||!BUILD_DEFS[b.type])ui.selectedBuildings.delete(id);}if(allBuildingsSelected)for(const b of game.buildings)if(b.team===(game.playerTeam??0)&&b.hp>0)ui.selectedBuildings.add(b.id);
 troopFilter.sync(ui.selected,isLivingSelectedUnit);
 const hasGroup=String(troopFilter.hasGroup);
 if(document.body.dataset.troopFilterGroup!==hasGroup)document.body.dataset.troopFilterGroup=hasGroup;
 const buildings=selectedBuildings();battleHud.syncSelection(buildings.length?'building':'army',buildings.length||ui.selected.size);if(ui.rallyMode&&!buildings.length)cancelBuild();
 fortPanel.sync(buildings,started&&!menuOpen&&game.winner===null);
 const troops=selected(),counts={};
 updateSiegeOrders(troops);
 for(const u of troops)counts[u.type]=(counts[u.type]||0)+1;
 updateTrebuchetHud(troops);
 if(ui.advanceMode&&(!troops.length||!s.alive||game.winner!==null))cancelBuild();
 const selectedTotal=num(troops.length);
 setHudText($('compactSelectionCount'),selectedTotal);
 const more=$('mobileOptions'),badge=more.querySelector('span');
 setHudText(badge,selectedTotal);
 const moreLabel='More troop commands · '+selectedTotal+' selected';
 if(more.getAttribute('aria-label')!==moreLabel)more.setAttribute('aria-label',moreLabel);
 for(const [id,kind] of [['troopFilterInfantry','infantry'],['troopFilterArchers','archer'],['troopFilterCavalry','cavalry'],['troopFilterAll','all']]){const active=troopFilter.active===filterCategory(kind);$(id).classList.toggle('active',active);$(id).setAttribute('aria-pressed',String(active));}
 $('mobileStandard').hidden=!troops.some(u=>u.type==='hero');$('mobilePatrol').disabled=!troops.some(u=>game.unitClass(u)==='cavalry');if(!troops.length){$('mobileOptionsMenu').hidden=true;$('mobileOptions').setAttribute('aria-expanded','false');}
 if(fieldWheel.open){
  const id=fieldWheel.structureId,mode=fieldWheel.mode;
  const detached=mode==='reserve'||mode==='farm';
  if(menuOpen||game.winner!==null||!s.alive||!detached&&(mode==='formation'?!troops.length:buildings.length!==1||!ui.selectedBuildings.has(id)))fieldWheel.close();
  else if(mode!=='formation')fieldWheel.quote(structureQuote(game,id,s.id,mode));
 }
 if(ui.aimShape&&(!troops.length||game.winner!==null||!s.alive))cancelBuild();
 $('quickFormButton').setAttribute('aria-pressed',String(!!ui.aimShape||fieldWheel.open&&fieldWheel.mode==='formation'));
 if(ui.formMode)refreshFormationPreview();
 const fieldState=formationStatus(troops,UNIT_DEFS);
 setHudText($('formationStatus'),fieldState);setHudText($('fieldFormation'),fieldState.split(' · ')[0]);
 $('quickHoldButton').setAttribute('aria-pressed',String(troops.length>0&&troops.every(u=>u.order?.mode==='hold')));
 $('quickAdvanceButton').setAttribute('aria-pressed',String(ui.advanceMode||troops.length>0&&troops.every(u=>u.order?.mode==='advance')));
 $('quickRetreatButton').setAttribute('aria-pressed',String(troops.length>0&&troops.every(u=>u.order?.retreat||u.order?.championWithdraw)));
 let activity='';
 if(counts.river_ranger){
  let approaching=0,building=0,afloat=0;
  for(const u of troops)if(u.canoe){
   if(u.canoe.phase==='approach')approaching++;
   if(u.canoe.phase==='building')building++;
   if(u.canoe.phase==='sailing')afloat++;
  }
  const states=[approaching&&approaching+' to bank',building&&building+' building',afloat&&afloat+' afloat'].filter(Boolean);
  if(states.length)activity=states.join(' · ');
  else if(troops.length===counts.river_ranger)activity='Right-click or tap river to cross';
 }
 if(counts.saltwind_axethrower===troops.length&&troops.length){
  let active=0,ready=0,next=Infinity;
  for(const u of troops){
   if(u.saltwindSprintUntil>game.time)active++;
   if(u.saltwindSprintReadyAt>game.time)next=Math.min(next,u.saltwindSprintReadyAt-game.time);
   else ready++;
  }
  activity=active?active+' sprinting':ready?ready+' sprint ready':'Sprint in '+Math.ceil(next)+'s';
 }
 const typeSummary=(activity?activity+' · ':'')+Object.entries(counts).map(([type,n])=>(type==='hero'?'Hero':UNIT_DEFS[type].label)+'\u00a0'+n).join(' · ');
 setHudText($('fieldTypes'),typeSummary);
 if($('fieldTypes').title!==typeSummary)$('fieldTypes').title=typeSummary;
 bannerBar.sync(troops);
 $('locateSelection').setAttribute('aria-label',`Find ${troops.length} selected troops`);
 $('quickPatrolButton').hidden=$('patrolButton').hidden;
 $('quickPatrolButton').disabled=$('mobilePatrol').disabled;
 $('quickPatrolButton').setAttribute('aria-pressed',String(troops.some(u=>u.order?.mode==='patrol')));
 $('quickExpandButton').setAttribute('aria-pressed',String(troops.some(u=>u.order?.mode==='expand')));
 $('quickFormationOrders').hidden=!troops.length||ui.formMode||buildings.length>0;
 setHudText($('selectionTitle'),buildings.length?buildings.length===1?BUILD_DEFS[buildings[0].type].label:`${buildings.length} buildings selected`:troops.length?`${troops.length} ${troops.length===1?'soldier':'soldiers'} under your command`:'Your army awaits');
 setHudText($('selectionDetail'),buildings.length?'Rally points & upgrades in Commands':troops.length?Object.entries(counts).map(([t,n])=>`${n} ${t==='hero'?'commander':UNIT_DEFS[t].label.toLowerCase()}`).join(' · '):'Tap a soldier or open Orders');
 updateHeroHud(troops);
 switch(pane){
  case 'army':updateMusterHud(s,stock,gain);break;
  case 'build':updateBuildHud(s);break;
  case 'orders':updateOrdersHud(s,troops,buildings,counts,fieldState,typeSummary);break;
  case 'council':updateCouncilHud(s);break;
  case 'realm':updateRealmHud(s);break;
  case 'map':setHudText($('terrainReadout'),ui.hover?terrainDescription(game.tileAt(ui.hover.x,ui.hover.y)):'Hover ground to inspect its terrain');break;
 }
}

function updateMusterHud(s,stock,gain){
 setHudHTML($('recruitReserve'),`<b>${stock} / ${s.manpowerCap} Manpower</b><strong>${gain}</strong><small>${s.manpowerReserve?'Auto training protects '+s.manpowerReserve+'. You can spend it here.':'Tap a castle to prioritize or stop automatic training.'}</small>`);
 document.querySelectorAll('[data-recruit]').forEach(b=>{
  const type=b.dataset.recruit,d=game.recruitDetails(type,game.playerTeam??0);
  const supply=d.supplyRequired??d.batch,shortSupply=s.count+supply>s.cap,fielded=d.blocked==='unique';
  const batch=$('recruitBatch-'+type),batchText=` ×${d.batch}`;
  if(batch.textContent!==batchText)batch.textContent=batchText;
  setHudHTML($('recruitCost-'+type),d.automatic?`${supply}<small>SUPPLY</small>`:`${d.cost}<small>GOLD</small>`);
  const shortManpower=s.manpower<d.manpowerCost;
  b.disabled=s.gold<d.cost||shortSupply||shortManpower||fielded||!s.alive||!d.unlocked||d.remaining>0;
  b.classList.toggle('needs-recruits',shortManpower&&d.unlocked);
  let detail=d.role;
  if(!d.unlocked)detail=d.automatic?`Hatches automatically at the ${BUILD_DEFS[d.requiredBuilding].label}`:d.house&&!d.regiment?`Build ${BUILD_DEFS[d.requiredBuilding].label} or reach City level 4`:`Build ${BUILD_DEFS[d.requiredBuilding].label} to unlock`;
  else if(fielded)detail='Dragon afield · One per army';
  else if(d.remaining>0)detail=d.automatic?`Hatches automatically in ${Math.ceil(d.remaining)}s`:`Musters in ${Math.ceil(d.remaining)}s`;
  else if(d.automatic)detail=shortSupply?`Ready to hatch · Needs ${supply} free supply`:'Ready to hatch';
  if(d.manpowerCost)detail=(shortManpower?'Need ':'')+d.manpowerCost+' Manpower · '+detail;
  const caption=b.querySelector('.action-copy>small');
  if(caption.textContent!==detail)caption.textContent=detail;
 });
}

function updateBuildHud(s){
 const structures=game.buildingStatus((game.playerTeam??0)),atStructureLimit=structures.count>=structures.cap;
 const nextStructureSlot=`Capture ${structures.nextTiles} more land ${structures.nextTiles===1?'tile':'tiles'} to unlock another structure slot.`;
 $('structureCapacity').textContent=`${num(structures.count)} / ${num(structures.cap)} STRUCTURES`;
 const meter=$('buildCapacityMeter'),ratio=Math.min(1,structures.count/Math.max(1,structures.cap));
 if(meter)meter.style.transform='scaleX('+ratio+')';
 if($('buildTreasury'))$('buildTreasury').textContent=num(s.gold);
 $('structureCapacity').title=`16 base slots + 1 per 8 owned tiles, including your keep. ${nextStructureSlot} No fixed ceiling.`;
 $('structureHint').textContent=structures.count>structures.cap?'Land lost: existing structures stay. Reclaim land or lose structures before building more.':atStructureLimit?nextStructureSlot:'16 base slots + 1 per 8 owned tiles. No fixed ceiling. Build on your land and leave room between structures.';
 $('structureHint').hidden=!atStructureLimit;
 document.querySelectorAll('[data-build]').forEach(b=>{
   const type=b.dataset.build;
   b.disabled=s.gold<BUILD_DEFS[type].cost||!s.alive||(type!=='barricade'&&atStructureLimit);
   const cost=b.querySelector('.cost');
   const shortfall=Math.ceil(BUILD_DEFS[type].cost-s.gold);
   const priceHint=shortfall>0?'Need '+shortfall+' more gold':'';
   if(cost.title!==priceHint)cost.title=priceHint;
   b.classList.toggle('short-gold',shortfall>0);
   const caption=b.querySelector('.action-copy>small'),description=buildDescription(type);
   if(caption&&caption.textContent!==description){caption.textContent=description;b.title=description;}
 });
}

function updateCouncilHud(s){
 updateHallHud(s);
 document.querySelectorAll('[data-upgrade]').forEach(b=>{const kind=b.dataset.upgrade,details=game.upgradeDetails(kind,(game.playerTeam??0)),l=details.level,max=details.max,cost=details.cost;setHudHTML($('cost-'+kind),l>=max?`MAX<small>${max} / ${max}</small>`:`${compactGold(cost)}<small>${l} / ${max}</small>`);$('upgradeEffect-'+kind).textContent=upgradeSummary(kind,details);b.title=upgradeTooltip(kind,details);b.disabled=l>=max||s.gold<cost||!s.alive;});
 const h=houseData((game.playerTeam??0)),fallback=powerData(h),status=typeof game.powerStatus==='function'?game.powerStatus((game.playerTeam??0)):{...fallback,remaining:0,ready:false};
 const mp=status.manpowerCost||0,need=s.gold<(status.cost||0)?'Need gold':s.manpower<mp?'Need '+mp+' MP':'';
 const available=!!status.ready&&!need;
 $('housePowerName').textContent=status.name||fallback.name;
 $('housePowerDescription').textContent=status.description||fallback.description;
 $('housePowerCost').textContent=[status.cost?status.cost+' gold':'',mp?mp+' MP':''].filter(Boolean).join(' · ')||'No gold cost';
 const state=status.remaining>0?Math.ceil(status.remaining)+'s':need||(available?'Ready':'Preparing');
 $('housePowerCooldown').textContent=state+(available?' · E':'');
 $('houseQuickPowerState').textContent=state;
 $('houseQuickPowerButton').title=`${status.name||fallback.name} · ${status.description||fallback.description}`;
 for(const id of ['housePowerButton','houseQuickPowerButton']){
   $(id).disabled=!started||menuOpen||!s.alive||!available;
   $(id).classList.toggle('power-ready',available);
 }
 const specialist=game.houseContent((game.playerTeam??0));setHudHTML($('housePassives'),`<b>${escapeHTML(h.playstyle||h.trait)}</b><div class="specialist-impact"><b>${escapeHTML(UNIT_DEFS[specialist.unit].label)} · ${escapeHTML(specialist.impactName||'House specialist')}</b><p>${escapeHTML(specialist.impact||'')}</p></div><div class="house-trait-label">BONUSES</div><ul>${houseAdvantages(h).map(a=>`<li>${escapeHTML(a)}</li>`).join('')}</ul><div class="house-trait-label weakness-label">WEAKNESSES</div><ul class="house-weaknesses">${houseWeaknesses(h).map(a=>`<li>${escapeHTML(a)}</li>`).join('')}</ul>`);
}

function updateOrdersHud(s,troops,buildings,counts,fieldState,typeSummary){
 updateAllianceHud(s);
 $('selectBuildingsButton').classList.toggle('active',allBuildingsSelected&&buildings.length>0);$('setRallyButton').classList.toggle('active',ui.rallyMode);
 $('buildingOrders').hidden=!buildings.length;
 updateProductionTimers(buildings);
 updateSelectedTower(buildings);
 $('buildingSelectionName').textContent=buildings.length===1?BUILD_DEFS[buildings[0].type].label:`${buildings.length} BUILDINGS SELECTED`;
 const rallyKeys=new Set(buildings.map(b=>b.rally?`${b.rally.x.toFixed(1)}, ${b.rally.y.toFixed(1)}`:'none'));
 const rallyKey=[...rallyKeys][0];$('buildingRallyStatus').textContent=ui.rallyMode?'Click land · Esc cancels':rallyKeys.size>1?'Individual rally points':rallyKey==='none'?'No rally · Troops defend their building':rallyKey?`Rally: ${rallyKey}`:'';
 $('clearRallyButton').disabled=!buildings.some(b=>b.rally)&&!(allBuildingsSelected&&s.rally);$('setRallyButton').disabled=!buildings.length;
 $('selectedCount').textContent=`${troops.length} SELECTED`;
 document.querySelectorAll('[data-formation]').forEach(button=>button.classList.toggle('active',button.dataset.formation===ui.formation));
 $('ordersFormation').textContent=fieldState;$('ordersRoster').textContent=typeSummary;
 $('lockFacingButton').setAttribute('aria-pressed',String(!!ui.formationOptions?.lockFacing));$('lockFacingButton').classList.toggle('active',!!ui.formationOptions?.lockFacing);
 $('formUpButton').disabled=$('faceInPlaceButton').disabled=!started||menuOpen||!s.alive||!troops.length;
 const ownStandard=game.standardFor((game.playerTeam??0));$('formTroopsAtStandardButton').disabled=!started||menuOpen||!s.alive||!troops.some(u=>u.type!=='hero')||!ownStandard||ownStandard.hp<=0||ownStandard.carrierId!=null||!['planted','fallen'].includes(ownStandard.state);
 $('faceOrderButton').disabled=!started||menuOpen||!s.alive||!troops.length;$('faceOrderButton').classList.toggle('active',ui.facingMode);$('faceOrderButton').setAttribute('aria-pressed',String(ui.facingMode));
 for(const button of $('commandGroups').querySelectorAll('[data-command-group]')){const key=button.dataset.commandGroup,ids=(groups.get(key)||[]).filter(id=>{const u=game.byId.get(id);return u?.team===(game.playerTeam??0)&&u.hp>0&&UNIT_DEFS[u.type];});const active=ids.length>0&&ids.length===troops.length&&ids.every(id=>ui.selected.has(id));button.classList.toggle('populated',ids.length>0);button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-label',`Group ${key}: ${ids.length} soldiers. Click recalls, Ctrl-click saves.`);button.querySelector('small').textContent=ids.length||'—';}
 const patrolling=troops.filter(u=>u.order?.mode==='patrol').length;
 $('patrolButton').disabled=!started||menuOpen||game.winner!==null||!s.alive||!troops.some(u=>game.unitClass(u)==='cavalry');$('patrolButton').classList.toggle('active',patrolling>0);$('patrolButton').setAttribute('aria-pressed',String(patrolling>0));$('patrolLabel').textContent=patrolling?'Patrolling border · '+patrolling:'Patrol border';
 const advancing=troops.filter(u=>u.order?.mode==='advance').length;
 $('advanceButton').disabled=!started||menuOpen||game.winner!==null||!s.alive||!troops.length;$('advanceButton').classList.toggle('active',ui.advanceMode||advancing>0);$('advanceButton').setAttribute('aria-pressed',String(ui.advanceMode||advancing>0));$('advanceLabel').textContent=ui.advanceMode?'Choose destination':advancing?'In formation · '+advancing:'Advance to point';
 const expanding=troops.filter(u=>u.order?.mode==='expand').length;
 $('expandButton').disabled=!started||menuOpen||game.winner!==null||!s.alive||!troops.length;
 $('expandButton').classList.toggle('active',expanding>0);$('expandButton').setAttribute('aria-pressed',String(expanding>0));
 $('expandLabel').textContent=expanding?`Expanding nearby · ${expanding}`:'Expand nearby';
 const h=houseData((game.playerTeam??0)),fallback=powerData(h),status=typeof game.powerStatus==='function'?game.powerStatus((game.playerTeam??0)):{...fallback,remaining:0,ready:false};
 const powerClasses={stag:['cavalry'],sun:['archer'],flayed:['infantry'],bear:['infantry','hero'],huntsman:['infantry']},troopPowerHouses=['wolf','dragon','stag','sun','kraken','flayed','bear','frog','huntsman'];
 const hasSelectedPower=troops.length>0&&troopPowerHouses.includes(s.sigil)&&(!powerClasses[s.sigil]||troops.some(u=>(powerClasses[s.sigil].includes(game.unitClass(u))||s.sigil==='sun'&&game.isRanged(u))));
 const selectedPower=$('selectedPowerButton');selectedPower.hidden=!hasSelectedPower;selectedPower.disabled=!started||menuOpen||!s.alive||!status.ready||s.gold<(status.cost||0);
 setHudHTML(selectedPower,`${escapeHTML(status.name||fallback.name)} <kbd>E</kbd>${status.remaining>0?` · ${Math.ceil(status.remaining)}s`:s.gold<(status.cost||0)?' · Need gold':status.ready?' · Ready':''}`);selectedPower.title=status.description||fallback.description;
 const passive=[];for(const type of Object.keys(counts)){const d=UNIT_DEFS[type];if(d.impactName)passive.push({label:type==='river_ranger'?'Canoes · Right-click or tap open river water':type==='trebuchet'?d.impactName:`${d.impactName} · Automatic`,description:d.impact});}
 if(patrolling)passive.push({label:'Border patrol · Scouting',description:'Rides the edge of your owned territory, adjusts as the border changes and engages nearby enemies, then resumes scouting. A new order cancels patrol.'});
 if(troops.some(u=>game.unitClass(u)==='cavalry'&&!UNIT_DEFS[u.type].noCharge))passive.push({label:'Charge · Automatic',description:'Conquer or attack with a straight 3-tile run-up. Flank braced spearmen.'});
 if(troops.some(u=>UNIT_DEFS[u.type].spearBrace))passive.push({label:'Spear brace · Hold H',description:'Set a facing with right-drag, then hold still to stop frontal cavalry. Rear attacks bypass the brace.'});
 if(troops.some(u=>u.backpedaling))passive.push({label:'Orderly retreat · Slower march',description:'Troops keep their facing while backing toward the destination.'});
 if(troops.some(u=>UNIT_DEFS[u.type].lanceChampion&&u.order?.mode==='move'))passive.push({label:'Champion disengage · Quicker withdrawal',description:'Champions gain 30% base movement and faster turns while withdrawing. Crowds still slow them, but they escape more easily than ordinary cavalry. Retreat V returns them to their rally point; charge again after a fresh run-up.'});
 $('selectedPassiveAbilities').textContent=passive.map(p=>p.label).join(' · ');$('selectedPassiveAbilities').title=passive.map(p=>`${p.label}: ${p.description}`).join('\n');$('selectionAbility').hidden=!hasSelectedPower&&!passive.length;
}

function updateRealmHud(s){
 setHudHTML($('land'),`${num(s.tiles)} <i>tiles</i>`);
 setHudText($('landPercent'),`${percent(s)}% OF THE REALM`);
 updateSitesHud(s);
 const alive=game.teams.filter(t=>t.alive);$('housesAlive').textContent=game.config?.fogOfWar?`${game.teams.length} BANNERS · SCOUT FOR INTEL`:`${alive.length} HOUSES`;
 const total=game.teams.reduce((a,t)=>a+t.tiles,0)||1;setHudHTML($('powerBar'),game.config?.fogOfWar?`<span style="background:${s.teamColor||s.color};width:${s.tiles/game.playable*100}%"></span><span style="background:#53625d;width:${(1-s.tiles/game.playable)*100}%"></span>`:game.teams.filter(t=>t.alive).map(t=>`<span style="background:${t.teamColor||t.color};width:${t.tiles/total*100}%"></span>`).join(''));
 const knownSoldiers=(game.config?.fogOfWar?game.knownUnits((game.playerTeam??0)):game.units).filter(u=>u.hp>0),spottedByHouse=new Map();for(const u of knownSoldiers)spottedByHouse.set(u.team,(spottedByHouse.get(u.team)||0)+1);
 setHudHTML($('houseRoster'),game.teams.map(t=>{
  const privateOpponent=game.config?.fogOfWar&&t.id!==(game.playerTeam??0)&&!game.allied((game.playerTeam??0),t.id);
  if(privateOpponent){const spotted=spottedByHouse.get(t.id)||0;return `<div class="roster-row" title="Enemy strength and plans require scouting" style="--color:${t.teamColor||t.color}"><span class="roster-dot"></span><b>${short(t.name)}<small>${spotted?'Spotted nearby':'Beyond current sight'}</small></b><span class="army-total">${spotted||'?'}</span><span class="roster-percent">Unknown</span></div>`;}

  const h=HOUSES[t.house]||t,ally=game.mode?.teams&&game.allied((game.playerTeam??0),t.id),strategy=roleLabels[t.aiPlan?.role]||t.aiPlan?.label||(typeof t.strategy==='string'?t.strategy:t.strategy?.label||t.strategy?.name||''),phase=({muster:'Gathering',advance:'Invading',objective:'Securing flag',regroup:'Regrouping',defend:'Defending',coordinate:'Coordinating',counter:'Counterattack'})[t.aiPlan?.phase]||t.aiState?.phase||t.strategy?.phase||t.phase||(t.id===(game.playerTeam??0)?'':'Preparing'),plan=[strategy,phase].filter(Boolean).join(' · '),production=t.aiPlan?.production;
  const productionText=!production?'':production.status==='built'?'Built '+production.label:production.status==='saving'?'Saving for '+production.label:production.status==='blocked'?'Needs building space':production.status==='supply'?'Army supply full':production.status==='manpower'?'Waiting for Manpower':production.status==='threat'?'Recruiting defenders':'Production ready';
  const title=(h.playstyle||h.trait)+'. Bonuses: '+houseAdvantages(h).join(' ')+' Weaknesses: '+houseWeaknesses(h).join(' ')+' Power: '+powerData(h).name+(plan?' · Plan: '+plan:'')+(t.aiPlan?.roleReason?' · '+t.aiPlan.roleReason:'')+(t.aiPlan?.label?' · House tendency: '+t.aiPlan.label:'')+(productionText?' · '+productionText+'. '+(production.reason||''):'');
  return `<div class="roster-row${t.id===(game.playerTeam??0)?' you':''}${ally?' ally':''}" title="${escapeHTML(title)}" style="--color:${t.teamColor||t.color};opacity:${t.alive?1:.3}"><span class="roster-dot"></span><b>${short(t.name)}${t.id===(game.playerTeam??0)?' · You':ally?' · Ally':''}${plan&&t.id!==(game.playerTeam??0)?'<small>'+escapeHTML(plan)+'</small>':''}${t.id!==(game.playerTeam??0)&&t.alive&&productionText?'<small class="production-plan" title="'+escapeHTML(production.reason||'')+'">'+escapeHTML(productionText)+'</small>':''}</b><span class="army-total">${t.count}</span><span class="roster-percent">${t.alive?percent(t)+'%':'Fallen'}</span></div>`;
 }).join(''));
 $('battleCount').textContent=`${num(knownSoldiers.length)} ${game.config?.fogOfWar?'KNOWN SOLDIERS':'SOLDIERS IN THE REALM'}`;
 const t=ui.hover&&game.tileAt(ui.hover.x,ui.hover.y),owner=t?knownOwner(t):-1;
 setHudText($('tileInfo'),!ui.hover?'SCROLL TO ZOOM':t?`${owner<0?'UNSCOUTED / UNCLAIMED':short(game.teams[owner].name).toUpperCase()} · ${t.x}, ${t.y}`:'THE SHIVERING SEA');
}
function checkResult(){
 const outcome=game.winner!==null?game.winner:!game.teams[game.playerTeam??0].alive?'defeat':null;
 if(outcome===null||lastResult===outcome)return;lastResult=outcome;battleHud.close();if(!game.remote)game.paused=true;updatePause();const win=game.teams[game.playerTeam??0].alive&&Number.isInteger(game.winner)&&game.allied((game.playerTeam??0),game.winner);
 $('resultEyebrow').textContent=win?'THE REALM IS UNITED':'A BANNER HAS FALLEN';$('resultTitle').textContent=win?'A crown well earned.':'The war is lost.';
 $('resultDetail').textContent=game.mode.kingSurvival?(win?'Your king survives. The rival kings have fallen, and your army claims the crown.':!game.teams[game.playerTeam??0].alive?'Your king has fallen. Kings have one life; your army has been defeated.':'A rival king claims victory. Protect your king and contest the central flags next time.'):win?`${game.mode.label} victory. ${game.mode.teams?'Your alliance':game.teams[game.playerTeam??0].name} has secured the realm with at least one castle standing.`:!game.teams[game.playerTeam??0].alive?'Your last castle has fallen. Your faction has been defeated. Raise a new banner.':`${game.teams[game.winner]?.name||'An enemy alliance'} wins ${game.mode.label}. Defend your castles and capture ruins in your next campaign.`;
 $('resultStats').innerHTML=`<div><b>${percent(game.teams[game.playerTeam??0])}%</b><small>REALM HELD</small></div><div><b>${num(game.teams[game.playerTeam??0].kills)}</b><small>FOES DEFEATED</small></div><div><b>${Math.floor(game.time/60)}:${Math.floor(game.time%60).toString().padStart(2,'0')}</b><small>CAMPAIGN TIME</small></div>`;$('resultOverlay').hidden=false;tone(win?520:140,win?'victory':'defeat',.04);
}
function drawBattlePresentation(){
 // Pointer input can arrive several times per frame. Release still flushes synchronously.
 if(pendingFormPoint&&gesture?.form)formPointer(pendingFormPoint);
 ui.advancePreview=null;
 const aiming=!!ui.attackKey&&!battleHud.isOpen&&ui.selected.size>0;
 const cue=$('attackCue');
 if(cue.hidden===aiming)cue.hidden=!aiming;
 if(aiming&&edgeMouse&&ui.hover&&!gesture){
  const p=worldToScreen(ui.hover.x,ui.hover.y,view),now=performance.now();
  // Bound hit testing while the cursor stays over a moving regiment.
  if(!ui.aimCheck||now-ui.aimCheck.time>65||Math.abs(p.x-ui.aimCheck.x)+Math.abs(p.y-ui.aimCheck.y)>6){
   const target=standardAt(p)||unitAt(p,true,false,clamp(15*view.zoom,8,22))||buildingAt(p,true,true);
   ui.aimCheck={...p,time:now,label:target?(UNIT_DEFS[target.type]?.label||BUILD_DEFS[target.type]?.label||'Standard'):null};
  }
  setHudText(cue,ui.aimCheck.label?'Focus fire · '+ui.aimCheck.label:'Attack along route · Click ground');
 }else if(!aiming)ui.aimCheck=null;
 if((ui.advanceMode||aiming)&&ui.hover&&edgeMouse&&!gesture){
  const team=game.playerTeam??0;
  let x=0,y=0,count=0;
  for(const id of ui.selected){const u=game.byId.get(id);if(u?.hp>0&&u.team===team){x+=u.x;y+=u.y;count++;}}
  if(count)ui.advancePreview={...ui.hover,fromX:x/count,fromY:y/count,valid:isPassableTile(game.tileAt(ui.hover.x,ui.hover.y))};
 }
 renderer.draw(game,view,ui);
 if(!menuOpen&&renderer.ctx)bannerBar.draw(renderer.ctx);
 if(!menuOpen&&renderer.ctx)fortPanel.draw(renderer.ctx);
 if(ui.groundTap&&!menuOpen&&renderer.ctx){
  // Give feedback now, while the second tap can still request a formation.
  const {anchor}=ui.groundTap,point=worldToScreen(anchor.x,anchor.y,view),c=renderer.ctx;
  c.save();c.setTransform(view.dpr,0,0,view.dpr,0,0);
  c.strokeStyle='#c7ffdf';c.lineWidth=2;c.beginPath();
  c.ellipse(point.x,point.y,13,7,0,0,Math.PI*2);c.stroke();c.restore();
 }
 if(!menuOpen&&(ui.flickPreview||ui.formPreview||game.placedFormations?.size)&&renderer.ctx){const c=renderer.ctx;c.save();c.setTransform(view.dpr,0,0,view.dpr,0,0);if(ui.flickPreview||ui.formPreview)drawFormationGround(c,ui.flickPreview||ui.formPreview,(x,y)=>worldToScreen(x,y,view),{handles:!ui.flickPreview});else{let cohort;
 if(game.time-(ui.orderMarker?.time??-10)<2.4)for(const id of ui.selected){
  const placement=game.byId.get(id)?.order?.placementId;
  if(placement!=null){cohort=game.placedFormations?.get(placement);break;}
 }
 if(cohort)drawFormationGround(c,cohort,(x,y)=>worldToScreen(x,y,view),{slots:false,handles:false});}c.restore();}
}
let lastBuildFrame=-Infinity;
function frame(now){
 const dt=Math.min(.1,(now-lastNow)/1000);lastNow=now;frameMs=frameMs*.95+Math.max(.001,dt*1000)*.05;fps=1000/frameMs;
 renderer.updateQuality?.(ui,fps,dt,started&&!menuOpen);
 const ratio=battlefieldPixelRatio(ui.qualityLevel,window.devicePixelRatio);
 if(view.dpr!==ratio){view.dpr=ratio;resize();}
 const advancingLocally=started&&!menuOpen&&!game.remote&&!game.paused&&game.winner===null;
 ui.localPoseMix=null;
 if(!advancingLocally){
  accumulator=0;
  if(game.captureUnitPresentation)game.captureUnitPresentation=false;
 }
 if(!menuOpen&&started){const pan=600*dt/view.zoom,mouse=mousePan(),keyX=(keys.has('arrowright')?1:0)-(keys.has('arrowleft')?1:0),keyY=(keys.has('arrowdown')?1:0)-(keys.has('arrowup')?1:0);view.x+=(keyX||mouse.x)*pan;view.y+=(keyY||mouse.y)*pan;boundCamera();
  if(edgeMouse&&(mouse.x||mouse.y||keyX||keyY)){const r=canvas.getBoundingClientRect();ui.hover=screenToWorld(edgeMouse.clientX-r.left,edgeMouse.clientY-r.top,view);}
  if(advancingLocally){
   accumulator+=dt*speed;
   const step=1/30,deadline=performance.now()+8;
   let ticks=0;
   if(accumulator>=step&&!game.captureUnitPresentation)game.captureUnitPresentation=true;
   while(accumulator>=step&&ticks<6){
    game.update(step);
    accumulator-=step;
    ticks++;
    if(performance.now()>=deadline)break;
   }
   if(ticks>=6||accumulator>step*2)accumulator=Math.min(accumulator,step);
   if(game.captureUnitPresentation&&!game.paused&&game.winner===null){
    ui.localPoseMix=Math.min(1,accumulator/step);
   }
  }
  if(!game.remote&&!game.paused&&game.winner!==null)game.updateAftermath?.(dt*speed);
  if(sound&&soundscape&&!document.hidden&&game.time!==lastBattle&&now-lastSfx>=100){soundscape.update(game,view,now);lastBattle=game.time;lastSfx=now;}
  const events=game.events.filter(e=>e.id>lastEvent);if(events.length){lastEvent=events[events.length-1].id;const important=events.find(e=>e.team===(game.playerTeam??0)&&/lost|fallen|eliminated|^Raid at |burned\..*Lost /i.test(e.text))||events.find(e=>/eliminated/.test(e.text));const reward=events.find(e=>game.allied((game.playerTeam??0),e.team)&&/Royal Guard|burned\. Production/.test(e.text));if(important){
   if(Number.isFinite(important.x)&&Number.isFinite(important.y)&&game.allied(game.playerTeam??0,important.team)){
    const alert=$('battleAlert');alert.textContent='⌖ '+important.text;alert.dataset.x=important.x;alert.dataset.y=important.y;alert.hidden=false;alert.dataset.until=now+9000;
   }else toast(important.text,true);
  }else if(reward)toast(reward.text);}
  checkResult();
 }
 const menuView=renderer.menuView;
 if(ui.standardMode&&ui.hover){const check=game.validateStandardPlacement(ui.standardMode.heroId,ui.hover.x,ui.hover.y);ui.standardPreview={...ui.hover,valid:check.ok,radius:5};}else ui.standardPreview=null;
 // The modal covers the field. Keep simulation and menu input live while
 // limiting background canvas work, then resume full rate on dismissal.
 const drawField=!battleHud.building||now-lastBuildFrame>=80;
 if(drawField){
  lastBuildFrame=battleHud.building?now:-Infinity;
  if(!menuOpen||!menuView||menuView.game!==game||menuView.x!==view.x||menuView.y!==view.y||menuView.zoom!==view.zoom||menuView.w!==view.w||menuView.h!==view.h||menuView.dpr!==view.dpr){if(game.remote&&online?.client)online.client.presentation.draw(game,now,drawBattlePresentation);else drawBattlePresentation();renderer.menuView=menuOpen?{...view,game}:null;}
 }

 if(started&&!menuOpen&&!battleHud.building&&now-lastMini>150){if($('minimapDock').offsetWidth)renderer.drawMinimap(game,$('minimap'),view);lastMini=now;}
 if(!menuOpen&&now-lastHud>220){updateHud();$('zoomLabel').textContent=Math.round(view.zoom*100)+'%';$('performance').textContent=Math.round(Math.min(240,fps))+' FPS';lastHud=now;}
 if(!$('battleAlert').hidden&&now>Number($('battleAlert').dataset.until))$('battleAlert').hidden=true;
 if(toastUntil&&now>toastUntil){$('toast').classList.remove('visible');toastUntil=0;}
 requestAnimationFrame(frame);
}
async function boot(){
 const button=$('startButton');
 button.disabled=true;
 button.textContent='PREPARING…';
 let completed=0,artFailed=false;
 try{
  const critical=[
   renderer.loadHouseEmblems('assets/house-emblems.png'),
   renderer.loadTroops('assets/troops-atlas.png'),
   renderer.loadDirectionalSheets(game,'assets/dragon/dragon-flight.webp'),
   renderer.loadDragonArt('assets/dragon/dragonspire.webp','assets/dragon/dragon-icon.webp','assets/dragon/fire-breath.webp'),
   renderer.loadStructures('assets/structures-atlas.png'),
   loadMaterials('assets/world/materials.webp'),
   renderer.loadCityArt('assets/world/cities.webp'),
   renderer.loadBattleEffects('assets/world/impacts.webp'),
   renderer.loadTerrain('assets/ground-textures.png','assets/terrain-props.png'),
   renderer.loadCampaignArt('assets/campaign-structures.png'),
   renderer.loadHouseArt(HOUSE_ART_SOURCES).then(()=>paintHousePreview()),
   renderer.loadRegimentArt(REGIMENT_ART_SOURCES),
   renderer.loadRegimentBuildings('assets/regiments/production-buildings.png'),
   renderer.loadConquestArt(CONQUEST_ART_SOURCES),
   renderer.loadReinforcementArt(REINFORCEMENT_ART_SOURCES),
   renderer.loadPikeBuildings('assets/overhaul/pike-buildings.png'),
   renderer.loadBridgeArt('assets/bridges/stone-edges.png'),
   renderer.loadPaintedBridge('assets/battlefield-slice/river-bridge.png','assets/battlefield-slice/broad-bridge.png'),
   renderer.loadBattlefieldProjectiles('assets/battlefield-slice/projectiles.png'),
   renderer.loadCavalryCharge('assets/battlefield-slice/cavalry-charge.png','assets/battlefield-slice/cavalry-directions.png'),
   renderer.loadPaintedTroops(PAINTED_TROOP_SOURCES,null,true),
   renderer.loadPaintedHeroes(HERO_ART_SOURCES,null,true)
  ];
  await Promise.all(critical.map(async task=>{
   await task;
   if(!artFailed)button.textContent='LOADING '+Math.round(100*(++completed)/critical.length)+'%';
  }));
  paintBuildingIcons();paintHousePreview();paintTownHall();
  if(game.remote)home();else fitMap();
  updateHud();
  artworkReady=true;
  campaignArmy.paint();
  online?.assetsReady();
  button.disabled=false;
  button.innerHTML='PLAY SOLO <span aria-hidden="true">→</span>';
  performance.mark('bannerlands-battle-art-ready');
  requestAnimationFrame(frame);
 }catch(error){
  artFailed=true;
  artworkReady=false;
  const failure=lastArtworkFailure();
  const detail=failure?failure.source+' · '+failure.reason:String(error?.message||error).slice(0,180);
  const message='Battle artwork could not load. '+detail+' Reload the game to retry.';
  button.textContent='RETRY BATTLE ART';button.onclick=()=>location.reload();button.disabled=false;
  $('chosenTrait').textContent=message;online?.ui.setStatus(message,{error:true});
  console.error('Battle artwork failed to load: '+detail,error);
  return;
 }
 // Keep the map playable while the remaining sheets load. Rebuild the
 // terrain and overview once when the complete set of results is known.
 renderer.deferLandscapeRefresh=true;
 const details=[
  renderer.loadCountryArt('assets/world/ground.webp','assets/world/country.webp'),
  renderer.loadLandsArt('assets/lands-atlas.png'),
  renderer.loadLandsGround('assets/lands-ground.png'),
  renderer.loadRiverMaterials('assets/battlefield-slice/river.png'),
  renderer.loadHighlandCrags('assets/battlefield-slice/highland-crags.png'),
  renderer.loadCartway('assets/battlefield-slice/cartway.png'),
  renderer.loadBattlefieldArt('assets/battlefield-slice/ground.png'),
  renderer.loadBattlefieldArt('assets/battlefield-slice/details.png',true)
 ];
 await Promise.allSettled(details);
 renderer.deferLandscapeRefresh=false;
 renderer.refreshLandscape();
 renderer.menuView=null;
 performance.mark('bannerlands-detail-art-finished');
}
// Exposed for deterministic diagnostics and recovery without changing game rules.
window.__bannerlands={get game(){return game;},view,ui,renderer,start,fitMap,home,selectArmy,get fps(){return fps;}};
if(location.protocol!=='file:')online=setupMultiplayer({getConfig:multiplayerConfig,onGame:enterOnlineCampaign,onLeave:leaveOnlineCampaign,getAssetsReady:()=>artworkReady,
 onConnection:(status,message)=>{
  const label=$('connectionStatus');label.hidden=!['reconnecting','closed'].includes(status);
  if(!label.hidden){label.textContent=status==='closed'?'Session closed · Open lobby':'Reconnecting to host…';label.title=message;}
 },
 onPending:envelope=>{
  const receipt=$('orderReceipt');receipt.dataset.seq=envelope.seq;receipt.dataset.match=envelope.matchId;receipt.hidden=false;receipt.dataset.state='pending';receipt.textContent='Order pending · Awaiting host';
 },
 onOrderResult:(result,envelope)=>{
  const receipt=$('orderReceipt');
  if(receipt.dataset.match!==envelope.matchId)return;
  if(Number(receipt.dataset.seq)===envelope.seq){
   receipt.dataset.state=result.ok?'confirmed':'rejected';
   receipt.textContent=result.ok?'Order confirmed by host':'Order rejected · '+(result.message||'Try again');
   setTimeout(()=>{if(receipt.dataset.match===envelope.matchId&&Number(receipt.dataset.seq)===envelope.seq)receipt.hidden=true;},3500);
  }else if(!result.ok)toast('Earlier order rejected · '+(result.message||'Try again'),true);
  if(ui.orderMarker?.seq===envelope.seq){if(result.ok)ui.orderMarker.pending=false;else ui.orderMarker=null;}
}});
Object.defineProperty(window.__bannerlands,'online',{get:()=>online});
if(location.protocol==='file:'){
 document.querySelector('.online-menu-actions a').hidden=true;
 $('browseLobbiesButton').hidden=true;
 $('joinInviteButton').hidden=true;
 const showHostError=()=>{
  const error=$('offlineHostError');
  error.hidden=false;
  error.querySelector('span').textContent=HOST_CONNECTION_MESSAGE;
 };
 $('hostLobbyButton').addEventListener('click',showHostError);
 if(new URLSearchParams(location.search).get('host')==='1')showHostError();
}
if('serviceWorker' in navigator&&location.protocol!=='file:'){
 const script=new URL('./sw.js',location.href).href;
 if(window.bannerlandsHost){
  const scope=new URL('.',script).href;
  // The Windows game serves its verified pack directly. Remove only the old
  // Bannerlands registration from this origin and leave browser guests alone.
  navigator.serviceWorker.getRegistration(scope).then(registration=>{
   if(registration?.scope===scope&&[registration.active,registration.waiting,registration.installing].some(worker=>worker?.scriptURL===script))return registration.unregister();
  }).catch(()=>{});
 }else navigator.serviceWorker.register(script,{type:'module'}).catch(()=>{});
}
loadRegimentPortraits();
boot();

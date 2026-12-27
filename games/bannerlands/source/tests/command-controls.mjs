import assert from 'node:assert/strict';
import {SIEGE_TRAIN} from '../../siege.js';
import fs from 'node:fs';
import vm from 'node:vm';
import {Game,HOUSES,UNIT_DEFS,BUILD_DEFS,houseRoster,houseBuildings} from '../../core.js';
import {isPassableTile} from '../../lands.js';
import {worldToScreen,screenToWorld} from '../../render.js';
import {unitPresentationMix} from '../../local-presentation.js';
import {regimentForHouse,regimentBuildingForHouse,regimentsForHouse,regimentBuildingsForHouse,regimentRequiredBuilding,houseCanBuild,houseCanRecruit,trebuchetOrderLocked} from '../../regiments.js';
import {MAX_RANKS} from '../../company-geometry.js';
import {FORMATION_PRESETS,marchSpacing,fitQuickFormation,formationPreview,formationRole,placeFormation} from '../../formation-placement.js';
import {HERO_PROFILES,heroProfile} from '../../heroes.js';
import {createTroopSelectionFilter,troopFilterShortcut} from '../../troop-selection.js';
import {structureQuote,farmAt} from '../../field-wheel.js';
import {farmVillages,farmView} from '../../farms.js';
import {manpowerCost} from '../../recruitment.js';

const source=fs.readFileSync(new URL('../../app.js',import.meta.url),'utf8');
let cases=0;
const test=(name,fn)=>{fn();cases++;console.log('PASS '+name);};
const testAsync=async(name,fn)=>{await fn();cases++;console.log('PASS '+name);};
const extract=name=>{
  let start=source.indexOf('function '+name+'(');assert.ok(start>=0,'Missing production function '+name);if(source.slice(start-6,start)==='async ')start-=6;
  const lineEnd=source.indexOf('\n',start),line=source.slice(start,lineEnd);
  if(line.trimEnd().endsWith('}'))return line;
  const end=source.indexOf('\n}',start);assert.ok(end>start,'Incomplete production function '+name);return source.slice(start,end+2);
};
const listener=(target,type)=>{
  const start=source.indexOf(target+".addEventListener('"+type+"',e=>{");assert.ok(start>=0,'Missing production '+type+' listener');
  const end=source.indexOf('\n});',start);assert.ok(end>start,'Incomplete production '+type+' listener');return source.slice(start,end+4);
};
class Element{
  constructor(id=''){this.id=id;this.hidden=false;this.open=false;this.disabled=false;this.dataset={};this.style={};this.title='';this.innerHTML='';this.children=[];this.firstChild={textContent:''};this.listeners=new Map();this.attributes=new Map();this.clicks=0;this.classList={add(){},remove(){},toggle(){}};}
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);}
  dispatch(type,event){for(const fn of this.listeners.get(type)||[])fn(event);}
  setAttribute(name,value){this.attributes.set(name,String(value));}
  getAttribute(name){return this.attributes.get(name)??null;}
  click(){this.clicks++;}
  querySelector(selector){
    if(this.id==='troopTypeButtons'||this.id==='troopFilterCavalry'){
      this.parts??=new Map();
      if(!this.parts.has(selector))this.parts.set(selector,new Element());
      return this.parts.get(selector);
    }
    return selector==='.menu-hotkey'?this.children.find(child=>child.className==='menu-hotkey')||null:selector==='.action-title'?this:null;
  }
  append(child){this.children.push(child);}
  focus(){}
  scrollIntoView(){}
  setPointerCapture(){}
  getBoundingClientRect(){return {left:0,top:0,width:800,height:600};}
}
function fixture({house=0,realMenu=false}={}){
  const game=new Game({landscape:'open',scale:'standard',enemies:1,house,seed:44277});game.units=[];game.buildings=[];game.byId.clear();
  for(const tile of game.tiles){tile.terrain='grass';tile.feature=null;tile.owner=0;}
  for(const team of game.teams){team.count=0;team.alive=true;team.cap=1000;}
  game.navigation.invalidate();
  const elements=new Map(),actions=new Map(),tabs=['army','build','council'].map(name=>{const tab=new Element();tab.dataset.tab=name;return tab;}),messages=[],effects=[],commands=[];
  const element=id=>{if(!elements.has(id))elements.set(id,new Element(id));return elements.get(id);};
  const canvas=element('battleCanvas'),win=new Element('window'),ui={selected:new Set(),selectedBuildings:new Set(),formation:'line',formationOptions:{ranks:2,width:null,lockFacing:false},formMode:false,formPreview:null,advanceMode:false,buildMode:null,rallyMode:false,teamOrderMode:null,facingMode:false,facingPreview:null,drag:null,hover:null};
  element('resultOverlay').hidden=true;
  element('mobileOptionsMenu').hidden=true;
  const context={console,MAX_RANKS,FORMATION_PRESETS,marchSpacing,clearTimeout,setTimeout,Math,Map,Set,String,Array,HOUSES,SIEGE_TRAIN,houseRoster,houseBuildings,structureQuote,farmAt,farmVillages,farmView,manpowerCost,
    fieldWheel:{open:false,close(){},show(){}},fortPanel:{fold(){},cancel(){},key:()=>false,tap:()=>false},bannerBar:{key:()=>false,tap:()=>false,hit:()=>false},HERO_PROFILES,heroProfile,UNIT_DEFS,BUILD_DEFS,isPassableTile,worldToScreen,screenToWorld,unitPresentationMix,regimentForHouse,regimentBuildingForHouse,regimentsForHouse,regimentBuildingsForHouse,regimentRequiredBuilding,houseCanBuild,houseCanRecruit,trebuchetOrderLocked,fitQuickFormation,formationPreview,formationRole,placeFormation,game,canvas,window:win,performance:{now:()=>100},standardTapBlock:null,
    troopFilter:createTroopSelectionFilter(),troopFilterShortcut,isLivingSelectedUnit:id=>{const u=game.byId.get(id);return !!(u&&u.team===(game.playerTeam??0)&&u.hp>0&&UNIT_DEFS[u.type]);},
    ui,view:{x:0,y:840,w:800,h:600,zoom:1},battleHud:{open(){},close(){},isOpen:false,touchSelect:false,syncSelection(){}},started:true,menuOpen:false,orderMode:'attack',tab:'army',allSelected:false,allBuildingsSelected:false,
    pointers:new Map(),keys:new Set(),groups:new Map(),gesture:null,pinch:null,edgeMouse:null,
    $:element,document:{body:{classList:{add(){},remove(){}}},createElement:()=>new Element(),querySelector:selector=>{if(realMenu)return selector?.startsWith('#')?element(selector.slice(1)):actions.get(selector)||null;if(!actions.has(selector))actions.set(selector,new Element(selector));return actions.get(selector);},querySelectorAll:selector=>selector==='[data-tab]'?tabs:[]},
    updateHud(){},toast:message=>messages.push(message),tone(){},initAudio(){},minZoom:()=>.05,boundCamera(){},renderer:{campaignArtReady:true,getStructureFrame:()=>({drawWidth:60,drawHeight:70})},
    placeTeamOrder:()=>effects.push('teamOrder'),terrainDescription:()=>'',
    togglePause:()=>effects.push('pause'),attackNearest:()=>effects.push('attackNearest'),advanceAttack:()=>effects.push('advance'),expandNearby:()=>effects.push('expand'),useHousePower:()=>effects.push('power'),
    selectArmy:()=>effects.push('army'),findHero:()=>effects.push('hero'),hold:()=>effects.push('hold'),selectAllBuildings:()=>effects.push('buildings'),retreat:()=>effects.push('retreat'),toggleGrid:()=>effects.push('grid'),fitMap:()=>effects.push('fit'),home:()=>effects.push('home'),zoomAt:()=>effects.push('zoom'),setMode:()=>effects.push('mode')
  };
  const actualCommand=game.command;game.command=function(...args){commands.push(args);return actualCommand.apply(this,args);};
  vm.createContext(context);
  for(const prefix of ['const MENU_TAB_KEYS=','const BUILD_HOTKEYS=','const TYPE_HOTKEYS=','const selected=','const selectedBuildings=','const clamp=','const iso=','const icons=','const icon=','const escapeHTML=']){
    const line=source.split('\n').find(line=>line.startsWith(prefix));assert.ok(line,prefix);vm.runInContext(line,context);
  }
  const actionsStart=source.indexOf('const MENU_ACTIONS='),actionsEnd=source.indexOf('\n};',actionsStart);vm.runInContext(source.slice(actionsStart,actionsEnd+3),context);
  for(const name of ['cancelFlick','queueGroundTap','sameSelection','flickFootprint','finishFlick','filterTroops','clearBuildingSelection','selectTroopType','commandGroup','cancelBuild','showTab','activateMenuAction','handleMenuHotkey','beginFacing','beginForm','refreshFormationPreview','confirmFormation','formPointer','patrolBorder','issue','issueTarget','unitScreenFoot','unitAt','buildingAt','standardAt','selectedHero','standardCommand','performStandardAction','placeStandard','cancelStandardInteraction','beginFormAtStandard','setSelectedRally','pointerPos','rememberMouse','finishPointer','bonusText','upgradeSummary','specialistTooltip','labelMenuHotkeys','buildActionLists'])vm.runInContext(extract(name),context);
  for(const name of ['configureArmySelection','filterCategory','buildDescription'])vm.runInContext(extract(name),context);
  for(const name of ['openBuildingWheel','openReserveWheel','openFarmWheel','pickSettlement','structureOrder','economyOrder','focusPoint','setCamera'])vm.runInContext(extract(name),context);
  vm.runInContext(listener('canvas','pointerdown'),context);vm.runInContext(listener('canvas','pointermove'),context);vm.runInContext(listener('window','keydown'),context);
  const cancelLine=source.split('\n').find(line=>line.startsWith("canvas.addEventListener('pointerup'"));vm.runInContext(cancelLine,context);
  vm.runInContext(listener('window','keyup'),context);
  const blurLine=source.split('\n').find(line=>line.startsWith("window.addEventListener('blur'"));vm.runInContext(blurLine,context);
  const patrolLine=source.split('\n').find(line=>line.startsWith("$('patrolButton').onclick="));assert.ok(patrolLine);vm.runInContext(patrolLine,context);
  const advanceLine=source.split('\n').find(line=>line.startsWith("$('advanceButton').onclick="));assert.ok(advanceLine);vm.runInContext(advanceLine,context);
  for(const id of ['recruitList','buildList']){
    const start=source.indexOf("$('"+id+"').addEventListener('click'");
    assert.ok(start>=0);
    vm.runInContext(source.slice(start,source.indexOf('});',start)+3),context);
  }
  const refreshMenu=()=>{
    actions.clear();const rows={};
    for(const [id,kind]of [['recruitList','recruit'],['buildList','build']]){
      rows[kind]=[];
      for(const match of element(id).innerHTML.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)){
        const button=new Element();button.innerHTML=match[2];
        for(const attribute of match[1].matchAll(/([\w-]+)(?:="([^"]*)")?/g)){
          const [name,value]=[attribute[1],attribute[2]??''];button.setAttribute(name,value);if(name==='title')button.title=value;if(name.startsWith('data-'))button.dataset[name.slice(5).replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase())]=value;
        }
        for(const attribute of ['data-recruit','data-build','data-special-recruit','data-special-build','data-regiment-recruit','data-regiment-build','data-horse-recruit','data-horse-build'])if(button.attributes.has(attribute)){const value=button.getAttribute(attribute);actions.set(value?'['+attribute+'="'+value+'"]':'['+attribute+']',button);}
        button.click=()=>{button.clicks++;element(id).dispatch('click',{target:{closest:()=>button}});};rows[kind].push(button);
      }
    }
    context.labelMenuHotkeys();return rows;
  };
  const event=(overrides={})=>({pointerId:1,button:2,pointerType:'mouse',clientX:400,clientY:300,shiftKey:false,ctrlKey:false,metaKey:false,altKey:false,repeat:false,isComposing:false,defaultPrevented:false,target:{tagName:'CANVAS'},preventDefault(){this.defaultPrevented=true;},...overrides});
  return {game,ui,context,canvas,win,element,actions,messages,effects,commands,event,refreshMenu};
}
const ids=value=>[...value].sort((a,b)=>a-b);

test('Offline unit picking follows the rendered stance without mutating game coordinates',()=>{
  const f=fixture(),unit=f.game.addUnit(0,'infantry',21,20);
  unit.previousRenderX=20.5;unit.previousRenderY=20;
  f.ui.localPoseMix=.5;
  const point=worldToScreen(20.75,20,f.context.view);
  assert.equal(f.context.unitAt(point,false,false,1,0),unit);
  assert.equal(unit.x,21);
});

test('Bolton trebuchet buttons follow selection, setup and takedown',()=>{
  const f=fixture({house:HOUSES.findIndex(h=>h.sigil==='flayed')});
  const engine=f.game.addUnit(0,'trebuchet',20,20),other=f.game.addUnit(0,'infantry',23,20);
  for(const name of ['updateTrebuchetHud','setSelectedTrebuchetDeployment'])vm.runInContext(extract(name),f.context);
  for(const id of ['trebuchetSetupButton','trebuchetTakedownButton']){
    const binding=source.split('\n').find(line=>line.startsWith("$('"+id+"').onclick="));
    vm.runInContext(binding,f.context);
  }
  const panel=f.element('trebuchetOrders'),setup=f.element('trebuchetSetupButton'),takeDown=f.element('trebuchetTakedownButton'),status=f.element('trebuchetStatus');
  f.context.updateTrebuchetHud([other]);
  assert.equal(panel.hidden,true);
  f.ui.selected=new Set([engine.id,other.id]);
  f.context.updateTrebuchetHud([engine,other]);
  assert.equal(panel.hidden,false);assert.equal(setup.hidden,false);assert.equal(takeDown.hidden,true);
  setup.onclick({shiftKey:false});f.context.updateTrebuchetHud([engine,other]);
  assert.equal(status.textContent,'Setting up 10s');assert.ok(setup.hidden&&!takeDown.hidden);
  f.game.updateUnits(10);f.context.updateTrebuchetHud([engine,other]);
  assert.equal(status.textContent,'Deployed');assert.equal(takeDown.hidden,false);
  takeDown.onclick();f.context.updateTrebuchetHud([engine,other]);
  assert.equal(status.textContent,'Taking down 5s');assert.ok(setup.hidden&&takeDown.hidden);
});

test('Shift troop filters preserve and restore the selected group, and open menus keep recruitment shortcuts',()=>{
  const f=fixture(),infantry=f.game.addUnit(0,'infantry',20,20),archer=f.game.addUnit(0,'archer',21,20),other=f.game.addUnit(0,'hero',22,20);
  f.ui.selected=new Set([infantry.id,archer.id,other.id]);
  const key=(digit,character)=>f.win.dispatch('keydown',f.event({key:character,code:'Digit'+digit,shiftKey:true}));
  key(2,'@');assert.deepEqual(ids(f.ui.selected),[archer.id]);
  key(3,'#');assert.deepEqual(ids(f.ui.selected),[]);
  key(4,'$');assert.deepEqual(ids(f.ui.selected),ids([infantry.id,archer.id,other.id]));
  key(1,'!');assert.deepEqual(ids(f.ui.selected),[infantry.id]);
  f.context.battleHud.isOpen=true;f.element('commandPanel').dataset.pane='army';key(2,'@');
  assert.deepEqual(ids(f.ui.selected),[infantry.id]);assert.equal(f.actions.get('[data-recruit="archer"]').clicks,1);
});

test('W opens advance targeting once and A charges, while Shift+W remains the siege-works shortcut',()=>{
  const f=fixture();
  const advance=f.event({key:'w',code:'KeyW'});f.win.dispatch('keydown',advance);
  assert.equal(advance.defaultPrevented,true);assert.deepEqual(f.effects,['advance']);
  f.win.dispatch('keydown',f.event({key:'w',code:'KeyW',repeat:true}));assert.deepEqual(f.effects,['advance']);
  f.element('advanceButton').onclick();assert.deepEqual(f.effects,['advance','advance']);
  f.win.dispatch('keydown',f.event({key:'a',code:'KeyA'}));assert.equal(f.effects.at(-1),'advance');
  f.win.dispatch('keyup',f.event({key:'a',code:'KeyA'}));assert.equal(f.effects.at(-1),'attackNearest');
  f.win.dispatch('keydown',f.event({key:'W',code:'KeyW',shiftKey:true}));
  assert.equal(f.actions.get('[data-build="workshop"]').clicks,1);assert.equal(f.effects.filter(x=>x==='advance').length,2);
  for(const target of [{tagName:'INPUT'},{tagName:'TEXTAREA'},{tagName:'DIV',isContentEditable:true}])f.win.dispatch('keydown',f.event({key:'w',code:'KeyW',target}));
  assert.equal(f.effects.filter(x=>x==='advance').length,2);
});

test('A + right-click issues just the marked attack, even if A comes up before the mouse',()=>{
  const f=fixture(),u=f.game.addUnit(0,'infantry',24,30);
  f.ui.selected.add(u.id);
  f.game.addUnit(1,'infantry',23,30);
  const key=()=>f.event({key:'a',code:'KeyA'});
  for(const early of [true,false]){
    f.win.dispatch('keydown',key());
    f.win.dispatch('keydown',f.event({key:'a',repeat:true}));
    f.canvas.dispatch('pointerdown',f.event());
    if(early)f.win.dispatch('keyup',key());
    f.canvas.dispatch('pointerup',f.event());
    if(!early)f.win.dispatch('keyup',key());
    assert.equal(f.commands.at(-1)[3],'attackRoute');
    assert.equal(u.order.mode,'attack');assert.equal(u.order.groupX,30);
    assert.equal(u.order.routeX,1);assert.equal(f.ui.orderMarker.mode,'attack');
    assert.ok(!f.effects.includes('attackNearest'));
  }
  assert.equal(f.commands.length,2);
  f.win.dispatch('keydown',key());f.win.dispatch('blur',f.event());f.win.dispatch('keyup',key());
  f.canvas.dispatch('pointerdown',f.event());f.canvas.dispatch('pointerup',f.event());
  assert.equal(f.commands.at(-1)[3],'move');
  f.win.dispatch('keydown',f.event({key:'A',shiftKey:true}));f.win.dispatch('keyup',key());
  assert.equal(f.actions.get('[data-build="range"]').clicks,1);
  assert.ok(!f.effects.includes('attackNearest'));
});

test('Held A focuses the clicked enemy and a long empty hold cancels',()=>{
 const f=fixture(),u=f.game.addUnit(0,'infantry',24,30),enemy=f.game.addUnit(1,'infantry',30,30);
 f.ui.selected.add(u.id);
 const key=()=>f.event({key:'a',code:'KeyA'});
 f.win.dispatch('keydown',key());
 f.canvas.dispatch('pointerdown',f.event({button:0}));
 f.win.dispatch('keyup',key());
 f.canvas.dispatch('pointerup',f.event({button:0}));
 assert.equal(u.order.targetId,enemy.id);
 f.win.dispatch('keydown',key());f.context.performance.now=()=>500;
 f.win.dispatch('keyup',key());
 assert.ok(!f.effects.includes('attackNearest'));
});

test('T expands once, while Shift+T builds and text editing cannot issue orders',()=>{
  const f=fixture();
  f.win.dispatch('keydown',f.event({key:'t'}));
  f.win.dispatch('keydown',f.event({key:'t',repeat:true}));
  f.win.dispatch('keydown',f.event({key:'T',shiftKey:true}));
  for(const key of ['t','a','n'])f.win.dispatch('keydown',f.event({key,target:{tagName:'INPUT'}}));
  f.win.dispatch('keyup',f.event({key:'a'}));
  assert.deepEqual(f.effects,['expand']);
  assert.equal(f.actions.get('[data-build="tower"]').clicks,1);
});

test('Advance waits for a battlefield point and uses only selected living owned troops',()=>{
  const f=fixture(),a=f.game.addUnit(0,'infantry',20,20),b=f.game.addUnit(0,'archer',21,20),enemy=f.game.addUnit(1,'infantry',25,20),dead=f.game.addUnit(0,'infantry',22,20);dead.hp=0;
  f.ui.selected=new Set([a.id,b.id,enemy.id,dead.id]);f.ui.formation='wedge';f.context.orderMode='move';f.ui.buildMode='barracks';f.ui.orderMarker={x:0,y:0};
  const calls=[];f.game.advance=(...args)=>{calls.push(args);return {ok:true,message:'Advance together.'};};
  for(const name of ['advanceAttack','placeAdvance'])vm.runInContext(extract(name),f.context);
  f.context.advanceAttack();
  assert.equal(calls.length,0);assert.equal(f.ui.advanceMode,true);assert.equal(f.element('buildBanner').hidden,false);
  assert.equal(f.ui.buildMode,null);
  const point={button:0,clientX:456,clientY:356};
  f.canvas.dispatch('pointerdown',f.event(point));assert.equal(calls.length,0);
  f.canvas.dispatch('pointerup',f.event(point));
  assert.equal(calls.length,1);assert.deepEqual(ids(calls[0][0]),ids([a.id,b.id]));assert.equal(calls[0][1],'wedge');
  assert.deepEqual({...calls[0][3]},{x:33,y:31});
  assert.equal(f.context.orderMode,'move');assert.equal(f.ui.advanceMode,false);assert.equal(f.element('buildBanner').hidden,true);assert.equal(f.messages.at(-1),'Advance together.');
  assert.deepEqual(ids(f.ui.selected),ids([a.id,b.id,enemy.id,dead.id]));
  for(const cancel of [()=>f.win.dispatch('keydown',f.event({key:'Escape'})),()=>{f.canvas.dispatch('pointerdown',f.event());f.canvas.dispatch('pointerup',f.event());}]){
    f.context.advanceAttack();assert.equal(f.ui.advanceMode,true);cancel();
    assert.equal(f.ui.advanceMode,false);assert.equal(calls.length,1);assert.deepEqual(ids(f.ui.selected),ids([a.id,b.id,enemy.id,dead.id]));
  }
  f.context.advanceAttack();
  const touch={...point,pointerType:'touch'};
  f.canvas.dispatch('pointerdown',f.event(touch));
  f.canvas.dispatch('pointermove',f.event({...touch,clientX:485}));
  f.canvas.dispatch('pointerup',f.event({...touch,clientX:485}));
  assert.equal(calls.length,1);assert.equal(f.ui.advanceMode,true);
  const tap={...touch,clientX:420,clientY:325};
  const expected=screenToWorld(tap.clientX,tap.clientY,f.context.view);
  f.canvas.dispatch('pointerdown',f.event(tap));f.canvas.dispatch('pointerup',f.event(tap));
  assert.equal(calls.length,2);assert.deepEqual({...calls[1][3]},expected);assert.equal(f.ui.advanceMode,false);
  f.ui.selected.clear();f.context.advanceAttack();assert.equal(calls.length,2);assert.ok(f.messages.at(-1).includes('Select soldiers'));
  f.ui.selected.add(a.id);f.context.menuOpen=true;f.context.advanceAttack();assert.equal(calls.length,2);
});

test('Right-drag issues one order at the pressed destination with normalized world-space facing',()=>{
  const f=fixture(),u=f.game.addUnit(0,'infantry',28.5,30.5);f.ui.selected.add(u.id);
  f.canvas.dispatch('pointerdown',f.event());f.canvas.dispatch('pointermove',f.event({clientX:484,clientY:342}));
  assert.ok(f.ui.facingPreview);assert.equal(f.ui.facingPreview.spacing,.62);assert.equal(f.ui.facingPreview.x,30);assert.equal(f.ui.facingPreview.y,30);assert.ok(Math.abs(f.ui.facingPreview.faceX-1)<1e-9);assert.ok(Math.abs(f.ui.facingPreview.faceY)<1e-9);assert.equal(f.commands.length,0);
  assert.equal(f.context.view.x,0);assert.equal(f.context.view.y,840,'A formation-facing drag must not pan the camera.');
  f.canvas.dispatch('pointerup',f.event({clientX:484,clientY:342}));assert.equal(f.commands.length,1);
  const [,x,y,mode,formation,facing]=f.commands[0];assert.equal(x,30);assert.equal(y,30);assert.equal(mode,'move');assert.equal(formation,'line');assert.ok(Math.abs(facing.x-1)<1e-9);assert.ok(Math.abs(facing.y)<1e-9);
  assert.equal(u.order.groupX,30);assert.equal(u.order.groupY,30);assert.ok(Math.abs(u.order.facingX-1)<1e-9);assert.equal(f.ui.facingPreview,null);
});

test('Simple right-click moves, while the directional button and D never turn left-drag selection into an order',()=>{
  const f=fixture(),u=f.game.addUnit(0,'infantry',28.5,30.5);f.ui.selected.add(u.id);
  f.canvas.dispatch('pointerdown',f.event());f.canvas.dispatch('pointerup',f.event());assert.equal(f.commands.length,1);assert.equal(f.commands[0][3],'move');assert.equal(f.commands[0][5],null);assert.equal(u.order.facingX,undefined);
  for(const explain of [()=>f.context.beginFacing(),()=>f.win.dispatch('keydown',f.event({key:'d',code:'KeyD'}))]){
    explain();f.canvas.dispatch('pointerdown',f.event({button:0}));f.canvas.dispatch('pointermove',f.event({button:0,clientX:300,clientY:260}));assert.ok(f.ui.drag);assert.equal(f.ui.facingPreview,null);f.canvas.dispatch('pointerup',f.event({button:0,clientX:300,clientY:260}));
    assert.equal(f.commands.length,1);assert.deepEqual(ids(f.ui.selected),[u.id]);
  }
});

test('Right-click orders every selected troop even when it also closes the command drawer',()=>{
  const f=fixture(),troops=Array.from({length:480},(_,i)=>f.game.addUnit(0,'infantry',20+i%20*.3,22+Math.floor(i/20)*.3));
  f.ui.selected=new Set(troops.map(u=>u.id));f.context.battleHud.isOpen=true;
  f.canvas.dispatch('pointerdown',f.event());f.canvas.dispatch('pointerup',f.event());
  assert.equal(f.commands.length,1);assert.equal(f.commands[0][3],'move');
  for(const u of troops){assert.equal(u.order.mode,'move');assert.equal(u.order.groupX,30);assert.equal(u.order.groupY,30);}
  f.canvas.dispatch('pointerdown',f.event({button:0}));f.canvas.dispatch('pointerup',f.event({button:0}));
  assert.equal(f.ui.selected.size,troops.length,'A primary click may still just close the drawer.');assert.equal(f.commands.length,1);
});

test('Right-drag that returns to its anchor still issues a move order',()=>{
  const f=fixture(),u=f.game.addUnit(0,'infantry',28.5,30.5);f.ui.selected.add(u.id);
  f.canvas.dispatch('pointerdown',f.event());f.canvas.dispatch('pointermove',f.event({clientX:420,clientY:310}));f.canvas.dispatch('pointermove',f.event());f.canvas.dispatch('pointerup',f.event());
  assert.equal(f.commands.length,1);assert.equal(f.commands[0][3],'move');assert.equal(f.commands[0][5],null);assert.equal(u.order.groupX,30);assert.equal(u.order.groupY,30);assert.equal(u.order.facingX,undefined);
});

test('Right-clicking enemy building artwork targets that building even when it also closes the drawer',()=>{
  for(const type of ['barracks','keep','tower']){
    const f=fixture(),u=f.game.addUnit(0,'infantry',26,30),building=f.game.addBuilding(1,type,30,30);f.ui.selected.add(u.id);f.context.battleHud.isOpen=true;
    // Click the top of the building sprite, several world cells above its ground tile.
    const click=f.event({clientX:400,clientY:250});f.canvas.dispatch('pointerdown',click);f.canvas.dispatch('pointerup',click);
    assert.equal(f.commands.length,1,type);assert.equal(u.order.mode,'attack',type);assert.equal(u.order.targetId,building.id,type);assert.equal(u.target,building,type);
    assert.equal(f.ui.orderMarker.x,building.x);assert.equal(f.ui.orderMarker.y,building.y);assert.equal(f.ui.orderMarker.mode,'attack');assert.deepEqual(ids(f.ui.selected),[u.id]);
  }
});

test('Painted dragon wings can be selected and targeted without capturing clicks in transparent space or fog',()=>{
  const f=fixture({house:HOUSES.findIndex(h=>h.sigil==='dragon')});
  const dragon=f.game.addUnit(0,'dragon',30,30);
  const wing={x:340,y:245},gap={x:335,y:245};
  f.context.renderer.dragonContainsScreenPoint=(_unit,_game,_foot,p)=>p.x===wing.x&&p.y===wing.y;
  assert.equal(f.context.unitAt(wing),dragon);
  assert.equal(f.context.unitAt(gap),null);
  f.game.teams[1].sigil='dragon';
  const foe=f.game.addUnit(1,'dragon',31,30);
  f.game.isVisibleTo=()=>true;
  assert.equal(f.context.unitAt(wing,true,true),foe);
  f.game.isVisibleTo=()=>false;
  assert.equal(f.context.unitAt(wing,true,true),null);
});

test('Right-click ignores allied, hidden, destroyed and eliminated buildings as attack targets',()=>{
  for(const state of ['own','allied','hidden','destroyed','eliminated']){
    const f=fixture(),u=f.game.addUnit(0,'infantry',26,30),building=f.game.addBuilding(state==='own'?0:1,'barracks',30,30);f.ui.selected.add(u.id);
    if(state==='allied')f.game.teams[1].alliance=f.game.teams[0].alliance;
    if(state==='hidden'){f.game.config.fogOfWar=true;f.game.isVisibleTo=()=>false;}
    if(state==='destroyed')building.hp=0;
    if(state==='eliminated')f.game.teams[1].alive=false;
    const click=f.event({clientX:400,clientY:250});f.canvas.dispatch('pointerdown',click);f.canvas.dispatch('pointerup',click);
    assert.equal(f.commands.length,1,state);assert.equal(u.order.mode,'move',state);assert.equal(u.order.targetId,undefined,state);assert.equal(u.target,null,state);
  }
});

test('Right-drag from enemy building artwork remains a facing move and building selection still sets rally',()=>{
  const f=fixture(),u=f.game.addUnit(0,'infantry',26,30),enemy=f.game.addBuilding(1,'barracks',30,30);f.ui.selected.add(u.id);
  const click=f.event({clientX:400,clientY:250});f.canvas.dispatch('pointerdown',click);f.canvas.dispatch('pointermove',f.event({clientX:484,clientY:292}));f.canvas.dispatch('pointerup',f.event({clientX:484,clientY:292}));
  assert.equal(f.commands.length,1);assert.equal(u.order.mode,'move');assert.equal(u.order.targetId,undefined);assert.ok(Number.isFinite(u.order.facingX));
  const own=f.game.addBuilding(0,'barracks',20,20);f.ui.selected.clear();f.ui.selectedBuildings.add(own.id);
  f.canvas.dispatch('pointerdown',click);f.canvas.dispatch('pointerup',click);assert.equal(f.commands.length,1);assert.ok(own.rally);assert.notEqual(own.rally.y,enemy.y);
});

test('Enemy building hit testing uses the owning house artwork and follows camera zoom',()=>{
  const f=fixture(),enemy=f.game.addBuilding(1,'barracks',30,30);f.context.view.zoom=2;
  let house=null;f.context.renderer.getStructureFrame=(type,sigil)=>{house=sigil;return{drawWidth:120,drawHeight:100};};
  assert.equal(f.context.buildingAt({x:510,y:150},true),enemy);assert.equal(house,f.game.teams[1].sigil);
  assert.equal(f.context.buildingAt({x:530,y:150},true),null);assert.equal(f.context.buildingAt({x:400,y:250}),null);
});

test('Cancel, Escape and lost focus discard a facing preview without issuing an order',()=>{
  for(const interruption of ['pointercancel','Escape','blur']){
    const f=fixture(),u=f.game.addUnit(0,'infantry',28.5,30.5);f.ui.selected.add(u.id);
    f.canvas.dispatch('pointerdown',f.event());f.canvas.dispatch('pointermove',f.event({clientX:484,clientY:342}));
    if(interruption==='pointercancel')f.canvas.dispatch('pointercancel',f.event());else if(interruption==='Escape')f.win.dispatch('keydown',f.event({key:'Escape',code:'Escape'}));else f.win.dispatch('blur',f.event());
    f.canvas.dispatch('pointerup',f.event({clientX:484,clientY:342}));assert.equal(f.commands.length,0,interruption);assert.equal(f.ui.facingPreview,null,interruption);
  }
});

test('Building-only right-click sets its rally, while right-drag never pans or changes a rally',()=>{
  const f=fixture(),building=f.game.addBuilding(0,'barracks',25.5,25.5);f.ui.selectedBuildings.add(building.id);f.context.battleHud.isOpen=true;
  f.canvas.dispatch('pointerdown',f.event());f.canvas.dispatch('pointerup',f.event());assert.equal(f.commands.length,0);assert.equal(building.rally.x,30);assert.equal(building.rally.y,30);
  const before={...building.rally},camera={...f.context.view};f.canvas.dispatch('pointerdown',f.event());f.canvas.dispatch('pointermove',f.event({clientX:484,clientY:342}));assert.ok(f.ui.facingPreview);assert.equal(f.ui.facingPreview.count,0);f.canvas.dispatch('pointerup',f.event({clientX:484,clientY:342}));
  assert.deepEqual(building.rally,before);assert.equal(f.commands.length,0);assert.equal(f.ui.facingPreview,null);assert.deepEqual(f.context.view,camera);
});

test('Only middle-drag pans; an empty-selection right-drag remains a facing preview without commanding anything',()=>{
  const f=fixture(),camera={...f.context.view};f.canvas.dispatch('pointerdown',f.event());f.canvas.dispatch('pointermove',f.event({clientX:484,clientY:342}));assert.ok(f.ui.facingPreview);assert.equal(f.ui.facingPreview.count,0);f.canvas.dispatch('pointerup',f.event({clientX:484,clientY:342}));assert.deepEqual(f.context.view,camera);assert.equal(f.commands.length,0);
  f.canvas.dispatch('pointerdown',f.event({button:1}));f.canvas.dispatch('pointermove',f.event({button:1,clientX:484,clientY:342}));f.canvas.dispatch('pointerup',f.event({button:1,clientX:484,clientY:342}));assert.equal(f.context.view.x,camera.x-84);assert.equal(f.context.view.y,camera.y-42);assert.equal(f.commands.length,0);
});

test('Left-drag always selects and right-drag always faces, including during placement and rally modes',()=>{
  for(const mode of ['buildMode','rallyMode','teamOrderMode']){
    const f=fixture(),u=f.game.addUnit(0,'infantry',28.5,30.5);f.ui[mode]=mode==='buildMode'?'barracks':mode==='teamOrderMode'?'assault':true;
    f.canvas.dispatch('pointerdown',f.event({button:0}));f.canvas.dispatch('pointermove',f.event({button:0,clientX:300,clientY:260}));assert.ok(f.ui.drag,mode);assert.equal(f.ui.facingPreview,null);f.canvas.dispatch('pointerup',f.event({button:0,clientX:300,clientY:260}));assert.deepEqual(ids(f.ui.selected),[u.id],mode);assert.equal(f.commands.length,0);assert.equal(f.effects.includes('teamOrder'),false);assert.equal(f.game.buildings.length,0);
    f.canvas.dispatch('pointerdown',f.event());f.canvas.dispatch('pointermove',f.event({clientX:484,clientY:342}));assert.ok(f.ui.facingPreview,mode);f.canvas.dispatch('pointerup',f.event({clientX:484,clientY:342}));assert.equal(f.commands.length,1,mode);assert.ok(Math.abs(f.commands[0][5].x-1)<1e-9);assert.equal(f.ui[mode],mode==='buildMode'||mode==='teamOrderMode'?null:false);assert.equal(f.game.buildings.length,0);
  }
});

test('Patrol N and the patrol button command only selected cavalry and preserve ordinary infantry orders',()=>{
  for(const trigger of [f=>f.win.dispatch('keydown',f.event({key:'n',code:'KeyN'})),f=>f.element('patrolButton').onclick()]){
    const f=fixture(),horse=f.game.addUnit(0,'cavalry',28.5,30.5),foot=f.game.addUnit(0,'infantry',29,31);f.game.hold([foot.id]);const old=foot.order;f.ui.selected=new Set([horse.id,foot.id]);trigger(f);assert.equal(horse.order.mode,'patrol');assert.equal(foot.order,old);assert.equal(f.commands.length,0);
  }
  const f=fixture(),foot=f.game.addUnit(0,'infantry',29,31);f.ui.selected.add(foot.id);f.context.patrolBorder();assert.ok(f.messages.at(-1).includes('Select cavalry'));assert.equal(foot.order,null);
});

test('Type selection filters living owned classes including house specialists and existing spear factions',()=>{
  const f=fixture(),types=['infantry','winter_guard','dread_pike','bridge_warden','archer','gilded_crossbow','cavalry','thorn_lancer','siege','beacon_engineer','hero'],own=types.map((type,i)=>f.game.addUnit(0,type,20+i,30)),foreign=f.game.addUnit(1,'dread_pike',20,31),dead=f.game.addUnit(0,'infantry',21,31);dead.hp=0;
  const building=f.game.addBuilding(0,'barracks',20,20);building.rally={x:40,y:40};f.ui.selectedBuildings.add(building.id);const orders=own.map(u=>u.order);
  f.context.selectTroopType('infantry');assert.deepEqual(ids(f.ui.selected),ids(own.filter(u=>f.game.unitClass(u)==='infantry').map(u=>u.id)));assert.equal(f.ui.selectedBuildings.size,0);
  f.context.selectTroopType('spears');assert.deepEqual(ids(f.ui.selected),ids(own.filter(u=>UNIT_DEFS[u.type].spearBrace).map(u=>u.id)));assert.ok(!f.ui.selected.has(foreign.id)&&!f.ui.selected.has(dead.id));
  f.context.selectTroopType('archer',true);assert.deepEqual(ids(f.ui.selected),ids(own.filter(u=>UNIT_DEFS[u.type].spearBrace||f.game.unitClass(u)==='archer').map(u=>u.id)));
  for(let i=0;i<own.length;i++)assert.equal(own[i].order,orders[i]);assert.deepEqual(building.rally,{x:40,y:40});
});

test('Nine command groups store, add and recall only living owned soldiers without changing orders or rallies',()=>{
  const f=fixture(),a=f.game.addUnit(0,'infantry',20,30),b=f.game.addUnit(0,'cavalry',21,30),foreign=f.game.addUnit(1,'archer',22,30),dead=f.game.addUnit(0,'infantry',23,30),building=f.game.addBuilding(0,'barracks',20,20);dead.hp=0;building.rally={x:40,y:40};a.order={x:45,y:45,mode:'move'};b.order={x:46,y:45,mode:'hold'};const orders=[a.order,b.order];
  for(let number=1;number<=9;number++){
    f.ui.selected=new Set([a.id,foreign.id,dead.id,building.id]);f.context.commandGroup(number,true);assert.deepEqual(ids(f.context.groups.get(String(number))),[a.id]);
    f.ui.selected=new Set([b.id]);f.context.commandGroup(number,true,true);assert.deepEqual(ids(f.context.groups.get(String(number))),ids([a.id,b.id]));
    f.ui.selected.clear();f.ui.selectedBuildings.add(building.id);f.context.commandGroup(number);assert.deepEqual(ids(f.ui.selected),ids([a.id,b.id]));assert.equal(f.ui.selectedBuildings.size,0);
  }
  b.hp=0;f.ui.selected.clear();f.context.commandGroup(9);assert.deepEqual(ids(f.ui.selected),[a.id]);assert.equal(a.order,orders[0]);assert.equal(b.order,orders[1]);assert.deepEqual(building.rally,{x:40,y:40});assert.equal(f.commands.length,0);
});

test('Shift-letter building shortcuts select the correct building while numeric build shortcuts cannot place one',()=>{
  const f=fixture(),mapping={b:'[data-build="barracks"]',a:'[data-build="range"]',s:'[data-build="stables"]',t:'[data-build="tower"]',w:'[data-build="workshop"]',h:'[data-special-build]'};
  for(const [letter,selector]of Object.entries(mapping)){
    const e=f.event({key:letter.toUpperCase(),code:'Key'+letter.toUpperCase(),shiftKey:true});assert.equal(f.context.handleMenuHotkey(e),true);assert.equal(f.context.tab,'build');assert.equal(f.actions.get(selector).clicks,1);assert.equal(e.defaultPrevented,true);
  }
  const clicks=[...f.actions.values()].reduce((sum,b)=>sum+b.clicks,0);f.context.handleMenuHotkey(f.event({key:'!',code:'Digit1',shiftKey:true}));assert.equal([...f.actions.values()].reduce((sum,b)=>sum+b.clicks,0),clicks);assert.ok(f.messages.at(-1).includes('Shift + B'));
});

test('Alt-type hotkeys and Ctrl command groups avoid menu and battle key conflicts',()=>{
  const f=fixture(),archer=f.game.addUnit(0,'gilded_crossbow',20,30),horse=f.game.addUnit(0,'thorn_lancer',21,30),spear=f.game.addUnit(0,'dread_pike',22,30);
  f.win.dispatch('keydown',f.event({key:'a',code:'KeyA',altKey:true}));assert.deepEqual(ids(f.ui.selected),[archer.id]);assert.equal(f.effects.length,0);assert.equal(f.context.tab,'army');
  f.win.dispatch('keydown',f.event({key:'c',code:'KeyC',altKey:true,shiftKey:true}));assert.deepEqual(ids(f.ui.selected),ids([archer.id,horse.id]));assert.equal(f.context.tab,'army');
  f.win.dispatch('keydown',f.event({key:'9',code:'Digit9',ctrlKey:true}));assert.deepEqual(ids(f.context.groups.get('9')),ids([archer.id,horse.id]));
  f.ui.selected=new Set([spear.id]);f.win.dispatch('keydown',f.event({key:'9',code:'Digit9',ctrlKey:true,shiftKey:true}));assert.deepEqual(ids(f.context.groups.get('9')),ids([archer.id,horse.id,spear.id]));
  f.ui.selected.clear();f.win.dispatch('keydown',f.event({key:'9',code:'Digit9'}));assert.deepEqual(ids(f.ui.selected),ids([archer.id,horse.id,spear.id]));assert.equal(f.effects.length,0);assert.equal(f.commands.length,0);
});

test('All sixteen houses have matching recruitment, structures and keyboard shortcuts',()=>{
  const expectedRegiments={wolf:'winter_pikeman',lion:'shield_bearer',dragon:'dragon',rose:'thornwall_pikeman',bear:'lance_champion',sun:'lance_champion',falcon:'lance_champion',flayed:'trebuchet',beacon:'trebuchet',bone:'giant',fish:'sharpshooter',stag:'stormbreaker',kraken:'saltwind_axethrower',bridge:'tollhouse_crossbow',frog:'crannog_spearhand',huntsman:'hornhill_halberdier'};
  for(let house=0;house<HOUSES.length;house++){
    const f=fixture({house,realMenu:true}),sigil=HOUSES[house].sigil,regiment=expectedRegiments[sigil]||null,building=regimentBuildingForHouse(sigil),original=f.game.houseContent(0);
    assert.equal(regimentForHouse(sigil),regiment);f.context.buildActionLists();const rows=f.refreshMenu();
    if(sigil==='bone'){
      assert.deepEqual(rows.recruit.map(b=>b.dataset.recruit),['freefolk_spear','freefolk_slinger','freefolk_archer','giant']);
      assert.deepEqual(rows.build.map(b=>b.dataset.build),['spear_camp','range','tower','warband_camp','giant_camp']);
      assert.match(rows.build[0].title,/Hide Spearmen/);
      assert.match(rows.build[1].title,/Hunter Archers/);
      assert.match(rows.build[3].title,/Stone Slingers/);
      assert.deepEqual(rows.recruit.map(b=>b.getAttribute('aria-keyshortcuts')),['Shift+1','Shift+2','Shift+3','Shift+4']);
      assert.deepEqual(rows.build.map(b=>b.getAttribute('aria-keyshortcuts')),['Shift+B','Shift+A','Shift+T','Shift+H','Shift+J']);
      f.win.dispatch('keydown',f.event({key:'B',code:'KeyB',shiftKey:true}));
      assert.equal(f.ui.buildMode,'spear_camp');
      f.context.showTab('army');
      assert.equal(f.ui.buildMode,null);
      f.game.addBuilding(0,'warband_camp',40.5,40.5);f.game.teams[0].gold=1000;
      f.win.dispatch('keydown',f.event({key:'@',code:'Digit2',shiftKey:true}));
      assert.equal(f.game.group(0).length,9);
      assert.ok(f.game.group(0).every(u=>u.type==='freefolk_slinger'));
      f.game.addUnit(0,'freefolk_archer',42,40);
      f.win.dispatch('keydown',f.event({key:'c',code:'KeyC',altKey:true}));
      assert.equal(f.ui.selected.size,9);
      f.win.dispatch('keydown',f.event({key:'a',code:'KeyA',altKey:true}));
      assert.equal(f.ui.selected.size,1);
      continue;
    }
    assert.deepEqual(rows.recruit.map(button=>button.dataset.recruit),['infantry','archer','cavalry',sigil==='sun'?'sun_horse_archer':'siege',original.unit,...regimentsForHouse(sigil).filter(type=>type!=='sun_horse_archer'),...Object.keys(SIEGE_TRAIN)].filter(type=>houseCanRecruit(type,sigil)));
    assert.deepEqual(rows.build.map(button=>button.dataset.build),['barracks','range','stables','tower',sigil==='sun'?'sunbow_corral':'workshop',original.building,...regimentBuildingsForHouse(sigil).filter(type=>type!=='sunbow_corral'),...(['bridge','beacon'].includes(sigil)?['barricade']:[])].filter(type=>houseCanBuild(type,sigil)));
    assert.equal(rows.recruit.length,(regiment?6:5)+Object.keys(SIEGE_TRAIN).length);assert.equal(rows.build.length,(regiment?7:6)+Number(['bridge','beacon'].includes(sigil)));
    assert.equal(rows.recruit[4].attributes.has('data-special-recruit'),true);assert.equal(rows.build[5].attributes.has('data-special-build'),true);
    assert.equal(rows.recruit[4].getAttribute('aria-keyshortcuts'),'Shift+5');assert.equal(rows.build[5].getAttribute('aria-keyshortcuts'),'Shift+H');
    f.context.showTab('army');assert.ok(f.element('menuShortcutHint').textContent.startsWith('Shift+1–'+(regiment?6:5)));
    if(regiment){
      assert.equal(rows.recruit[5].dataset.recruit,regiment);assert.equal(rows.recruit[5].attributes.has('data-regiment-recruit'),true);assert.equal(rows.recruit[5].getAttribute('aria-keyshortcuts'),'Shift+6');
      assert.equal(rows.build[6].dataset.build,building);assert.equal(rows.build[6].attributes.has('data-regiment-build'),true);assert.equal(rows.build[6].getAttribute('aria-keyshortcuts'),'Shift+J');
      assert.ok(rows.recruit[5].innerHTML.includes('Requires '+BUILD_DEFS[building].label));assert.equal(BUILD_DEFS[building].house,sigil);
      f.game.teams[0].gold=100000;const producer=f.game.addBuilding(0,building,40.5,40.5);
      if(regiment==='dragon'){producer.spawnTimer=120;producer.musterCooldown=0;}
    }else{assert.equal(f.actions.has('[data-regiment-recruit]'),false);assert.equal(f.actions.has('[data-regiment-build]'),false);}
    f.win.dispatch('keydown',f.event({key:'^',code:'Digit6',shiftKey:true}));
    assert.equal(f.game.units.length,regiment?UNIT_DEFS[regiment].batch:0);assert.ok(f.game.units.every(unit=>unit.type===regiment&&unit.team===0));
    if(regiment)assert.equal(rows.recruit[5].clicks,1);
    f.win.dispatch('keydown',f.event({key:'J',code:'KeyJ',shiftKey:true}));assert.equal(f.context.tab,'build');assert.equal(f.ui.buildMode,building);
    if(regiment)assert.equal(rows.build[6].clicks,1);else assert.ok(f.messages.at(-1).includes('No item'));
  }
});

test('Selected production buildings show their own countdown and keep a green ready state while supply is full',()=>{
  const house=HOUSES.findIndex(h=>h.sigil==='dragon'),f=fixture({house}),g=f.game,team=g.teams[0];
  f.context.setHudHTML=(element,markup)=>{element.innerHTML=markup;};
  vm.runInContext(extract('updateProductionTimers'),f.context);
  const list=f.element('buildingProductionTimers'),spire=g.addBuilding(0,'dragonspire',40,40),tower=g.addBuilding(0,'tower',45,40);
  const show=selection=>f.context.updateProductionTimers(selection);
  show([tower]);assert.equal(list.hidden,true);
  show([spire]);assert.equal(list.hidden,false);assert.match(list.innerHTML,/>2:00</);
  team.cap=49;
  g.updateBuildings(119.4);show([spire]);assert.match(list.innerHTML,/>1s</);
  g.updateBuildings(.7);show([spire]);assert.match(list.innerHTML,/class="production-ready"/);assert.match(list.innerHTML,/Ready/);assert.match(list.innerHTML,/Needs 50 free supply/);
  const barracks=g.addBuilding(0,'barracks',46,41);
  show([tower,spire,barracks]);assert.match(list.innerHTML,/Dragonspire/);assert.match(list.innerHTML,/Barracks/);assert.doesNotMatch(list.innerHTML,/Watchtower/);
  team.cap=100;g.updateBuildings(.1);show([spire]);assert.match(list.innerHTML,/Dragon afield/);assert.doesNotMatch(list.innerHTML,/production-ready/);
  f.context.buildActionLists();
  assert.equal(f.element('selectDragon').hidden,false);assert.equal(f.element('selectShieldBearers').hidden,true);
  f.win.dispatch('keydown',f.event({key:'d',code:'KeyD',altKey:true}));
  assert.deepEqual([...f.ui.selected],[team.dragonId]);
  show([]);assert.equal(list.hidden,true);assert.equal(list.innerHTML,'');
});

await testAsync('Play Solo waits for critical art and a load failure offers a retry',async()=>{
  for(const failed of [null,'loadDirectionalSheets','loadDragonArt','loadRegimentArt','loadRegimentBuildings','loadConquestArt','loadReinforcementArt','loadHouseEmblems','loadBridgeArt','loadPaintedBridge','loadCavalryCharge','loadBattlefieldProjectiles','loadPaintedTroops','loadPikeBuildings','loadPaintedHeroes']){
    const f=fixture({realMenu:true}),loads=[],errors=[],effects=[];
    f.context.console={warn(){},error:(...args)=>errors.push(args)};f.context.renderer={};f.context.lastArtworkFailure=()=>null;
    f.context.loadMaterials=src=>{loads.push({method:'loadMaterials',args:[src]});return Promise.resolve(true);};
    f.context.renderer.refreshLandscape=()=>{assert.equal(f.context.renderer.deferLandscapeRefresh,false);effects.push('landscape');};
    for(const method of ['loadTroops','loadDirectionalSheets','loadDragonArt','loadStructures','loadCityArt','loadBattleEffects','loadCampaignArt','loadTerrain','loadHouseArt','loadRegimentArt','loadRegimentBuildings','loadConquestArt','loadReinforcementArt','loadHouseEmblems','loadBridgeArt','loadPaintedBridge','loadCavalryCharge','loadBattlefieldProjectiles','loadPaintedTroops','loadPikeBuildings','loadPaintedHeroes','loadLandsArt','loadCountryArt','loadLandsGround','loadRiverMaterials','loadHighlandCrags','loadCartway','loadBattlefieldArt'])f.context.renderer[method]=(...args)=>{loads.push({method,args});return method===failed?Promise.reject(new Error('Missing test artwork')):Promise.resolve();};
    for(const name of ['paintBuildingIcons','paintHousePreview','paintTownHall','fitMap','updateHud'])f.context[name]=()=>effects.push(name);
    f.context.campaignArmy={paint:()=>effects.push('roster')};
    f.context.online=null;f.context.performance={mark:()=>{}};f.context.frame=()=>{};f.context.requestAnimationFrame=()=>effects.push('frame');
    for(const prefix of ['const HOUSE_ART_SOURCES=','const REGIMENT_ART_SOURCES=','const CONQUEST_ART_SOURCES=','const REINFORCEMENT_ART_SOURCES=','const PAINTED_TROOP_SOURCES=','const HERO_ART_SOURCES=']){const line=source.split('\n').find(line=>line.startsWith(prefix));assert.ok(line);vm.runInContext(line,f.context);}
    vm.runInContext(extract('boot'),f.context);const boot=f.context.boot();assert.equal(f.element('startButton').disabled,true);assert.ok(f.element('startButton').textContent.includes('PREPARING'));
    await boot;
    const sheets=loads.find(load=>load.method==='loadRegimentArt')?.args[0];assert.ok(sheets);assert.deepEqual(Object.keys(sheets).sort(),['bear','dragon','falcon','lion','rose','sun','wolf']);assert.equal(new Set(Object.values(sheets)).size,7);
    assert.equal(loads.find(load=>load.method==='loadRegimentBuildings')?.args[0],'assets/regiments/production-buildings.png');
    assert.equal(loads.find(load=>load.method==='loadBattleEffects')?.args[0],'assets/world/impacts.webp');
    assert.equal(loads.find(load=>load.method==='loadCityArt')?.args[0],'assets/world/cities.webp');
    assert.equal(loads.find(load=>load.method==='loadMaterials')?.args[0],'assets/world/materials.webp');
    assert.deepEqual(loads.find(load=>load.method==='loadDragonArt')?.args,['assets/dragon/dragonspire.webp','assets/dragon/dragon-icon.webp','assets/dragon/fire-breath.webp']);
    assert.equal(Object.keys(loads.find(load=>load.method==='loadPaintedHeroes')?.args[0]||{}).length,16);
    if(failed){assert.equal(f.element('startButton').disabled,false);assert.equal(f.element('startButton').textContent,'RETRY BATTLE ART');assert.equal(typeof f.element('startButton').onclick,'function');assert.equal(errors.length,1);assert.equal(effects.includes('frame'),false);}
    else{assert.equal(f.element('startButton').disabled,false);assert.ok(f.element('startButton').innerHTML.includes('PLAY SOLO'));assert.equal(errors.length,0);assert.equal(effects.includes('roster'),true);assert.equal(effects.includes('frame'),true);}
  }
});

test('Default one-finger pan preserves construction, rally targeting and the current army selection',()=>{
  for(const mode of ['build','rally']){
    const f=fixture(),unit=f.game.addUnit(0,'infantry',28.5,30.5);f.ui.selected.add(unit.id);
    if(mode==='build')f.ui.buildMode='barracks';else f.ui.rallyMode=true;
    const event=f.event({button:0,pointerType:'touch'});
    f.canvas.dispatch('pointerdown',event);f.canvas.dispatch('pointermove',f.event({button:0,pointerType:'touch',clientX:470,clientY:330}));
    assert.equal(f.ui.drag,null);assert.equal(f.context.view.x,-70);assert.equal(f.context.view.y,810);
    f.canvas.dispatch('pointerup',f.event({button:0,pointerType:'touch',clientX:470,clientY:330}));
    assert.deepEqual(ids(f.ui.selected),[unit.id]);assert.equal(f.commands.length,0);
    assert.equal(mode==='build'?f.ui.buildMode:f.ui.rallyMode,mode==='build'?'barracks':true);
  }
});

test('A held touch box-selects troops while touch facing issues a directional movement order',()=>{
  const f=fixture(),unit=f.game.addUnit(0,'infantry',30,30);let now=100;f.context.performance.now=()=>now;
  f.canvas.dispatch('pointerdown',f.event({button:0,pointerType:'touch',clientX:360,clientY:260}));
  now+=400;
  f.canvas.dispatch('pointermove',f.event({button:0,pointerType:'touch',clientX:450,clientY:340}));
  assert.ok(f.ui.drag);f.canvas.dispatch('pointerup',f.event({button:0,pointerType:'touch',clientX:450,clientY:340}));
  assert.deepEqual(ids(f.ui.selected),[unit.id]);assert.equal(f.context.view.x,0);assert.equal(f.context.view.y,840);
  f.context.battleHud.touchSelect=false;f.ui.facingMode=true;
  f.canvas.dispatch('pointerdown',f.event({button:0,pointerType:'touch'}));
  f.canvas.dispatch('pointermove',f.event({button:0,pointerType:'touch',clientX:484,clientY:342}));
  f.canvas.dispatch('pointerup',f.event({button:0,pointerType:'touch',clientX:484,clientY:342}));
  assert.equal(f.commands.length,1);assert.equal(f.commands[0][3],'move');assert.ok(f.commands[0][5]);assert.equal(f.ui.facingMode,false);
});

test('Touch double-tap selects the same exact troop type throughout the army',()=>{
  const f=fixture(),a=f.game.addUnit(0,'infantry',30,30),b=f.game.addUnit(0,'infantry',31,30),other=f.game.addUnit(0,'archer',33,30);let now=100;f.context.performance.now=()=>now;
  const p=worldToScreen(a.x,a.y,f.context.view),event=f.event({button:0,pointerType:'touch',clientX:p.x,clientY:p.y-9});
  f.canvas.dispatch('pointerdown',event);f.canvas.dispatch('pointerup',event);assert.deepEqual(ids(f.ui.selected),[a.id]);
  now+=200;f.canvas.dispatch('pointerdown',event);f.canvas.dispatch('pointerup',event);
  assert.deepEqual(ids(f.ui.selected),ids([a.id,b.id]));assert.ok(!f.ui.selected.has(other.id));assert.equal(f.commands.length,0);
});

test('Right-click and touch both let River Rangers cross open water without diverting other troops',()=>{
  for(const pointerType of ['mouse','touch']){
    const f=fixture(),g=f.game;
    for(const t of g.tiles)if(t.x>=29&&t.x<=31){t.terrain='water';t.feature=null;}
    g.navigation.invalidate();
    const ranger=g.addUnit(0,'river_ranger',25,30),foot=g.addUnit(0,'infantry',26,30);
    const p=worldToScreen(30.5,30.5,f.context.view);
    function order(){
      const e=f.event({pointerType,button:pointerType==='mouse'?2:0,clientX:p.x,clientY:p.y});
      f.canvas.dispatch('pointerdown',e);f.canvas.dispatch('pointerup',e);
    }
    f.ui.selected.add(foot.id);order();assert.equal(f.commands.length,0);
    f.ui.selected.clear();f.ui.selected.add(ranger.id);order();
    assert.equal(ranger.canoe.phase,'approach');assert.equal(ranger.canoe.from.x,28.5);
    assert.equal(ranger.canoe.to.x,32.5);assert(!foot.canoe);
  }
});

test('Touching a visible enemy targets it and touching ground gives a direct move',()=>{
  const f=fixture(),a=f.game.addUnit(0,'infantry',25,25),enemy=f.game.addUnit(1,'infantry',30,30);f.ui.selected.add(a.id);
  const p=worldToScreen(enemy.x,enemy.y,f.context.view),target=f.event({button:0,pointerType:'touch',clientX:p.x,clientY:p.y-9});
  f.canvas.dispatch('pointerdown',target);f.canvas.dispatch('pointerup',target);assert.equal(a.order.targetId,enemy.id);
  const ground=worldToScreen(35,35,f.context.view),move=f.event({button:0,pointerType:'touch',clientX:ground.x,clientY:ground.y});
  f.canvas.dispatch('pointerdown',move);f.canvas.dispatch('pointerup',move);assert.equal(f.commands.at(-1)[3],'move');assert.equal(a.order.targetId,undefined);
});

test('Touch construction repeats only when requested and invalid placements keep targeting active',()=>{
  const f=fixture();f.ui.buildMode='barracks';f.element('repeatBuild').checked=true;
  const tap=(x=400,y=300)=>{f.canvas.dispatch('pointerdown',f.event({button:0,pointerType:'touch',clientX:x,clientY:y}));f.canvas.dispatch('pointerup',f.event({button:0,pointerType:'touch',clientX:x,clientY:y}));};
  tap();assert.equal(f.game.buildings.length,1);assert.equal(f.ui.buildMode,'barracks');
  tap();assert.equal(f.game.buildings.length,1);assert.equal(f.ui.buildMode,'barracks','Blocked ground keeps the chosen building active.');
  f.element('repeatBuild').checked=false;tap(600,300);assert.equal(f.game.buildings.length,2);assert.equal(f.ui.buildMode,null);
});

test('Canceled touch navigation and a dismissed drawer do not issue unintended orders',()=>{
  const f=fixture(),unit=f.game.addUnit(0,'infantry',28.5,30.5);f.ui.selected.add(unit.id);f.ui.buildMode='barracks';
  f.canvas.dispatch('pointerdown',f.event({button:0,pointerType:'touch'}));
  f.canvas.dispatch('pointercancel',f.event({button:0,pointerType:'touch'}));assert.equal(f.ui.buildMode,'barracks');assert.equal(f.game.buildings.length,0);
  f.ui.buildMode=null;f.context.battleHud.isOpen=true;
  f.canvas.dispatch('pointerdown',f.event({button:0,pointerType:'touch'}));f.canvas.dispatch('pointerup',f.event({button:0,pointerType:'touch'}));
  assert.equal(f.commands.length,0);assert.deepEqual(ids(f.ui.selected),[unit.id]);
  f.context.battleHud.isOpen=false;f.element('mobileOptionsMenu').hidden=false;
  f.canvas.dispatch('pointerdown',f.event({button:0,pointerType:'touch'}));f.canvas.dispatch('pointerup',f.event({button:0,pointerType:'touch'}));
  assert.equal(f.element('mobileOptionsMenu').hidden,true);assert.equal(f.commands.length,0,'Dismissing Options must not issue an order.');
});

test('Pinch navigation preserves targeting and releasing either finger cannot place or command',()=>{
  const f=fixture(),unit=f.game.addUnit(0,'infantry',28.5,30.5);f.ui.selected.add(unit.id);f.ui.buildMode='barracks';
  f.canvas.dispatch('pointerdown',f.event({button:0,pointerType:'touch',pointerId:1,clientX:330,clientY:300}));
  f.canvas.dispatch('pointerdown',f.event({button:0,pointerType:'touch',pointerId:2,clientX:470,clientY:300}));
  assert.ok(f.context.pinch);assert.equal(f.context.gesture,null);
  f.canvas.dispatch('pointermove',f.event({button:0,pointerType:'touch',pointerId:2,clientX:510,clientY:300}));
  assert.ok(f.context.view.zoom>1);
  f.canvas.dispatch('pointerup',f.event({button:0,pointerType:'touch',pointerId:1,clientX:330,clientY:300}));
  f.canvas.dispatch('pointerup',f.event({button:0,pointerType:'touch',pointerId:2,clientX:510,clientY:300}));
  assert.equal(f.ui.buildMode,'barracks');assert.equal(f.game.buildings.length,0);assert.equal(f.commands.length,0);assert.deepEqual(ids(f.ui.selected),[unit.id]);
});

test('Z and Shift+D preview without ordering, Enter confirms from a focused control, and Escape cancels',()=>{
  const f=fixture(),troops=Array.from({length:12},(_,i)=>f.game.addUnit(0,i<8?'winter_pikeman':'river_ranger',30,30+i*.1));f.ui.selected=new Set(troops.map(u=>u.id));
  f.win.dispatch('keydown',f.event({key:'z',code:'KeyZ'}));assert.equal(f.ui.formMode,true);assert.equal(f.element('formationSheet').hidden,false);assert.equal(f.ui.formPreview.slots.length,12);assert.equal(f.commands.length,0);
  f.win.dispatch('keydown',f.event({key:'3',code:'Digit3'}));assert.equal(f.ui.formPreview.ranks,3);
  f.win.dispatch('keydown',f.event({key:'Enter',code:'Enter',target:{tagName:'SELECT'}}));assert.equal(f.ui.formMode,false);assert.equal(f.commands.length,1);assert.ok(troops.every(u=>u.order.placementId));
  const orders=troops.map(u=>u.order);f.win.dispatch('keydown',f.event({key:'D',code:'KeyD',shiftKey:true}));assert.equal(f.ui.formMode,true);assert.equal(f.ui.faceInPlace,true);
  f.win.dispatch('keydown',f.event({key:'Escape',code:'Escape',target:{tagName:'INPUT'}}));assert.equal(f.ui.formMode,false);assert.equal(f.commands.length,1);troops.forEach((u,i)=>assert.equal(u.order,orders[i]));
});

test('Formation touch placement and pinch do not pan or issue an accidental order',()=>{
  const f=fixture(),u=f.game.addUnit(0,'winter_pikeman',30,30);f.ui.selected.add(u.id);f.context.beginForm();
  const initial={x:f.ui.formPreview.x,y:f.ui.formPreview.y};
  f.canvas.dispatch('pointerdown',f.event({button:0,pointerType:'touch',pointerId:1,clientX:500,clientY:300}));
  f.canvas.dispatch('pointerdown',f.event({button:0,pointerType:'touch',pointerId:2,clientX:600,clientY:300}));assert.deepEqual({x:f.ui.formPreview.x,y:f.ui.formPreview.y},initial,'Beginning a pinch leaves the chosen formation center alone.');
  f.canvas.dispatch('pointerup',f.event({button:0,pointerType:'touch',pointerId:1}));f.canvas.dispatch('pointerup',f.event({button:0,pointerType:'touch',pointerId:2}));assert.equal(f.commands.length,0);
  const camera={x:f.context.view.x,y:f.context.view.y};
  f.canvas.dispatch('pointerdown',f.event({button:0,pointerType:'touch',clientX:550,clientY:350}));f.canvas.dispatch('pointerup',f.event({button:0,pointerType:'touch',clientX:550,clientY:350}));
  assert.deepEqual({x:f.context.view.x,y:f.context.view.y},camera);assert.notDeepEqual({x:f.ui.formPreview.x,y:f.ui.formPreview.y},initial);assert.equal(f.commands.length,0);
});

test('Command group recall restores preset, dimensions and facing-lock preference without issuing orders',()=>{
  const f=fixture(),u=f.game.addUnit(0,'winter_pikeman',30,30);f.ui.selected.add(u.id);f.ui.formation='pike';f.ui.formationOptions={ranks:4,width:3.36,lockFacing:true};f.context.commandGroup(2,true);
  f.ui.formation='loose';f.ui.formationOptions={ranks:1,width:8,lockFacing:false};f.context.commandGroup(2);
  assert.equal(f.ui.formation,'pike');assert.equal(f.ui.formationOptions.ranks,4);assert.equal(f.ui.formationOptions.width,3.36);assert.equal(f.ui.formationOptions.lockFacing,true);assert.equal(f.commands.length,0);
});

test('Plain J opens hero planting without changing mixed-selection soldier orders, while Shift+J remains construction',()=>{
  const f=fixture(),hero=f.game.addUnit(0,'hero',30,30),soldier=f.game.addUnit(0,'infantry',31,30),order=soldier.order;
  f.game.standardFor=()=>({id:9901,hp:300,state:'carrying',carrierId:hero.id});f.ui.selected=new Set([hero.id,soldier.id]);
  f.win.dispatch('keydown',f.event({key:'j',code:'KeyJ'}));assert.equal(f.ui.standardMode.heroId,hero.id);assert.equal(f.commands.length,0);assert.equal(soldier.order,order);
  f.win.dispatch('keydown',f.event({key:'J',code:'KeyJ',shiftKey:true}));assert.equal(f.actions.get('[data-regiment-build]').clicks,1);
  f.win.dispatch('keydown',f.event({key:'Escape',code:'Escape'}));assert.equal(f.ui.standardMode,null);assert.equal(f.commands.length,0);
});

test('A planting click validates through the hero API, preserves invalid placement, and never moves ordinary troops',()=>{
  const f=fixture(),hero=f.game.addUnit(0,'hero',30,30),soldier=f.game.addUnit(0,'infantry',31,30),calls=[];
  f.ui.selected=new Set([hero.id,soldier.id]);f.ui.standardMode={heroId:hero.id};let valid=false;
  f.game.plantStandard=(...args)=>{calls.push(args);return {ok:valid,message:valid?'Planting':'Blocked ground'};};
  const point=worldToScreen(35,35,f.context.view),event=f.event({button:0,clientX:point.x,clientY:point.y,pointerType:'touch'}),camera={...f.context.view};
  f.canvas.dispatch('pointerdown',event);f.canvas.dispatch('pointerup',event);assert.equal(f.ui.standardMode.heroId,hero.id);assert.equal(f.commands.length,0);
  valid=true;f.canvas.dispatch('pointerdown',event);f.canvas.dispatch('pointerup',event);assert.equal(f.ui.standardMode,null);assert.equal(calls.length,2);assert.equal(calls[1][0],hero.id);assert.ok(Math.abs(calls[1][1]-35)<1e-9);assert.ok(Math.abs(calls[1][2]-35)<1e-9);assert.equal(f.commands.length,0);assert.deepEqual(f.context.view,camera);
});

test('J retrieves the existing standard or reforges an absent one, and Escape cancels only the selected hero action',()=>{
  const f=fixture(),hero=f.game.addUnit(0,'hero',30,30),soldier=f.game.addUnit(0,'infantry',31,30),order=soldier.order,calls=[];f.ui.selected=new Set([hero.id,soldier.id]);
  let standard={id:9902,hp:250,state:'planted',carrierId:null};f.game.standardFor=()=>standard;
  f.game.retrieveStandard=id=>{calls.push(['pickup',id]);return {ok:true,message:'Retrieve'};};f.game.reforgeStandard=id=>{calls.push(['reforge',id]);return {ok:true,message:'Reforge'};};
  f.win.dispatch('keydown',f.event({key:'j',code:'KeyJ'}));assert.deepEqual(calls,[['pickup',hero.id]]);
  standard=null;f.win.dispatch('keydown',f.event({key:'j',code:'KeyJ'}));assert.deepEqual(calls.at(-1),['reforge',hero.id]);
  hero.standardAction={kind:'pickup',phase:'handling',progress:1.9,duration:2};f.game.cancelStandard=id=>{calls.push(['cancel',id]);delete hero.standardAction;return {ok:true,message:'Cancelled'};};
  f.win.dispatch('keydown',f.event({key:'Escape',code:'Escape'}));assert.deepEqual(calls.at(-1),['cancel',hero.id]);assert.equal(soldier.order,order);assert.deepEqual(ids(f.ui.selected),[hero.id,soldier.id].sort((a,b)=>a-b));assert.equal(f.commands.length,0);
});

test('Only visible hostile ground standards accept a deliberate target click',()=>{
  const f=fixture(),unit=f.game.addUnit(0,'infantry',30,30);f.ui.selected.add(unit.id);
  const flag={id:9903,type:'standard',team:1,hp:300,state:'planted',carrierId:null,x:34,y:30};f.game.standards=[flag];let visible=false;f.game.isVisibleTo=()=>visible;
  const foot=worldToScreen(flag.x,flag.y,f.context.view),point={x:foot.x,y:foot.y-23};assert.equal(f.context.standardAt(point),null);
  visible=true;assert.equal(f.context.standardAt(point),flag);flag.team=0;assert.equal(f.context.standardAt(point),null);flag.team=1;flag.carrierId=unit.id;assert.equal(f.context.standardAt(point),null);flag.carrierId=null;flag.hp=0;assert.equal(f.context.standardAt(point),null);
});

test('Form at Standard previews around the real pole, preserves preferences, and leaves the hero order untouched',()=>{
  const f=fixture(),hero=f.game.addUnit(0,'hero',40,40),troops=Array.from({length:12},(_,i)=>f.game.addUnit(0,'winter_pikeman',30,30+i*.1)),order=hero.order;
  f.game.standardFor=()=>({id:9904,hp:300,state:'planted',carrierId:null,x:40,y:40});f.ui.selected=new Set([hero.id,...troops.map(u=>u.id)]);f.ui.formation='pike';f.ui.formationOptions={ranks:3,width:1.44,lockFacing:true};
  f.context.beginFormAtStandard();assert.equal(f.ui.formPreview.x,40);assert.equal(f.ui.formPreview.y,40);assert.equal(f.ui.formPreview.slots.length,troops.length);assert.equal(f.ui.formationOptions.width,1.44);assert.equal(f.ui.formationOptions.ranks,3);assert.ok(f.ui.formPreview.slots.every(s=>Math.hypot(s.x-40,s.y-40)>=1.1));
  f.context.confirmFormation();assert.equal(hero.order,order);assert.ok(troops.every(u=>u.order.placementId));assert.equal(f.commands.length,1);assert.ok(!f.commands[0][0].includes(hero.id));
});

test('The persistent hero portrait reports health, return countdown and irreplaceable king death without requiring selection',()=>{
  const f=fixture(),hero=f.game.addUnit(0,'hero',30,30);f.ui.selected.clear();f.context.heroHudPortraitKey='';f.context.renderer.drawHeroPortrait=()=>{};
  vm.runInContext(extract('updateHeroBeacon'),f.context);hero.hp=hero.maxHp/2;f.context.updateHeroBeacon();assert.equal(f.element('heroHudButton').hidden,false);assert.equal(f.element('heroHudHealthFill').style.width,'50%');assert.match(f.element('heroHudHealth').textContent,/HP/);assert.match(f.element('heroHudButton').getAttribute('aria-label'),/Winter Marshal/);
  hero.hp=0;f.game.teams[0].heroTimer=23.2;f.context.updateHeroBeacon();assert.equal(f.element('heroHudHealth').textContent,'Returns in 24s');assert.equal(f.element('heroHudHealthFill').style.width,'0%');
  f.game.mode={kingSurvival:true};f.context.updateHeroBeacon();assert.equal(f.element('heroHudHealth').textContent,'Fallen · one life');assert.doesNotMatch(f.element('heroHudHealth').textContent,/return/i);
});

test('A large touch selection keeps its move through deaths, new recruits and slight finger drift',()=>{
  const f=fixture(),army=Array.from({length:500},(_,i)=>f.game.addUnit(0,'infantry',15+i%25*.5,15+Math.floor(i/25)*.5));
  const old=army.map(u=>u.id);
  f.ui.selected=new Set(old);
  let fire;f.context.setTimeout=callback=>{fire=callback;return 1;};
  const touch=(x,y)=>f.event({pointerType:'touch',button:0,clientX:x,clientY:y});
  f.canvas.dispatch('pointerdown',touch(400,300));
  f.canvas.dispatch('pointermove',touch(407,304));
  f.canvas.dispatch('pointerup',touch(407,304));
  assert.ok(f.ui.groundTap);assert.equal(f.commands.length,0);
  army[12].hp=0;f.ui.selected.delete(old[12]);
  f.game.byId.delete(old[13]);f.ui.selected.delete(old[13]);
  const reinforcement=f.game.addUnit(0,'archer',21,14);
  f.ui.selected.add(reinforcement.id);
  fire();
  assert.equal(f.commands.length,1);
  assert.deepEqual([...f.commands[0][0]],old.filter(id=>id!==old[12]&&id!==old[13]));
  assert.ok(army.every((u,i)=>i===12||i===13||u.order.mode==='move'));
  assert.equal(f.context.view.x,0);
});

test('An immediate camera pan after a march tap keeps the original destination and sends only once',()=>{
  const f=fixture(),a=f.game.addUnit(0,'infantry',17,18),b=f.game.addUnit(0,'infantry',17,19);
  let fire;f.context.setTimeout=callback=>{fire=callback;return 1;};
  f.ui.selected=new Set([a.id,b.id]);
  f.context.queueGroundTap({x:400,y:300},{x:30,y:30});
  const touch=x=>f.event({pointerType:'touch',button:0,clientX:x,clientY:350});
  f.canvas.dispatch('pointerdown',touch(500));
  f.canvas.dispatch('pointermove',touch(530));
  f.canvas.dispatch('pointermove',touch(550));
  f.canvas.dispatch('pointerup',touch(550));
  fire();
  assert.equal(f.commands.length,1);
  assert.deepEqual(f.commands[0].slice(1,4),[30,30,'move']);
});

test('A deliberate change of army cancels a pending tap and never orders the replacement group',()=>{
  const f=fixture(),a=f.game.addUnit(0,'infantry',17,18),b=f.game.addUnit(0,'infantry',17,19);
  let fire;f.context.setTimeout=callback=>{fire=callback;return 1;};
  f.ui.selected=new Set([a.id,b.id]);
  f.context.queueGroundTap({x:400,y:300},{x:30,y:30});
  f.ui.selected=new Set([a.id]);
  fire();
  assert.equal(f.commands.length,0);
});

test('Touch orders pass between soldiers and through transparent castle corners, while direct taps still select',()=>{
  const f=fixture(),a=f.game.addUnit(0,'infantry',20,20),b=f.game.addUnit(0,'infantry',21,20);
  f.ui.selected=new Set([a.id,b.id]);
  const keep=f.game.addBuilding(0,'keep',30,30);
  const tap=(x,y)=>{
    const e=f.event({pointerType:'touch',button:0,clientX:x,clientY:y});
    f.canvas.dispatch('pointerdown',e);f.canvas.dispatch('pointerup',e);
  };
  // Inside the artwork rectangle, outside the center of the keep.
  tap(427,246);assert.ok(f.ui.groundTap);assert.equal(f.ui.selected.size,2);
  f.context.cancelFlick();
  const foot=worldToScreen(a.x,a.y,f.context.view);
  tap(foot.x-18,foot.y-9);assert.ok(f.ui.groundTap);assert.equal(f.ui.selected.size,2);
  f.context.cancelFlick();
  tap(400,290);assert.ok(f.ui.selectedBuildings.has(keep.id));
});

test('Tower clicks and fort taps show the correct wheel and upgrade only that structure',()=>{
  const f=fixture(),g=f.game,shown=[];
  f.context.fieldWheel={
    open:false,show(p,id,mode){this.open=true;this.structureId=id;shown.push([id,mode]);},
    close(){this.open=false;this.structureId=null;}
  };
  const tap=(b,pointerType='mouse',shiftKey=false)=>{
    const {x,y}=worldToScreen(b.x,b.y,f.context.view);
    const e=f.event({pointerType,button:0,clientX:x,clientY:y-8,shiftKey});
    f.canvas.dispatch('pointerdown',e);f.canvas.dispatch('pointerup',e);
  };
  const keep=g.addBuilding(0,'keep',28,32),tower=g.addBuilding(0,'tower',32,28);
  const wall=Object.assign(g.addBuilding(0,'palisade',30,30),{fort:keep.id,progress:1});
  const post=Object.assign(g.addBuilding(0,'archer_tower',32,32),{fort:keep.id,progress:1});
  const barracks=g.addBuilding(0,'barracks',28,28);
  g.teams[0].gold=3000;
  tap(keep);tap(tower,'touch');
  assert.deepEqual(shown,[[keep.id,'castle'],[tower.id,'tower']]);
  f.context.structureOrder(tower.id,'upgrade');
  assert.equal(tower.level,2);assert.equal(keep.level,1);
  tap(wall);tap(post,'touch');
  assert.deepEqual(shown.slice(-2),[[wall.id,'fort'],[post.id,'fort']]);
  f.context.structureOrder(wall.id,'upgrade');
  assert.ok(!wall.upgrading,'stale actions cannot target a prior selection');
  f.context.structureOrder(post.id,'upgrade');
  assert.equal(post.upgrading,'guard_tower');assert.ok(!wall.upgrading);
  tap(wall,'mouse',true);
  assert.deepEqual(ids(f.ui.selectedBuildings),ids([post.id,wall.id]));
  assert.equal(shown.length,4);
  tap(barracks);
  assert.deepEqual(ids(f.ui.selectedBuildings),[barracks.id]);
  assert.deepEqual(shown.at(-1),[barracks.id,'producer']);
  f.context.economyOrder(barracks.id,'producer','stop');
  assert.equal(barracks.trainingStopped,true);
  f.context.economyOrder(barracks.id,'producer','normal');
  assert.ok(!barracks.trainingStopped);
  tap(keep);f.context.structureOrder(keep.id,'recruit');
  assert.deepEqual(shown.at(-1),[keep.id,'recruitment']);
  f.context.economyOrder(keep.id,'recruitment','low');
  assert.equal(keep.recruitPolicy,'low');assert.equal(barracks.recruitPriority,'low');
  f.context.economyOrder(keep.id,'recruitment','reserve');
  assert.deepEqual(shown.at(-1),[null,'reserve']);
  f.context.economyOrder(null,'reserve','25');
  assert.equal(g.teams[0].manpowerReserve,25);
  f.context.economyOrder(null,'reserve','custom',37);
  assert.equal(g.teams[0].manpowerReserve,37);
  f.context.fieldWheel.close();
  tap(keep);f.context.structureOrder(keep.id,'hall');
  assert.equal(keep.level,2);
});

test('Farm and village taps open shared upgrades without consuming troop orders',()=>{
  const f=fixture(),g=f.game,shown=[];
  f.context.fieldWheel={
    open:false,show(p,id,mode){this.open=true;this.structureId=id;shown.push([id,mode]);},
    close(){this.open=false;this.structureId=null;}
  };
  const v=farmVillages(g)[0],field=v.farms[1];
  const keep=g.addBuilding(0,'keep',v.x+10,v.y);
  const site=g.castles.find(c=>c.buildingId===keep.id);
  for(const farm of v.farms)Object.assign(farm,{ownerTeam:0,ownerAlliance:0,castleId:site.id});
  const tap=(point,pointerType)=>{
    const {x,y}=worldToScreen(point.x,point.y,f.context.view);
    const e=f.event({pointerType,button:0,clientX:x,clientY:y});
    f.canvas.dispatch('pointerdown',e);f.canvas.dispatch('pointerup',e);
  };
  tap(v,'touch');tap(field,'mouse');
  assert.deepEqual(shown,[[v.farms[0].id,'farm'],[field.id,'farm']]);
  let requested;
  g.upgradeFarm=(id,key,team)=>{requested={id,key,team};return {ok:true};};
  f.context.economyOrder(field.id,'farm','watch');
  assert.deepEqual(requested,{id:field.id,key:'watch',team:0});
  f.context.economyOrder(field.id,'farm','level');
  assert.deepEqual(requested,{id:field.id,key:'level',team:0});
  Object.assign(field,{level:3,cut:false,excess:false,cutAt:null});
  f.context.economyOrder(field.id,'farm','levies');
  assert.deepEqual(requested,{id:field.id,key:'levies',team:0});
  requested=null;
  field.recoveryUntil=g.time+180;
  // A raid can complete between opening the wheel and releasing its button.
  f.context.economyOrder(field.id,'farm','level');
  f.context.economyOrder(field.id,'farm','levies');
  f.context.economyOrder(field.id,'farm','market');
  assert.equal(requested,null);
  f.context.economyOrder(field.id,'farm','rebuild');
  assert.deepEqual(requested,{id:field.id,key:'rebuild',team:0});
  requested=null;
  field.recoveryBoosted=true;
  f.context.economyOrder(field.id,'farm','rebuild');
  assert.equal(requested,null);
  f.context.economyOrder(field.id,'farm','district');
  assert.deepEqual(shown.at(-1),[keep.id,'castle']);
  f.context.fieldWheel.close();f.context.clearBuildingSelection();
  const u=g.addUnit(0,'infantry',field.x+4,field.y);
  f.ui.selected.add(u.id);
  tap(field,'touch');
  assert.deepEqual(shown.at(-1),[field.id,'farm']);
  assert.equal(shown.length,4);
  assert.equal(f.commands.length,0);
  assert.ok(f.ui.selected.has(u.id));
  f.context.fieldWheel.close();
  const p=worldToScreen(field.x,field.y,f.context.view);
  const edge=f.event({button:0,pointerType:'touch',clientX:p.x+76,clientY:p.y});
  f.canvas.dispatch('pointerdown',edge);f.canvas.dispatch('pointerup',edge);
  assert.equal(f.commands.length,1);
});

test('Farm labels work at multiple zooms with selected troops, including over a soldier',()=>{
  const f=fixture(),g=f.game,mill=g.farms.find(s=>!s.village),shown=[];
  Object.assign(mill,{ownerTeam:0,ownerAlliance:0});
  const soldier=g.addUnit(0,'infantry',mill.x-2.2,mill.y-2.2);
  f.ui.selected.add(soldier.id);
  f.context.fieldWheel.show=(p,id,mode)=>shown.push([id,mode]);
  for(const zoom of [.85,1,2.4]){
    f.context.view.zoom=zoom;
    const p=worldToScreen(mill.x,mill.y,f.context.view);
    const event=f.event({button:0,clientX:p.x,clientY:p.y-62*zoom-9});
    f.canvas.dispatch('pointerdown',event);f.canvas.dispatch('pointerup',event);
    assert.deepEqual(shown.at(-1),[mill.id,'farm']);
  }
  assert.equal(shown.length,3);assert.equal(f.commands.length,0);
  assert.ok(f.ui.selected.has(soldier.id));
  f.ui.selected.clear();mill.ownerTeam=1;mill.ownerAlliance=1;
  f.context.openFarmWheel(mill,{x:0,y:0});
  assert.equal(shown.length,3);assert.match(f.messages.at(-1),/Capture|Scout/);
});

test('Village nameplates follow the square above or below it and shift for higher levels',()=>{
  const g={time:1,farms:[{id:0,x:0,y:-4,cx:0,cy:0,village:1,level:4,ownerTeam:0,recoveryUntil:0}]};
  const view={w:800,h:600,x:0,y:0,zoom:1};
  for(const [y,level,offset] of [[-4,4,-96],[-4,1,-73],[4,1,55]]){
    const field=g.farms[0];field.y=y;field.level=level;
    const p={x:400+Math.sign(y)*32+68,y:300+offset};
    assert.equal(farmAt(g,p,view,worldToScreen,{labelsOnly:true}),field);
  }
});

console.log(`${cases} command control checks passed.`);

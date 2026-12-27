import {battlefieldPixelRatio} from '../../living-world.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../../app.js',import.meta.url),'utf8');
const start=source.indexOf('function frame(now){'),end=source.indexOf('\nasync function boot()',start);
assert.ok(start>=0&&end>start,'The production frame function must be available.');
const drawStart=source.indexOf('function drawBattlePresentation(){');
assert.ok(drawStart>=0&&drawStart<start,'The production draw callback must be available.');
const frameSource=source.slice(drawStart,end),helperStart=source.indexOf('function setHudHTML(');
const helperSource=source.slice(helperStart,source.indexOf('\n',helperStart));
const countsStart=source.indexOf('const knownSoldiers='),countsSource=source.slice(countsStart,source.indexOf('\n',countsStart));
assert.ok(helperStart>=0,'The production HUD cache helper must be available.');
let cases=0;
const test=(name,fn)=>{fn();cases++;console.log('PASS '+name);};

function productionFunction(name){
  const start=source.indexOf('function '+name+'(');
  assert.ok(start>=0,name);
  const first=source.slice(start,source.indexOf('\n',start));
  return first.endsWith('}')?first:source.slice(start,source.indexOf('\n}',start)+2);
}

test('Battlefield commands skip hidden drawers, but direct shortcuts recheck their costs synchronously',()=>{
  const elements=new Map(),actions=[],noop=()=>{};
  const $=id=>{
    if(!elements.has(id))elements.set(id,{dataset:{},classList:{toggle:noop},getAttribute:noop,setAttribute:noop,querySelector:$});
    return elements.get(id);
  };
  const button={disabled:true,click(){actions.push('mustered');}};
  const panel=$('commandPanel'),team={manpower:30,manpowerCap:360,manpowerRate:.22,tiles:49,gold:0,income:12};
  const context={
    $,hudMarkup:new WeakMap(),document:{body:{dataset:{}},querySelector:()=>button},
    game:{teams:[team],mode:{id:'conquest'},time:30},ui:{selected:new Set(),selectedBuildings:new Set()},
    fieldWheel:{open:false},started:true,menuOpen:false,allSelected:false,allBuildingsSelected:false,
    num:String,percent:()=>2,compactGold:String,updateHeroBeacon:noop,updateHeroHud:noop,
    formationStatus:()=>'Ready',filterCategory:noop,selected:()=>[],selectedBuildings:()=>[],
    updateSiegeOrders:noop,updateTrebuchetHud:noop,isLivingSelectedUnit:noop,UNIT_DEFS:{},
    troopFilter:{sync:noop},battleHud:{isOpen:false,syncSelection:noop},bannerBar:{sync:noop},fortPanel:{sync:noop},
    tab:'army',BUILD_HOTKEYS:{b:'spear'},MENU_TAB_KEYS:{b:'build'},MENU_ACTIONS:{army:['spearmen'],build:['spear']},
    updateMusterHud:s=>{actions.push('army');button.disabled=s.gold<90;},
    updateBuildHud:()=>{actions.push('build');button.disabled=false;},updateOrdersHud:()=>actions.push('orders'),
    updateRealmHud:()=>actions.push('realm'),updateCouncilHud:()=>actions.push('council'),
    showTab(name){context.battleHud.isOpen=true;panel.dataset.pane=name;context.updateHud();},
    toast:()=>actions.push('blocked')
  };
  vm.createContext(context);
  for(const name of ['setHudText','setHudHTML','updateHud','activateMenuAction','handleMenuHotkey'])vm.runInContext(productionFunction(name),context);
  for(let i=0;i<30;i++)context.updateHud();
  assert.deepEqual(actions,[]);assert.match($('manpower').innerHTML,/360/);
  for(const pane of ['orders','realm','council','army','build']){
    context.showTab(pane);assert.deepEqual(actions.splice(0),[pane]);
  }
  context.battleHud.isOpen=false;
  const shift=(key,code)=>context.handleMenuHotkey({key,code,shiftKey:true,preventDefault:noop});
  shift('!','Digit1');assert.deepEqual(actions.splice(0),['army','blocked']);
  team.gold=90;shift('!','Digit1');assert.deepEqual(actions.splice(0),['army','mustered']);
  shift('B','KeyB');assert.deepEqual(actions.splice(0),['build','mustered']);
  // Exercise the real reserve header with the drawer open. Its income label
  // must be passed from updateHud, which runs in a different function scope.
  context.document.querySelectorAll=()=>[];
  vm.runInContext(productionFunction('updateMusterHud'),context);
  team.manpowerReserve=25;
  context.showTab('army');
  assert.equal($('manpowerIncome').textContent,'+13.2/min');
  assert.match($('recruitReserve').innerHTML,/\+13\.2\/min.*protects 25/);
  team.manpower=team.manpowerCap;
  context.updateHud();
  assert.match($('recruitReserve').innerHTML,/Full/);
});

test('Center-pointer frames avoid DOM hit tests and edge scrolling still respects overlays',()=>{
  let tests=0,overlay=false;
  const canvas={getBoundingClientRect:()=>({left:20,top:40,width:800,height:600})};
  const context={canvas,edgeMouse:{clientX:420,clientY:340},started:true,menuOpen:false,battleHud:{isOpen:false},fieldWheel:{},ui:{},
    gesture:null,pinch:null,pointers:new Map(),miniDragging:false,$:()=>({hidden:true}),
    document:{hasFocus:()=>true,elementFromPoint(){tests++;return overlay?{}:canvas;}}};
  vm.createContext(context);vm.runInContext(productionFunction('mousePan'),context);
  for(let i=0;i<100;i++)assert.equal(context.mousePan().x,0);
  assert.equal(tests,0);
  context.edgeMouse.clientX=36;assert.equal(context.mousePan().x,-.5);
  overlay=true;assert.equal(context.mousePan().x,0);assert.equal(tests,2);
  overlay=false;context.battleHud.isOpen=true;
  assert.equal(context.mousePan().x,0);assert.equal(tests,2,'A menu captures the pointer before map hit testing');
});

function fixture({speed=1,tickCost=0}={}){
  const elements=new Map(),calls={ticks:[],resizes:0,draws:0,minimaps:0,hud:0,frames:0};
  const context={
    battlefieldPixelRatio,window:{devicePixelRatio:1},resize(){calls.resizes++;},console,Math,Map,Set,WeakMap,performance:{now:()=>context.clock},clock:0,tickCost,
    battleHud:{isOpen:false,building:false},pendingFormPoint:null,gesture:null,
    lastNow:0,frameMs:16.7,fps:60,ui:{quality:'auto'},menuOpen:false,started:true,
    speed,accumulator:0,view:{x:0,y:0,dpr:1,w:1000,h:700,zoom:1},keys:new Set(),edgeMouse:null,
    sound:false,soundscape:null,lastBattle:0,lastSfx:0,lastEvent:0,lastHud:0,lastMini:0,toastUntil:0,
    game:{paused:false,winner:null,time:0,stats:{battles:0},units:[],events:[],teams:[{alive:true}],
      update(dt){calls.ticks.push(dt);this.time+=dt;context.clock+=context.tickCost;},allied:()=>true},
    renderer:{draw:()=>calls.draws++,drawMinimap:()=>calls.minimaps++},
    mousePan:()=>({x:0,y:0}),boundCamera:()=>{},screenToWorld:()=>({x:0,y:0}),
    tone:()=>{},toast:()=>{},checkResult:()=>{},updateHud:()=>calls.hud++,
    requestAnimationFrame:()=>calls.frames++,
    $:id=>{if(!elements.has(id))elements.set(id,{textContent:'',offsetWidth:id==='minimapDock'?208:0,hidden:id==='commandPanel'||id==='battleAlert',dataset:{pane:'map'},classList:{remove(){}}});return elements.get(id);}
  };
  vm.createContext(context);vm.runInContext(frameSource,context,{filename:'app.js:frame'});
  return {context,calls,frame(now){context.clock=now;context.frame(now);}};
}

test('The Build overlay throttles background drawing without slowing the campaign',()=>{
  const f=fixture();
  f.context.battleHud.building=true;
  for(let i=1;i<=60;i++)f.frame(i*1000/60);
  assert.ok(f.calls.draws>=10&&f.calls.draws<=13);
  assert.ok(f.calls.ticks.length>=29);
  assert.equal(f.calls.minimaps,0);
  const draws=f.calls.draws;
  f.context.battleHud.building=false;
  f.frame(1017);f.frame(1034);
  assert.equal(f.calls.draws,draws+2);
  assert.equal(f.calls.minimaps,1);
});

test('Adaptive scaling resizes only on density changes and keeps logical dimensions',()=>{
  const f=fixture();f.context.window.devicePixelRatio=3;f.context.ui.qualityLevel=1;
  f.frame(17);f.frame(33);assert.equal(f.context.view.dpr,1.25);assert.equal(f.calls.resizes,1);
  f.context.ui.qualityLevel=0;f.frame(50);assert.equal(f.context.view.dpr,1);assert.equal(f.calls.resizes,2);
  assert.equal(f.context.view.w,1000);assert.equal(f.context.view.h,700);
});

test('Ordinary 60 FPS frames maintain fixed 30 Hz simulation at 1x and 2x speed',()=>{
  for(const speed of [1,2]){
    const f=fixture({speed});for(let i=1;i<=360;i++)f.frame(i*1000/60);
    assert.ok(f.calls.ticks.every(dt=>dt===1/30),'Every simulation step retains the fixed duration.');
    assert.ok(Math.abs(f.context.game.time-6*speed)<=1/30+1e-9,'No simulation time is lost under ordinary load.');
    assert.equal(f.calls.draws,360);assert.equal(f.calls.frames,360);
  }
});

test('An expensive simulation tick yields to drawing instead of six-tick catch-up',()=>{
  const f=fixture({speed:2,tickCost:12});f.frame(200);
  assert.equal(f.calls.ticks.length,1);assert.equal(f.calls.draws,1);assert.equal(f.calls.frames,1);
  assert.ok(f.context.accumulator<=1/30+1e-9,'A stall cannot retain an unbounded catch-up debt.');
});

test('Repeated overload keeps input frames moving and clears debt after recovery',()=>{
  const f=fixture({speed:2,tickCost:20});
  for(let i=1;i<=20;i++){
    const before=f.calls.ticks.length;f.frame(i*200);assert.equal(f.calls.ticks.length-before,1);
    assert.ok(f.context.accumulator<=1/30+1e-9);
  }
  assert.equal(f.calls.draws,20);f.context.tickCost=0;
  for(let i=1;i<=120;i++){
    const before=f.calls.ticks.length;f.frame(4000+i*1000/60);
    assert.ok(f.calls.ticks.length-before<=2,'Recovery has no large deferred catch-up burst.');
  }
  assert.ok(f.context.accumulator<1/30+1e-9);assert.equal(f.calls.draws,140);
});

test('Offline interpolation samples each fixed step and resets while paused',()=>{
  const f=fixture();
  f.frame(17);assert.equal(f.context.ui.localPoseMix,null);
  f.frame(35);const firstMix=f.context.ui.localPoseMix;
  assert.ok(firstMix>=0&&firstMix<.1);assert.equal(f.calls.ticks.length,1);
  f.frame(51);assert.ok(f.context.ui.localPoseMix>.5);assert.equal(f.calls.ticks.length,1);
  f.context.game.paused=true;f.frame(60);
  assert.equal(f.context.ui.localPoseMix,null);assert.equal(f.context.game.captureUnitPresentation,false);
  f.context.game.paused=false;f.frame(77);assert.equal(f.context.ui.localPoseMix,null);
  f.frame(95);assert.ok(f.context.ui.localPoseMix>=0&&f.context.ui.localPoseMix<.1);
});

test('Paused, menu, unstarted and finished games never advance the simulation',()=>{
  for(const state of ['paused','menu','unstarted','finished']){
    const f=fixture({speed:2});
    if(state==='paused')f.context.game.paused=true;
    else if(state==='menu')f.context.menuOpen=true;
    else if(state==='unstarted')f.context.started=false;
    else f.context.game.winner=1;
    for(let i=1;i<=20;i++)f.frame(i*100);
    assert.equal(f.calls.ticks.length,0,state);assert.equal(f.context.game.time,0,state);assert.equal(f.calls.draws,state==='menu'?1:20,state);
  }
});

test('The covered menu background redraws only for camera changes and resumes immediately',()=>{
  const f=fixture();f.context.menuOpen=true;
  for(let i=1;i<=60;i++)f.frame(i*1000/60);
  assert.equal(f.calls.draws,1);assert.equal(f.calls.minimaps,0);assert.equal(f.calls.frames,60);
  f.context.view.w=1200;f.frame(1020);assert.equal(f.calls.draws,2);
  f.context.view.zoom=.6;f.frame(1040);assert.equal(f.calls.draws,3);
  f.context.menuOpen=false;f.frame(1060);f.frame(1080);assert.equal(f.calls.draws,5);assert.ok(f.calls.minimaps>0);
  f.context.$('commandPanel').hidden=false;f.frame(1100);assert.ok(f.calls.minimaps>0);
});

test('The persistent minimap refreshes at a bounded cadence regardless of command pane',()=>{
  const f=fixture();for(let i=1;i<=60;i++)f.frame(i*1000/60);assert.ok(f.calls.minimaps>=5&&f.calls.minimaps<=7,'Map refreshes stay near six per second, not every frame.');
  const panel=f.context.$('commandPanel'),before=f.calls.minimaps;panel.hidden=false;panel.dataset.pane='build';f.frame(1200);assert.equal(f.calls.minimaps,before+1);
  panel.dataset.pane='map';f.frame(1400);assert.equal(f.calls.minimaps,before+2);
  panel.hidden=true;f.frame(1600);assert.equal(f.calls.minimaps,before+3);
  const dock=f.context.$('minimapDock');dock.offsetWidth=0;f.frame(1800);assert.equal(f.calls.minimaps,before+3);
  dock.offsetWidth=208;f.frame(2000);assert.equal(f.calls.minimaps,before+4);
  f.context.menuOpen=true;f.frame(2200);assert.equal(f.calls.minimaps,before+4);
});

function cachedElement(){
  let markup='',writes=0;const element={};
  Object.defineProperty(element,'innerHTML',{get:()=>markup,set:value=>{writes++;markup=value;}});
  return {element,get writes(){return writes;},get markup(){return markup;}};
}
test('Unchanged HUD markup avoids DOM writes while changes and new elements update',()=>{
  const context={hudMarkup:new WeakMap()};vm.createContext(context);vm.runInContext(helperSource,context,{filename:'app.js:setHudHTML'});
  const a=cachedElement(),b=cachedElement();
  for(let i=0;i<1000;i++)context.setHudHTML(a.element,'<b>House Stark</b>');
  assert.equal(a.writes,1);context.setHudHTML(a.element,'<b>House Tyrell</b>');assert.equal(a.writes,2);
  assert.equal(a.markup,'<b>House Tyrell</b>');context.setHudHTML(b.element,'<b>House Tyrell</b>');assert.equal(b.writes,1);
  context.setHudHTML(a.element,'');context.setHudHTML(a.element,'');assert.equal(a.writes,3);assert.equal(a.markup,'');
});

test('The actual cached roster expression renders all houses and refreshes changed counts',()=>{
  const marker="setHudHTML($('houseRoster'),game.teams.map(t=>{",rosterStart=source.indexOf(marker),closing="}).join(''));",rosterEnd=source.indexOf(closing,rosterStart)+closing.length;
  assert.ok(rosterStart>=0&&rosterEnd>rosterStart,'The cached roster must retain its complete map/join expression.');
  const roster=cachedElement(),teams=Array.from({length:16},(_,id)=>({id,house:id,name:'House '+id,count:70,tiles:49,alive:true,color:'#aabbcc'}));
  const context={hudMarkup:new WeakMap(),game:{teams,units:[],mode:{teams:false}},HOUSES:teams,
    $:id=>{assert.equal(id,'houseRoster');return roster.element;},houseAdvantages:()=>[],houseWeaknesses:()=>[],powerData:()=>({name:'Test power'}),short:name=>name.replace('House ',''),percent:()=>1,escapeHTML:value=>String(value)};
  vm.createContext(context);vm.runInContext(source.match(/^const roleLabels=.*;$/m)?.[0]||'',context);vm.runInContext(helperSource,context);const render=()=>vm.runInContext('{'+countsSource+source.slice(rosterStart,rosterEnd)+'}',context,{filename:'app.js:houseRoster'});
  render();render();assert.equal(roster.writes,1);assert.equal((roster.markup.match(/class="roster-row/g)||[]).length,16);
  teams[5].count=99;render();assert.equal(roster.writes,2);assert.ok(roster.markup.includes('class="army-total">99</span>'));
});

test('Fog rosters cannot reveal hidden army sizes, territory or production plans',()=>{
  const start=source.indexOf("setHudHTML($('houseRoster'),game.teams.map(t=>{"),end=source.indexOf("}).join(''));",start)+"}).join(''));".length,roster=cachedElement();
  const teams=[{id:0,house:0,name:'House Stark',count:70,tiles:49,alive:true,color:'#aabbcc'},{id:1,house:1,name:'House Lannister',count:991,tiles:5000,alive:true,color:'#ffeeee',aiPlan:{label:'Secret invasion',phase:'advance',production:{label:'Hidden factory'}}}];
  const context={hudMarkup:new WeakMap(),game:{teams,config:{fogOfWar:true},mode:{teams:false},allied:(a,b)=>a===b,knownUnits:()=>[]},HOUSES:teams,$:()=>roster.element,houseAdvantages:()=>[],houseWeaknesses:()=>[],powerData:()=>({name:'Power'}),short:name=>name.replace('House ',''),percent:()=>99,escapeHTML:value=>String(value)};
  vm.createContext(context);vm.runInContext(source.match(/^const roleLabels=.*;$/m)?.[0]||'',context);vm.runInContext(helperSource,context);let scans=0;const render=()=>{scans=0;const original=context.game.knownUnits;context.game.knownUnits=()=>{scans++;return original();};try{vm.runInContext('{'+countsSource+source.slice(start,end)+'}',context);assert.equal(scans,1,'The full fog roster reuses exactly one army scan.');}finally{context.game.knownUnits=original;}};
  render();const before=roster.markup;assert.ok(before.includes('Unknown'));assert.ok(!before.includes('991')&&!before.includes('Secret invasion')&&!before.includes('Hidden factory'));
  teams[1].count=500;teams[1].tiles=100;teams[1].alive=false;teams[1].aiPlan.label='Another secret';render();assert.equal(roster.markup,before);
  context.game.knownUnits=()=>[{team:1,hp:100},{team:1,hp:100}];render();assert.ok(roster.markup.includes('Spotted nearby'));assert.ok(roster.markup.includes('army-total">2</span>'));
});

console.log(`${cases} frame and HUD performance checks passed.`);

import assert from 'node:assert/strict';
import test from 'node:test';
import {Game} from '../../core.js';
import {FORTS,fortPlan} from '../../fortifications.js';
import {createFieldWheel,structureQuote} from '../../field-wheel.js';
import {createAuthority} from '../../multiplayer/authority.js';
import {PROTOCOL_VERSION} from '../../multiplayer/protocol.js';
import {snapshotWorld,createRemoteGame} from '../../multiplayer/snapshot.js';

const config={scale:'standard',landscape:'open',seed:44277,enemies:1};
test('only the primary keep offers a hall upgrade and only eligible towers can be upgraded',()=>{
  const g=new Game(config),s=g.teams[0],keep=g.buildings.find(b=>b.type==='keep'&&!b.team);
  const other=g.addBuilding(0,'keep',60,60),tower=g.addBuilding(0,'tower',40,40);
  s.gold=5000;
  assert.ok(structureQuote(g,keep.id).hall.available);
  assert.equal(structureQuote(g,other.id).hall,null);
  assert.equal(structureQuote(g,tower.id,1),null);
  assert.equal(structureQuote(g,g.addBuilding(0,'barracks',35,35).id),null);
  for(let level=1;level<=3;level++){
    const info=structureQuote(g,tower.id).upgrade;
    assert.equal(info.level,level);
    assert.equal(info.cost,g.towerDetails(tower.id).cost);
    assert.equal(info.available,level<3);
    if(level<3)assert.ok(g.upgradeTower(tower.id).ok);
  }
  tower.hp=0;
  assert.equal(structureQuote(g,tower.id),null);
});

test('each fortification matches its single-section quote and construction state',()=>{
  const g=new Game(config),keep=g.buildings.find(b=>b.type==='keep'&&!b.team);
  const b=Object.assign(g.addBuilding(0,'palisade',40,40),{fort:keep.id,progress:1});
  for(const [type,def] of Object.entries(FORTS)){
    Object.assign(b,{type,progress:1,hp:def.hp,maxHp:def.hp,upgrading:null});
    g.teams[0].gold=1000;
    const q=structureQuote(g,b.id);
    assert.equal(q.repair.available,false);
    assert.equal(!!q.upgrade?.available,!!def.next,type);
    assert.equal(!!q.gate,!!def.gate,type);
    if(!def.next)continue;
    const price=fortPlan(g,keep,{action:'upgrade',sectionId:b.id}).cost;
    assert.equal(q.upgrade.cost,price);
    g.teams[0].gold=price-1;
    assert.equal(structureQuote(g,b.id).upgrade.available,false);
    g.teams[0].gold=price;
    b.progress=.5;
    assert.equal(structureQuote(g,b.id).upgrade.status,'Building');
    b.progress=1;b.upgrading=def.next;
    assert.equal(structureQuote(g,b.id).upgrade.status,'Upgrading');
  }
  b.hp=b.maxHp/2;
  assert.equal(structureQuote(g,b.id).repair.cost,fortPlan(g,keep,{action:'repair',sectionId:b.id}).cost);
  keep.hp=0;assert.equal(structureQuote(g,b.id),null);
});

test('a guest can inspect a seat-specific price, and spending requires a valid host command',()=>{
  const host=createAuthority(config,{humanTeams:[0,1]}),g=host.game;
  const keep=g.buildings.find(b=>b.team===1&&b.type==='keep');
  const tower=g.addBuilding(1,'tower',keep.x+3,keep.y);
  const section=Object.assign(g.addBuilding(1,'fort_watchtower',keep.x-2,keep.y),{fort:keep.id,progress:1});
  g.teams[1].gold=2000;
  const guest=createRemoteGame(snapshotWorld(g,1,{initial:true}));
  assert.ok(structureQuote(guest,tower.id).upgrade.available);
  const {cost}=structureQuote(guest,section.id).upgrade;
  assert.equal(g.teams[1].gold,2000);
  const request={v:PROTOCOL_VERSION,seq:1,type:'fortify',args:[{action:'upgrade',keepId:keep.id,sectionId:section.id}]};
  assert.equal(host.command(0,request).ok,false);
  assert.ok(host.command(1,request).ok);
  assert.equal(g.teams[1].gold,2000-cost);
  assert.equal(section.upgrading,'archer_tower');
});

test('a wheel clamps to a phone screen, respects quoted availability and ignores the opening finger',()=>{
  function element(){
    return {children:[],style:{setProperty(){}},dataset:{},lastChild:{},label:{},focus(){},
      setAttribute(){},append(b){this.children.push(b);},replaceChildren(){this.children=[];},
      addEventListener(name,fn){this[name]=fn;},closest(){return this;},
      querySelector(selector){return selector==='span'?this.label:this.children.find(b=>selector.includes('"'+b.dataset.choice+'"'));}
    };
  }
  globalThis.document={...element(),createElement:element};
  globalThis.window=element();
  try{
    const shell=Object.assign(element(),{clientWidth:320,clientHeight:290}),orders=[];
    const wheel=createFieldWheel({shell,canvas:element(),structureOrder:(...args)=>orders.push(args)});
    const [panel]=shell.children;
    wheel.show({x:0,y:999},31,'tower');
    assert.ok(parseFloat(panel.style.left)>=115&&parseFloat(panel.style.top)<=155);
    const upgrade=panel.querySelector('[data-choice="upgrade"]');
    const event={target:upgrade,detail:1};
    wheel.quote({upgrade:{level:1,cost:250,available:false}});
    assert.match(upgrade.lastChild.textContent,/250g/);
    panel.pointerdown(event);panel.click(event);
    assert.deepEqual(orders,[]);
    panel.pointercancel();
    wheel.quote({upgrade:{level:1,cost:250,available:true}});
    panel.click(event);assert.deepEqual(orders,[]);
    panel.pointerdown(event);panel.click(event);panel.click(event);
    assert.deepEqual(orders,[[31,'upgrade']]);
    assert.equal(wheel.open,false);
    wheel.show({x:200,y:120},32,'fort');
    wheel.quote({upgrade:null,repair:{status:'Intact',available:false},gate:null});
    assert.equal(panel.querySelector('[data-choice="upgrade"]').hidden,true);
    panel.click({target:panel.querySelector('[data-choice="works"]'),detail:0});
    assert.deepEqual(orders.at(-1),[32,'works']);
  }finally{delete globalThis.document;delete globalThis.window;}
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {Game} from '../../core.js';
import {FORTS,fortPlan} from '../../fortifications.js';
import {createFieldWheel,structureQuote} from '../../field-wheel.js';
import {createAuthority} from '../../multiplayer/authority.js';
import {PROTOCOL_VERSION} from '../../multiplayer/protocol.js';
import {snapshotWorld,createRemoteGame} from '../../multiplayer/snapshot.js';
import {FARM_UPGRADES} from '../../farms.js';
import {settlementTier,MAX_SETTLEMENT_LEVEL} from '../../settlement.js';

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

test('a guest sees only their own farm, reserve and recruitment choices',()=>{
  const g=new Game({...config,fogOfWar:true}),home=g.buildings.find(b=>b.team===1&&b.type==='keep');
  const f=g.farms.find(p=>p.ownerTeam===1),other=g.farms.find(p=>p.ownerTeam===0);
  const post=g.buildings.find(b=>b.team===1&&b.type==='barracks');
  g.teams[1].gold=2000;
  assert.ok(g.setRecruitment(home.id,'priority',1).ok);
  assert.ok(g.setRecruitment(post.id,'stop',1).ok);
  assert.ok(g.setReserve(47,1).ok);
  assert.ok(g.upgradeFarm(f.id,'fields',1).ok);
  const guest=createRemoteGame(snapshotWorld(g,1,{initial:true}));
  const quote=(id,mode)=>structureQuote(guest,id,undefined,mode);
  assert.equal(quote(home.id,'recruitment').priority.selected,true);
  assert.equal(quote(post.id,'producer').stop,null);
  assert.equal(quote(post.id,'producer').normal.available,true);
  assert.equal(quote(post.id,'producer').district.status,'Priority');
  assert.equal(quote(null,'reserve').custom.value,47);
  assert.equal(quote(other.id,'farm'),null);
  const farm=quote(f.id,'farm');
  assert.ok(farm.district.available);
  assert.equal(farm.fields.status,'Built');
  assert.equal(farm.fields.available,false);
  for(const key of Object.keys(FARM_UPGRADES).filter(k=>k!=='fields')){
    assert.equal(farm[key].cost,FARM_UPGRADES[key].cost);
    assert.equal(farm[key].available,true);
  }
  guest.farms[f.id].recoveryUntil=guest.time+60;
  assert.match(quote(f.id,'farm').heading,/60s/);
  assert.equal(quote(f.id,'farm').market.available,false);
  guest.time+=60;
  assert.equal(quote(f.id,'farm').market.available,true);
  guest.farms[f.id].upgrades=[...guest.farms[f.id].upgrades,'market'];
  assert.equal(quote(f.id,'farm').watch.available,false);
});

test('settlement wheels show all five level prices, benefits, prosperity and levy limits',()=>{
  const g=new Game(config),s=g.teams[0];
  const single=g.farms.find(f=>!f.village&&f.ownerTeam===0);
  const village=g.farms.find(f=>f.village&&f.ownerTeam===0);
  const quote=f=>structureQuote(g,f.id,0,'farm');
  for(const f of [single,village]){
    for(let lv=1;lv<MAX_SETTLEMENT_LEVEL;lv++){
      f.level=lv;
      const tier=settlementTier(f),next=settlementTier(f,lv+1);
      s.gold=next.cost-1;
      assert.equal(quote(f).level.available,false);
      s.gold=next.cost;
      const q=quote(f);
      assert.ok(q.level.available);
      assert.equal(q.level.cost,next.cost);
      assert.ok(q.level.caption.includes(next.cost+'g'));
      assert.equal(q.level.status,'+'+(next.rate-tier.rate)+' MP/min · +'+(next.supply-tier.supply)+' supply');
      assert.ok(q.heading.includes('Lv '+lv+'/5'));
      assert.ok(q.detailHeading.includes(tier.raid+'s raid'));
    }
    f.level=5;
    assert.equal(quote(f).level.available,false);
    assert.equal(quote(f).level.status,'MAX LEVEL');
    assert.equal(quote(f).level.caption,f.village?'Market Town':'Estate');
    f.prosperous=true;f.cut=f.excess=false;f.cutAt=null;
    assert.match(quote(f).heading,/Prosperous/);
  }
  assert.equal(quote(single).levies,null);
  s.gold=1000;
  for(const [level,cost,levy] of [[2,0,0],[3,100,8],[4,125,12],[5,150,16]]){
    village.level=level;
    const q=quote(village).levies;
    assert.equal(q.available,level>=3);
    assert.equal(q.status,levy?cost+'g · +'+levy+' MP':'Level 3');
  }
  s.levyReadyAt=g.time+93;
  assert.equal(quote(village).levies.status,'93s cooldown');
  assert.ok(!quote(village).levies.available);
  g.time+=93;
  village.cut=true;
  assert.ok(!quote(village).levies.available);
  village.cut=false;
  s.manpower=s.manpowerCap;
  assert.ok(!quote(village).levies.available);
  s.manpower-=3.5;
  assert.equal(quote(village).levies.status,'150g · +3.5 MP');
});

test('rebuild quotes track the remaining cost and show both timers until paid',()=>{
  const g=new Game(config),s=g.teams[0];
  for(const village of [false,true]){
    const f=g.farms.find(f=>!!f.village===village&&f.ownerTeam===s.id);
    const q=()=>structureQuote(g,f.id,0,'farm');
    assert.equal(q().rebuild,null);
    f.recoveryUntil=g.time+180;
    s.gold=1000;
    const full=q().rebuild;
    assert.ok(full.available);
    assert.equal(q().level,null);
    assert.equal(full.status,'180s → 90s');
    assert.ok(full.caption.includes(full.cost+'g'));
    s.gold=full.cost-1;
    assert.equal(q().rebuild.available,false);
    g.time+=90;
    assert.ok(q().rebuild.cost<full.cost);
    assert.equal(q().rebuild.status,'90s → 45s');
    f.recoveryBoosted=true;
    f.recoveryUntil=g.time+45;
    assert.equal(q().rebuild.available,false);
    assert.equal(q().rebuild.status,'Already paid');
    assert.match(q().heading,/2× rebuilding · 45s/);
    g.time+=45;
    assert.equal(q().rebuild,null);
    assert.ok(q().level);
  }
});

test('a wheel clamps to a phone screen, respects quoted availability and ignores the opening finger',()=>{
  function element(){
    return {children:[],style:{setProperty(){}},dataset:{},lastChild:{},label:{},focus(){},attrs:{},
      getAttribute(k){return this.attrs[k];},setAttribute(k,v){this.attrs[k]=v;},append(b){this.children.push(b);},replaceChildren(){this.children=[];},
      addEventListener(name,fn){this[name]=fn;},closest(){return this;},
      querySelector(selector){return selector==='span'?this.label:this.children.find(b=>selector.includes('"'+b.dataset.choice+'"'));}
    };
  }
  globalThis.document={...element(),createElement:element};
  globalThis.window=element();
  try{
    const shell=Object.assign(element(),{clientWidth:320,clientHeight:290}),orders=[];
    const wheel=createFieldWheel({shell,canvas:element(),structureOrder:(...args)=>orders.push(args),economyOrder:(...args)=>orders.push(args)});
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
    const g=new Game(config),f=g.farms.find(site=>site.ownerTeam===0);
    const choice=key=>panel.querySelector('[data-choice="'+key+'"]');
    const choose=key=>panel.click({target:choice(key),detail:0});
    wheel.show({x:999,y:0},f.id,'farm');
    assert.ok(parseFloat(panel.style.left)<=180&&parseFloat(panel.style.top)>=140);
    wheel.quote(structureQuote(g,f.id,0,'farm'));
    assert.equal(choice('levies').hidden,true);
    assert.equal(choice('district').hidden,false);
    assert.ok(choice('fields').lastChild.textContent.includes(FARM_UPGRADES.fields.cost+'g'));
    choose('fields');
    assert.deepEqual(orders.at(-1),[f.id,'farm','fields',null]);
    const village=g.farms.find(f=>f.village&&f.ownerTeam===0);
    const refresh=()=>wheel.quote(structureQuote(g,village.id,0,'farm'));
    const openVillage=()=>{wheel.show({x:150,y:145},village.id,'farm');refresh();};
    openVillage();
    assert.equal(choice('district').hidden,true);
    assert.equal(choice('levies').disabled,true);
    assert.equal(choice('level').hidden,false);
    assert.equal(choice('rebuild').hidden,true);
    choose('more');
    assert.equal(choice('district').hidden,false);
    assert.ok(choice('hall').lastChild.textContent.includes(FARM_UPGRADES.hall.cost+'g'));
    choose('back');choose('level');
    assert.deepEqual(orders.at(-1),[village.id,'farm','level',null]);
    village.level=3;village.cut=village.excess=false;village.cutAt=null;
    openVillage();choose('levies');
    assert.deepEqual(orders.at(-1),[village.id,'farm','levies',null]);
    openVillage();
    village.recoveryUntil=g.time+180;refresh();
    assert.equal(choice('level').hidden,true);
    assert.equal(choice('rebuild').hidden,false);
    choose('rebuild');
    assert.deepEqual(orders.at(-1),[village.id,'farm','rebuild',null]);
    wheel.show({x:100,y:100},null,'reserve');
    wheel.quote(structureQuote(g,null,0,'reserve'));
    assert.equal(choice('0').getAttribute('aria-pressed'),'true');
    for(const key of ['25','50','100'])assert.equal(choice(key).disabled,false);
    const input=panel.children.find(el=>el.type==='number');
    input.value='37';input.valueAsNumber=37;
    wheel.quote(structureQuote(g,null,0,'reserve'));
    assert.equal(input.value,'37','HUD refresh must not interrupt custom reserve entry');
    input.reportValidity=()=>false;
    choose('custom');assert.ok(wheel.open);
    input.reportValidity=()=>true;
    choose('custom');
    assert.deepEqual(orders.at(-1),[null,'reserve','custom',37]);
  }finally{delete globalThis.document;delete globalThis.window;}
});

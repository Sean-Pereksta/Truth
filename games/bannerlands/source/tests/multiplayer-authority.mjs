import assert from 'node:assert/strict';
import {Game,GAME_MODES,HOUSES,UNIT_DEFS} from '../../core.js';
import {createAuthority,validateCampaignConfig,createPrivateHomePermutation} from '../../multiplayer/authority.js';
import {snapshotWorld,createRemoteGame,applySnapshot,decodeRuns,encodeRuns} from '../../multiplayer/snapshot.js';
import {PROTOCOL_VERSION,GAME_VERSION,ASSET_VERSION,MAX_HUMANS,compatible} from '../../multiplayer/protocol.js';
import {formationPreview} from '../../formation-placement.js';
import {createSnapshotDelta,applySnapshotDelta} from '../../multiplayer/transport-delta.js';
import {projectileDrawPose} from '../../projectile-flight.js';

let cases=0;
const test=(name,fn)=>{fn();cases++;console.log('PASS '+name);};
const config={scale:'standard',landscape:'crownlands',seed:44277,enemies:3};
const authority=createAuthority(config,{humanTeams:[0,1]});
const game=authority.game;
const sequence=new Map();
const command=(team,type,args=[])=>{const seq=(sequence.get(team)||0)+1;sequence.set(team,seq);return authority.command(team,{v:PROTOCOL_VERSION,seq,type,args});};

test('every human house bypasses ordinary strategic AI',()=>{
  const called=[],original=game.ai;game.ai=value=>called.push(value.id);for(const team of game.teams)team.aiClock=-1;
  authority.step();game.ai=original;assert.deepEqual(called,[2,3]);assert.ok(game.humanTeams.has(1));
});
test('house one commands its own troops through the existing movement rules',()=>{
  const hero=game.heroFor(1),other=game.heroFor(0),oldOrder=other.order;
  const result=command(1,'command',[[hero.id],hero.x+2,hero.y,'move','line',{x:0,y:1}]);
  assert.equal(result.ok,true);assert.equal(hero.order.mode,'move');assert.equal(hero.order.facingY,1);assert.equal(other.order,oldOrder);
});
test('a guest can direct its own attack route but cannot redirect another player',()=>{
  const hero=game.heroFor(1),other=game.heroFor(0),previous=other.order;
  const route=id=>command(1,'command',[[id],hero.x+2,hero.y,'attackRoute','line']);
  assert.equal(route(hero.id).ok,true);
  assert.equal(hero.order.mode,'attack');
  assert.ok(Number.isFinite(hero.order.routeX));
  assert.equal(route(other.id).ok,false);assert.equal(other.order,previous);
});
test('a Bolton guest controls only its own trebuchet and receives the authoritative countdown',()=>{
  const bolton=HOUSES.findIndex(h=>h.sigil==='flayed');
  const match=createAuthority({...config,houses:[0,bolton,2,3]},{humanTeams:[0,1]});
  const {x,y}=match.game.teams[1].home;
  const engine=match.game.addUnit(1,'trebuchet',x+2,y);
  const send=(team,seq,type,args)=>match.command(team,{v:PROTOCOL_VERSION,seq,type,args});
  const deploy=(team,seq,enabled)=>send(team,seq,'setTrebuchetDeployment',[[engine.id],enabled]);
  assert.equal(deploy(0,1,true).ok,false);
  assert.equal(deploy(1,1,'true').ok,false);
  const remote=createRemoteGame(match.snapshot(1,{initial:true}));
  assert.equal(remote.byId.get(engine.id).trebuchetState,'packed');
  assert.equal(deploy(1,2,true).ok,true);
  for(let i=0;i<20;i++)match.step(.05);
  assert.equal(deploy(1,2,true).duplicate,true);
  assert.equal(send(1,3,'command',[[engine.id],x+3,y,'move']).ok,false);
  const update=()=>{applySnapshot(remote,match.snapshot(1));return remote.byId.get(engine.id);};
  assert.equal(update().trebuchetState,'settingUp');
  assert.equal(update().trebuchetRemaining,9);
  for(let i=0;i<180;i++)match.step(.05);
  assert.equal(update().trebuchetState,'deployed');
  assert.equal(deploy(1,4,false).ok,true);
  assert.equal(update().trebuchetState,'takingDown');
  assert.equal(update().trebuchetRemaining,5);
  for(let i=0;i<100;i++)match.step(.05);
  assert.equal(update().trebuchetState,'packed');
  assert.equal(update().trebuchetRemaining,undefined);
  assert.equal(send(1,5,'command',[[engine.id],x+3,y,'move']).ok,true);
});
test('Hightower guest can queue setup, see its order, and withdraw it before arrival',()=>{
  const h=HOUSES.findIndex(h=>h.sigil==='beacon');
  const match=createAuthority({...config,houses:[0,h,2,3]},{humanTeams:[0,1]});
  const {x,y}=match.game.teams[1].home;
  const u=match.game.addUnit(1,'trebuchet',x+2,y);
  const send=(seq,type,args)=>match.command(1,{v:PROTOCOL_VERSION,seq,type,args});
  assert.ok(send(1,'command',[[u.id],x+5,y,'move']).ok);
  assert.ok(send(2,'setTrebuchetDeployment',[[u.id],true,true]).ok);
  const guest=createRemoteGame(match.snapshot(1,{initial:true}));
  assert.equal(guest.byId.get(u.id).order.setupOnArrival,true);
  assert.equal(guest.byId.get(u.id).trebuchetState,'packed');
  assert.ok(send(3,'setTrebuchetDeployment',[[u.id],false]).ok);
  applySnapshot(guest,match.snapshot(1));
  assert.equal(guest.byId.get(u.id).order.setupOnArrival,undefined);
});
test('foreign, allied and mixed ownership cannot be commanded',()=>{
  const other=game.heroFor(0),own=game.heroFor(1),old=own.order;
  for(const type of ['hold','retreat','idle','advance','expand','patrol','attackNearest','useHousePower'])assert.equal(command(1,type,[[own.id,other.id]]).ok,false,type);
  assert.equal(own.order,old);
  assert.equal(command(1,'upgradeTower',[game.buildings.find(value=>value.team===0).id]).ok,false);
  assert.equal(command(1,'retrieveStandard',[other.id]).ok,false);
});
test('a Targaryen guest sees Dragonspire readiness, weighted supply and the dragon’s attack across deltas',()=>{
  const house=HOUSES.findIndex(h=>h.sigil==='dragon');
  const match=createAuthority({...config,houses:[0,house,1,3],fogOfWar:true},{humanTeams:[0,1]});
  const world=match.game,team=world.teams[1],{x,y}=team.home;
  const spire=world.addBuilding(1,'dragonspire',x+2,y);
  let sequence=1;
  let baseline=match.snapshot(1,{initial:true,sequence});
  const remote=createRemoteGame(baseline);
  function synchronize(){
    const next=match.snapshot(1,{sequence:++sequence});
    const delta=createSnapshotDelta(baseline,next,baseline.sequence,next.sequence);
    baseline=applySnapshotDelta(baseline,delta);
    applySnapshot(remote,baseline);
  }
  const status=()=>remote.productionStatus(remote.byId.get(spire.id));
  assert.equal(status().remaining,120);
  spire.spawnTimer=72.5;synchronize();
  assert.equal(status().remaining,47.5);
  const before=team.count;
  spire.spawnTimer=120;team.cap=before+49;synchronize();
  assert.deepEqual(status(),{unit:'dragon',remaining:0,ready:true,blocked:'supply'});
  team.cap=before+50;
  assert.equal(world.spawnBatch(spire,'dragon',1),1);
  const dragon=world.byId.get(team.dragonId);
  const victim=world.addBuilding(0,'tower',dragon.x+2,dragon.y);
  const guard=world.addUnit(0,'infantry',dragon.x+1,dragon.y);
  guard.hp=guard.maxHp=1000;
  world.hash.rebuild(world.units);
  dragon.attackVisual={at:world.time,elapsed:0};
  world.breatheFire(dragon,victim,100);
  world.vision.update(true);
  synchronize();
  assert.equal(remote.teams[1].count,before+50);
  assert.equal(status().blocked,'unique');
  assert.equal(remote.recruitDetails('dragon').blocked,'unique');
  const breath=remote.byId.get(dragon.id).attackVisual;
  assert.equal(breath.action,'dragonBreath');assert.equal(breath.distance,2);
  assert.equal(breath.dx,1);assert.equal(breath.dy,0);
  assert.ok(remote.fireZones.some(z=>z.team===1&&z.life>0));
  for(const id of [victim.id,guard.id])assert.ok(remote.byId.get(id).dragonBurnUntil>remote.time);
  const panicked=remote.byId.get(guard.id);
  assert.ok(panicked.dragonPanicUntil>remote.time&&panicked.dragonPanicUntil<panicked.dragonBurnUntil);
  assert.equal(remote.byId.get(victim.id).dragonPanicUntil,undefined);
  assert.equal(panicked.flight,undefined);assert.equal(panicked.heat,undefined);
  world.time+=2;synchronize();
  assert.equal(panicked.dragonPanicUntil,undefined);
  assert.ok(panicked.dragonBurnUntil>remote.time);
  const hidden=match.snapshot(0).teams[1];
  assert.equal(hidden.count,undefined);assert.equal(hidden.dragonId,undefined);
  world.damage(dragon,dragon.hp*100,{team:0});
  world.time+=UNIT_DEFS.dragon.burnSeconds+1;synchronize();
  assert.equal(remote.teams[1].count,before);
  assert.equal(remote.byId.has(dragon.id),false);
  assert.equal(status().remaining,120);assert.equal(status().blocked,'');
  assert.equal(remote.byId.get(victim.id).dragonBurnUntil,undefined);
});
test('a guest can develop and repair its castle exactly once per order with host pricing',()=>{
  const match=createAuthority({...config,fogOfWar:true},{humanTeams:[0,1],privateHomePermutation:[0,1,2,3]});
  const g=match.game,team=g.teams[1],keep=g.buildings.find(b=>b.team===1&&b.type==='keep');
  team.gold=10000;
  const send=(seq,action,id=keep.id)=>match.command(1,{v:PROTOCOL_VERSION,seq,type:'fortify',args:[{keepId:id,action,cost:0,level:5},0]});
  const guest=createRemoteGame(match.snapshot(1,{initial:true}));
  assert.equal(send(1,'developDefenses',g.buildings.find(b=>b.team===0&&b.type==='keep').id).ok,false);
  let seq=1;
  for(const [action,panel] of [['developCity','city'],['developDefenses','defenses'],['restoreCastle','repair']]){
    if(action==='restoreCastle')keep.hp-=250;
    applySnapshot(guest,match.snapshot(1));
    const before=team.gold,price=guest.castleDetails(keep.id)[panel].cost;
    assert.ok(price>0);
    assert.equal(price,g.castleDetails(keep.id,1)[panel].cost);
    const result=send(++seq,action);
    assert.ok(result.ok,result.message);
    assert.ok(send(seq,action).duplicate);
    assert.equal(team.gold,before-price);
    applySnapshot(guest,match.snapshot(1,{projection:match.projection()}));
    assert.equal(guest.teams[1].gold,team.gold);
    assert.equal(guest.byId.get(keep.id).hp,keep.hp);
    assert.equal(guest.castleDetails(keep.id).city.level,2);
    assert.equal(guest.castleDetails(keep.id).defenses.level,action==='developCity'?1:2);
  }
  assert.ok(guest.teams[1].cityIncome>0&&guest.teams[1].citySupply>0);
  assert.equal(match.snapshot(0).teams[1].cityIncome,undefined);
  assert.equal(match.snapshot(0).teams[1].citySupply,undefined);
});
test('all three in-place drills advance on a guest bearing without a destination',()=>{
  const match=createAuthority({...config,landscape:'open'},{humanTeams:[0,1],privateHomePermutation:[0,1,2,3]});
  const g=match.game,troops=g.group(1).filter(u=>u.type==='infantry').slice(0,12),ids=troops.map(u=>u.id);
  const x=g.W/2,y=g.H/2,angle=.4;
  for(const [i,u] of troops.entries())Object.assign(u,{x:x+Math.floor(i/3)-1.5,y:y+i%3-1});
  g.hash.rebuild(g.units);
  const guest=createRemoteGame(match.snapshot(1,{initial:true}));
  let seq=0;
  const send=(type,args)=>match.command(1,{v:PROTOCOL_VERSION,seq:++seq,type,args});
  for(const preset of ['shield','column','wedge']){
    const place=send('placeFormation',[ids,{x,y,angle,preset,lockFacing:true,faceInPlace:true}]);
    assert.ok(place.ok,place.message);
    applySnapshot(guest,match.snapshot(1));
    const placed=guest.placedFormations.get(guest.byId.get(ids[0]).order.placementId);
    assert.ok(placed.faceInPlace&&placed.lockFacing);
    assert.equal(placed.preset,preset);
    const result=send('bannerCommand',[ids,'advance',{tactics:{drill:preset}}]);
    assert.ok(result.ok,result.message);
    applySnapshot(guest,match.snapshot(1));
    const advancing=guest.formationAdvances.get(guest.byId.get(ids[0]).order.advanceId);
    assert.ok(advancing.forward);
    assert.deepEqual(new Set(advancing.members),new Set(ids));
    assert.ok(Math.abs(advancing.angle-angle)<.001);
    assert.equal(guest.byId.get(ids[0]).order.formationPreset,preset);
  }
});
test('guests receive capture pay, shield bracing and flag progress across deltas with fog privacy',()=>{
  const match=createAuthority({...config,fogOfWar:true},{humanTeams:[0,1],privateHomePermutation:[0,1,2,3]});
  const g=match.game,flag=g.objectives.find(f=>!g.isVisibleTo(0,f)&&!g.isVisibleTo(1,f));
  const baseline=match.snapshot(1,{initial:true,sequence:1}),guest=createRemoteGame(baseline);
  const guard=g.addUnit(1,'infantry',flag.x,flag.y);
  guard.shieldBraceUntil=4;
  Object.assign(flag,{ownerAlliance:g.teams[1].alliance,claimant:2,capture:.3,neutralize:.15,capturedAt:1});
  g.teams[1].flagIncome=1;
  g.effects.push({type:'capture',team:1,x:flag.x,y:flag.y,life:1,gold:75});
  g.vision.update(true);
  const next=match.snapshot(1,{sequence:2}),delta=createSnapshotDelta(baseline,next,1,2);
  applySnapshot(guest,applySnapshotDelta(baseline,delta));
  const seen=guest.objectives.find(f=>f.id===flag.id),opponent=match.snapshot(0),hidden=opponent.objectives.find(f=>f.id===flag.id);
  for(const key of ['kind','perk','reward','stipend']){
    assert.equal(seen[key],flag[key]);assert.equal(hidden[key],flag[key]);
  }
  for(const key of ['ownerAlliance','claimant','capture','neutralize','capturedAt']){
    assert.equal(seen[key],flag[key]);assert.equal(hidden[key],undefined);
  }
  assert.equal(guest.byId.get(guard.id).shieldBraceUntil,4);
  assert.equal(guest.teams[1].flagIncome,1);
  assert.equal(guest.effects.at(-1).gold,75);
  assert.equal(opponent.teams[1].flagIncome,undefined);
  assert.ok(!opponent.effects.some(f=>f.gold===75));
});
test('coordinates, enums and unexposed mutation methods are rejected',()=>{
  const ids=[game.heroFor(1).id];
  for(const coordinate of [NaN,Infinity,-1,game.W])assert.equal(command(1,'command',[ids,coordinate,4]).ok,false);
  assert.equal(command(1,'command',[ids,4,4,'teleport']).ok,false);
  assert.equal(command(1,'command',[ids,4,4,'move','bad']).ok,false);
  assert.equal(command(1,'damage',[ids[0],999999]).ok,false);
  assert.equal(command(1,'addUnit',[1,'hero',4,4]).ok,false);
  assert.equal(command(1,'build',['__proto__',4,4]).ok,false);
  assert.equal(command(1,'recruit',['constructor']).ok,false);
});
test('advance accepts a reachable destination and rejects malformed points',()=>{
  const hero=game.heroFor(1),ids=[hero.id],destination={x:hero.x+.2,y:hero.y};
  assert.equal(command(1,'advance',[ids,'line',{ranks:1},destination]).ok,true);
  assert.deepEqual(game.formationAdvances.get(hero.order.advanceId).destination,destination);
  const order=hero.order;
  for(const bad of [null,[hero.x,hero.y],{x:NaN,y:hero.y},{x:game.W,y:hero.y},{x:hero.x}]){
    assert.equal(command(1,'advance',[ids,'line',{ranks:1},bad]).ok,false);
    assert.equal(hero.order,order);
  }
});
test('server forces the session house despite client team arguments',()=>{
  const before=game.teams.map(value=>value.gold);
  const response=command(1,'upgrade',['weapons',0]);assert.equal(response.ok,true);
  assert.equal(game.teams[0].gold,before[0]);assert.ok(game.teams[1].gold<before[1]);assert.equal(game.teams[1].upgrades.weapons,1);
});
test('in-order duplicate commands never spend twice or replace a newer order',()=>{
  const next=(sequence.get(1)||0)+1,envelope={v:1,seq:next,type:'recruit',args:['infantry',1]};
  const first=authority.command(1,envelope);assert.equal(first.ok,true);const gold=game.teams[1].gold,count=game.teams[1].count;
  const second=authority.command(1,envelope);assert.equal(second.duplicate,true);assert.equal(game.teams[1].gold,gold);assert.equal(game.teams[1].count,count);
  sequence.set(1,next);command(1,'hold',[[game.heroFor(1).id]]);
  authority.command(1,{...envelope,type:'command',args:[[game.heroFor(1).id],4,4]});assert.equal(game.heroFor(1).order.mode,'hold');
  const wrong=authority.command(1,{v:1,seq:next+3,type:'hold',args:[[game.heroFor(1).id]]});assert.equal(wrong.code,'sequence');assert.equal(wrong.expectedSeq,next+2);
});
test('failed paid actions consume sequence but do not alter resources or supply',()=>{
  game.teams[1].gold=0;const count=game.teams[1].count,response=command(1,'recruit',['cavalry']);assert.equal(response.ok,false);assert.equal(response.expectedSeq,response.seq+1);assert.equal(game.teams[1].count,count);assert.equal(game.teams[1].gold,0);
  const retry=authority.command(1,{v:1,seq:response.seq,type:'recruit',args:['cavalry']});assert.equal(retry.duplicate,true);
  assert.equal(command(1,'upgradeTownHall').ok,false);
});
test('rally, hero standard, formation and alliance actions share validation',()=>{
  const hero=game.heroFor(1),home=game.teams[1].home,building=game.buildings.find(value=>value.team===1);
  assert.equal(command(1,'setRally',[hero.x,hero.y,0,[building.id]]).ok,true);assert.deepEqual(building.rally,{x:hero.x,y:hero.y});
  assert.equal(command(1,'clearRally',[0,[building.id]]).ok,true);assert.equal(building.rally,null);
  for(const preset of ['column','dense']){
    const options={x:hero.x,y:hero.y,preset,angle:.2,ranks:32,width:0,lockFacing:true};
    assert.equal(command(1,'placeFormation',[[hero.id],options]).ok,true);
    const order=hero.order;
    for(const ranks of [0,1.3,33])assert.equal(command(1,'placeFormation',[[hero.id],{...options,ranks}]).ok,false);
    assert.equal(hero.order,order);
  }
  assert.equal(command(1,'placeFormation',[[hero.id],{x:hero.x,y:hero.y,preset:'line',ranks:1,angle:0}]).ok,true);
  assert.equal(command(1,'advance',[[hero.id],'line',{ranks:1,lockFacing:true}]).ok,true);
  assert.equal(command(1,'setFacingLock',[[hero.id],false]).ok,true);assert.equal(hero.order.lockFacing,false);
  assert.equal(command(1,'plantStandard',[hero.id,home.x,home.y]).ok,false,'a keep blocks planting');
  assert.equal(command(1,'plantStandard',[hero.id,hero.x,hero.y]).ok,true);
  assert.equal(command(1,'cancelStandard',[hero.id]).ok,true);
  assert.equal(command(1,'callTeamOrder',['defend',hero.x,hero.y]).ok,false,'solo mode has no team commands');
});
test('all existing modes continue after original team zero falls',()=>{
  for(const mode of Object.keys(GAME_MODES)){
    const match=createAuthority({...config,mode},{humanTeams:[0,1]});match.game.eliminate(0);assert.equal(match.game.winner,null,mode);
    match.game.eliminate(2);match.game.eliminate(3);assert.equal(match.game.winner,1,mode);
  }
  const offline=new Game(config);offline.eliminate(0);assert.notEqual(offline.winner,null,'single-player still reports defeat');
});
test('four human seats and twelve AI houses preserve sixteen-house capacity',()=>{
  const match=createAuthority({...config,enemies:15,scale:'continent'},{humanTeams:Array.from({length:MAX_HUMANS},(_,i)=>i)});
  assert.equal(match.game.teams.length,16);assert.equal(new Set(match.game.units.map(value=>value.id)).size,match.game.units.length);
  let calls=0;match.game.ai=()=>calls++;for(const team of match.game.teams)team.aiClock=-1;match.step();assert.equal(calls,12);
  // This Continent map assigns one hamlet to every starting castle.
  for(const s of match.game.teams){
    assert.equal(match.game.farms.filter(f=>f.ownerTeam===s.id&&f.village).length,3);
    assert.equal(s.farmSupply,5);assert.equal(s.cap,285);assert.equal(s.count,70);
  }
  assert.equal(match.game.units.length,16*70);
  assert.throws(()=>createAuthority({...config,enemies:15},{humanTeams:[0,1,2,3,4]}),'a fifth human seat is unsupported');
});
test('campaign settings preserve mode army counts and participating houses',()=>{
  assert.equal(validateCampaignConfig({...config,mode:'defend-king',enemies:15}).enemies,3);
  assert.equal(validateCampaignConfig({...config,mode:'team-conquest',enemies:4}).enemies,5);
  const match=createAuthority({...config,houses:[15,7,6,2]},{humanTeams:[0,1]});assert.deepEqual(match.game.teams.map(value=>value.house),[15,7,6,2]);
  assert.throws(()=>createAuthority({...config,houses:[0,0]}));assert.throws(()=>createAuthority(config,{humanTeams:[0,4]}));assert.throws(()=>createAuthority({...config,mode:'unsupported'}));
});

const fogAuthority=createAuthority({...config,fogOfWar:true},{humanTeams:[0,1]});const fog=fogAuthority.game;
test('fog snapshots omit hidden entities, economy, private orders and notifications',()=>{
  const own=fog.heroFor(1),hidden=fog.heroFor(2);own.debugSecret='never replicate';own.target=hidden;hidden.debugSecret='enemy secret';fog.teams[2].secret='economy secret';fog.event('secret enemy activity',2);
  fog.effects.push({type:'explosion',x:hidden.x,y:hidden.y,team:2,life:1});
  const snapshot=fogAuthority.snapshot(1,{initial:true});
  assert.ok(!snapshot.units.some(value=>value.id===hidden.id));assert.ok(!snapshot.buildings.some(value=>value.team===2));assert.ok(!snapshot.standards.some(value=>value.team===2));
  assert.equal(snapshot.units.find(value=>value.id===own.id).targetId,undefined);assert.equal(snapshot.units.find(value=>value.id===own.id).debugSecret,undefined);
  for(const field of ['gold','income','count','upgrades','home','rally','kills'])assert.equal(snapshot.teams[2][field],undefined,field);
  assert.equal(snapshot.teams[2].intelKnown,false);assert.equal(snapshot.objectiveScores[2],fog.objectiveScores[2]);assert.equal(snapshot.controlScores[2],fog.controlScores[2]);assert.ok(!JSON.stringify(snapshot).includes('secret'));assert.equal(snapshot.effects.length,0);
  const owners=decodeRuns(snapshot.territory.owners,fog.W*fog.H);assert.equal(owners[Math.floor(hidden.y)*fog.W+Math.floor(hidden.x)],-1);
});
test('visible enemy artwork has combat state without private destinations',()=>{
  const own=fog.heroFor(1),enemy=fog.heroFor(2);Object.assign(enemy,{x:own.x+1,y:own.y});enemy.order={mode:'move',x:77,y:66,groupX:77,groupY:66,formation:'line'};enemy.standardAction={kind:'refit',phase:'travel',x:77,y:66,keepId:123,progress:0,duration:8};fog.vision.update(true);
  const snapshot=fogAuthority.snapshot(1),entity=snapshot.units.find(value=>value.id===enemy.id);assert.ok(entity);assert.equal(entity.order.mode,'move');assert.equal(entity.order.x,undefined);assert.equal(entity.standardAction,undefined,'an unseen travel job is private');
  enemy.standardAction.phase='handling';const handling=fogAuthority.snapshot(1).units.find(value=>value.id===enemy.id).standardAction;assert.equal(handling.kind,'refit');assert.equal(handling.x,undefined);assert.equal(handling.keepId,undefined);
});
test('last-seen buildings retain observed state rather than hidden changes',()=>{
  const scout=fog.addUnit(1,'infantry',55.5,40.5),building=fog.buildings.find(value=>value.team===3);Object.assign(building,{x:56,y:41,hp:123});fog.vision.update(true);
  let snapshot=fogAuthority.snapshot(1);assert.equal(snapshot.buildings.find(value=>value.id===building.id).hp,123);
  Object.assign(scout,{x:100,y:85});building.hp=999;fog.vision.update(true);snapshot=fogAuthority.snapshot(1);
  const remembered=snapshot.buildings.find(value=>value.id===building.id);assert.equal(remembered.hp,123);assert.equal(remembered.remembered,true);
});
test('view hydration keeps stable identities and never generates hidden simulation state',()=>{
  const snapshot=fogAuthority.snapshot(1,{initial:true,sequence:10}),view=createRemoteGame(snapshot),hero=view.heroFor(),identity=hero;
  assert.equal(view.playerTeam,1);assert.equal(hero.team,1);assert.ok(view.units.length<fog.units.length);assert.equal(view.teams[2].gold,undefined);assert.equal(view.teams[2].home,undefined);
  const before=view.time;view.update(.05);assert.equal(view.time,before);
  fog.heroFor(1).x+=.5;const newer=fogAuthority.snapshot(1,{sequence:11});assert.equal(applySnapshot(view,newer),true);assert.equal(view.heroFor(),identity);assert.ok(Math.abs(hero.x-fog.heroFor(1).x)<=.000501);assert.equal(view.byId.get(hero.id),hero);
  assert.equal(applySnapshot(view,snapshot),false);assert.equal(view.sequence,11);
  assert.throws(()=>createRemoteGame({...snapshot,assetVersion:'old'}));assert.throws(()=>createRemoteGame({...snapshot,terrain:null}));
});
test('effects and projectiles have stable presentation IDs without changing gameplay IDs',()=>{
  const before=fog.nextId,hero=fog.heroFor(1);fog.effects.push({type:'hit',x:hero.x,y:hero.y,team:1,life:.2});fog.projectiles.push({sx:hero.x,sy:hero.y,x:hero.x,y:hero.y,tx:hero.x+1,ty:hero.y,t:0,duration:.34,type:'arrow',team:1});
  const first=snapshotWorld(fog,1),second=snapshotWorld(fog,1);assert.equal(first.effects.at(-1).id,second.effects.at(-1).id);assert.equal(first.projectiles.at(-1).id,second.projectiles.at(-1).id);assert.equal(fog.nextId,before);
});
test('a visible arrow keeps its flight pose across fog without publishing hidden endpoints',()=>{
  const match=createAuthority({...config,fogOfWar:true},{humanTeams:[0,1]});
  const game=match.game,scout=game.heroFor(1),hidden=game.heroFor(2);
  const shot={type:'arrow',team:2,sx:hidden.x,sy:hidden.y,tx:scout.x+1,ty:scout.y,
    x:scout.x,y:scout.y,t:.3,duration:.34};
  assert.equal(game.isVisibleTo(1,hidden),false);
  game.projectiles.push(shot);
  const [replica]=match.snapshot(1).projectiles;
  assert.ok(Math.hypot(replica.sx-scout.x,replica.sy-scout.y)<.11);
  assert.equal(replica.duration,1);
  const expected=projectileDrawPose(shot),actual=projectileDrawPose(replica);
  assert.ok(Math.abs(actual.height-expected.height)<=.5);
  assert.ok(Math.abs(actual.angle-expected.angle)<=.0251);
});
test('compatibility is exact during the preview',()=>{
  assert.equal(compatible({v:PROTOCOL_VERSION,gameVersion:GAME_VERSION,assetVersion:ASSET_VERSION}),true);assert.equal(compatible({v:PROTOCOL_VERSION,gameVersion:'old',assetVersion:ASSET_VERSION}),false);
});
test('shared host projections preserve fog filtering and refresh after commands',()=>{
  const match=createAuthority({...config,fogOfWar:true},{humanTeams:[0,1]}),projection=match.projection(),snapshot=match.snapshot(1,{projection});
  assert.equal(match.projection(),projection);assert.ok(!snapshot.units.some(value=>value.team===2));
  const hero=match.game.heroFor(1),exactX=hero.x;assert.ok(Math.abs(snapshot.units.find(value=>value.id===hero.id).x-exactX)<=.000501);assert.equal(match.game.heroFor(1).x,exactX);
  assert.equal(match.command(1,{v:1,seq:1,type:'useHousePower',args:[]}).ok,true);assert.notEqual(match.projection(),projection);match.step();assert.notEqual(match.projection(),projection);
});
test('synchronized maps reuse only identical vision and retain ordered claims and owner runs',()=>{
  assert.deepEqual(encodeRuns(new Set([1,3,0])),[1,1,3,1,0,1]);
  assert.deepEqual(encodeRuns(new Int16Array([-1,-1,4,1,1,1,-1])),[-1,2,4,1,1,3,-1,1]);
  for(const fogOfWar of [false,true]){
    const match=createAuthority({...config,mode:'team-conquest',fogOfWar},{humanTeams:[0,1,2,3]});
    const g=match.game,home=g.teams[0].home,i=Math.floor(home.y)*g.W+Math.floor(home.x);
    Object.assign(g.tiles[i],{capture:.625,claim:1});
    g.vision.update(true);
    const projection=match.projection(),snap=team=>match.snapshot(team,{projection});
    const ours=snap(0),ally=snap(1),rival=snap(2);
    assert.equal(ours.territory,ally.territory);
    assert.ok(ours.territory.captures.some(([j,claim,capture])=>j===i&&claim===1&&capture===.625));
    assert.equal(rival.territory===ours.territory,!fogOfWar);
    assert.equal(rival.territory.captures.some(([j])=>j===i),!fogOfWar);
    assert.deepEqual([...decodeRuns(ours.territory.owners,g.tiles.length)],fogOfWar?[...g.vision.dataFor(0).owners]:g.tiles.map(t=>t.owner));
    if(fogOfWar){
      assert.notEqual(ours.fog,rival.fog);
      assert.deepEqual(decodeRuns(rival.fog.visible,g.tiles.length,Uint8Array),g.vision.dataFor(2).current);
      g.vision.update(true);
      assert.notEqual(snap(0).territory,ours.territory);
    }
    match.step();
    assert.notEqual(match.snapshot(0,{projection:match.projection()}).territory,ours.territory);
  }
});
test('guest entity identities and target links survive reordering, removals and new arrivals',()=>{
  const match=createAuthority({...config,fogOfWar:false},{humanTeams:[0,1]});
  const g=match.game,hero=g.heroFor(0),target=g.heroFor(1);
  hero.target=target;hero.attackVisual={at:0};
  const view=createRemoteGame(match.snapshot(0,{initial:true,sequence:1}));
  const local=view.byId.get(hero.id),enemy=view.byId.get(target.id);
  assert.equal(local.target,enemy);
  const unit=g.addUnit(0,'infantry',hero.x,hero.y);g.units.reverse();hero.attackVisual=null;
  applySnapshot(view,match.snapshot(0,{sequence:2}));
  assert.equal(view.units[0].id,unit.id);
  assert.equal(view.byId.get(hero.id),local);assert.equal(local.target,enemy);
  assert.ok(!Object.hasOwn(local,'attackVisual'));
  target.hp=0;
  applySnapshot(view,match.snapshot(0,{sequence:3}));
  assert.equal(view.byId.get(hero.id),local);assert.equal(local.target,null);
  assert.ok(!view.byId.has(target.id)&&!Object.hasOwn(local,'targetId'));
});
test('shared unit views and patches exactly match independently filtered guest snapshots',()=>{
  for(const fogOfWar of [false,true]){
    const seats=[0,1,2,3],match=createAuthority({...config,fogOfWar},{humanTeams:seats,privateHomePermutation:seats});
    const seen=seats.map(team=>match.snapshot(team)),previous=seen.slice();
    const hero=match.game.heroFor(1),target=match.game.heroFor(3);
    hero.target=target;
    // Two enemies can see the same hero but only one sees the distant target.
    const visible=match.game.isVisibleTo.bind(match.game);
    match.game.isVisibleTo=(team,entity)=>entity===hero?true:entity===target?team>=2:visible(team,entity);
    match.game.vision.update(true);
    for(let tick=0;tick<5;tick++){
      if(tick)match.step();
      const projection=match.projection();
      for(const team of [2,1,0,3]){
        const exact=match.snapshot(team),view=match.snapshot(team,{projection});
        assert.deepEqual(view,exact);
        if(fogOfWar&&!tick&&(team===0||team===2))assert.equal(view.units.find(u=>u.id===hero.id).targetId,team===2?target.id:undefined);
        for(const base of [previous[team],seen[team]]){
          const delta=createSnapshotDelta(base,view,base.sequence,view.sequence,projection.unitPatchCache);
          assert.deepEqual(delta,createSnapshotDelta(base,exact,base.sequence,exact.sequence));
          assert.deepEqual(applySnapshotDelta(base,delta),exact);
        }
        previous[team]=view;
      }
    }
  }
});
test('hidden objective cooldown and disappearance are unknown to AI and guests alike',()=>{
  const match=createAuthority({...config,fogOfWar:true,mode:'defend-king'},{humanTeams:[0,1]}),world=match.game;world.time=15;world.updateObjectives(0);world.vision.update(true);
  const hidden=world.objectives.find(value=>!world.isVisibleTo(1,value));assert.ok(hidden);
  const initial=world.knownObjectives(1).find(value=>value.id===hidden.id);assert.ok(initial);assert.equal(initial.cooldownUntil,0);
  hidden.cooldownUntil=world.time+100;hidden.controller=2;hidden.progress[2]=11;
  assert.equal(world.knownObjectives(1).find(value=>value.id===hidden.id).cooldownUntil,0);
  world.objectives=world.objectives.filter(value=>value.id!==hidden.id);
  assert.ok(world.knownObjectives(1).some(value=>value.id===hidden.id));assert.ok(match.snapshot(1).objectives.some(value=>value.id===hidden.id));
  world.time=hidden.expiresAt+.1;world.vision.update(true);assert.ok(!world.knownObjectives(1).some(value=>value.id===hidden.id));
});
test('snapshot polling never changes an allied AI objective memory',()=>{
  const match=createAuthority({...config,fogOfWar:true,mode:'team-conquest'},{humanTeams:[0]}),world=match.game,team=world.teams[0],tile=world.tiles.find(value=>value.x>20&&value.y>20&&world.isWalkable(value.x+.5,value.y+.5)&&!world.isVisibleTo(0,{x:value.x+.5,y:value.y+.5})),flag=world.objectives[0];
  Object.assign(flag,{x:tile.x+.5,y:tile.y+.5});const scout=world.addUnit(0,'cavalry',flag.x,flag.y);world.vision.update(true);const data=world.vision.dataFor(1),before=[...data.objectives];world.objectives=world.objectives.filter(value=>value.id!==flag.id);
  for(let i=0;i<10;i++)match.snapshot(0);assert.deepEqual([...data.objectives],before);scout.x=team.home.x;scout.y=team.home.y;world.time+=.01;world.vision.update(true);assert.ok(world.knownObjectives(1).some(value=>value.id===flag.id));
});
test('visible kings and support animations replicate without hidden poison sources',()=>{
  const match=createAuthority({...config,fogOfWar:true,mode:'defend-king'},{humanTeams:[0,1]}),world=match.game,own=world.heroFor(1),enemy=world.kingFor(2);Object.assign(enemy,{x:own.x+1,y:own.y});own.crannogPoison={until:99,dps:3,team:3,sourceId:123456789};own.supportVisual={at:world.time,targetId:123456789};world.vision.update(true);
  const snapshot=match.snapshot(1,{initial:true}),view=createRemoteGame(snapshot),unit=snapshot.units.find(value=>value.id===own.id);assert.equal(view.kingFor(2).id,enemy.id);assert.equal(unit.crannogPoison.sourceId,undefined);assert.equal(unit.crannogPoison.team,undefined);assert.equal(unit.supportVisual.targetId,undefined);assert.equal(unit.supportVisual.at,world.time);
});
test('formation footprints cannot discover unobserved enemy buildings',()=>{
  const match=createAuthority({...config,fogOfWar:true},{humanTeams:[0,1]}),world=match.game,troop=world.heroFor(1),tile=world.tiles.find(value=>value.x>20&&value.y>20&&world.isWalkable(value.x+.5,value.y+.5)&&!world.isVisibleTo(1,{x:value.x+.5,y:value.y+.5}));
  const options={x:tile.x+.5,y:tile.y+.5,preset:'line',ranks:1,angle:0},before=formationPreview(world,[troop],options,UNIT_DEFS);const building=world.addBuilding(2,'tower',options.x,options.y);world.vision.update(true);
  assert.equal(world.isVisibleTo(1,building),false);assert.deepEqual(formationPreview(world,[troop],options,UNIT_DEFS),before);
  world.addUnit(1,'cavalry',building.x+2,building.y);world.vision.update(true);assert.equal(formationPreview(world,[troop],options,UNIT_DEFS).blocked,1);
});
test('recovering the public terrain LCG does not recover private house starts',()=>{
  const settings={...config,fogOfWar:true,seed:44277},permutation=[2,3,0,1],match=createAuthority(settings,{humanTeams:[0,1],privateHomePermutation:permutation}),snapshot=match.snapshot(1,{initial:true});
  // Deliberately perform the actual recovery rather than assuming a removed
  // config.seed conceals the public terrain generator.
  const firstState=Math.round(snapshot.terrain.tiles[0].variation*2**32)>>>0,recoveredSeed=Math.imul(4276115653,(firstState-1013904223)>>>0)>>>0;assert.equal(recoveredSeed,44277);
  const predicted=new Game({...settings,seed:recoveredSeed,multiplayer:true,humanTeams:[0,1]});
  for(const team of [0,2,3]){assert.notDeepEqual(match.game.teams[team].home,predicted.teams[team].home);const actual=match.game.heroFor(team),guessed=predicted.heroFor(team);assert.ok(Math.hypot(actual.x-guessed.x,actual.y-guessed.y)>10);}
  assert.equal(snapshot.config.seed,undefined);assert.equal(snapshot.config.homePermutation,undefined);assert.equal(snapshot.config.privateHomePermutation,undefined);assert.equal(match.game.config.homePermutation,undefined);
  const alternate=createAuthority(settings,{humanTeams:[0,1],privateHomePermutation:[1,0,3,2]}).snapshot(1,{initial:true});assert.deepEqual(snapshot.terrain,alternate.terrain,'all original painted terrain metadata is public and unchanged');
  assert.notDeepEqual(snapshot.teams[1].home,alternate.teams[1].home);
});
test('private starts retain house identities, alliance pairs and validated permutations',()=>{
  const settings=validateCampaignConfig({...config,enemies:15,mode:'team-conquest'}),permutation=createPrivateHomePermutation(settings,()=>0),match=createAuthority(settings,{humanTeams:[0,1,2,3],privateHomePermutation:permutation});
  assert.equal(new Set(permutation).size,16);for(let team=0;team<16;team+=2)assert.equal(Math.floor(permutation[team]/2),Math.floor(permutation[team+1]/2));
  // On the crowded Standard map every village belongs to a neutral ruin.
  assert.deepEqual(match.game.teams.map(value=>value.house),Array.from({length:16},(_,index)=>index));
  assert.ok(match.game.teams.every(value=>value.farmSupply===0&&value.cap===280));assert.equal(match.game.units.length,1120);
  assert.throws(()=>createAuthority({...config,mode:'team-conquest'},{privateHomePermutation:[0,2,1,3]}));assert.throws(()=>createAuthority(config,{privateHomePermutation:[0,0,1,2]}));
});
test('fixed private starts reproduce exact simulation regardless of guest reads',()=>{
  const settings={...config,enemies:15,mode:'team-conquest',fogOfWar:true,scale:'continent'},permutation=Array.from({length:16},(_,index)=>(index+8)%16),options={humanTeams:[0,1,2,3],privateHomePermutation:permutation},left=createAuthority(settings,options),right=createAuthority(settings,options);
  for(let tick=0;tick<60;tick++){
    for(const match of [left,right]){if(tick===0)for(const team of options.humanTeams){const hero=match.game.heroFor(team);match.command(team,{v:1,seq:1,type:'command',args:[[hero.id],match.game.W/2,match.game.H/2,'move','line']});}match.step();}
    if(tick%3===2){const projection=right.projection();for(const team of options.humanTeams)right.snapshot(team,{projection});}
  }
  const signature=world=>JSON.stringify({time:world.time,seed:world.seed,nextId:world.nextId,units:world.units,buildings:world.buildings,teams:world.teams,tiles:world.tiles,objectives:world.objectives,scores:world.objectiveScores,castles:world.castles,standards:world.standards,effects:world.effects,projectiles:world.projectiles,events:world.events},(key,value)=>key==='target'&&value&&typeof value==='object'?{id:value.id}:value instanceof Map?[...value]:value instanceof Set?[...value]:value);
  assert.equal(signature(left.game),signature(right.game));
});
console.log(`\n${cases} authoritative multiplayer checks passed. Four-human/sixteen-house testing is headless correctness, not an advertised hardware or internet-performance qualification.`);

import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from './match.js';
import {getMap,ARENAS} from './maps.js';
import {pack,Replica} from './sync.js';
import {arenas,restoreSetup,gameSettings,validGame} from './setup.js';
import {WEAPONS,change,slotWeapon} from './loadouts.js';
import {armors,abilities,restoreCareer} from './career.js';
import {cleanBuild} from './build.js';

function game(armor=0,ability='flow',mode='team'){
  const spawns=[{x:0,z:2},{x:0,z:0},{x:2,z:1},{x:22,z:1}];
  const map={spawns,size:64,zone:{x:0,z:0},blocks:[],checkpoints:[{x:0,y:0,z:-2}]};
  const m=new Match({map,mode,count:4,humans:4,seed:9,builds:[{armor,ability}]});
  m.players.forEach((p,i)=>Object.assign(p,spawns[i],{shield:0,yaw:0,pitch:-.15}));
  return m;
}
const tick=1/60;
test('every arena works in the lobby, arena match and co-op snapshot',()=>{
  assert.equal(Object.keys(ARENAS).length,11);
  assert.deepEqual(ARENAS,arenas);
  for(const map of Object.keys(ARENAS))for(const mode of ['team','zombies']){
    const config={...gameSettings(restoreSetup({map,mode})),seed:5};
    assert.equal(config.map,map);
    assert.ok(validGame(config));
    const make=()=>new Match({...config,map:getMap(map,config)});
    const host=make(),guest=make();
    assert.equal(host.edge,map==='greenwood'?41:32);
    assert.equal(host.players[0].maxHp,150);
    host.step(tick);
    assert.ok(new Replica(guest).receive(pack(host)));
    assert.equal(guest.map.id,map);
  }
});
test('all armor, ability and equipment IDs survive profile and wire validation',()=>{
  assert.equal(armors.length,12);
  assert.equal(Object.keys(abilities).length,10);
  assert.equal(WEAPONS.length,19);
  for(let i=0;i<12;i++)for(const ability of Object.keys(abilities)){
    const build={armor:i,warrior:1,ability,perk:''};
    const profile=restoreCareer({prestige:1,builds:[build]},[],[]);
    assert.deepEqual(profile.builds[0],build);
    assert.deepEqual(cleanBuild(build),{...build,mastery:0});
  }
  assert.equal(cleanBuild({armor:12}).armor,0);
  assert.equal(restoreCareer({builds:[{armor:3}]},[],[]).builds[0].armor,0);
  const m=game(11,'focus'),p=m.players[0],guest=game();
  p.nextKit=[0,1,2].reduce((kit,i)=>change(kit,i,'variant',5),0);
  m.spawn(p,2);
  p.slideCooldown=1.25;
  assert.ok(new Replica(guest).receive(pack(m)));
  const q=guest.players[0];
  assert.deepEqual([0,1,2].map(i=>slotWeapon(q.kit,i)),[15,16,17]);
  assert.deepEqual([q.armor,q.ability,q.weapon,q.slideCooldown],[11,'focus',17,1.25]);
});
test('armor bonuses and guard costs apply outside competitive fixed-gear modes',()=>{
  for(const [armor,hp] of [[0,71],[6,80],[7,80]]){
    const m=game(armor),[p,q]=m.players;
    m.hit(q,p,2,false,0,1,2);assert.equal(p.hp,hp);
  }
  for(const [mode,cost] of [['team',6],['gun',12],['race',12]]){
    const m=game(5,'ward',mode),p=m.players[0];
    m.action(p,{guard:true},tick);assert.equal(p.stamina,100-cost);
  }
  const m=game(9,'renew'),p=m.players[0];
  p.hp=138;m.action(p,{ability:true},tick);
  assert.equal(p.abilityTime,30);assert.equal(p.hp,150);
});
test('Rally, Cold Snap and Flow respect team, range and stamina',()=>{
  for(const key of ['rally','frost','flow']){
    const m=game(0,key),[p,q,ally,far]=m.players;
    for(const a of m.players){a.hp=51;a.stamina=0;}
    m.action(p,{ability:true},tick);
    if(key==='rally'){
      assert.deepEqual([p.hp,q.hp,ally.hp,far.hp],[73,51,73,51]);
      assert.equal(ally.stamina,30);
    }
    if(key==='frost')assert.deepEqual([p.chill,q.chill,ally.chill,far.chill],[0,2,0,0]);
    if(key==='flow')assert.equal(p.stamina,100);
  }
});
test('Quickening, Soul Link and Stillness change timing and recovery',()=>{
  const haste=game(0,'haste'),p=haste.players[0];
  haste.action(p,{ability:true,fire:true},tick);
  assert.equal(p.cooldown,WEAPONS[0].cooldown*.75);
  const m=game(0,'siphon'),[a,b]=m.players;
  a.hp=50;m.action(a,{ability:true},tick);
  m.hit(a,b,0,false,0,1,0,40);assert.equal(a.hp,56);
  const f=game(0,'focus'),s=f.players[0];
  s.charge=.34;f.action(s,{ability:true,aim:false},tick);
  assert.ok(s.perfect);
});
test('new equipment effects run on direct hits and respect shields',()=>{
  for(let weapon=11;weapon<=17;weapon++){
    const m=game(),[p,q]=m.players;
    p.nextKit=change(0,weapon%3,'variant',Math.floor(weapon/3));
    m.equip(p,weapon%3);
    Object.assign(p,{hp:40,stamina:32,slideCooldown:1});
    m.fire(p,weapon===13||weapon===15);
    if(weapon===15)assert.equal(m.projectiles.length,3);
    for(const s of m.projectiles)m.advance(s,.1);
    assert.ok(q.hp<150,WEAPONS[weapon].name);
    if(weapon===11)assert.deepEqual([p.stamina,p.slideCooldown],[50,0]);
    if(weapon===12)assert.deepEqual([q.hp,q.burn],[126,1.5]);
    if(weapon===13)assert.deepEqual([p.stamina,p.noise],[52,0]);
    if(weapon===14)assert.equal(p.hp,49);
    if(weapon===16)assert.ok(q.hp<150-WEAPONS[16].damage);
    if(weapon===17)assert.equal(q.hp,46);
    q.hp=150;q.shield=1;m.projectiles.length=0;
    const before=p.hp;
    m.fire(p,true);
    for(const s of m.projectiles)m.advance(s,.1);
    assert.deepEqual([p.hp,q.hp],[before,150]);
  }
});

test('bot armor is varied and individual human gear stays intact',()=>{
  const m=new Match({map:getMap('forge'),seed:62,count:12,humans:1,builds:[{armor:11,ability:'flow'}]});
  assert.equal(m.players[0].armor,11);
  assert.equal(m.players[0].ability,'flow');
  const bots=m.players.slice(1);
  assert.equal(new Set(bots.map(p=>p.armor)).size,11);
  assert.ok(bots.every(p=>p.armor!==3 && abilities[p.ability]));
});

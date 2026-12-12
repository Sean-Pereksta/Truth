// Four independent application clients using private seats on a loopback host.
// Construction and combat are accelerated on the authority. No hit points,
// breaches, territory, eliminations, or victory states are injected.
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {createMatchServer} from '../multiplayer-server.mjs';
import {MultiplayerClient} from '../../multiplayer/client.js';

const server=await createMatchServer({
  config:{mode:'team-conquest',houses:[0,1,2,3],enemies:3,scale:'standard',landscape:'open',seed:4828,fogOfWar:false},
  lobby:{public:false,maxHumans:4}
});
const seats=[0,1,2,3],clients=[],waiting=new Map();
const stores=seats.map(()=>{
  const data=new Map();
  return {getItem:key=>data.get(key),setItem:(key,v)=>data.set(key,v),removeItem:key=>data.delete(key)};
});
const initialTerrain=new Map(),deltaSeats=new Set();
let dropPurchase=true;
function makeSeat(index){
  let serial=0;
  return new MultiplayerClient({origin:server.url,storage:stores[index],
    async fetchImpl(url,options){
      // Delay request and response separately and lose one accepted command
      // acknowledgement to exercise idempotent retry on a paid building order.
      const jitter=(++serial*7+index*11)%13;
      await sleep(6+jitter);
      const response=await fetch(url,options);
      if(index===3&&dropPurchase&&url.endsWith('/api/command')&&response.ok){
        await response.text();dropPurchase=false;throw new TypeError('Fixture dropped the acknowledgement');
      }
      await sleep(8+jitter);
      return response;
    },
    onCommand(result,envelope){
      const key=index+'-'+envelope.seq;
      waiting.get(key)?.(result);
      waiting.delete(key);
    }});
}
async function send(team,type,args,accepted=true){
  const request=clients[team].game[type](...args);
  assert.ok(request.ok&&request.pending,request.message);
  const result=await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(new Error('No reply for '+team+' '+type)),8000);
    waiting.set(team+'-'+request.seq,value=>{clearTimeout(timeout);resolve(value);});
  });
  assert.equal(result.ok,accepted,type+' team '+team+' · '+result.message);
  return result;
}
const ids=units=>units.map(u=>u.id);
let world;
function step(seconds,until=()=>false){
  world.paused=false;
  for(let i=0;i<seconds*30&&!until();i++)world.update(1/30);
  world.paused=true;
}
async function checkViews(){
  // The server publishes ten times per second. Compare at a common paused
  // simulation time, even if a request already in flight predates the pause.
  world.paused=true;
  const deadline=performance.now()+5000;
  do{
    await Promise.all(clients.map(c=>c.poll(true)));
    if(clients.every(c=>c.game.paused&&c.game.time===world.time))break;
    await sleep(30);
  }while(performance.now()<deadline);
  const buildings=g=>g.buildings.filter(b=>b.hp>0).map(b=>[b.id,b.team,b.hp,b.fort,b.stage,b.open,b.breaches?.length]);
  const units=g=>g.units.filter(u=>u.hp>0).map(u=>[u.id,u.team,u.hp,u.onWall]);
  const sites=g=>g.castles.map(s=>[s.id,s.team,s.ruined,s.buildingId]);
  for(const [index,c] of clients.entries()){
    assert.equal(c.game.time,world.time);
    assert.equal(c.game.playerTeam,index);
    assert.equal(c.game.winner,world.winner);
    assert.deepEqual(sites(c.game),sites(world));
    assert.deepEqual(buildings(c.game),buildings(world));
    assert.deepEqual(units(c.game),units(world));
    assert.equal(c.metrics.resyncs,0);
    for(const t of c.game.teams)if(t.id!==index)assert.equal(t.companies,undefined);
    // A full resynchronization decodes a new terrain array. Only deltas
    // preserve the initial one through later revisions.
    if(c.snapshot.sequence>1&&c.snapshot.terrain===initialTerrain.get(c))deltaSeats.add(index);
  }
}

try{
  for(const i of seats){
    const client=makeSeat(i);
    clients.push(client);
    await client.join(i?{invite:server.invite,name:'Commander '+i}:{hostToken:server.hostToken});
    assert.equal(client.session.team,i);
  }
  const revision=server.getLobby().revision;
  await Promise.all(clients.map(c=>c.ready(true,revision,true)));
  await clients[0].start(revision);
  // A shared in-flight poll may still return the lobby from before start.
  // Acknowledge each client's first match snapshot as the online menu does.
  const deadline=performance.now()+8000;
  while(!clients.every(c=>c.lobby?.status==='in-progress')){
    assert.ok(performance.now()<deadline,'Timed out synchronizing the four seats');
    await Promise.all(clients.map(async c=>{
      await c.poll(true);
      if(c.lobby?.status==='starting')await c.synchronize();
    }));
  }
  assert.equal(server.getLobby().status,'in-progress');
  world=server.game;
  for(const c of clients)initialTerrain.set(c,c.snapshot.terrain);
  const fronts=[0,1].map(attacker=>{
    const defender=attacker+2,keep=world.buildings.find(b=>b.type==='keep'&&b.team===defender);
    const troops=world.group(attacker).filter(u=>u.type==='infantry').slice(0,24);
    return {attacker,defender,keep,troops,direction:keep.x<world.W/2?1:-1};
  });
  await send(0,'fortify',[{keepId:fronts[0].keep.id,action:'invest'}],false);
  await send(3,'bannerCommand',[ids(fronts[0].troops),'create',{name:'Foreign'}],false);
  await Promise.all(fronts.map(async({attacker,defender,keep,troops})=>{
    const result=await send(defender,'fortify',[{keepId:keep.id,action:'perimeter',kind:'palisade'}]);
    if(defender===3)assert.equal(result.duplicate,true);
    await send(attacker,'bannerCommand',[ids(troops),'create',{name:'Vanguard '+attacker,behavior:'keep'}]);
    await send(defender,'fortify',[{keepId:keep.id,action:'appoint',preset:'Defensive'}]);
  }));
  step(15);
  await checkViews();
  for(const f of fronts){
    const {attacker,defender,keep,troops,direction}=f;
    const sections=world.buildings.filter(b=>b.fort===keep.id);
    assert.equal(new Set(sections.map(b=>b.x+','+b.y)).size,sections.length);
    f.gate=sections.find(b=>b.type==='gatehouse'&&(b.x-keep.x)*direction>2);
    assert.equal(f.gate.progress,1);
    assert.equal(clients[defender].game.byId.get(keep.id).castellan,'Defensive');
    assert.equal(clients[attacker].game.byId.get(keep.id).castellan,undefined);
    // Keep a small garrison and stage the rest of the defending army well
    // behind the front, so the engines can finish deploying on either map side.
    const reserves=world.group(defender).slice(6);
    for(const [i,u] of reserves.entries()){
      u.x=keep.x+direction*(28+i%9*.6);u.y=keep.y+(Math.floor(i/9)-3.5)*.6;
    }
    world.hold(ids(reserves));
    // Stage the march and the artillery at a prepared firing position.
    // No further moves or actions bypass an authenticated client.
    for(const [i,u] of troops.entries()){
      u.x=keep.x+direction*(7+i%3*.6);u.y=keep.y+(Math.floor(i/3)-3.5)*.6;
    }
    f.engines=Array.from({length:3},(_,i)=>world.addUnit(attacker,'trebuchet',keep.x+direction*(9+i%2*.7),keep.y+(Math.floor(i/2)-1.5)*.8));
  }
  world.hash.rebuild(world.units);
  world.paused=false;
  await Promise.all(fronts.map(async f=>{
    await send(f.defender,'fortify',[{keepId:f.keep.id,action:'close'}]);
    await send(f.attacker,'siegeCommand',[ids(f.troops),'blockade',f.keep.id]);
    await send(f.attacker,'siegeCommand',[ids(f.engines),'bombard',f.keep.id,f.gate.id]);
  }));
  step(1);
  await checkViews();
  for(const f of fronts){
    const {attacker,defender,keep,gate,engines}=f;
    const owner=clients[attacker].game,rival=clients[defender].game;
    assert.equal(owner.byId.get(gate.id).open,false);
    assert.equal(owner.byId.get(engines[0].id).order.siegeObjective,gate.id);
    assert.equal(rival.byId.get(engines[0].id).order.siegeObjective,undefined);
    assert.equal(owner.byId.get(keep.id).supply,undefined);
    assert.ok(rival.byId.get(keep.id).blockaded&&rival.byId.get(keep.id).supply<100);
  }
  const saved=clients[1].session.sessionId,seq=clients[1].sequence;
  clients[1].close();
  step(18,()=>fronts.every(f=>f.gate.hp<=0));
  for(const {gate,keep} of fronts){
    assert.ok(gate.hp<=0,'Bombardment broke the selected gate');
    assert.ok(keep.breaches.some(b=>b.x===gate.x&&b.y===gate.y));
  }
  clients[1]=makeSeat(1);
  assert.equal(await clients[1].restore(),true);
  assert.equal(clients[1].session.id,saved);
  assert.equal(clients[1].sequence,seq);
  assert.equal(clients[1].game.teams[1].companies[0].name,'Vanguard 1');
  await checkViews();
  for(const c of clients)for(const {gate} of fronts)assert.equal(c.game.byId.has(gate.id),false);
  world.paused=false;
  await Promise.all(fronts.map(f=>send(f.attacker,'siegeCommand',[ids(f.engines.filter(u=>u.hp>0)),'assault',f.keep.id,f.keep.id])));
  const damaged=()=>fronts.some(({keep})=>keep.hp>0&&keep.hp<keep.maxHp);
  step(18,damaged);
  assert.ok(damaged(),'Keep sustained combat damage before falling');
  await checkViews();
  step(25,()=>world.winner!==null);
  await checkViews();
  assert.equal(world.winner,0);
  for(const c of clients){
    assert.equal(c.game.victoryReason,'All rival castles destroyed');
    assert.deepEqual(c.game.teams.map(t=>t.alive),[true,true,false,false]);
    for(const {keep} of fronts){
      const site=c.game.castles.find(s=>s.id===keep.castleId);
      assert.ok(site.ruined&&site.team===-1&&site.buildingId===null);
    }
  }
  assert.deepEqual([...deltaSeats].sort(),seats);
  console.log('PASS Four loopback seats, jitter, retried purchase, private orders, parallel blockades, live breaches, guest restoration and alliance victory.');
}finally{
  for(const c of clients)c.close();
  await server.close();
}

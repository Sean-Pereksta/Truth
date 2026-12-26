// The two doorways have fixed footprints. A destroyed door and a raised
// inner wall switch collision on the same objects used by the navigation
// grid, line of sight, projectiles, radar and all the split-screen cameras.
import {weaponSlot} from './loadouts.js';
import {blockTime} from './movement.js';
import {armSanctum} from './greenwood.js';

export const GATE_HP=1680, WALL_HP=960;
export const CRYSTAL_HP=1400;
export const CRYSTAL_ROUND_SECONDS=180, CRYSTAL_WINS=2;
const signs=[-1,1];
const inside=p=>Math.abs(p.x)<4.7 && Math.abs(p.z)<4.75;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const isSiege=o=>o.mode==='siege'||o.mode==='zombies'&&(o.variant||o.zstate?.variant)==='siege';
// Team identity stays fixed for the roster, careers, and round score.
// Only the role, spawn area and objective allegiance change at halftime.
export const attackerTeam=m=>m.crystals&&m.state.round===2?1:0;
export const defender=(m,p)=>p.team===(m.mode==='zombies'?0:1-attackerTeam(m));

export function fortify(map,options) {
  if(map.keep||!isSiege(options)||map.fort||map.crystalSiege)return map;
  // Greenwood's ramparts and entrances are permanent terrain. Only its
  // arena operation places crystals. Co-op still gets the central temple.
  if(options.mode==='siege'&&map.crystalSites){
    map=armSanctum(map);
    const crystals=map.crystalSites.map((site,crystal)=>({
      ...site,kind:'crystal',crystal,w:1.45,d:1.45,base:site.y,h:site.y+2.55,
      noClimb:true,destructible:true,maxHp:CRYSTAL_HP
    }));
    return {...map,crystalSiege:true,blocks:[...map.blocks,...crystals]};
  }
  // Replace the central set pieces only in Siege. Preserve station indexes,
  // and keep the approach to both gates clear on every district layout.
  const blocks=map.blocks.filter(b=>b.station!=null ||
    Math.abs(b.x)-b.w/2>=5.65 || Math.abs(b.z)-b.d/2>=5.8);
  const ladders=blocks.flatMap(b=>b.ladders||[]);
  const stations=(map.stations||[]).map(s=>({...s}));
  // The quartermaster, shrine and chests must be reachable while sealed.
  for(const s of stations){
    if(s.type==='chest')Object.assign(s,{x:Math.sign(s.x)*3.78,z:Math.sign(s.z)*3.1});
    if(s.type==='blessing')Object.assign(s,{x:3.78,z:-2.96});
    if(s.type==='upgrade')Object.assign(s,{x:-3.78,z:2.96});
    if(s.type==='revive')Object.assign(s,{x:-3.78,z:0});
  }
  const add=(kind,x,z,w,d,h,base=0,extra={})=>blocks.push({
    kind,x,z,w,d,h,base,noClimb:true,fort:true,...extra
  });
  // Narrow embrasures admit a cast but even a crawler cannot pass.
  for(const s of signs){
    const gate=s>0?1:0;
    add('curtain',s*5,0,.78,10.6,5.8);
    add('lintel',0,s*4.7,3.24,1.28,5.8,3.2);
    add('door',0,s*5,3.24,.4,3.2,0,{gate,destructible:true,maxHp:GATE_HP});
    add('palisade',0,s*4.32,3.24,.38,3.2,0,{gate,destructible:true,disabled:true,maxHp:WALL_HP});
    for(const dir of signs){
      add('tower',dir*4.54,s*4.72,1.7,1.7,6.55);
      // Splay the inner reveal toward the door. A full-height square
      // corner here stopped a cast from either guard post at the jamb.
      add('jamb',dir*1.84,s*4.52,.44,.92,5.8);
      add('sill',dir*1.84,s*5.37,.44,.78,1.15);
      add('cap',dir*1.84,s*5.37,.44,.78,5.8,1.8);
      add('sill',dir*2.875,s*5.55,1.63,.42,1.15);
      add('cap',dir*2.875,s*5.55,1.63,.42,5.8,1.8);
    }
  }
  if(options.mode==='siege'){
    // Two sheltered galleries. Only the centre edge opens, so a defender
    // must drop into the capture room before reaching either firing post.
    for(const s of signs){
      add('balcony',s*3.31,0,2.6,7.4,3.65,3.25);
      for(const end of signs)add('screen',s*3.31,end*3.83,2.6,.26,5.8,3.25);
    }
  }
  const sanctumDrops=options.mode==='siege'?[{x:0,y:3.65,z:0,w:4.02,d:7.4}]:undefined;
  return {...map,fort:true,blocks,ladders,stations,sanctumDrops};
}

export function resetCrystals(m){
  m.remaining=m.duration;
  for(const c of m.crystals)Object.assign(c,{hp:c.maxHp,lastHit:-100,disabled:false});
}

export function winCrystalRound(m,team){
  if(m.over||m.state.intermission)return;
  m.projectiles.length=m.spent.length=0;
  if(++m.scores[team]===m.limit)return m.finish(team);
  m.state.intermission=3;
}

export function initFort(m){
  if(m.map.crystalSiege){
    m.garrison=m.map.garrison;
    m.crystals=m.blocks.filter(b=>b.kind==='crystal');
    m.duration=CRYSTAL_ROUND_SECONDS;
    m.limit=CRYSTAL_WINS;
    resetCrystals(m);
    return;
  }
  if(!m.map.fort)return;
  m.gates=signs.map((s,i)=>{
    const door=m.blocks.find(b=>b.gate===i&&b.kind==='door');
    const wall=m.blocks.find(b=>b.gate===i&&b.kind==='palisade');
    if(m.mode==='zombies'){door.maxHp=360;wall.maxHp=235;}
    door.hp=door.maxHp;wall.hp=0;
    return {name:i?'South':'North',s,door,wall,repairAt:0,
      approach:{x:0,y:0,z:s*6.14},work:{x:0,y:0,z:s*3.14}};
  });
  m.garrison=m.mode==='siege'
    ? signs.flatMap(s=>[-2.75,-1.65,-.55,.55,1.65,2.75].map(z=>({x:s*3.31,y:3.65,z,yaw:s*Math.PI/2})))
    : signs.flatMap(s=>[-2.55,-1.27,0,1.27,2.55].map(x=>({x,y:0,z:s*1.82})));
}

// Several defenders can work at once. Show the most advanced job on
// each barrier, without combining their timers or charging twice.
export function progress(m,block){
  if(block.hp===block.maxHp)return 0;
  if(block.remoteWork!=null)return block.remoteWork;
  let fraction=0;
  for(const p of m.players){
    if(p.hp&&!p.downed&&p.workOn===block&&p.buildTime>fraction)fraction=p.buildTime;
  }
  return fraction;
}
export function gateState(m){
  return m.gates?.map(g=>{
    const row=[g.door.hp,g.wall.hp],a=progress(m,g.door),b=progress(m,g.wall);
    if(a||b)row.push(Math.round(1000*a),Math.round(1000*b));
    return row;
  });
}
export function applyGates(m,rows){
  m.gates?.forEach((g,i)=>{
    g.door.hp=rows[i][0];g.wall.hp=rows[i][1];
    g.door.disabled=!g.door.hp;g.wall.disabled=!g.wall.hp;
    g.door.remoteWork=(rows[i][2]||0)/1000;g.wall.remoteWork=(rows[i][3]||0)/1000;
  });
}
export const barrier=g=>g.door.hp?g.door:g.wall.hp?g.wall:null;
export function approachGate(m,p){
  if(!m.gates || inside(p))return null;
  const [north,south]=m.gates;
  if(!barrier(north)||!barrier(south))return null;
  return p.z<0?north:south;
}

function emit(m,p,block,x,y,z,damage,weapon=p.weapon){
  m.events.push({type:'impact',by:p.id,weapon,
    x,y,z,damage,hp:block.hp});
}

// Direct casts, melee and telegraphed zombie blows share this health pool.
// A secondary effect or an ally can never take down a friendly fort.
export function batter(m,p,block,damage,x,y,z,weapon=p.weapon) {
  if(!block?.destructible||block.disabled||defender(m,p))return false;
  if(block.kind==='crystal'){
    if(m.over||m.state.intermission||!(damage>0))return false;
    const loss=Math.min(block.hp,Math.max(1,Math.round(damage)));
    block.hp-=loss;
    block.lastHit=m.time;
    emit(m,p,block,x,y,z,loss,weapon);
    if(!block.hp){
      // Navigation, sight and movement all read this same block.
      block.disabled=true;
      p.captures++;
      if(m.crystals.every(c=>!c.hp))winCrystalRound(m,p.team);
    }
    return true;
  }
  const g=m.gates[block.gate];
  const strength=p.isZombie ? (p.boss?1.6:1) :
    weapon===5||weapon===8||weapon===17||weapon===20||weapon===23 ? 1.35 : weaponSlot(weapon)===2 ? 1 : .58;
  const loss=Math.min(block.hp,Math.max(1,Math.round(damage*strength)));
  block.hp-=loss;
  block.disabled=block.hp===0;
  g.repairAt=m.time+(block.disabled?6:2);
  emit(m,p,block,x,y,z,loss,weapon);
  return true;
}

export function strikeGate(m,p,w,shot) {
  if(!(m.gates||m.crystals)||defender(m,p))return;
  const reach=w.range*Math.cos(p.pitch);
  const dx=-Math.sin(p.yaw)*reach, dz=-Math.cos(p.yaw)*reach, dy=Math.sin(p.pitch)*w.range;
  const {x,y,z}=shot;
  let first=Infinity,target;
  for(const b of m.blocks){
    const t=blockTime(b,x,y,z,dx,dy,dz);
    if(t<first){first=t;target=b;}
  }
  if(target)batter(m,p,target,w.damage,x+dx*first,y+dy*first,z+dz*first);
}

export function defend(m,p,input,dt){
  if(m.mode==='siege')p.prompt='';
  if(!p.hp||p.prompt||!defender(m,p)||p.climb||p.stun||p.y>.35||Math.abs(p.x)>1.95){
    p.buildTime=0;return;
  }
  const g=m.gates[Number(p.z>=0)];
  if(distance(p,g.work)>2.12||Math.abs(p.z)>4.15){p.buildTime=0;return;}
  // An intact outer door buys time for a fresh inner barricade. Attacks
  // against that door interrupt its repairs, not construction behind it.
  const raising=!!g.door.hp&&!g.wall.hp;
  const b=raising||g.door.hp===g.door.maxHp?g.wall:g.door;
  const action=!b.hp?(b===g.wall?'Raise wall':'Rebuild door'):'Repair '+(b===g.wall?'wall':'door');
  const cost=m.mode==='zombies'?(b.hp?30:75):0;
  const lock=raising?0:Math.ceil(g.repairAt-m.time);
  // Prevent an overlap with any body, even a downed teammate or a hidden
  // enemy. Never complete a repair through a player in the doorway.
  const blocked=!b.hp&&m.actors().some(q=>(q.hp||q.downed)&&q.y<b.h&&
    Math.abs(q.x-b.x)<b.w/2+.4&&Math.abs(q.z-b.z)<b.d/2+.4);
  const reason=b.hp===b.maxHp?'Fortified':lock>0?'Under attack · '+lock+'s':
    blocked?'Clear doorway':cost>p.obols?'Need '+cost+' Obols':'';
  // A projectile can land after this player's turn in the same step.
  const interrupted=p.lastHit>=m.time-dt-1e-8;
  if(!input.use||input.fire||reason||p.workOn!==b||interrupted)p.buildTime=0;
  p.workOn=b;
  const label=g.name+' · ';
  if(reason){p.prompt=label+reason;return;}
  if(input.use&&!input.fire&&!interrupted){
    p.buildTime+=dt/(b.hp?.87:1.35);
    if(p.buildTime>=1-1e-8){
      if(cost)p.obols-=cost;
      b.disabled=false;b.hp=b.maxHp;
      g.repairAt=Math.max(g.repairAt,m.time+1);
      p.buildTime=0;p.objectiveTime+=1;
      emit(m,p,b,b.x,1.4,b.z-g.s*.24,0);
      p.prompt=label+(b===g.door?'Door restored':'Wall raised');
      return;
    }
  }
  p.prompt=label+action+(cost?' · '+cost+' Obols':'')+' · Hold Use'+
    (p.buildTime?' '+Math.floor(100*p.buildTime)+'%':'');
}

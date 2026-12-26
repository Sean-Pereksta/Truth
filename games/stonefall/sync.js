// Each data channel carries complete host snapshots. No delta depends on the
// previous packet, so Party can drop intermediate frames on a slow connection.
import {SPEAR, WEAPONS, weaponSlot, slotWeapon, traits, validKit} from './loadouts.js';

import {syncBridges} from './caldera.js';
import {waveCapacity} from './horde-size.js';
import {armory,suitFor,suitHP} from './forsaken.js';
import {BASE_HP} from './equipment.js';
import {cleanBuild} from './build.js';
import {undeadKinds} from './zombies.js';
import {gateState,applyGates,attackerTeam} from './siege.js';
import {SPENT_CAP} from './rebound.js';

// Positional rows avoid repeating key names for every member of a horde.
const numeric='stamina slide climbProgress landing noise guard active abilityTime charge perfect shots hits objectiveTime captures revives climbs distance bosses waves obols downed reviveProgress emergency maxHp help upgrade chill earned axes refill slideCooldown'.split(' ');
const limits={axes:2,refill:30,climbProgress:1,chill:2,slideCooldown:1.45};
const hpIndex=numeric.indexOf('maxHp');
const styles=[null,'light','heavy','throw','bash','counter','thrust'];
const surfaces=[null,'wood','stone','dirt','shield','metal','slam'];
// Keep the numeric diff mask below 32 bits. Gear changes independently.
const gear=p=>[p.javelin??1,p.boomerang??1,p.hook??1,milli(p.reload??1),
  milli(p.pickup||0),p.pickupWeapon??-1,Math.max(0,styles.indexOf(p.strikeStyle)),milli(p.windup||0)];
const extra=(p,ladders)=>[numeric.map(k=>round(p[k]??(k==='maxHp'?BASE_HP:0))),Boolean(p.crouch),Boolean(p.climb),
  Boolean(p.grounded),p.weaponKills.slice(),cleanBuild(p),p.relic||'',p.blessings?.slice()||[],p.prompt||'',p.reward||'',
  p.climb?.ladder ? ladders.indexOf(p.climb.ladder) : -1,gear(p)];
const undead=(z,time)=>[z.id,z.kind,z.name,z.hp,z.maxHp,z.scale,z.boss,z.hidden,z.action,z.phase,
  ...[z.x,z.y,z.z,radians(z.yaw),z.speed,z.climbProgress,z.noise,z.head,z.wind,z.rush,z.stun,
    Math.max(0,z.actionUntil-time),z.chill].map(x=>milli(x||0))];
function snapshotState(m){
  const s=m.state;
  return {points:s.points.map(p=>[p.owner,p.capturing,round(p.progress)]),
    carriers:s.carriers.slice(),race:s.race.slice(),laps:s.laps.slice(),
    temple:round(s.temple),round:s.round,intermission:timer(s.intermission)};
}
const sequence = new WeakMap();
const milli = value => Math.round(value * 1000);
const round = value => milli(value) / 1000;
// A positive sub-millisecond timer still belongs to the current phase.
const timer = value => value>0 ? Math.max(.001,round(value)) : round(value);
const radians = a => Math.atan2(Math.sin(a), Math.cos(a));
const clean = name => [...name.replace(/[\p{C}<>&]/gu, '').trim()].slice(0, 18).join('') || 'Guest';

// Preserve the existing, fixed-width player and undead rows. This optional
// column follows THIS snapshot's row order, so it handles recycled IDs and
// dropped packets without tracking a separate list of burning actors.
function burnTimers(match) {
  const active=q=>q.hp&&!q.hidden&&q.burn>0;
  if (!match.players.some(active)&&!match.zombies.some(active)) return;
  const timer=q=>active(q)?milli(q.burn):0;
  return match.players.map(timer).concat(match.zombies.map(timer));
}

export function pack(match, events = [], countdown = 0) {
  const seq = (sequence.get(match) || 0) + 1;
  sequence.set(match, seq);
  (match.sentFrames??=[])[seq%16]={seq,time:match.time};
  const burn=burnTimers(match);
  return {
    ...(burn && {burn}),
    ...(match.players.some(p=>p.ack)&&{acks:match.players.map(p=>p.ack||0)}),
    ...(match.mode==='infected'&&{outbreak:match.players.map(p=>[p.strain||0,round(p.morph||0),round(p.rally||0),!!p.veiled])}),
    ...(match.gates && {gates:gateState(match)}),
    ...(match.crystals && {crystals:match.crystals.map(c=>[c.hp,milli(c.lastHit)])}),
    ...(match.drops?.length&&{drops:match.drops.map(b=>[b.id,b.owner,b.weapon,
      milli(b.x),milli(b.y),milli(b.z),milli(b.vx||0),milli(b.vy||0),milli(b.vz||0),!!b.rest,!!b.stuck])}),
    ...(match.projectiles.some(s=>s.returning)&&{returns:match.projectiles.filter(s=>s.returning).map(s=>s.id)}),
    ...(match.spent.length && {spent:match.spent.map(b=>[
      b.id,b.owner,b.weapon,milli(b.x),milli(b.y),milli(b.z),milli(b.left),...(b.stuck?[milli(b.vx||0),milli(b.vy||0),milli(b.vz||0)]:[])
    ])}),
    extra:match.players.map(p=>extra(p,match.map.ladders)),state:snapshotState(match),
    undead:match.zombies.map(z=>undead(z,match.time)),zstate:match.zstate?structuredClone(match.zstate):null,
    seq, time: round(match.time), remaining: timer(match.remaining),
    countdown: Math.max(0, round(countdown)),
    over: match.over, winner: match.winner, scores: match.scores.slice(),
    zoneTeam: match.zoneTeam, zoneContested: match.zoneContested,
    zoneProgress: match.zoneProgress.map(round),
    // Array index is player ID. Quantized integers keep binary frames small.
    players: match.players.map(p => [
      clean(p.name), p.team, p.hp, p.kills, p.deaths, p.streak, p.bestStreak, p.weapon,
      milli(p.cooldown), milli(p.shield), milli(p.respawn), milli(p.lastHit), p.attacker,
      Number(p.aim) + 2 * Number(p.sprint),
      milli(p.x), milli(p.y), milli(p.z), milli(radians(p.yaw)), milli(p.pitch), milli(p.speed),
      milli(p.vx), milli(p.vy), milli(p.vz), p.kit,
    ]),
    projectiles: match.projectiles.map(s => [
      s.id, s.owner, s.weapon, milli(s.x), milli(s.y), milli(s.z),
      milli(s.vx), milli(s.vy), milli(s.vz), milli(s.left),
    ]),
    events: events.slice(-128).map(e => {
      const data=[e.type, e.by, e.weapon, milli(e.x), milli(e.y), milli(e.z),
        e.target ?? -1, Number(!!e.headshot), e.damage ?? 0, e.hp ?? 0, e.streak ?? 0];
      if(e.swing!=null)data.push(e.swing,e.swingMs);
      else if(e.material||e.parry||e.broken||e.lava)data.push((e.lava?3:e.parry?1:e.broken?2:0)+4*Math.max(0,surfaces.indexOf(e.material)));
      return data;
    }),
  };
}

const between = (x, lo, hi) => Number.isFinite(x) && x >= lo && x <= hi;
const int = (x, lo, hi) => Number.isInteger(x) && between(x, lo, hi);
const row = (data, length) => Array.isArray(data) && data.length === length;
const coord = value => int(value, -64000, 64000);
const stat = value => int(value, 0, 10000000);
const weapon = value => int(value, 0, WEAPONS.length - 1);
// Include flight above the arena and the fastest rune-enhanced shots.
const altitude = value => int(value, 0, 128000);
const velocity = value => int(value, -96000, 96000);

function validPlayer(p, last, maxHp, bed) {
  return row(p, 24) && typeof p[0] === 'string' && p[0].length <= 64 &&
    int(p[1], 0, 1) && int(p[2], 0, maxHp) && stat(p[3]) && stat(p[4]) &&
    stat(p[5]) && stat(p[6]) && weapon(p[7]) && stat(p[8]) && stat(p[9]) &&
    stat(p[10]) && int(p[11], -100000, 86401000) && int(p[12], -1, last) &&
    int(p[13], 0, 3) && coord(p[14]) && int(p[15], bed, 48000) && coord(p[16]) &&
    int(p[17], -3142, 3142) && int(p[18], -1571, 1571) && stat(p[19]) &&
    coord(p[20]) && coord(p[21]) && coord(p[22]) && validKit(p[23]);
}

function validEvent(e, last, bed) {
  const swing=Array.isArray(e)&&e[0]==='shot'&&e[1]<100&&(weaponSlot(e[2])===2||row(e,13)&&[22,29,30].includes(e[2]));
  const marked=row(e,12)&&(e[0]==='impact'&&int(e[11],1,4*surfaces.length-2)&&e[11]%4!==3||e[0]==='kill'&&e[11]===3);
  if (!marked&&!row(e, swing?13:11) || !['shot', 'hit', 'impact', 'spawn', 'kill', 'purchase', 'pickup'].includes(e[0])) return false;
  if (swing && (!int(e[11],0,e[2]===SPEAR?0:2) || !int(e[12],100,e[2]===SPEAR?1100:520))) return false;
  const needsTarget = !['shot','impact','pickup'].includes(e[0]);
  return int(e[1], 0, last) && weapon(e[2]) && coord(e[3]) && int(e[4],bed,128000) &&
    coord(e[5]) && int(e[6], needsTarget ? 0 : -1, last) && int(e[7], 0, 1) &&
    int(e[8], 0, 9999) && int(e[9], 0, 9999) && stat(e[10]);
}

const str=x=>typeof x==='string'&&x.length<=180;
const flag=x=>typeof x==='boolean';
const list=(a,n,ok)=>row(a,n)&&Array.from(a).every(ok);
function validExtra(a,ladders){
  return row(a,12)&&row(a[11],8)&&a[11].every((v,i)=>int(v,i===5?-1:0,[1,1,1,1000,500,30,styles.length-1,1000][i]))&&int(a[10],-1,a[2]?(ladders?.length??0)-1:-1)&&
    list(a[0],numeric.length,(x,i)=>between(x,0,limits[numeric[i]]??1e8))&&
    flag(a[1])&&flag(a[2])&&flag(a[3])&&list(a[4],WEAPONS.length,stat)&&
    str(a[6])&&Array.isArray(a[7])&&a[7].length<=4&&a[7].every(str)&&str(a[8])&&str(a[9]);
}
const monsterActions=new Set(['','rise','strike','smash','stunned','charge','howl','summon','venom','fire','flood']);
const hazards=new Set(['web','ring','wail','debris','victory','warning','hook','plague','fire','venom','storm','corruption','fissure','frost','lightning','sand','flood','statue']);
function validField(h,n,max){
  return h && hazards.has(h.kind) && between(h.x,-64,64) && between(h.y,0,48) && between(h.z,-64,64)
    && between(h.r,.01,10) && between(h.ttl,0,30)
    && (int(h.owner,-1,n-1)||int(h.owner,100,max))
    && (h.kind!=='storm'||between(h.dx,-8,8)&&between(h.dz,-8,8));
}
function validHorde(f,m){
  if(!Array.isArray(f.undead))return false;
  if(m.mode!=='zombies')return f.zstate===null&&!f.undead.length;
  const z=f.zstate;
  if(!z||!int(z.wave,1,100000))return false;
  // Guests may have lower graphics settings than the authoritative host.
  const cap=waveCapacity(z.wave),max=99+cap;
  if(f.undead.length>cap||!stat(z.remaining)||!between(z.pause,0,20)||
      !str(z.objective)||!str(z.boss)||!str(z.curse)||z.variant!==m.zstate.variant||
      !between(z.flood,0,2)||!between(z.temple,0,1000)||!int(z.bossMax,0,9999)||!int(z.bossHp,0,z.bossMax)||
      !Array.isArray(z.open)||z.open.length>m.map.stations.length||
      !z.open.every(i=>int(i,0,m.map.stations.length-1))||new Set(z.open).size!==z.open.length||
      !int(z.chest,-1,m.map.stations.length-1)||z.chest>=0&&m.map.stations[z.chest].type!=='chest'||
      !Array.isArray(z.hazards)||z.hazards.length>20||
      !z.hazards.every(h=>validField(h,m.players.length,max)))return false;
  if(m.map.keep){
    if(!list(z.arsenal,m.players.length,bits=>int(bits,1,2**WEAPONS.length-1)&&(bits&1)))return false;
    if(z.open.some(i=>['rack','armor'].includes(m.map.stations[i].type)||m.map.stations[i].floor&&!z.open.includes(m.map.stations[i].floor-1)))return false;
    for(const [i,bits] of z.arsenal.entries()){
      const extra=f.extra[i],suit=suitFor(extra[5]?.armor);
      if(!suit||suit.tier>1&&!z.open.includes(suit.tier-2)||
          extra[0][hpIndex]!==suitHP(suit,extra[7]))return false;
      if(!(bits&1<<f.players[i]?.[7]))return false;
      for(let id=1;id<WEAPONS.length;id++)if(bits&1<<id){
        const rack=m.map.stations.find(s=>s.weapon===id);
        if(!armory.has(id)||!rack||rack.floor&&!z.open.includes(rack.floor-1)||
            rack.lock!=null&&!z.open.includes(rack.lock))return false;
      }
    }
  }
  const seen=new Set();
  for(const a of f.undead){
    if(!row(a,23)||seen.has(a[0])||!int(a[0],100,max)||!undeadKinds.includes(a[1])||!str(a[2])||
      !int(a[4],1,9999)||!int(a[3],0,a[4])||!between(a[5],.1,3)||!flag(a[6])||
      !flag(a[7])||!monsterActions.has(a[8])||!int(a[9],1,2)||
      !coord(a[10])||!int(a[11],0,48000)||!coord(a[12])||!int(a[13],-3142,3142)||
      !int(a[14],0,64000)||!int(a[15],0,1000)||!int(a[16],0,10000)||
      ![0,1000,2000].includes(a[17])||!a.slice(18,22).every(v=>int(v,0,10000))||
      !int(a[22],0,2000))return false;
    seen.add(a[0]);
  }
  return true;
}
function validState(f,m){
  const s=f.state,n=m.players.length;
  return s&&list(f.extra,n,a=>validExtra(a,m.map.ladders))&&list(s.points,m.state.points.length,
    p=>row(p,3)&&int(p[0],-1,1)&&int(p[1],-1,1)&&between(p[2],0,1))&&
    list(s.carriers,2,id=>int(id,-1,n-1))&&list(s.race,n,k=>int(k,0,Math.max(0,m.state.checkpoints.length-1)))&&
    list(s.laps,n,stat)&&between(s.temple,0,100)&&stat(s.round)&&between(s.intermission,0,3)&&validHorde(f,m);
}
// At 15 Hz a short vault may span only three snapshots. Use the position
// interpolation clock for the pose too, keeping host state authoritative.
function blendClimb(p,target,previous,completed){
  const finish=previous&&!p.climb&&completed;
  if(!p.hp||p.downed||p.action==='rise'){
    p.displayClimb=false;
    p.displayClimbProgress=0;
  }else if(target&&(p.climb||finish)){
    const restart=p.climb&&(!previous||p.climb.ladder!==previous.ladder||
      completed||p.climbProgress<p.displayClimbProgress);
    if(restart)p.displayClimbProgress=0;
    p.displayClimb=p.climb||previous;
    target.climbProgress=finish?1:p.climbProgress;
  }else{
    p.displayClimb=p.climb;
    p.displayClimbProgress=p.climb?p.climbProgress:0;
  }
}
function unpackPlayer(m,i,extra,target){
  let [nums,crouch,climb,grounded,weaponKills,build,relic,blessings,prompt,reward,track]=extra;
  const p=m.players[i], previous=p.climb, completed=p.climbs;
  if(track>=0)climb={kind:'ladder',ladder:m.map.ladders[track]};
  numeric.forEach((k,j)=>p[k]=nums[j]);
  const [javelin,boomerang,hook,reload,pickup,pickupWeapon,style,windup]=extra[11];
  Object.assign(p,{javelin,boomerang,hook,reload:reload/1000,pickup:pickup/1000,pickupWeapon,strikeStyle:styles[style],windup:windup/1000});
  Object.assign(p,cleanBuild(build),{crouch,climb,grounded,weaponKills,relic,blessings,prompt,reward});
  if(m.mode==='lava'){p.ability='';p.perk='';}
  if(p.perk)p.passives=traits(0);
  // A completed pull increments climbs. A drop cancels the pose immediately.
  blendClimb(p,target,previous,p.climbs>completed);
}
function unpackState(f,m){
  if(m.gates)applyGates(m,f.gates);
  m.crystals?.forEach((c,i)=>{
    const [hp,hit]=f.crystals[i];
    Object.assign(c,{hp,lastHit:hit/1000,disabled:hp===0});
  });
  const {points,...values}=f.state;
  for(const k of ['carriers','race','laps','temple','round','intermission'])m.state[k]=values[k];
  points.forEach(([owner,capturing,progress],i)=>Object.assign(m.state.points[i],{owner,capturing,progress}));
  if(f.zstate){
    m.zstate=f.zstate;
    for(const b of m.blocks)if(b.station!=null)b.disabled=m.zstate.open.includes(b.station);
  }
}

// Round scores remain attached to the players' original team. A complete
// snapshot must describe the score and role even if a side swap was missed.
function validSeries(f,m){
  const {round,intermission}=f.state;
  if(!int(round,m.state.round,3)||f.remaining>m.duration||f.time>3*m.duration+6||
      !list(f.crystals,m.crystals.length,(a,i)=>row(a,2)&&
        int(a[0],0,m.crystals[i].maxHp)&&int(a[1],-100000,milli(f.time))))return false;
  const same=round===m.state.round;
  if(same&&(f.remaining>m.remaining||f.crystals.some(([hp],i)=>hp>m.crystals[i].hp)))return false;
  const intact=f.crystals.some(([hp])=>hp>0);
  const ended=f.over||intermission>0;
  const wins=f.scores;
  if(wins[0]+wins[1]!==round-1+Number(ended)||
      wins.some((n,i)=>n<m.scores[i]||n>(f.over?m.limit:m.limit-1)))return false;
  if(!f.over&&f.winner!==-1)return false;
  if(!ended)return intact&&f.remaining>0;
  if(intact&&f.remaining>0)return false;
  const attack=attackerTeam(f),won=intact?1-attack:attack;
  if(same&&!m.state.intermission&&wins[won]!==m.scores[won]+1)return false;
  return f.over ? !intermission&&f.winner===won&&wins[won]===m.limit : wins[won]>0;
}
function validFrame(f, match) {
  const last = match.players.length - 1;
  if (!f || !Number.isSafeInteger(f.seq) || !between(f.time, 0, 86401) ||
      !between(f.remaining, 0, 86400) || !between(f.countdown, 0, 3) ||
      typeof f.over !== 'boolean' || !int(f.winner, -1, match.teamMode ? 1 : last) ||
      !row(f.scores, 2) || !stat(f.scores[0]) || !stat(f.scores[1]) ||
      !int(f.zoneTeam, -1, 1) || typeof f.zoneContested !== 'boolean' ||
      !row(f.zoneProgress, 2) || !between(f.zoneProgress[0], 0, 1) || !between(f.zoneProgress[1], 0, 1) ||
      !row(f.players, last + 1) || !Array.isArray(f.projectiles) || f.projectiles.length > 96 ||
      !Array.isArray(f.events) || f.events.length > 128) return false;
  if(!validState(f,match))return false;
  if(match.mode==='infected'&&!list(f.outbreak,last+1,a=>row(a,4)&&int(a[0],0,6)&&between(a[1],0,4)&&between(a[2],0,4)&&flag(a[3])))return false;
  if(match.gates){
    if(!list(f.gates,2,(a,i)=>(row(a,2)||row(a,4)&&int(a[2],0,1000)&&int(a[3],0,1000))&&
        int(a[0],0,match.gates[i].door.maxHp)&&int(a[1],0,match.gates[i].wall.maxHp)))return false;
  }else if(f.gates!==undefined)return false;
  if(match.crystals){
    if(!validSeries(f,match))return false;
  }else if(f.crystals!==undefined)return false;
  if(f.burn!==undefined&&!list(f.burn,f.players.length+f.undead.length,v=>int(v,0,1500)))return false;
  const max=match.mode==='zombies'?99+waveCapacity(f.zstate.wave):last;
  const bed=milli(match.map.bed??0);
  if(f.acks!==undefined&&!list(f.acks,last+1,n=>int(n,0,f.seq)))return false;
  const badId=id=>id>last&&id<100;
  for (const [i,p] of f.players.entries()) {
    const cap=f.extra[i][0][hpIndex];
    if(!match.map.keep&&cap>BASE_HP+50)return false;
    if (!validPlayer(p, max, cap, bed)||badId(p[12])) return false;
    const equipped = p[7], kit = p[23];
    if(match.mode==='lava'&&(kit!==0||equipped!==0&&equipped!==2))return false;
    if (match.mode === 'gun' ? kit !== 0 : slotWeapon(kit, weaponSlot(equipped)) !== equipped) return false;
  }
  for (const e of f.events) if (!validEvent(e, max, bed)||badId(e[1])||badId(e[6])) return false;
  const ids = new Set();
  if(f.drops!==undefined){
    if(!Array.isArray(f.drops)||f.drops.length>3*(last+1))return false;
    for(const b of f.drops){
      if(!row(b,11)||!int(b[0],1,1000000)||ids.has(b[0])||!int(b[1],0,last)||
         ![22,26,29].includes(b[2])||!coord(b[3])||!altitude(b[4])||!coord(b[5])||
         !b.slice(6,9).every(velocity)||!flag(b[9])||!flag(b[10]))return false;
      ids.add(b[0]);
    }
  }
  if(f.returns!==undefined&&(!Array.isArray(f.returns)||f.returns.length>f.projectiles.length||
    !f.returns.every(id=>f.projectiles.some(s=>Array.isArray(s)&&s[0]===id&&[29,30].includes(s[2])))))return false;
  if(f.spent!==undefined){
    if(!Array.isArray(f.spent)||f.spent.length>SPENT_CAP)return false;
    for(const b of f.spent){
      if(!(row(b,7)||row(b,10)&&b.slice(7).every(velocity))||!int(b[0],1,1000000)||ids.has(b[0])||!int(b[1],0,last)||
          !weapon(b[2])||(!WEAPONS[b[2]].speed&&b[2]!==26)||!coord(b[3])||!altitude(b[4])||
          !coord(b[5])||!int(b[6],0,1140))return false;
      ids.add(b[0]);
    }
  }
  for (const s of f.projectiles) {
    if(match.mode==='lava'&&s?.[2]!==0)return false;
    if (!row(s, 10) || !int(s[0], 1, 1000000) || ids.has(s[0]) ||
        !int(s[1], 0, last) || !weapon(s[2]) || (!WEAPONS[s[2]].speed&&s[2]!==26) || !coord(s[3]) || !altitude(s[4]) ||
        !coord(s[5]) || !velocity(s[6]) || !velocity(s[7]) ||
        !velocity(s[8]) || !stat(s[9])) return false;
    ids.add(s[0]);
  }
  return true;
}

function unpackEvent([type, by, weapon, x, y, z, target, headshot, damage, hp, streak, swing, swingMs]) {
  const event = {type, by, weapon, x:x/1000, y:y/1000, z:z/1000};
  if (target >= 0) event.target = target;
  if (type === 'hit' || type === 'kill') event.headshot = !!headshot;
  if (type === 'hit'||type==='impact'&&(damage||hp)) Object.assign(event, {damage, hp});
  if (type === 'kill') event.streak = streak;
  if(swingMs!=null)Object.assign(event,{swing,swingMs});
  else if(swing!=null){
    if(swing%4)event[['','parry','broken','lava'][swing%4]]=true;
    if(swing>=4)event.material=surfaces[swing>>2];
  }
  return event;
}

// A send consumes one interval. Keep fractional lateness between RAF
// callbacks, but restart the cadence after a stall that missed a whole send.
export function networkDelay(remaining,interval){
  return remaining<=-interval+1e-7?interval:interval+Math.min(0,remaining);
}

export class Replica {
  constructor(match,adaptive=false) {
    this.adaptive=adaptive;
    this.match = match;
    this.countdown = 3;
    this.seq = 0;
    this.targets = [];
    this.left = 0;
    // Ignore local spawn guesses. Only the host decides where players start.
    match.events.length = 0;
  }

  receive(frame) {
    const m = this.match;
    if (!validFrame(frame, m) || frame.seq <= this.seq || (this.seq && frame.time < m.time)) return false;
    const snap = !this.seq || frame.over || frame.time - m.time > .25 ||
      (m.crystals && m.state.round!==frame.state.round);
    this.seq = frame.seq;
    this.countdown = frame.countdown;
    this.targets.length = 0;
    const now=performance.now(),period=frame.time-m.time||1/15;
    if(this.adaptive&&this.arrival&&!snap){
      const jitter=Math.min(.06,Math.abs((now-this.arrival)/1000-period));
      this.jitter=(this.jitter||0)*.86+jitter*.14;
    }else this.jitter=0;
    this.arrival=now;
    this.left=Math.min(.11,Math.max(.04,period+this.jitter*.65));
    // Keep the simulation timestamp authoritative for event checks. The
    // visible animation clock follows the same sample pair as locomotion.
    if(snap)m.displayTime=frame.time;
    Object.assign(m, {
      time: frame.time, remaining: frame.remaining, scores: frame.scores.slice(),
      zoneTeam: frame.zoneTeam, zoneContested: frame.zoneContested,
      zoneProgress: frame.zoneProgress.slice(), over: frame.over, winner: frame.winner,
    });
    if(m.mode==='lava')syncBridges(m);
    const spawns = new Set(), shots = new Set();
    for (const event of frame.events) {
      if (event[0] === 'spawn') spawns.add(event[1]);
      if (event[0] === 'shot') shots.add(event[1]);
      m.events.push(unpackEvent(event));
    }
    frame.players.forEach((data, id) => {
      const [name, team, hp, kills, deaths, streak, bestStreak, weapon, cooldown, shield,
        respawn, lastHit, attacker, flags, x, y, z, yaw, pitch, speed, vx, vy, vz, kit] = data;
      const player = m.players[id];
      const target = {x:x/1000, y:y/1000, z:z/1000, yaw:yaw/1000, pitch:pitch/1000, speed:speed/1000};
      const snapPlayer = snap || spawns.has(id) || (!player.hp && hp) ||
          Math.hypot(player.x-target.x, player.z-target.z) > (m.mode==='lava'?4.5:3);
      if (snapPlayer) Object.assign(player, target);
      else this.targets.push({body:player, target});
      Object.assign(player, {
        name:clean(name), team, hp, kills, deaths, streak, bestStreak, weapon, attacker,
        kit, nextKit:kit, passives:traits(kit),
        cooldown:cooldown/1000, shield:shield/1000, respawn:respawn/1000, lastHit:lastHit/1000,
        aim:!!(flags & 1), sprint:!!(flags & 2), vx:vx/1000, vy:vy/1000, vz:vz/1000,
      });
      // A shot on landing should show the new attack on its first frame.
      unpackPlayer(m,id,frame.extra[id],snapPlayer||shots.has(id)?null:target);
      if(m.mode==='infected')[player.strain,player.morph,player.rally,player.veiled]=frame.outbreak[id];
      player.burn=hp&&!player.downed ? (frame.burn?.[id]??0)/1000 : 0;
      if(!hp||player.downed)player.chill=0;
    });
    unpackState(frame,m);
    const old=new Map(m.zombies.map(z=>[z.id,z]));
    m.zombies=frame.undead.map(([id,kind,name,hp,maxHp,scale,boss,hidden,action,phase,x,y,z,yaw,speed,climb,noise,head,wind,rush,stun,actionLeft,chill],i)=>{
      const body=old.get(id)||{};
      const target={x:x/1000,y:y/1000,z:z/1000,yaw:yaw/1000,pitch:0,speed:speed/1000};
      const snapZombie=snap||spawns.has(id)||!body.hp||body.kind!==kind||action==='rise'||
        Math.hypot(body.x-target.x,body.z-target.z)>3;
      const previous=body.climb;
      // Horde rows carry progress only. Ease out a late pull if the next
      // sample stays level or climbs higher. Falling and attacks interrupt.
      const finish=body.climbProgress>=.65&&target.y>=body.y&&!action;
      if(snapZombie)Object.assign(body,target);
      else this.targets.push({body,target});
      Object.assign(body,{id,kind,name:clean(name),hp,maxHp,scale,boss,hidden,action,phase,
        team:1,isZombie:true,keep:!!m.map.keep,weapon:2,kit:0,shield:0,climb:!!climb,climbProgress:climb/1000,noise:noise/1000,
        head:head/1000,wind:wind/1000,rush:rush/1000,stun:stun/1000,actionUntil:m.time+actionLeft/1000,
        chill:hp&&!hidden ? chill/1000 : 0,
        burn:hp&&!hidden ? (frame.burn?.[m.players.length+i]??0)/1000 : 0});
      blendClimb(body,snapZombie||shots.has(id)?null:target,previous,finish&&!climb);
      return body;
    });
    const previous = new Map(m.projectiles.map(s => [s.id, s]));
    m.drops=(frame.drops||[]).map(([id,owner,weapon,x,y,z,vx,vy,vz,rest,stuck])=>({
      id,owner,weapon,x:x/1000,y:y/1000,z:z/1000,vx:vx/1000,vy:vy/1000,vz:vz/1000,rest,stuck}));
    const debris=new Map(m.spent.map(s=>[s.id,s]));
    m.spent=(frame.spent||[]).map(([id,owner,weapon,x,y,z,left,vx,vy,vz])=>{
      const body=debris.get(id)||{id,owner,weapon};
      const target={x:x/1000,y:y/1000,z:z/1000};
      if(snap||!debris.has(id))Object.assign(body,target);
      else this.targets.push({body,target});
      body.left=left/1000;
      body.stuck=vx!=null;
      if(body.stuck)Object.assign(body,{vx:vx/1000,vy:vy/1000,vz:vz/1000});
      return body;
    });
    m.projectiles = frame.projectiles.map(([id, owner, weapon, x, y, z, vx, vy, vz, left]) => {
      const target = {x:x/1000, y:y/1000, z:z/1000};
      const body = previous.get(id) || {};
      if (snap || !previous.has(id)) Object.assign(body, target);
      else this.targets.push({body, target});
      return Object.assign(body, {id, owner, weapon, returning:!!frame.returns?.includes(id), vx:vx/1000, vy:vy/1000, vz:vz/1000, left:left/1000});
    });
    return true;
  }

  // Blend from the displayed position, even when a sample arrives early.
  // Stop at the authoritative position during stalls rather than drifting.
  advance(dt) {
    if (this.left <= 0 || !(dt > 0)) return;
    const t = Math.min(1, dt / this.left);
    this.left -= dt;
    const m=this.match;
    m.displayTime=t===1?m.time:m.displayTime+(m.time-m.displayTime)*t;
    for (const {body, target} of this.targets) {
      body.x += (target.x - body.x) * t;
      body.y += (target.y - body.y) * t;
      body.z += (target.z - body.z) * t;
      if (target.climbProgress !== undefined) {
        body.displayClimbProgress += (target.climbProgress - body.displayClimbProgress) * t;
        if (t === 1 && !body.climb) {
          body.displayClimb = false;
          body.displayClimbProgress = 0;
        }
      }
      if (target.yaw !== undefined) {
        body.yaw += radians(target.yaw - body.yaw) * t;
        body.pitch += (target.pitch - body.pitch) * t;
        body.speed += (target.speed - body.speed) * t;
      }
    }
  }
}

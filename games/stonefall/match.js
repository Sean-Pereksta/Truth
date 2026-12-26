// Arena simulation. Coordinates are metres, time is seconds, yaw is a Y-axis
// rotation with zero looking north (-Z). The view reads state after each step.
import {WEAPONS, SPEAR, weaponSlot, validKit, slotWeapon, startSlot, weaponStats, traits} from './loadouts.js';
export {WEAPONS};

import {flightLead} from './forecast.js';
import {ascend,flood} from './caldera.js';
import {mutate,pickStrain,outbreak} from './outbreak.js';
import {KeepRoutes} from './keep-routes.js';
import {armory,owns,equipRack,suitFor,suitHP} from './forsaken.js';
import {arenaWeather} from './maps.js';
import {SKILL,Routes,bot,botKit} from './bots.js';
import {eye,walk,move,resetMotion,blockTime,bodyHeight,nearBlocks} from './movement.js';
import {initZombies,stepZombies,zombieAction,zombieDamage,zombieKill} from './zombies.js';
import {objectives,tickObjectives,goal} from './objectives.js';
import {BASE_HP,activate,armorOf,chill,heal,perfectWindow,replenish} from './equipment.js';
import {cleanBuild} from './build.js';
import {fortify,initFort,defender,defend,batter,strikeGate,attackerTeam,resetCrystals,winCrystalRound} from './siege.js';
import {rebound,settle,RADIUS,collect,recoverable,surface} from './rebound.js';
import {crawlerHit,crawlerParts,CRAWLER_REACH} from './crawler.js';
import {swingContact} from './contact.js';

const NAMES = ['Nysa','Maron','Ione','Krios','Zeno','Thera','Attis','Kyra','Orion','Tyro','Aster','Melek'];
// Give computer-controlled fighters recognizable silhouettes without a
// random draw that could change spawns. Royal remains a prestige reward.
const botArmor=[5,4,8,6,7,10,11,9,1,2,0];
const botPowers=['flow','wind','focus','ward','siphon','frost','haste','rally','ward','renew','wind'];
const BODY = .38, SHOT = RADIUS, DROP = 10, ZONE = 3.8;
const EMBER=12, BURN_TIME=1.5, BURN_INTERVAL=.5, PUSH_TIME=.15;
const clamp = (a,lo,hi) => Math.min(hi,Math.max(lo,a));
const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const angle = a => Math.atan2(Math.sin(a),Math.cos(a));
const lavaGear={
  0:{...WEAPONS[0],damage:0,push:.85},
  2:{...WEAPONS[2],damage:0,push:2.30}
};
const windupTime={22:.14,26:.18,29:.12,30:.16};
function empty(p,id){
  return id===22?!p.axes:id===26?!p.javelin:id===29?!p.boomerang:id===30?!p.hook:false;
}

// Releasing a throw and settling a melee contact are different steps.
// Only the host owns these pending actions. Switching, guarding or losing
// control before the active frame cancels them without dropping an item.
function cancel(p){
  p.contact=p.cast=null;
  p.charge=p.windup=p.buffer=0;
}
function cycleReload(p,dt){
  const load=p.loads[p.weapon];
  if(!load){p.reload=1;return;}
  if(!p.guard&&!p.climb&&!p.stun&&!p.swap)load.left-=dt;
  if(load.left<=1e-8){delete p.loads[p.weapon];p.reload=1;return;}
  p.reload=1-load.left/load.time;
}

// Begin on the release side of the body, converge onto the sight line over
// the first few metres. Never place the projectile across nearby cover.
function handOrigin(m,p,shot,w){
  const side=w===22&&!p.axes?-.22:w===24?0:w===25?.065:.19;
  const lift=w===24?-.028:w===26?.065:w===22?.02:-.105;
  const dx=Math.cos(p.yaw)*side,dz=-Math.sin(p.yaw)*side;
  if(!clearLine(m,shot.x,shot.y,shot.z,dx,lift,dz))return;
  shot.x+=dx;shot.y+=lift;shot.z+=dz;
  return {x:dx,y:lift,z:dz};
}
// The collision grid includes a 1.5 m margin around each cell. Sampling
// the midpoint of spans up to 2.8 m covers both ends, even across corners.
// Always check the original, unsplit segment against candidate blocks.
function clearLine(match,x,y,z,dx,dy,dz) {
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/2.8));
  let previous;
  for (let i=0;i<steps;i++) {
    const t=(i+.5)/steps;
    const blocks=nearBlocks(match,x+t*dx,z+t*dz);
    if (blocks===previous) continue;
    previous=blocks;
    for (const b of blocks) if (blockTime(b,x,y,z,dx,dy,dz)!==Infinity) return false;
  }
  return true;
}
// Use the same expanded contact faces as blockTime. A corner can reflect
// both axes, but the ground, a slab's top and its underside end the cast.
function bankDisc(s,wall,edge) {
  const eps=1e-7;
  if(s.y<=SHOT+eps || (wall && (s.y<=wall.base-SHOT+eps || s.y>=wall.h+SHOT-eps))) return false;
  const faceX=wall ? (s.vx>0 ? wall.x0-SHOT : wall.x1+SHOT) : Math.sign(s.vx)*edge;
  const faceZ=wall ? (s.vz>0 ? wall.z0-SHOT : wall.z1+SHOT) : Math.sign(s.vz)*edge;
  const x=s.vx && Math.abs(s.x-faceX)<eps, z=s.vz && Math.abs(s.z-faceZ)<eps;
  if(!x && !z) return false;
  // Clear the contact plane so a sweep starting here cannot hit it again.
  if(x) {s.vx=-s.vx; s.x+=Math.sign(s.vx)*eps;}
  if(z) {s.vz=-s.vz; s.z+=Math.sign(s.vz)*eps;}
  s.bounced=true;
  s.damage*=.25;
  return true;
}

function bodyTime(x,y,z,dx,dy,dz,r,base,top) {
  const a=dx*dx+dz*dz, b=x*dx+z*dz, c=x*x+z*z-r*r;
  const det=b*b-a*c;
  if (det<0 || (!a && c>0)) return Infinity;
  const root=Math.sqrt(det);
  let start=a ? Math.max(0,(-b-root)/a) : 0, end=a ? Math.min(1,(-b+root)/a) : 1;
  if (dy) {
    const u=(base-y)/dy, v=(top-y)/dy;
    start=Math.max(start,Math.min(u,v));
    end=Math.min(end,Math.max(u,v));
  } else if (y<base || y>top) return Infinity;
  return start<=end ? start : Infinity;
}

// A thrust follows the actual aim line. Intersect the nearest body, including
// its vertical extent, and stop the tip at cover. No club arc or aim assist.
function thrust(match,p,shot,w) {
  const {x,y,z,weapon}=shot, planar=w.range*Math.cos(p.pitch);
  const dx=-Math.sin(p.yaw)*planar, dy=Math.sin(p.pitch)*w.range, dz=-Math.cos(p.yaw)*planar;
  let first=Infinity, target;
  for(const q of match.actors()) {
    if(!q.hp || q.hidden || q.shield || !match.isEnemy(p,q))continue;
    const crawler=q.kind==='crawler';
    if(Math.hypot(q.x-x,q.y-p.y,q.z-z)>w.range+(crawler?CRAWLER_REACH:0))continue;
    const scale=q.scale||1;
    const t=crawler?crawlerHit(q,match.time,x,y,z,dx,dy,dz).t:
      bodyTime(x-q.x,y-q.y,z-q.z,dx,dy,dz,BODY*scale,0,q.isZombie?1.9*scale:bodyHeight(q));
    if(t<first){first=t;target=q;}
  }
  if(target && clearLine(match,x,y,z,dx*first,dy*first,dz*first))
    match.hit(p,target,weapon,false,x+dx*first,y+dy*first,z+dz*first,w.damage);
  else strikeGate(match,p,w,shot);
}

function shove(p,q,metres,flight) {
  const dx=flight?.vx??q.x-p.x, dz=flight?.vz??q.z-p.z, d=Math.hypot(dx,dz);
  if(q.entry||q.climb?.track)return;
  if(q.climb){
    // Only release a grip when pushed away from the landing. The wall
    // absorbs an inward hit, and an outward hit falls under normal gravity.
    if(dx*(q.climb.x-q.x)+dz*(q.climb.z-q.z)>=0)return;
    q.climb=null;
    q.climbProgress=0;
  }
  q.push={x:metres*(d?dx/d:-Math.sin(p.yaw)),z:metres*(d?dz/d:-Math.cos(p.yaw)),left:1,dx:0,dz:0};
  return q.push;
}

// A flurry of hits cannot repeatedly launch a fighter or cancel the
// remainder of a stronger push. A clean hit is back to full force at 450 ms.
function strikePush(m,p,q,metres,flight,charged){
  const recovery=clamp((m.time-(q.shovedAt??-1))/.45,0,1);
  const distance=metres*(.52+.48*recovery);
  if(q.push&&distance<Math.hypot(q.push.x,q.push.z)*q.push.left**2)return;
  const push=shove(p,q,distance,flight);
  if(!push)return;
  q.shovedAt=m.time;
  if(charged&&recovery===1&&q.grounded&&!q.isZombie&&!q.downed&&distance>=1.8){
    // A low arc, integrated by ordinary gravity and ceiling collision.
    q.vy=1.85;q.grounded=false;q.lateJump=0;
  }
  return push;
}

function stepImpact(m,q,dt) {
  // Integrate the eased displacement separately from steering. A wall
  // consumes the blocked part of the shove, even on a long simulation step.
  const push=q.push;
  if(push) {
    const left=Math.max(0,push.left-dt/PUSH_TIME);
    const part=push.left*push.left-left*left;
    const x=q.x,z=q.z;
    m.move(q,push.x*part,push.z*part);
    // Accumulate actual travel after collision. A delayed visual recoil
    // cannot overshoot the space left in front of a wall.
    // A fully blocked push must not steal credit for an earlier ring-out.
    if(push.by!=null&&(x!==q.x||z!==q.z)){
      q.lastHit=m.time;q.attacker=push.by;q.pushWeapon=push.weapon;
      push.by=null;
    }
    push.dx+=q.x-x;push.dz+=q.z-z;
    push.left=left;
    if(left<1e-8||q.climb)q.push=null;
  }
  if(!q.burn)return;
  const by=m.players[q.burnBy];
  // A retired Gun Game item cannot score the next promotion.
  if(!q.hp||q.shield||!m.isEnemy(by,q)||(m.mode==='gun'&&by.weapon!==EMBER)){
    q.burn=0;
    return;
  }
  q.nextBurn-=Math.min(dt,q.burn);
  q.burn=Math.max(0,q.burn-dt);
  if(q.burn<1e-8)q.burn=0;
  while(q.nextBurn<=1e-8 && q.hp && !m.over){
    q.nextBurn+=BURN_INTERVAL;
    m.hit(by,q,EMBER,false,q.x,q.y+bodyHeight(q)*.5,q.z,3,true);
  }
}

export class Match {
  constructor(options) {
    const {mode='team',difficulty='normal',count=8,name='You',weapon=0,kits=[],seed=Math.random()*4294967296}=options;
    const map=fortify(options.map,options);
    this.map=map;
    this.mode=mode;
    this.difficulty=difficulty;
    this.skill=SKILL[difficulty] || SKILL.normal;
    this.seed=seed>>>0;
    this.teamMode=mode==='lava'&&options.limit>100||['team','hill','dom','relic','last','siege','infected','zombies'].includes(mode);
    this.state=objectives(map,count);
    this.restriction=mode!=='lava'&&!map.keep&&[0,1,2].includes(options.restriction)?options.restriction:-1;
    this.zombies=[];
    this.humans=options.humans??1;
    this.weather=arenaWeather(map.id,options.weather);this.timeOfDay=options.timeOfDay;
    this.limit=mode==='gun'?WEAPONS.length:options.limit||{team:30,ffa:15,hill:90,dom:150,relic:3,last:3,duel:10,race:1,siege:100,infected:count,zombies:15}[mode];
    this.time=0;
    this.duration=this.remaining=options.duration||300;
    this.scores=[0,0];
    this.zoneRadius=ZONE;
    this.zoneTeam=-1;
    this.zoneContested=false;
    this.zoneProgress=[0,0];
    this.over=false;
    this.winner=-1;
    this.events=[];
    this.players=[];
    this.projectiles=[];
    this.spent=[];
    this.drops=[];
    this.serial=0;
    this.edge=map.size/2;
    this.blocks=map.blocks.map(b=>({...b,x0:b.x-b.w/2,x1:b.x+b.w/2,z0:b.z-b.d/2,z1:b.z+b.d/2,
      base:b.base||0,disabled:b.station!=null ? mode!=='zombies'||map.stations[b.station].type==='barricade' : !!b.disabled}));
    initFort(this);
    this.routes=mode==='lava'?null:map.keep?new KeepRoutes(this):new Routes(this.blocks,map);
    const names=NAMES.filter(n=>n!==name);
    for (let id=0;id<count;id++) {
      const selected=mode!=='gun' && validKit(kits?.[id]);
      const kit=selected ? kits[id] : id>=this.humans && mode!=='gun' && mode!=='race' ? botKit(id-this.humans+7*(seed&1)) : 0;
      const config=options.bots?.[id]||{};
      const botIndex=(id-this.humans)%botArmor.length;
      const build=cleanBuild(options.builds?.[id]??(id<this.humans?null:{
        armor:botArmor[botIndex],ability:botPowers[botIndex],warrior:id%4
      }));
      const p={
        ...build, nextBuild:build, human:id<this.humans, abilityTime:0, active:0,
        shots:0,hits:0,objectiveTime:0,captures:0,revives:0,climbs:0,distance:0,bosses:0,waves:0,weaponKills:Array(WEAPONS.length).fill(0),
        difficulty:config.difficulty||difficulty,personality:config.personality||'aggressive',
        id, name:id ? names.splice(Math.floor(this.random()*names.length),1)[0] : name,
        team:mode==='zombies'?0:mode==='infected'?Number(id===count-1):this.teamMode ? (config.team??id%2) : Number(id!==0),
        role:this.teamMode ? Math.floor(id/2) : id,
        kills:0, deaths:0, streak:0, bestStreak:0,
        weapon:0, kit, nextKit:kit
      };
      if(this.crystals)p.role=this.players.filter(q=>q.team===p.team).length;
      const initial=selected ? startSlot(kit) : id ? id%3 : clamp(weapon|0,0,2);
      this.spawn(p,initial);
      this.players.push(p);
    }
    if(mode==='lava'){
      for(const p of this.players){
        this.scores[p.team]++;
        p.yaw=Math.atan2(p.x,p.z);p.pitch=.17;
      }
    }
    if(mode==='race'){
      // Start each runner on the same approach. Racers can pass through each other.
      const at=map.checkpoints[0], origin=map.spawns.reduce((a,b)=>dist(a,at)<dist(b,at)?a:b);
      for(const p of this.players)Object.assign(p,{x:origin.x,z:origin.z,yaw:Math.atan2(origin.x-at.x,origin.z-at.z)});
    }
    if(mode==='zombies')initZombies(this,options);
  }
  actors(){return this.zombies.length?this.players.concat(this.zombies):this.players;}
  actor(id){return id>=100?this.zombies.find(z=>z.id===id):this.players[id];}
  random() {
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
    return this.seed/4294967296;
  }
  isEnemy(a,b) {
    return a.id!==b.id && (!this.teamMode || a.team!==b.team);
  }
  visible(a,b) {
    if(b.hidden)return false;
    const from=a.y+(a.isZombie?1.46*a.scale:eye(a)), to=b.y+(b.isZombie?1.46*b.scale:eye(b));
    return clearLine(this,a.x,from,a.z,b.x-a.x,to-from,b.z-a.z);
  }
  // Face an open lane on arrival, favoring routes towards the centre.
  entrance(at) {
    const center=Math.atan2(at.x,at.z);
    let facing=center,best=-Infinity;
    for(let i=-14;i<=14;i++) {
      const yaw=center+i*.1;
      const dx=-Math.sin(yaw),dz=-Math.cos(yaw);
      const bound=this.edge-BODY;
      let free=Math.min(15,(bound-Math.sign(dx)*at.x)/Math.abs(dx),
        (bound-Math.sign(dz)*at.z)/Math.abs(dz));
      for(const wall of this.blocks) if(!wall.disabled)
        free=Math.min(free,15*blockTime(wall,at.x,(at.y||0)+.56,at.z,15*dx,0,15*dz,.55));
      const score=free-Math.abs(i)*.28;
      if(score>best){best=score;facing=yaw;}
    }
    return facing;
  }
  equip(p,slot=startSlot(p.nextKit)) {
    if(!this.map.keep)p.kit=p.nextKit;
    else if(!this.zstate){p.weapon=0;p.kit=0;}
    const armor=this.map.keep&&this.zstate?p.armor:0;
    if(p.nextBuild)Object.assign(p,p.nextBuild);
    if(this.map.keep)p.armor=armor;
    if(this.mode==='lava'){p.kit=p.nextKit=0;slot=0;}
    if(this.mode==='gun'||this.mode==='lava'){p.perk='';p.ability='';}
    // A traversal talent replaces the base passive, so choosing one never stacks bonuses.
    p.passives=traits(p.perk?0:p.kit);
    if(this.map.keep)return;
    if(this.restriction>=0)slot=this.restriction;
    if(this.mode==='infected'&&p.team)slot=2;
    if (this.mode!=='gun') p.weapon=slotWeapon(p.kit,slot);
  }
  stats(p) {
    if(this.map.keep&&!p.isZombie)return armory.get(p.weapon);
    if(this.mode==='lava')return lavaGear[p.weapon];
    return this.mode==='gun' ? WEAPONS[p.weapon] : weaponStats(p.kit,p.weapon);
  }
  spawn(p,slot) {
    // An old-life projectile must never grant a second copy on pickup.
    this.drops=this.drops.filter(b=>b.owner!==p.id);
    this.projectiles=this.projectiles.filter(s=>s.owner!==p.id||!recoverable(s.weapon)&&s.weapon!==30);
    this.equip(p,slot);
    if(this.mode==='infected'&&p.team){
      if(!p.human||p.strain==null||[3,6].includes(p.strain)&&this.players.some(q=>p!==q&&q.team&&q.hp&&q.strain===p.strain))pickStrain(this,p);
      p.veiled=false;
      p.morph=p.rally=p.abilityTime=0;
    }
    const maxHp=p.strain===3?200:this.map.keep?suitHP(suitFor(p.armor),p.blessings):BASE_HP;
    const guard=this.garrison&&defender(this,p);
    const spawns=guard?this.garrison:this.map.spawns;
    let best=-Infinity, at=spawns[0];
    for (let i=0;i<spawns.length;i++) {
      if (!guard && this.teamMode && Number(i>=spawns.length/2)!==(this.crystals?0:p.team)) continue;
      const s=spawns[i];
      let closest=40,threat=32;
      for (const q of this.players) {
        if (!q.hp || q===p) continue;
        const d=dist(s,q);
        closest=Math.min(closest,d);
        if (this.isEnemy(p,q)) threat=Math.min(threat,d);
      }
      const crowded=guard&&this.mode==='siege'&&this.players.some(q=>
        q!==p&&q.hp&&Math.abs(q.y-s.y)<1.9&&dist(q,s)<.78);
      const weight=Math.min(closest,7)*2+threat+this.random()*4-(crowded?100:0);
      if (weight>best) {best=weight;at=s;}
    }
    Object.assign(p,{
      x:at.x,y:at.y||0,z:at.z,yaw:this.entrance(at),pitch:0,
      javelin:1,boomerang:1,hook:1,reload:1,loads:{},pickup:0,pickupWeapon:0,windup:0,
      cast:null,contact:null,autoSwap:0,
      vx:0,vy:0,vz:0,speed:0,hp:maxHp,maxHp,cooldown:0,shield:1.5,respawn:0,swing:-1,
      active:0,guard:0,guardWait:0,guardAt:null,axes:2,refill:0,buffer:0,charge:0,chargeLock:false,firing:false,strikeStyle:null,guardHeld:false,parried:-100,perfect:0,stun:0,chill:0,burn:0,push:null,shovedAt:-1,lastCast:0,swap:0,aim:false,sprint:false,heldJump:false,regen:0,lastHit:-100,attacker:-1,
      brain:{think:this.random()*.13, way:null, target:-1, seen:false,
        wait:0,errorX:0,errorY:0,strafe:p.role%2 ? -1 : 1, shift:0}
    });
    resetMotion(p);
    p.prompt='';p.buildTime=0;
    if(guard){
      p.yaw=at.yaw??(at.z>0?Math.PI:0);
      if(at.y>0)p.pitch=-.28;
    }
    this.events.push({type:'spawn',by:p.id,target:p.id,x:p.x,y:p.y,z:p.z,weapon:p.weapon});
  }

  action(p,input,dt){
    for(const k of ['guard','guardWait','active','abilityTime','stun','perfect','swap','chill'])p[k]=Math.max(0,(p[k]||0)-dt);
    if(!input.fire)p.chargeLock=false;
    p.pickup=Math.max(0,p.pickup-dt);
    p.autoSwap=Math.max(0,p.autoSwap-dt);
    p.buffer=input.fire&&!p.firing?.12:Math.max(0,p.buffer-dt);
    p.firing=!!input.fire;
    const armor=armorOf(this,p), guardCost=armor===5?6:12;
    if(input.guard&&!empty(p,p.weapon)&&!p.guardHeld&&!p.guardWait&&p.stamina>=guardCost&&!p.stun&&!p.climb){
      p.guardAt=this.time;p.guard=armor===1?.31:.24;p.guardWait=.8;p.stamina-=guardCost;p.rest=.8;
    }
    // Hold after the initial parry window for a sustained, stamina-limited block.
    if(input.guard&&p.guardHeld&&p.guard&&!p.stun&&!p.climb){
      p.stamina=Math.max(0,p.stamina-dt*(p.weapon===27?5:12));
      p.rest=.6;
      p.guard=p.stamina?Math.max(p.guard,.07):0;
      p.guardWait=Math.max(p.guardWait,.5);
    }
    p.guardHeld=!!input.guard;
    if(!(this.mode==='infected'&&p.team)&&input.ability&&!p.abilityHeld&&p.ability&&!p.abilityTime&&!p.stun)activate(this,p);

    p.moveScale=(p.active&&p.ability==='wind'?1.22:1)*(this.mode==='infected'&&p.team?1.2:1)*(p.chill?.68:1);
    if(this.mode==='infected')mutate(this,p,input,dt);
    p.abilityHeld=!!input.ability;
    const slot=this.mode==='infected'&&p.team?2:this.restriction>=0?this.restriction:input.weapon;
    if(this.mode!=='gun'&&Number.isInteger(slot)&&slot>=0&&slot<=2){
      let next=this.mode==='lava'?(slot===0?0:2):slotWeapon(p.kit,slot);
      if(this.map.keep){
        // A held slot on the wire must not undo an automatic rack equip.
        if(input.cycle&&!p.cycling){
          const ids=[...armory.keys()].filter(id=>owns(this,p,id));
          next=ids[(ids.indexOf(p.weapon)+1)%ids.length];
        }else if((!input.select&&slot===p.lastSlot)||!owns(this,p,next))next=p.weapon;
        p.lastSlot=slot;
        p.cycling=!!input.cycle;
      }
      // Ignore the last selected slot that clients keep sending every tick
      // while its physical item is away. A locked playlist has no fallback.
      if(empty(p,next)&&next!==p.weapon)next=p.weapon;
      if(next!==p.weapon){
        cancel(p);
        // Quick swaps shorten recovery, never shorten the attack's own cooldown.
        if(p.cooldown>0)p.swap=p.perk==='swift'?0:.085;
        if(this.map.keep)equipRack(p,next);
        else {p.weapon=next;p.charge=0;}
      }
    }
    if(!p.autoSwap&&empty(p,p.weapon)&&p.weapon!==30&&
       (p.weapon!==29||this.drops.some(b=>b.owner===p.id&&b.weapon===29))&&
       this.mode!=='gun'&&this.restriction<0&&!this.map.keep&&!(this.mode==='infected'&&p.team)){
      cancel(p);
      p.weapon=slotWeapon(p.kit,1);
      p.swap=.085;
    }
    if(p.weapon===19)p.moveScale*=1.08;
    this.walk(p,input,dt);
    if(this.mode==='zombies')zombieAction(this,p,input,dt);
    if(this.gates)defend(this,p,input,dt);
    cycleReload(p,dt);
    if(this.mode==='race'||p.climb||p.stun||p.swap||!p.hp){cancel(p);return;}
    if(p.contact){
      const a=p.contact;
      if(p.guard||a.weapon!==p.weapon)p.contact=null;
      else if((a.left-=dt)<=1e-8){
        p.contact=null;
        this.strike(p,a.w,a.shot,a.thrust);
      }
      return;
    }
    if(p.guard||p.guardWait>.42){
      if(p.cast||p.charge)p.chargeLock=true;
      cancel(p);
      if(p.guard&&input.fire&&!p.chargeLock&&!p.cooldown&&p.stamina>=15&&!empty(p,p.weapon)&&(p.weapon===27||p.sprint&&weaponSlot(p.weapon)===2)){
        p.guard=0;p.stamina-=15;p.buffer=0;
        this.fire(p,false,input,'bash',true);
      }
      return;
    }
    if(p.cast){
      const cast=p.cast;
      if(cast.weapon!==p.weapon){cancel(p);return;}
      cast.left-=dt;
      p.windup=Math.min(1,1-cast.left/cast.time);
      if(cast.left<=1e-8){
        this.fire(p,cast.timed,input,cast.style,true);
        cancel(p);
      }
      return;
    }
    const w=this.stats(p),ranged=w.speed>0;
    if(p.cooldown||p.chargeLock||p.reload<1||empty(p,p.weapon)||p.pickup&&p.pickupWeapon===p.weapon)return;
    // Tap to swing. All three input devices send charge while physically
    // pressed. A latched tap (or explicit Focus melee) resolves immediately.
    const draw=p.weapon===24||p.weapon===22||p.weapon===26||(!ranged&&!input.aim);
    if(input.fire&&input.charge&&(draw||ranged&&input.aim)){
      p.charge=Math.min(4,p.charge+dt);
      if(p.charge<1.15||[22,24,26].includes(p.weapon))return;
    }
    if(input.fire||p.buffer||p.charge>0){
      const [early,late]=perfectWindow(p);
      const timed=p.weapon===24?p.charge>=.8&&p.charge<=(p.active&&p.ability==='focus'?1.21:.96):
        ranged&&p.charge>=early&&p.charge<=late;
      if(timed)p.perfect=.65;
      const heavy=!ranged&&p.charge>=Math.min(.74,.28+w.cooldown*.35);
      const style=heavy?'heavy':'light';
      const delay=windupTime[p.weapon];
      if(delay&&(p.weapon!==26||heavy)){
        p.cast={weapon:p.weapon,time:delay,left:delay,timed,style};
        p.windup=.001;
        p.strikeStyle='throw';
        p.buffer=0;
        return;
      }
      this.fire(p,timed,input,style,true);
      p.buffer=p.charge=0;
    }
  }
  fire(p,timed=false,input,style='light',animate=false) {
    const weapon=p.weapon;
    if(empty(p,weapon)||p.loads[weapon])return;
    let w=this.stats(p);
    if(this.mode==='gun'&&weapon===30)w={...w,damage:80,cooldown:1.35};
    const heavy=style==='heavy', bash=style==='bash';
    const thrown=weapon===26&&heavy;
    if(bash)w={...w,damage:weapon===27?40:26,range:2.08,cooldown:.73,speed:0};
    else if(thrown)w={...w,damage:w.damage*1.52,speed:30+19*Math.min(1.15,p.charge),range:44,cooldown:.52};
    else if(weapon===22){
      const pull=Math.min(1,p.charge/.75);
      w={...w,speed:w.speed*(1+.34*pull),damage:w.damage*(1+.22*pull)};
    }
    else if(weapon===24){
      const pull=Math.min(1,p.charge/.8);
      w={...w,speed:w.speed*(.65+.52*pull),range:w.range*(.55+.45*pull),damage:w.damage*(42+43*pull)/64};
    }else if(!w.speed){
      const counter=weapon===27&&this.time-p.parried<.9;
      if(counter&&!heavy){style='counter';p.parried=-100;}
      const leap=!p.grounded&&(input?.jump||p.vy<-1);
      const scale=heavy?1.48:counter?1.5:leap?1.16:p.slide?1.12:1;
      if(heavy&&weapon===19)shove({x:p.x+Math.sin(p.yaw),z:p.z+Math.cos(p.yaw)},p,1.4);
      if(scale!==1)w={...w,damage:w.damage*scale,range:w.range+(heavy&&weapon===19?1.4:0),
        cooldown:w.cooldown*(heavy?1.2:1)};
    }
    if(weapon===22)p.axes--;
    if(thrown)p.javelin=0;
    if(weapon===29)p.boomerang=0;
    if(weapon===30)p.hook=0;
    if(empty(p,weapon))p.autoSwap=.38;
    if(weapon===22||thrown||weapon===29||weapon===30)style='throw';
    else if(!bash&&(weapon===SPEAR||weapon===26||weapon===21&&input?.aim))style='thrust';
    p.strikeStyle=style;
    p.cooldown=w.cooldown*(p.active&&p.ability==='haste'?.75:1);
    if(weapon===24||weapon===25){
      p.loads[weapon]={left:p.cooldown,time:p.cooldown};
      p.reload=0;
    }
    if(weapon!==13)p.noise=Math.max(p.noise,armorOf(this,p)===8?.475:.95);
    p.shots++;
    p.shield=0;
    const x=p.x,y=p.y+eye(p),z=p.z;
    const shot={type:'shot',by:p.id,weapon,x,y,z};
    this.events.push(shot);
    if(style==='throw'){shot.swing=0;shot.swingMs=500;}
    if (!w.speed) {
      if(style==='thrust'){
        shot.swing=0;
        shot.swingMs=weapon===SPEAR?Math.min(1100,Math.round(p.cooldown*960)):500;
      }else{
        // Sample the direction at the start of a real swing, never on a
        // cooldown tick. Neutral attacks cycle through all three animations.
        const side=input?.right||0;
        p.swing=heavy||bash||input?.aim||input?.jump?2:p.slide?1:side<-.45?0:side>.45?1:(p.swing+1)%3;
        shot.swing=p.swing;
        shot.swingMs=Math.round(Math.min(.52,p.cooldown*.96)*1000);
      }
      if(animate){
        p.contact={weapon,w,shot,thrust:style==='thrust',left:shot.swingMs*.00036};
        return;
      }
      return this.strike(p,w,shot,style==='thrust');
    }
    this.launch(p,w,shot,timed,input);
  }
  strike(p,w,shot,poke){
      const {weapon}=shot,heavy=p.strikeStyle==='heavy',bash=p.strikeStyle==='bash';
      const x=p.x,y=p.y+eye(p),z=p.z;
      if(poke)return thrust(this,p,{...shot,x,y,z},w);
      if(heavy&&weapon===23){
        w={...w,range:3};
        this.events.push({type:'impact',by:p.id,weapon,x,y:p.y+.04,z,material:'slam'});
      }
      let closest=w.range, target=null,contact=null;
      for (const q of this.actors()) {
        if (!q.hp || !this.isEnemy(p,q) || q.shield) continue;
        const d=dist(p,q);
        if(q.kind==='crawler'&&!q.hidden&&d<=closest+CRAWLER_REACH){
          // A hand may clear a corner or enter the arc before the chest.
          crawlerParts(q,this.time,(u,v,depth,r,zone)=>{
            if(zone!=='arm')return;
            const distance=Math.hypot(x-u,z-depth);
            if(distance>=closest||Math.hypot(distance,p.y-q.y)>w.range||
                Math.abs(angle(Math.atan2(x-u,z-depth)-p.yaw))>.79)return;
            if(!clearLine(this,x,y,z,u-x,v-y,depth-z))return;
            closest=distance;target=q;contact={x:u,y:v,z:depth};
          });
        }
        if (d>closest || Math.abs(angle(Math.atan2(x-q.x,z-q.z)-p.yaw))>.79) continue;
        if (Math.hypot(d,p.y-q.y)>w.range||!this.visible(p,q)) continue;
        const origin=p.y+bodyHeight(p)*.5;
        if(!clearLine(this,x,origin,z,q.x-x,q.y+bodyHeight(q)*.5-origin,q.z-z))continue;
        closest=d; target=q; contact=null;
      }
      if(!target)strikeGate(this,p,w,shot);
      if(!bash&&(weapon===21||heavy&&(weapon===28||weapon===23))){
        // Sweep only exposed foes. Hammer shock and flail spin can reach
        // behind the wielder. A halberd cleaves the front arc only.
        let left=weapon===21?2:6;
        for(const q of this.actors()){
          if(q===target||!q.hp||q.shield||q.hidden||!this.isEnemy(p,q))continue;
          if(Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)>w.range||!this.visible(p,q))continue;
          if(weapon===21&&Math.abs(angle(Math.atan2(x-q.x,z-q.z)-p.yaw))>1.32)continue;
          this.hit(p,q,weapon,false,q.x,q.y+.9,q.z,w.damage*.54,true);
          if(weapon===23&&q.hp)q.stun=Math.max(q.stun||0,.28);
          if(!(--left)||p.weapon!==weapon||this.over||p.stun)return;
        }
      }
      if (target) {
        const hp=target.hp;
        const point=contact||swingContact(p,target);
        const back=weapon===19&&Math.cos(target.yaw-Math.atan2(target.x-x,target.z-z))<-.45;
        this.hit(p,target,weapon,false,point.x,point.y,point.z,w.damage*(back?1.55:weapon===21&&closest<1.4?.64:1));
        if(target.hp<hp&&p.hp){
          if(weapon===23&&heavy&&target.hp)target.stun=Math.max(target.stun||0,.28);
          if(weapon===11){replenish(p,18);p.slideCooldown=0;}
          if(weapon===14)heal(p,Math.min(9,hp-target.hp));
        }
        // A blocked strike cannot trigger the shockwave. A promotion in
        // Gun Game retires the previous item's effects immediately.
        if(weapon===8 && target.hp<hp && p.weapon===weapon && !this.over) {
          let second=null,nearest=1.85;
          for(const q of this.actors()) {
            if(q===target||!q.hp||q.shield||q.hidden||!this.isEnemy(p,q))continue;
            const d=Math.hypot(target.x-q.x,target.y-q.y,target.z-q.z);
            if(d>=nearest||!this.visible(target,q)||!this.visible(p,q))continue;
            nearest=d;second=q;
          }
          if(second)this.hit(p,second,weapon,false,second.x,second.y+.88,second.z,w.damage*.5,true);
        }
      }
  }
  launch(p,w,shot,timed,input){
    // Fire along the camera direction on every input device. Keep shot
    // values fixed even if the owner switches slots before impact.
    const weapon=shot.weapon;
    const offset=weapon>=22?handOrigin(this,p,shot,weapon):null;
    const {x,y,z}=shot;
    const fatigue=weapon===24?Math.min(.024,Math.max(0,p.charge-1.45)*.013):0;
    const yaw=p.yaw+fatigue*Math.sin(8*this.time),pitch=p.pitch+fatigue*Math.cos(6*this.time);
    const planar=w.speed*Math.cos(pitch);
    const count=weapon===10?2:weapon===15&&timed?3:1;
    p.shots+=count-1;
    for(let i=0;i<count;i++){
      const heading=yaw+(count===2?(i?1:-1)*(timed?.007:.026):count===3?(i-1)*.068:0);
      const damage=w.damage*(timed?(weapon===7?1.4:weapon===24?95/85:1.15):1)*(count===3&&i!==1?.35:1);
      p.lastCast=++this.serial;
      this.projectiles.push({lead:flightLead(this,p,input),id:p.lastCast,owner:p.id,weapon,x,y,z,damage,
        refund:timed&&weapon===6?p.cooldown*.5:0,quietBonus:timed&&weapon===13,stagger:timed&&weapon===1,
        originX:x,originZ:z,offset,align:offset?3/w.speed:0,
        vx:-Math.sin(heading)*planar,vy:Math.sin(pitch)*w.speed,vz:-Math.cos(heading)*planar,left:w.range/w.speed});
    }
  }
  advance(s,dt) {
    const {x,y,z,weapon,owner}=s, by=this.players[owner];
    // Retire any remaining projectiles on promotion so each stage needs its
    // own elimination and the leaderboard stays in step with the loadout.
    if (this.mode==='gun' && weapon!==by.weapon) return false;
    if((weapon===29||weapon===30)&&s.returning){
      const rx=by.x-x,ry=by.y+eye(by)-y,rz=by.z-z,d=Math.hypot(rx,ry,rz);
      if(!by.hp||d<=Math.max(.47,42*dt)){
        if(weapon===30)by.hook=1;
        else if(by.hp&&clearLine(this,x,y,z,rx,ry,rz))collect(this,by,s);
        else rebound(this,s,null,null,true);
        return false;
      }
      s.vx=rx*42/d;s.vy=ry*42/d;s.vz=rz*42/d;
      if(weapon===30){
        // The retracting chain is cosmetic and can never score a second hit.
        s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;s.left-=dt;
        if(s.left<=0)by.hook=1;
        return s.left>0;
      }
    }
    // A range modifier can place the end of travel between ticks.
    dt=Math.min(dt,s.left);
    const gravity=weapon===29?0:weapon===25?3:DROP;
    let dx=s.vx*dt,dy=s.vy*dt-gravity*dt*dt/2,dz=s.vz*dt;
    if(s.align>0&&!s.returning){
      const f=Math.min(1,dt/s.align),off=s.offset;
      dx-=off.x*f;dy-=off.y*f;dz-=off.z*f;
      off.x*=1-f;off.y*=1-f;off.z*=1-f;
      s.align-=dt;
    }
    let t=y+dy<=SHOT ? (SHOT-y)/dy : Infinity;
    if (Math.abs(x+dx)>=this.edge) t=Math.min(t,(Math.sign(dx)*this.edge-x)/dx);
    if (Math.abs(z+dz)>=this.edge) t=Math.min(t,(Math.sign(dz)*this.edge-z)/dz);
    // A normal 60 Hz step and its radius fit inside one padded grid query.
    // Retain the complete sweep on unusually large steps.
    const blocks=Math.max(Math.abs(dx),Math.abs(dz))<=2.8
      ? nearBlocks(this,x+dx*.5,z+dz*.5) : this.blocks;
    let wall=null;
    for (const b of blocks) {
      const entry=blockTime(b,x,y,z,dx,dy,dz,SHOT);
      if(entry<t) {t=entry;wall=b;}
    }
    let target=null,headshot=false;
    // Don't concatenate the horde once per projectile per tick.
    const seated=this.players.length;
    for(let i=0;!s.harmless&&i<seated+this.zombies.length;i++){
      const q=i<seated?this.players[i]:this.zombies[i-seated];
      if (!q.hp || !this.isEnemy(by,q)||s.skip===q.id) continue;
      if(q.kind==='crawler'){
        const bound=CRAWLER_REACH+SHOT;
        if(Math.abs(q.x-x)>Math.abs(dx)+bound||Math.abs(q.z-z)>Math.abs(dz)+bound||
            Math.abs(q.y-y)>Math.abs(dy)+bound)continue;
        // Low detail begins at nine metres. Only include the baked hand
        // position on casts long enough for that silhouette to be visible.
        const distant=(s.originX-q.x)**2+(s.originZ-q.z)**2>=81;
        const hit=crawlerHit(q,this.time,x,y,z,dx,dy,dz,SHOT,distant);
        if(hit.t<t){t=hit.t;target=q;headshot=hit.headshot&&!s.bounced;}
        continue;
      }
      const scale=q.scale||1,r=BODY*scale+SHOT;
      if (Math.abs(q.x-x)>Math.abs(dx)+r || Math.abs(q.z-z)>Math.abs(dz)+r) continue;
      const height=q.isZombie?1.9*scale:(q.crouch||q.slide?bodyHeight(q):1.9);
      const body=bodyTime(x-q.x,y-q.y,z-q.z,dx,dy,dz,r,0,height*.79);
      const head=bodyTime(x-q.x,y-q.y,z-q.z,dx,dy,dz,.24*scale+SHOT,height*.79,height);
      if (Math.min(body,head)<t) {
        t=Math.min(body,head);
        target=q; headshot=head<body && !s.bounced;
      }
    }
    const fraction=Math.min(t,1);
    s.x+=dx*fraction; s.y+=dy*fraction; s.z+=dz*fraction;
    if(weapon===6 && !s.bounced && !target && wall?.kind!=='crystal' && t<=1 && bankDisc(s,wall,this.edge)) {
      // Integrate gravity to contact, then sweep the unspent part of this
      // tick. The flag bounds recursion to one return trip with no new range.
      const elapsed=dt*t;
      s.y=y+s.vy*elapsed-DROP*elapsed*elapsed/2;
      s.vy-=DROP*elapsed;
      s.left-=elapsed;
      this.events.push({type:'impact',by:owner,weapon,x:s.x,y:s.y,z:s.z});
      return s.left>0 && (elapsed===dt || this.advance(s,dt-elapsed));
    }
    s.vy-=gravity*dt;
    s.left-=dt;
    if (t<=1) {
      const blocked=target?.guard>0&&(target.weapon===27||weapon===30||dist(by,target)<=3.4)&&
        Math.abs(angle(Math.atan2(target.x-by.x,target.z-by.z)-target.yaw))<1.45;
      if(weapon!==30&&(weapon!==29||s.returning&&!target))rebound(this,s,target,wall,false,blocked);
      if (target && !target.shield) {
        const hp=target.hp;
        const boost=weapon===16?1+Math.min(24,Math.hypot(s.x-s.originX,s.z-s.originZ))/60:1;
        if(s.venom)target.chill=1.8;
        this.hit(by,target,weapon,headshot,s.x,s.y,s.z,s.damage*boost,false,s);
        if(target.hp<hp){
          if(weapon===30&&target.hp&&!target.boss&&by.hp&&this.visible(by,target)){
            shove(by,target,-Math.max(0,Math.min(4.2,dist(by,target)-1)));
          }
          if(target.hp&&s.stagger)target.stun=Math.max(target.stun,.1);
          if(target.hp&&weapon===3&&target.isZombie)chill(this,target,.2);
          if(weapon===9)chill(this,target,1.1);
          if(s.quietBonus&&by.hp&&by.lastCast===s.id)replenish(by,20);
          if(s.refund&&by.lastCast===s.id&&by.weapon===weapon)by.cooldown=Math.max(0,by.cooldown-s.refund);
        }
      }
      else if(target||!batter(this,by,wall,s.damage,s.x,s.y,s.z,weapon))
        this.events.push({type:'impact',by:owner,weapon,x:s.x,y:s.y,z:s.z,material:target?'shield':surface(this,wall,s.y)});
      if(weapon===29&&s.returning&&target){s.skip=target.id;s.harmless=true;}
      else if(weapon!==30&&(weapon!==29||s.returning))return false;
    }
    if(weapon===30&&(t<=1||s.left<=0)){
      s.returning=true;s.left=1.25;
      return true;
    }
    if(weapon===29&&!s.returning){
      // Pass through the first victim and allow a second contact only
      // on the return trip. Never pierce cover.
      if(target)s.skip=target.id;
      if((!target&&t<=1)||s.left<=0){
        s.returning=true;s.left=1.25;s.skip=null;
        if(t<=1){s.x=x;s.y=y;s.z=z;}
      }
    }
    if(s.left<=0&&recoverable(weapon))rebound(this,s,null,null,true);
    return s.left>0;
  }
  hit(p,q,weapon,headshot,x,y,z,baseDamage=WEAPONS[weapon].damage,secondary=false,flight=null) {
    const lava=this.mode==='lava';
    if(!q.hp||this.over)return;
    if(lava&&(this.time*150<this.duration*20||q.shield||!this.isEnemy(p,q)||!lavaGear[weapon]))return;
    const burning=secondary&&weapon===EMBER;
    const melee=weaponSlot(weapon)===2&&!(weapon===26&&(!p.javelin||dist(p,q)>3.4));
    const heavy=melee&&p.strikeStyle==='heavy';
    if(!burning&&q.guard>0&&(lava||melee||q.weapon===27||weapon===30||dist(p,q)<=3.4)
        &&Math.abs(angle(Math.atan2(q.x-p.x,q.z-p.z)-q.yaw))<1.45){
      const parry=q.guardAt==null||this.time-q.guardAt<=(armorOf(this,q)===1?.205:.135);
      const drain=(heavy?42:16)*(weapon===20?2.5:weapon===23?1.4:1)*(q.weapon===27?.54:q.weapon===19?1.7:1);
      const broken=!parry&&q.stamina<drain;
      this.events.push({type:'impact',by:p.id,target:q.id,weapon,x,y,z,parry,broken,material:q.weapon===27?'shield':'metal'});
      if(parry){
        if(melee||dist(p,q)<=3.4){
          p.stun=.45;p.cooldown=Math.max(.45,p.cooldown||0);
        }
        q.guard=0;q.guardWait=.38;q.parried=this.time;
        if([0,3].includes(armorOf(this,q)))replenish(q,8);
        return;
      }
      q.stamina=Math.max(0,q.stamina-drain);q.rest=.85;
      if(broken){
        q.guard=0;q.guardWait=1;q.stun=.51;baseDamage*=.68;
      }else if(weapon===28)baseDamage*=.46;
      else return;
    }
    if(lava){
      // No health damage, even on a headshot, guard break or charged attack.
      // Use the direction at impact if a rock's owner has moved since release.
      const push=strikePush(this,p,q,heavy?3.2:lavaGear[weapon].push,flight,heavy);
      if(push){push.by=p.id;push.weapon=weapon;}
      p.hits++;
      this.events.push({type:'hit',by:p.id,target:q.id,weapon,x,y,z,headshot:false,damage:0,hp:q.hp});
      return;
    }
    let power=baseDamage*(headshot?1.5:1);
    const armor=armorOf(this,q);
    if(!this.horde?.magic&&weapon===17&&(p.hp<p.maxHp*.5||q.hp<q.maxHp*.5))power*=1.35;
    if(armor===6&&power>=55&&weapon!==23)power*=.88;
    if(armor===7&&melee&&weapon!==23)power*=.88;
    if(armor===11&&q.hp<q.maxHp*.5)power*=.85;
    if(q.active&&q.ability==='ward')power*=.6;
    if(this.mode==='zombies')power=zombieDamage(this,p,q,power,headshot,burning,weapon);
    if(!(power>0))return;
    const damage=Math.min(q.hp,Math.round(power));
    if(!p.isZombie&&!this.horde?.magic&&!secondary){
      p.hits++;
      if(p.active&&p.ability==='siphon')heal(p,Math.round(damage*.15));
      if(damage>0&&!q.shield&&this.isEnemy(p,q)){
        if(melee&&p.strikeStyle==='bash'&&damage<q.hp){strikePush(this,p,q,1.48);q.stun=.25;}
        else if(WEAPONS[weapon].push&&damage<q.hp){
          const force=heavy?(p.sprint?1.85:1.65):1;
          strikePush(this,p,q,WEAPONS[weapon].push*force,flight,heavy);
        }
        if(weapon===5||weapon===3){
          q.stamina=Math.max(0,q.stamina-(weapon===5?12:6));
          q.rest=Math.max(q.rest,.55);
        }
        if(weapon===EMBER){
          // Refresh the duration without delaying the next tick on rapid hits.
          if(!q.burn)q.nextBurn=BURN_INTERVAL;
          q.burn=BURN_TIME;
          q.burnBy=p.id;
        }
      }
    }
    if(damage&&!burning&&(q.charge>0||q.cast)){cancel(q);q.chargeLock=true;}
    q.hp-=damage;
    q.lastHit=this.time;
    q.attacker=p.id;
    q.regen=0;
    const event={by:p.id,target:q.id,weapon,x,y,z,headshot};
    // A burn updates health and can earn a kill, without replaying impact FX.
    if(!burning)this.events.push({...event,type:'hit',damage,hp:q.hp});
    if (q.hp) return;
    if(!q.isZombie)cancel(q);
    q.chill=q.burn=0;
    q.respawn=this.mode==='siege'&&defender(this,q)?6:2.8;
    q.deaths++;
    q.streak=0;
    q.vx=q.vz=q.speed=0;
    if(p.weaponKills)p.weaponKills[weapon]++;
    p.kills=(p.kills||0)+1;
    if (p.hp) p.streak++;
    p.bestStreak=Math.max(p.streak,p.bestStreak);
    this.events.push({...event,type:'kill',streak:p.streak});
    if(this.mode==='zombies')return zombieKill(this,p,q);
    if(this.mode==='infected'&&p.team){
      q.team=1;
      if(q.strain==null)pickStrain(this,q);
    }
    if(this.mode==='last')q.respawn=0;
    if(this.mode==='relic')this.state.carriers=this.state.carriers.map(id=>id===q.id?-1:id);
    if (this.mode==='team') {
      if (++this.scores[p.team]>=this.limit) this.finish(p.team);
    } else if (!this.teamMode) {
      if (this.mode==='gun') {
        if (weapon===WEAPONS.length-1) this.finish(p.id);
        else {
          cancel(p);
          p.weapon++;
          p.reload=1;
          this.drops=this.drops.filter(b=>b.owner!==p.id);
        }
      } else if (p.kills>=this.limit) this.finish(p.id);
    }
  }

  scoreHill(dt) {
    const holding=[false,false];
    for (const p of this.players)
      if (p.hp && Math.abs(p.y-(this.map.zone.y||0))<.65 && dist(p,this.map.zone)<=ZONE) {
        holding[p.team]=true;p.objectiveTime+=dt;
        if(this.zoneTeam!==p.team&&!this.zoneContested)p.captures++;
      }
    this.zoneContested=holding[0] && holding[1];
    this.zoneTeam=holding[0]===holding[1] ? -1 : Number(holding[1]);
    const team=this.zoneTeam;
    if (team<0) return;
    this.zoneProgress[team]+=dt;
    if (this.zoneProgress[team]>=1-1e-9) {
      this.zoneProgress[team]-=1;
      if (++this.scores[team]>=this.limit) this.finish(team);
    }
  }
  endOnTime() {
    if(this.crystals)return winCrystalRound(this,1-attackerTeam(this));
    if(this.mode==='infected')return this.finish(0);
    if(this.mode==='siege')return this.finish(1);
    if(this.mode==='race'){
      const best=Math.max(...this.players.map(p=>p.captures));
      const winners=this.players.filter(p=>p.captures===best);
      return this.finish(winners.length===1?winners[0].id:-1);
    }
    const kills=[0,0],deaths=[0,0];
    for (const p of this.players) {
      kills[p.team]+=p.kills;
      deaths[p.team]+=p.deaths;
    }
    if (this.teamMode) {
      const margin=this.scores[0]-this.scores[1] || kills[0]-kills[1] || deaths[1]-deaths[0];
      this.finish(!margin ? -1 : Number(margin<0));
    } else {
      const order=(a,b)=>(this.mode==='gun' ? b.weapon-a.weapon : 0) || b.kills-a.kills || a.deaths-b.deaths;
      const leaders=[...this.players].sort(order);
      this.finish(order(leaders[0],leaders[1]) ? leaders[0].id : -1);
    }
  }
  finish(winner) {
    this.over=true;
    this.winner=winner;
  }

  step(dt,inputs={}) {
    if (this.over || !Number.isFinite(dt) || dt<=0) return;
    const opening=this.time===0;
    // Network timestamps and hit effects use a continuous match clock.
    // Only the objective clock restarts when the sides swap.
    if(this.crystals){
      if(this.state.intermission){
        this.time+=Math.min(dt,this.state.intermission);
        this.state.intermission=Math.max(0,this.state.intermission-dt);
        if(this.state.intermission<1e-8){
          this.state.intermission=0;
          this.state.round++;
          resetCrystals(this);
          // Clear every old position before selecting the first new spawn.
          for(const p of this.players)p.hp=0;
          for(const p of this.players){
            p.streak=p.abilityTime=0;
            p.guardHeld=p.abilityHeld=false;
            this.spawn(p);
          }
        }
        return;
      }
      dt=Math.min(dt,this.remaining);
      this.remaining-=dt;
      if(this.remaining<1e-8)this.remaining=0;
    }
    this.time+=dt;
    settle(this,dt);
    if(!this.crystals)this.remaining=Math.max(0,this.duration-this.time);
    if(this.state.intermission>0){
      this.state.intermission=Math.max(0,this.state.intermission-dt);
      if(!this.state.intermission){
        this.state.round++;
        for(const p of this.players)this.spawn(p);
      }
      if(!this.remaining)this.endOnTime();
      return;
    }
    for (const p of this.players) {
      // Only validated codes cross the network. Stats always come from the
      // host's table. A change after round start waits for the next spawn.
      const request=inputs[p.id];
      // Echo only an actual recent snapshot ID for the guest's input timer.
      if(request?.ack&&this.sentFrames?.[request.ack%16]?.seq===request.ack)p.ack=request.ack;
      if(request?.build&&this.mode!=='gun'&&this.mode!=='lava'){
        p.nextBuild=cleanBuild(request.build);
        if(this.map.keep)p.nextBuild.armor=p.armor;
        if(opening&&p.perk!==p.nextBuild.perk)this.equip(p);
        if(opening)Object.assign(p,p.nextBuild);
      }
      if (!this.map.keep && this.mode!=='gun' && this.mode!=='lava' && validKit(request?.kit) && p.nextKit!==request.kit) {
        p.nextKit=request.kit;
        if (opening) this.equip(p);
      }
      if (!p.hp) {
        if(this.mode==='last'||this.mode==='lava')continue;
        if(this.mode==='infected'&&p.team){
          if(request?.use&&!p.pickHeld)pickStrain(this,p);
          p.pickHeld=!!request?.use;
        }
        if(this.mode==='zombies'){
          if(p.downed){
            const input=request||{};
            this.walk(p,input,dt);zombieAction(this,p,input,dt);
          }
          continue;
        }
        p.respawn=Math.max(0,p.respawn-dt);
        if (p.respawn<=1e-8) this.spawn(p);
        continue;
      }
      p.shield=Math.max(0,p.shield-dt);
      p.cooldown=Math.max(0,p.cooldown-dt);
      if (this.time-p.lastHit>p.passives.regenDelay && p.hp<p.maxHp && !(this.mode==='lava'&&p.heat)) {
        p.regen+=(p.passives.regenRate+(armorOf(this,p)===2?4:0))*dt;
        p.hp=Math.min(p.maxHp,p.hp+Math.floor(p.regen));
        p.regen%=1;
      }
      const input=request ?? (p.id ? this.mode==='lava'?ascend(this,p,dt,SKILL[p.difficulty]||this.skill):this.bot(p,dt) : {});
      if(!request&&p.id&&this.mode==='infected'&&p.team&&!p.abilityTime)input.ability=!!p.brain.seen||p.strain===5;
      this.action(p,input,dt);
      if (this.over || this.state.intermission) return;
    }
    for(let i=0;i<this.players.length+this.zombies.length;i++){
      const q=i<this.players.length?this.players[i]:this.zombies[i-this.players.length];
      if(!q.push&&!q.burn)continue;
      stepImpact(this,q,dt);
      if(this.over)return;
    }
    // Keep fighters from stacking inside one another at the objective.
    for (const p of this.players) if (p.hp&&!p.climb&&this.mode!=='race') {
      for (let i=0;i<p.id;i++) {
        const q=this.players[i];
        if (!q.hp || q.climb || Math.abs(p.y-q.y)>1.25 || Math.abs(p.x-q.x)>.76 || Math.abs(p.z-q.z)>.76) continue;
        const d=dist(p,q);
        if (d>=BODY*2) continue;
        const push=(BODY*2-d)*.5;
        const dx=d ? (p.x-q.x)*push/d : push;
        const dz=d ? (p.z-q.z)*push/d : 0;
        this.move(p,dx,dz);
        this.move(q,-dx,-dz);
      }
    }
    for (let i=this.projectiles.length-1;i>=0;i--) {
      const shot=this.projectiles[i];
      let alive=true;
      while(shot.lead>0&&alive&&!this.over){
        const slice=Math.min(dt,shot.lead);
        shot.lead-=slice;
        alive=this.advance(shot,slice);
      }
      if (!alive||!this.over&&!this.advance(shot,dt)) this.projectiles.splice(i,1);
      if (this.over || this.state.intermission) return;
    }
    if(this.mode==='zombies')return stepZombies(this,dt,inputs);
    if(this.mode==='lava')return flood(this,dt);
    tickObjectives(this,dt);
    if(this.mode==='infected')outbreak(this);
    if (!this.over && this.remaining<=1e-8) this.endOnTime();
  }
}

Object.assign(Match.prototype,{move,walk,bot,goal});

// Arena simulation. Coordinates are metres, time is seconds, yaw is a Y-axis
// rotation with zero looking north (-Z). The view reads state after each step.
import {WEAPONS, SPEAR, weaponSlot, validKit, slotWeapon, startSlot, weaponStats, traits} from './loadouts.js';
export {WEAPONS};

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
import {rebound,settle,RADIUS} from './rebound.js';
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

function shove(p,q,metres) {
  const dx=q.x-p.x, dz=q.z-p.z, d=Math.hypot(dx,dz);
  if(q.entry||q.climb?.track)return;
  if(q.climb){
    // Only release a grip when pushed away from the landing. The wall
    // absorbs an inward hit, and an outward hit falls under normal gravity.
    if(dx*(q.climb.x-q.x)+dz*(q.climb.z-q.z)>=0)return;
    q.climb=null;
    q.climbProgress=0;
  }
  q.push={x:metres*(d?dx/d:-Math.sin(p.yaw)),z:metres*(d?dz/d:-Math.cos(p.yaw)),left:1,dx:0,dz:0};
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
    this.teamMode=['team','hill','dom','relic','last','siege','infected','zombies'].includes(mode);
    this.state=objectives(map,count);
    this.restriction=!map.keep&&[0,1,2].includes(options.restriction)?options.restriction:-1;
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
    this.serial=0;
    this.edge=map.size/2;
    this.blocks=map.blocks.map(b=>({...b,x0:b.x-b.w/2,x1:b.x+b.w/2,z0:b.z-b.d/2,z1:b.z+b.d/2,
      base:b.base||0,disabled:b.station!=null ? mode!=='zombies'||map.stations[b.station].type==='barricade' : !!b.disabled}));
    initFort(this);
    this.routes=map.keep?new KeepRoutes(this):new Routes(this.blocks,map);
    const names=NAMES.filter(n=>n!==name);
    for (let id=0;id<count;id++) {
      const selected=mode!=='gun' && validKit(kits?.[id]);
      const kit=selected ? kits[id] : id>=this.humans && mode!=='gun' && mode!=='race' ? botKit(id-this.humans) : 0;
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
    if(this.mode==='gun'){p.perk='';p.ability='';}
    // A traversal talent replaces the base passive, so choosing one never stacks bonuses.
    p.passives=traits(p.perk?0:p.kit);
    if(this.map.keep)return;
    if(this.restriction>=0)slot=this.restriction;
    if(this.mode==='infected'&&p.team)slot=2;
    if (this.mode!=='gun') p.weapon=slotWeapon(p.kit,slot);
  }
  stats(p) {
    if(this.map.keep&&!p.isZombie)return armory.get(p.weapon);
    return this.mode==='gun' ? WEAPONS[p.weapon] : weaponStats(p.kit,p.weapon);
  }
  spawn(p,slot) {
    this.equip(p,slot);
    const maxHp=this.map.keep?suitHP(suitFor(p.armor),p.blessings):BASE_HP;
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
      vx:0,vy:0,vz:0,speed:0,hp:maxHp,maxHp,cooldown:0,shield:1.5,respawn:0,swing:-1,
      active:0,guard:0,guardWait:0,charge:0,perfect:0,stun:0,chill:0,burn:0,push:null,lastCast:0,swap:0,aim:false,sprint:false,heldJump:false,regen:0,lastHit:-100,attacker:-1,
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
    const armor=armorOf(this,p), guardCost=armor===5?6:12;
    if(input.guard&&!p.guardHeld&&!p.guardWait&&p.stamina>=guardCost&&!p.stun&&!p.climb){
      p.guard=armor===1?.31:.24;p.guardWait=.8;p.stamina-=guardCost;p.rest=.8;
    }
    p.guardHeld=!!input.guard;
    if(input.ability&&!p.abilityHeld&&p.ability&&!p.abilityTime&&!p.stun)activate(this,p);
    p.abilityHeld=!!input.ability;
    p.moveScale=(p.active&&p.ability==='wind'?1.22:1)*(this.mode==='infected'&&p.team?1.2:1)*(p.chill?.68:1);
    const slot=this.mode==='infected'&&p.team?2:this.restriction>=0?this.restriction:input.weapon;
    if(this.mode!=='gun'&&Number.isInteger(slot)&&slot>=0&&slot<=2){
      let next=slotWeapon(p.kit,slot);
      if(this.map.keep){
        // A held slot on the wire must not undo an automatic rack equip.
        if(input.cycle&&!p.cycling){
          const ids=[...armory.keys()].filter(id=>owns(this,p,id));
          next=ids[(ids.indexOf(p.weapon)+1)%ids.length];
        }else if((!input.select&&slot===p.lastSlot)||!owns(this,p,next))next=p.weapon;
        p.lastSlot=slot;
        p.cycling=!!input.cycle;
      }
      if(next!==p.weapon){
        // Quick swaps shorten recovery, never shorten the attack's own cooldown.
        if(p.cooldown>0)p.swap=p.perk==='swift'?0:.13;
        if(this.map.keep)equipRack(p,next);
        else {p.weapon=next;p.charge=0;}
      }
    }
    this.walk(p,input,dt);
    if(this.mode==='zombies')zombieAction(this,p,input,dt);
    if(this.gates)defend(this,p,input,dt);
    if(this.mode==='race'||p.climb||p.guard||p.guardWait>.42||p.stun||p.swap||!p.hp){p.charge=0;return;}
    const ranged=this.stats(p).speed>0;
    const release=p.charge>0&&!input.aim;
    // Focus and hold attack to time a release. Ordinary hip fire remains immediate.
    if(input.aim&&input.fire&&ranged&&!p.cooldown&&input.charge){
      p.charge+=dt;
      if(p.charge<1.15)return;
    }
    if((input.fire||release||p.charge>0)&&!p.cooldown){
      const [early,late]=perfectWindow(p);
      const timed=ranged&&p.charge>=early&&p.charge<=late;
      if(timed)p.perfect=.65;
      this.fire(p,timed,input);p.charge=0;
    }
  }
  fire(p,timed=false,input) {
    const weapon=p.weapon, w=this.stats(p);
    p.cooldown=w.cooldown*(p.active&&p.ability==='haste'?.75:1);
    if(weapon!==13)p.noise=Math.max(p.noise,armorOf(this,p)===8?.475:.95);
    p.shots++;
    p.shield=0;
    const x=p.x,y=p.y+eye(p),z=p.z;
    const shot={type:'shot',by:p.id,weapon,x,y,z};
    this.events.push(shot);
    if (!w.speed) {
      if(weapon===SPEAR) {
        shot.swing=0;
        shot.swingMs=Math.round(p.cooldown*960);
        return thrust(this,p,shot,w);
      }
      // Sample the direction at the start of a real swing, never on a
      // cooldown tick. Neutral attacks cycle through all three animations.
      const side=input?.right||0;
      p.swing=input?.aim?2:side<-.45?0:side>.45?1:(p.swing+1)%3;
      shot.swing=p.swing;
      shot.swingMs=Math.round(Math.min(.52,p.cooldown*.96)*1000);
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
      if (target) {
        const hp=target.hp;
        const point=contact||swingContact(p,target);
        this.hit(p,target,weapon,false,point.x,point.y,point.z,w.damage);
        if(target.hp<hp&&p.hp){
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
      return;
    }
    // Fire along the camera direction on every input device. Keep shot
    // values fixed even if the owner switches slots before impact.
    const {yaw,pitch}=p;
    const planar=w.speed*Math.cos(pitch);
    const count=weapon===10?2:weapon===15&&timed?3:1;
    p.shots+=count-1;
    for(let i=0;i<count;i++){
      const heading=yaw+(count===2?(i?1:-1)*(timed?.007:.026):count===3?(i-1)*.068:0);
      const damage=w.damage*(timed?(weapon===7?1.4:1.15):1)*(count===3&&i!==1?.35:1);
      p.lastCast=++this.serial;
      this.projectiles.push({id:p.lastCast,owner:p.id,weapon,x,y,z,damage,
        refund:timed&&weapon===6?p.cooldown*.5:0,quietBonus:timed&&weapon===13,stagger:timed&&weapon===1,
        originX:x,originZ:z,
        vx:-Math.sin(heading)*planar,vy:Math.sin(pitch)*w.speed,vz:-Math.cos(heading)*planar,left:w.range/w.speed});
    }
  }
  advance(s,dt) {
    const {x,y,z,weapon,owner}=s, by=this.players[owner];
    // Retire any remaining projectiles on promotion so each stage needs its
    // own elimination and the leaderboard stays in step with the loadout.
    if (this.mode==='gun' && weapon!==by.weapon) return false;
    // A range modifier can place the end of travel between ticks.
    dt=Math.min(dt,s.left);
    const dx=s.vx*dt,dy=s.vy*dt-DROP*dt*dt/2,dz=s.vz*dt;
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
    for (const q of this.actors()) {
      if (!q.hp || !this.isEnemy(by,q)) continue;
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
    s.vy-=DROP*dt;
    s.left-=dt;
    if (t<=1) {
      rebound(this,s,target,wall);
      if (target && !target.shield) {
        const hp=target.hp;
        const boost=weapon===16?1+Math.min(24,Math.hypot(s.x-s.originX,s.z-s.originZ))/60:1;
        this.hit(by,target,weapon,headshot,s.x,s.y,s.z,s.damage*boost);
        if(target.hp<hp){
          if(target.hp&&s.stagger)target.stun=Math.max(target.stun,.1);
          if(target.hp&&weapon===3&&target.isZombie)chill(this,target,.2);
          if(weapon===9)chill(this,target,1.1);
          if(s.quietBonus&&by.hp&&by.lastCast===s.id)replenish(by,20);
          if(s.refund&&by.lastCast===s.id&&by.weapon===weapon)by.cooldown=Math.max(0,by.cooldown-s.refund);
        }
      }
      else if(target||!batter(this,by,wall,s.damage,s.x,s.y,s.z,weapon))
        this.events.push({type:'impact',by:owner,weapon,x:s.x,y:s.y,z:s.z});
      return false;
    }
    return s.left>0;
  }
  hit(p,q,weapon,headshot,x,y,z,baseDamage=WEAPONS[weapon].damage,secondary=false) {
    if(!q.hp||this.over)return;
    const burning=secondary&&weapon===EMBER;
    if(!burning&&q.guard>0&&(weapon===SPEAR||dist(p,q)<=3.4)&&Math.abs(angle(Math.atan2(q.x-p.x,q.z-p.z)-q.yaw))<1.45){
      this.events.push({type:'impact',by:p.id,target:q.id,weapon,x,y,z});
      p.stun=.45;p.cooldown=Math.max(.45,p.cooldown||0);
      q.guard=0;q.guardWait=.38;q.parried=this.time;
      if([0,3].includes(armorOf(this,q)))replenish(q,8);
      return;
    }
    let power=baseDamage*(headshot?1.5:1);
    const armor=armorOf(this,q);
    if(!this.horde?.magic&&weapon===17&&(p.hp<p.maxHp*.5||q.hp<q.maxHp*.5))power*=1.35;
    if(armor===6&&power>=55)power*=.88;
    if(armor===7&&weaponSlot(weapon)===2)power*=.88;
    if(armor===11&&q.hp<q.maxHp*.5)power*=.85;
    if(q.active&&q.ability==='ward')power*=.6;
    if(this.mode==='zombies')power=zombieDamage(this,p,q,power,headshot,burning,weapon);
    if(!(power>0))return;
    const damage=Math.min(q.hp,Math.round(power));
    if(!p.isZombie&&!this.horde?.magic&&!secondary){
      p.hits++;
      if(p.active&&p.ability==='siphon')heal(p,Math.round(damage*.15));
      if(damage>0&&!q.shield&&this.isEnemy(p,q)){
        if(WEAPONS[weapon].push&&damage<q.hp)shove(p,q,WEAPONS[weapon].push);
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
    q.hp-=damage;
    q.lastHit=this.time;
    q.attacker=p.id;
    q.regen=0;
    const event={by:p.id,target:q.id,weapon,x,y,z,headshot};
    // A burn updates health and can earn a kill, without replaying impact FX.
    if(!burning)this.events.push({...event,type:'hit',damage,hp:q.hp});
    if (q.hp) return;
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
    if(this.mode==='infected'&&p.team)q.team=1;
    if(this.mode==='last')q.respawn=0;
    if(this.mode==='relic')this.state.carriers=this.state.carriers.map(id=>id===q.id?-1:id);
    if (this.mode==='team') {
      if (++this.scores[p.team]>=this.limit) this.finish(p.team);
    } else if (!this.teamMode) {
      if (this.mode==='gun') {
        if (weapon===WEAPONS.length-1) this.finish(p.id);
        else p.weapon++;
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
      if(request?.build&&this.mode!=='gun'){
        p.nextBuild=cleanBuild(request.build);
        if(this.map.keep)p.nextBuild.armor=p.armor;
        if(opening&&p.perk!==p.nextBuild.perk)this.equip(p);
        if(opening)Object.assign(p,p.nextBuild);
      }
      if (!this.map.keep && this.mode!=='gun' && validKit(request?.kit) && p.nextKit!==request.kit) {
        p.nextKit=request.kit;
        if (opening) this.equip(p);
      }
      if (!p.hp) {
        if(this.mode==='last')continue;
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
      if (this.time-p.lastHit>p.passives.regenDelay && p.hp<p.maxHp) {
        p.regen+=(p.passives.regenRate+(armorOf(this,p)===2?4:0))*dt;
        p.hp=Math.min(p.maxHp,p.hp+Math.floor(p.regen));
        p.regen%=1;
      }
      const input=request ?? (p.id ? this.bot(p,dt) : {});
      this.action(p,input,dt);
      if (this.over || this.state.intermission) return;
    }
    for(const q of this.actors())if(q.push||q.burn){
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
      if (!this.advance(this.projectiles[i],dt)) this.projectiles.splice(i,1);
      if (this.over || this.state.intermission) return;
    }
    if(this.mode==='zombies')return stepZombies(this,dt,inputs);
    tickObjectives(this,dt);
    if (!this.over && this.remaining<=1e-8) this.endOnTime();
  }
}

Object.assign(Match.prototype,{move,walk,bot,goal});

// Arena simulation. Coordinates are metres, time is seconds, yaw is a Y-axis
// rotation with zero looking north (-Z). The view reads state after each step.
export const WEAPONS = [
  {name:'Throwing Stone', damage:35, cooldown:.41, speed:31, range:36},
  {name:'Sling',          damage:56, cooldown:.77, speed:48, range:58},
  {name:'Club',           damage:68, cooldown:.49, speed:0,  range:2.6},
  {name:'Obsidian Shard', damage:29, cooldown:.30, speed:38, range:42},
  {name:'Heavy Sling',    damage:78, cooldown:.95, speed:43, range:54},
  {name:'War Club',       damage:100,cooldown:.83, speed:0,  range:2.85}
];
const SKILL = {
  easy:   {turn:3,   reaction:.78, error:.15,  lead:.34, delay:.85, pace:.73},
  normal: {turn:4.5, reaction:.48, error:.087, lead:.62, delay:.49, pace:.88},
  hard:   {turn:6.8, reaction:.23, error:.044, lead:.83, delay:.19, pace:1}
};
const NAMES = ['Nysa','Maron','Ione','Krios','Zeno','Thera','Attis','Kyra','Orion','Tyro','Aster','Melek'];
const EYE = 1.57, BODY = .38, SHOT = .064, DROP = 10, ZONE = 3.8;
const clamp = (a,lo,hi) => Math.min(hi,Math.max(lo,a));
const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const angle = a => Math.atan2(Math.sin(a),Math.cos(a));
const approach = (a,b,max) => a + clamp(b-a,-max,max);
const moveInput = v => Number.isFinite(v) ? clamp(v,-1,1) : 0;

// First fraction at which a segment enters a solid; Infinity for a miss.
// The same primitive tests cover, movement clearance and fast projectiles.
function blockTime(b,x,y,z,dx,dy,dz,r) {
  const minX=b.x0-r, maxX=b.x1+r, minZ=b.z0-r, maxZ=b.z1+r, top=b.h+r;
  if ((x<minX && x+dx<minX) || (x>maxX && x+dx>maxX) ||
      (z<minZ && z+dz<minZ) || (z>maxZ && z+dz>maxZ) ||
      (y>top && y+dy>top)) return Infinity;
  let enter=0, exit=1;
  if (dx) {
    const a=(minX-x)/dx, c=(maxX-x)/dx;
    enter=Math.max(enter,Math.min(a,c));
    exit=Math.min(exit,Math.max(a,c));
  }
  if (dz) {
    const a=(minZ-z)/dz, c=(maxZ-z)/dz;
    enter=Math.max(enter,Math.min(a,c));
    exit=Math.min(exit,Math.max(a,c));
  }
  if (dy<0) enter=Math.max(enter,(top-y)/dy);
  else if (dy>0) exit=Math.min(exit,(top-y)/dy);
  return enter<=exit ? enter : Infinity;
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

// Cache walking distances between obstacle corners. Bots only query the next
// visible waypoint at decision time, without rebuilding a grid every frame.
class Routes {
  constructor(blocks) {
    this.blocks=blocks;
    const corners=this.corners=[];
    for (const b of blocks) {
      for (const x of [b.x0-.64,b.x1+.64]) for (const z of [b.z0-.64,b.z1+.64]) {
        if (this.clear({x,z},{x,z})) corners.push({x,z});
      }
    }
    const n=corners.length;
    const costs=this.costs=Array.from({length:n},() => new Float32Array(n).fill(Infinity));
    for (let i=0;i<n;i++) {
      costs[i][i]=0;
      for (let j=0;j<i;j++) if (this.clear(corners[i],corners[j]))
        costs[i][j]=costs[j][i]=dist(corners[i],corners[j]);
    }
    for (let k=0;k<n;k++) for (let i=0;i<n;i++) {
      const via=costs[i][k];
      if (via===Infinity) continue;
      for (let j=0;j<n;j++) {
        const d=via+costs[k][j];
        if (d<costs[i][j]) costs[i][j]=d;
      }
    }
  }
  clear(a,b) {
    for (const wall of this.blocks)
      if (blockTime(wall,a.x,0,a.z,b.x-a.x,0,b.z-a.z,BODY-.001)!==Infinity) return false;
    return true;
  }
  next(start,goal) {
    if (this.clear(start,goal)) return goal;
    const {corners,costs}=this, ends=[];
    for (let j=0;j<corners.length;j++) if (this.clear(goal,corners[j]))
      ends.push({j,cost:dist(corners[j],goal)});
    let best=Infinity, next=goal;
    for (let i=0;i<corners.length;i++) {
      if (!this.clear(start,corners[i])) continue;
      const first=dist(start,corners[i]);
      for (const end of ends) {
        const total=first+costs[i][end.j]+end.cost;
        if (total<best) {best=total; next=corners[i];}
      }
    }
    return next;
  }
}

export class Match {
  constructor({map,mode='team',difficulty='normal',count=8,name='You',weapon=0,seed=Math.random()*4294967296}) {
    this.map=map;
    this.mode=mode;
    this.difficulty=difficulty;
    this.skill=SKILL[difficulty] || SKILL.normal;
    this.seed=seed>>>0;
    this.teamMode=mode==='team' || mode==='hill';
    this.limit={team:30,ffa:15,gun:6,hill:90}[mode];
    this.time=0;
    this.duration=this.remaining=300;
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
    this.serial=0;
    this.edge=map.size/2;
    this.blocks=map.blocks.map(({x,z,w,d,h})=>({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,h}));
    this.routes=new Routes(this.blocks);
    const names=NAMES.filter(n=>n!==name);
    for (let id=0;id<count;id++) {
      const p={
        id, name:id ? names.splice(Math.floor(this.random()*names.length),1)[0] : name,
        team:this.teamMode ? id%2 : Number(id!==0),
        role:this.teamMode ? Math.floor(id/2) : id,
        kills:0, deaths:0, streak:0, bestStreak:0,
        weapon:mode==='gun' ? 0 : id ? id%3 : clamp(weapon|0,0,2)
      };
      this.spawn(p);
      this.players.push(p);
    }
  }
  random() {
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
    return this.seed/4294967296;
  }
  isEnemy(a,b) {
    return a.id!==b.id && (!this.teamMode || a.team!==b.team);
  }
  visible(a,b) {
    for (const wall of this.blocks)
      if (blockTime(wall,a.x,a.y+EYE,a.z,b.x-a.x,b.y-a.y,b.z-a.z,0)!==Infinity) return false;
    return true;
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
      for(const wall of this.blocks)
        free=Math.min(free,15*blockTime(wall,at.x,0,at.z,15*dx,0,15*dz,.55));
      const score=free-Math.abs(i)*.28;
      if(score>best){best=score;facing=yaw;}
    }
    return facing;
  }
  spawn(p) {
    const {spawns}=this.map;
    let best=-Infinity, at=spawns[0];
    for (let i=0;i<spawns.length;i++) {
      if (this.teamMode && Number(i>=spawns.length/2)!==p.team) continue;
      const s=spawns[i];
      let closest=40,threat=32;
      for (const q of this.players) {
        if (!q.hp || q===p) continue;
        const d=dist(s,q);
        closest=Math.min(closest,d);
        if (this.isEnemy(p,q)) threat=Math.min(threat,d);
      }
      const weight=Math.min(closest,7)*2+threat+this.random()*4;
      if (weight>best) {best=weight;at=s;}
    }
    Object.assign(p,{
      x:at.x,y:0,z:at.z,yaw:this.entrance(at),pitch:0,
      vx:0,vy:0,vz:0,speed:0,hp:100,cooldown:0,shield:1.5,respawn:0,
      aim:false,sprint:false,heldJump:false,regen:0,lastHit:-100,attacker:-1,
      brain:{think:this.random()*.13, way:null, target:-1, seen:false,
        wait:0,errorX:0,errorY:0,strafe:p.role%2 ? -1 : 1, shift:0}
    });
    this.events.push({type:'spawn',by:p.id,target:p.id,x:p.x,y:0,z:p.z,weapon:p.weapon});
  }

  // Resolve X then Z so that players slide naturally along columns and walls.
  move(p,dx,dz) {
    const edge=this.edge-BODY;
    p.x=clamp(p.x+dx,-edge,edge);
    for (const b of this.blocks) {
      if (p.z<=b.z0-BODY || p.z>=b.z1+BODY || p.x<=b.x0-BODY || p.x>=b.x1+BODY) continue;
      p.x=dx>0 ? b.x0-BODY : b.x1+BODY;
    }
    p.z=clamp(p.z+dz,-edge,edge);
    for (const b of this.blocks) {
      if (p.z<=b.z0-BODY || p.z>=b.z1+BODY || p.x<=b.x0-BODY || p.x>=b.x1+BODY) continue;
      p.z=dz>0 ? b.z0-BODY : b.z1+BODY;
    }
  }
  walk(p,input,dt) {
    if (Number.isFinite(input.yaw)) p.yaw=input.yaw;
    if (Number.isFinite(input.pitch)) p.pitch=clamp(input.pitch,-1.43,1.43);
    const f=moveInput(input.forward), r=moveInput(input.right);
    p.aim=!!input.aim;
    p.sprint=!!input.sprint && !p.aim && !input.fire && f>.1;
    const pace=(p.aim ? 3.15 : p.sprint ? 7 : 5)/Math.max(1,Math.hypot(f,r));
    const c=Math.cos(p.yaw), s=Math.sin(p.yaw);
    const acceleration=dt*(p.y>0 ? 21 : 49);
    p.vx=approach(p.vx,(c*r-s*f)*pace,acceleration);
    p.vz=approach(p.vz,(-s*r-c*f)*pace,acceleration);
    if (input.jump && !p.heldJump && !p.y) p.vy=5.94;
    p.heldJump=!!input.jump;
    p.y+=p.vy*dt-10*dt*dt;
    p.vy-=20*dt;
    if (p.y<=0) p.y=p.vy=0;
    const {x,z}=p;
    this.move(p,p.vx*dt,p.vz*dt);
    p.vx=(p.x-x)/dt;
    p.vz=(p.z-z)/dt;
    p.speed=Math.hypot(p.vx,p.vz);
  }

  // Pick a reachable destination independently of aiming. A corner breaks
  // tracking, so circling an obstacle can evade an opponent's current shot.
  plan(p) {
    const brain=p.brain;
    let target=null,best=Infinity,visible=false;
    for (const q of this.players) {
      if (!q.hp || !this.isEnemy(p,q)) continue;
      const seen=this.visible(p,q);
      let score=dist(p,q)+(seen ? 0 : 65)+(q.shield>0 ? 7 : 0);
      if (q.id===brain.target) score-=3;
      if (q.id===p.attacker && this.time-p.lastHit<2) score-=5;
      if (this.mode==='hill' && dist(q,this.map.zone)<ZONE) score-=5;
      if (score<best) {target=q; best=score; visible=seen;}
    }
    brain.think=.14+this.random()*.09;
    if (!target) {brain.target=-1; brain.way=this.map.zone; brain.seen=false; return;}
    if (target.id!==brain.target || (!brain.seen && visible)) {
      brain.wait=this.skill.reaction*(.8+this.random()*.5);
      this.varyAim(p);
    }
    brain.target=target.id;
    brain.seen=visible;
    const distance=dist(p,target);
    if (this.mode!=='gun' && p.cooldown<=.18) {
      p.weapon=distance<2.7 || (p.role%4===2 && distance<8) ? 2 :
        distance>15 || p.role%3===1 ? 1 : 0;
    }
    const zone=this.map.zone;
    const claim=this.mode==='hill' && dist(p,zone)>2.65 && distance>3.6;
    const goal=claim ? zone : target;
    const next=this.routes.next(p,goal);
    brain.way={x:next.x,z:next.z};
    brain.route=goal!==next || claim;
    if (brain.shift<=0) {
      brain.strafe*=-1;
      brain.shift=.55+this.random()*1.1;
    }
  }
  varyAim(p) {
    p.brain.errorX=(this.random()*2-1)*this.skill.error;
    p.brain.errorY=(this.random()*2-1)*this.skill.error*.7;
  }
  bot(p,dt) {
    const brain=p.brain, skill=this.skill;
    brain.think-=dt;
    brain.wait-=dt;
    brain.shift-=dt;
    if (brain.think<=0) this.plan(p);
    if (!brain.way) return {};
    const target=this.players[brain.target];
    const seen=brain.seen && target?.hp>0;
    const dx=brain.way.x-p.x, dz=brain.way.z-p.z;
    let yaw=Math.atan2(-dx,-dz), pitch=0, fire=false;
    const walkLen=Math.max(.05,Math.hypot(dx,dz));
    let mx=dx/walkLen,mz=dz/walkLen, sprint=true;
    if (seen) {
      const w=WEAPONS[p.weapon], d=dist(p,target);
      const t=w.speed ? d/w.speed : 0;
      const lead=t*skill.lead;
      const tx=target.x+target.vx*lead-p.x, tz=target.z+target.vz*lead-p.z;
      yaw=Math.atan2(-tx,-tz)+brain.errorX;
      pitch=Math.atan2(target.y-p.y-.30+DROP*t*t*.5,Math.hypot(tx,tz))+brain.errorY;
      const close=w.speed===0;
      const linedUp=Math.abs(angle(yaw-p.yaw))<(close ? .56 : .105) &&
        Math.abs(pitch-p.pitch)<.16;
      fire=linedUp && !p.cooldown && brain.wait<=0 && !target.shield &&
        d<(close ? w.range-.05 : Math.min(34,w.range));
      if (fire) {
        brain.wait=w.cooldown+skill.delay*(.65+this.random());
        this.varyAim(p);
      }
      if (!brain.route && !close) {
        const ideal=this.mode==='hill' ? 5 : 7+p.role%4*2;
        const chase=clamp((d-ideal)*.28,-.83,1);
        const strafe=brain.strafe*(d>ideal+4 ? .31 : .75);
        mx=-Math.sin(yaw)*chase+Math.cos(yaw)*strafe;
        mz=-Math.cos(yaw)*chase-Math.sin(yaw)*strafe;
        sprint=false;
      }
    }
    const facing=p.yaw+clamp(angle(yaw-p.yaw),-skill.turn*dt,skill.turn*dt);
    const norm=skill.pace/Math.max(1,Math.hypot(mx,mz));
    return {
      yaw:facing,pitch:approach(p.pitch,pitch,skill.turn*dt),
      forward:(-Math.sin(facing)*mx-Math.cos(facing)*mz)*norm,
      right:(Math.cos(facing)*mx-Math.sin(facing)*mz)*norm,
      sprint,fire
    };
  }

  // On touch screens only, nudge a shot toward the closest visible target
  // already near the reticle. Never rotate the player's view.
  assist(p,w) {
    let yaw=p.yaw,pitch=p.pitch, best=Infinity;
    for (const q of this.players) {
      if (!q.hp || !this.isEnemy(p,q) || q.shield) continue;
      const d=dist(p,q);
      if (d>w.range) continue;
      const t=d/w.speed;
      const targetYaw=Math.atan2(p.x-q.x,p.z-q.z);
      const targetPitch=Math.atan2(q.y-p.y-.31+DROP*t*t*.5,d);
      const miss=Math.hypot(angle(targetYaw-p.yaw),targetPitch-p.pitch);
      if (miss>Math.min(.3,.11+.49/d) || miss>=best || !this.visible(p,q)) continue;
      best=miss;
      const lead=t*.82;
      const predicted=Math.atan2(p.x-q.x-q.vx*lead,p.z-q.z-q.vz*lead);
      yaw=p.yaw+clamp(angle(predicted-p.yaw),-.18,.18);
      // Keep a carefully placed high shot intact instead of snapping it down.
      const projected=p.y+EYE+Math.tan(p.pitch)*d-DROP*t*t*.5-q.y;
      pitch=projected>=1.52 && projected<1.9 ? p.pitch : targetPitch;
    }
    return {yaw,pitch};
  }
  fire(p,input) {
    const weapon=p.weapon, w=WEAPONS[weapon];
    p.cooldown=w.cooldown;
    p.shield=0;
    const x=p.x,y=p.y+EYE,z=p.z;
    this.events.push({type:'shot',by:p.id,weapon,x,y,z});
    if (!w.speed) {
      let closest=w.range, target=null;
      for (const q of this.players) {
        if (!q.hp || !this.isEnemy(p,q) || q.shield) continue;
        const d=dist(p,q);
        if (d>closest || Math.abs(angle(Math.atan2(x-q.x,z-q.z)-p.yaw))>(input.assist ? 1 : .79)) continue;
        if (!this.visible(p,q) || !this.routes.clear(p,q)) continue;
        closest=d; target=q;
      }
      if (target) this.hit(p,target,weapon,false,target.x,target.y+1.25,target.z);
      return;
    }
    const {yaw,pitch}=input.assist ? this.assist(p,w) : p;
    const planar=w.speed*Math.cos(pitch);
    this.projectiles.push({id:++this.serial,owner:p.id,weapon,x,y,z,
      vx:-Math.sin(yaw)*planar,vy:Math.sin(pitch)*w.speed,vz:-Math.cos(yaw)*planar,left:w.range/w.speed});
  }
  advance(s,dt) {
    const {x,y,z,weapon,owner}=s, by=this.players[owner];
    // Retire any remaining projectiles on promotion so each stage needs its
    // own elimination and the leaderboard stays in step with the loadout.
    if (this.mode==='gun' && weapon!==by.weapon) return false;
    const dx=s.vx*dt,dy=s.vy*dt-DROP*dt*dt/2,dz=s.vz*dt;
    let t=y+dy<=SHOT ? (SHOT-y)/dy : Infinity;
    if (Math.abs(x+dx)>=this.edge) t=Math.min(t,(Math.sign(dx)*this.edge-x)/dx);
    if (Math.abs(z+dz)>=this.edge) t=Math.min(t,(Math.sign(dz)*this.edge-z)/dz);
    for (const b of this.blocks) t=Math.min(t,blockTime(b,x,y,z,dx,dy,dz,SHOT));
    let target=null,headshot=false;
    for (const q of this.players) {
      if (!q.hp || !this.isEnemy(by,q)) continue;
      if (Math.abs(q.x-x)>Math.abs(dx)+.5 || Math.abs(q.z-z)>Math.abs(dz)+.5) continue;
      const body=bodyTime(x-q.x,y-q.y,z-q.z,dx,dy,dz,BODY+SHOT,0,1.5);
      const head=bodyTime(x-q.x,y-q.y,z-q.z,dx,dy,dz,.24+SHOT,1.5,1.9);
      if (Math.min(body,head)<t) {
        t=Math.min(body,head);
        target=q; headshot=head<body;
      }
    }
    const fraction=Math.min(t,1);
    s.x+=dx*fraction; s.y+=dy*fraction; s.z+=dz*fraction;
    s.vy-=DROP*dt;
    s.left-=dt;
    if (t<=1) {
      if (target && !target.shield) this.hit(by,target,weapon,headshot,s.x,s.y,s.z);
      else this.events.push({type:'impact',by:owner,weapon,x:s.x,y:s.y,z:s.z});
      return false;
    }
    return s.left>0;
  }
  hit(p,q,weapon,headshot,x,y,z) {
    const damage=Math.min(q.hp,Math.round(WEAPONS[weapon].damage*(headshot ? 1.5 : 1)));
    q.hp-=damage;
    q.lastHit=this.time;
    q.attacker=p.id;
    q.regen=0;
    const event={by:p.id,target:q.id,weapon,x,y,z,headshot};
    this.events.push({...event,type:'hit',damage,hp:q.hp});
    if (q.hp) return;
    q.respawn=2.8;
    q.deaths++;
    q.streak=0;
    q.vx=q.vz=q.speed=0;
    p.kills++;
    if (p.hp) p.streak++;
    p.bestStreak=Math.max(p.streak,p.bestStreak);
    this.events.push({...event,type:'kill',streak:p.streak});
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
      if (p.hp && dist(p,this.map.zone)<=ZONE) holding[p.team]=true;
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
    this.time+=dt;
    this.remaining=Math.max(0,this.duration-this.time);
    for (const p of this.players) {
      if (!p.hp) {
        p.respawn=Math.max(0,p.respawn-dt);
        if (!p.respawn) this.spawn(p);
        continue;
      }
      p.shield=Math.max(0,p.shield-dt);
      p.cooldown=Math.max(0,p.cooldown-dt);
      if (this.time-p.lastHit>4 && p.hp<100) {
        p.regen+=21*dt;
        p.hp=Math.min(100,p.hp+Math.floor(p.regen));
        p.regen%=1;
      }
      const input=inputs[p.id] ?? (p.id ? this.bot(p,dt) : {});
      if (this.mode!=='gun' && Number.isInteger(input.weapon) && input.weapon>=0 && input.weapon<=2)
        p.weapon=input.weapon;
      this.walk(p,input,dt);
      if (input.fire && !p.cooldown) this.fire(p,input);
      if (this.over) return;
    }
    // Keep fighters from stacking inside one another at the objective.
    for (const p of this.players) if (p.hp) {
      for (let i=0;i<p.id;i++) {
        const q=this.players[i];
        if (!q.hp || Math.abs(p.x-q.x)>.76 || Math.abs(p.z-q.z)>.76) continue;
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
      if (this.over) return;
    }
    if (this.mode==='hill') this.scoreHill(dt);
    if (!this.over && this.remaining<=1e-8) this.endOnTime();
  }
}

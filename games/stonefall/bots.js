import {eye,climbLimit,nearBlocks} from './movement.js';
import {defender,barrier} from './siege.js';
import {siegeOrder,templeOrder} from './tactics.js';
import {startShaft} from './keep-routes.js';
import {flagOrder,flagPriority} from './flag-tactics.js';
import {SPEAR,change,weaponSlot,slotWeapon,weaponStats} from './loadouts.js';
// Perception, decisions and navigation. Bots return the same controls as a
// human. They never set their coordinates, health, equipment or damage.
export const SKILL = {
  recruit:   {reaction:.900, turn:2.5, error:.196, lead:.16, delay:.95, fov:92,  memory:1.4, think:.24, pace:.68},
  easy:      {reaction:.700, turn:3.2, error:.140, lead:.35, delay:.73, fov:102, memory:2.1, think:.20, pace:.76},
  normal:    {reaction:.500, turn:4.5, error:.083, lead:.62, delay:.43, fov:112, memory:2.8, think:.16, pace:.88},
  hard:      {reaction:.375, turn:5.6, error:.060, lead:.74, delay:.28, fov:118, memory:3.5, think:.14, pace:.95},
  veteran:   {reaction:.260, turn:6.8, error:.043, lead:.85, delay:.18, fov:122, memory:4.1, think:.12, pace:1},
  legendary: {reaction:.190, turn:7.7, error:.028, lead:.94, delay:.09, fov:128, memory:4.8, think:.10, pace:1}
};
export const PERSONALITIES=['aggressive','hunter','defender','flanker','acrobat','protector','objective','survivor'];
// Bot-only variant choices. Build them with the same validation and neutral
// modifiers as a fresh kit. The two seven-warrior rotations cover the whole roster.
const rotations=[
  [2,2,2],[3,3,0],[0,1,1],[1,0,3],
  [4,5,4],[5,4,5],[1,3,6],[6,6,7],[7,7,8],[8,6,9],[6,7,10],[7,6,11],[8,7,12],[6,6,13]
].map(row=>row.reduce((kit,variant,slot)=>change(kit,slot,'variant',variant),0));
export const botKit=index=>rotations[Math.max(0,index|0)%rotations.length];
const SUN_DISC=6, STORM_SLING=7, FROST_ORB=9, TWIN_COMETS=10,
  EMBER_SEED=12, WHISPER_SLING=13, STARFALL=15, DAYBREAK_SLING=16;
const ranks=Object.keys(SKILL);
export function botConfig(preset,difficulty,index,team) {
  const i=Math.max(0,index|0), rank=ranks.indexOf(difficulty);
  let level=rank<0 ? 2 : rank, personality=PERSONALITIES[i%8];
  if(preset==='practice') level=i%2;
  if(preset==='mixed') level=[2,1,3,2,4,0,5][i%7];
  if(preset==='elite' && team===1) level=i%3 ? 4 : 5;
  if(preset==='legend') level=i===0 ? 5 : Math.min(level,4);
  if(preset==='random') {
    level=Math.floor(Math.random()*6);
    personality=PERSONALITIES[Math.floor(Math.random()*8)];
  }
  return {difficulty:ranks[level],personality,team};
}

const clamp=(a,lo,hi)=>Math.max(lo,Math.min(hi,a));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const distance=(a,b)=>Math.hypot(a.x-b.x,(a.y||0)-(b.y||0),a.z-b.z);
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const point=p=>({x:p.x,y:p.y||0,z:p.z});
const R=.38, STEP=.35, CELL=.58, EPS=1e-5;
const directions=[[0,-1],[0,1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]];
const contains=(b,x,z,r)=>x>b.x0-r && x<b.x1+r && z>b.z0-r && z<b.z1+r;
const room=(blocks,y,height)=>!blocks.some(b=>b.h>y+EPS && (b.base||0)<y+height-EPS);

// A layered, lazily sampled grid. A cell can have ground, a balcony and a
// roof. Combat line of sight is separate from the body-clearance test.
export class Routes {
  constructor(blocks,map={}) {
    this.blocks=blocks;
    this.canopy=map.id==='greenwood';
    this.half=Math.floor(((map.size||48)/2-R)/CELL);
    this.width=this.half*2+1;
    this.doors=blocks.filter(b=>b.station!=null || b.disabled!=null || b.destructible);
    this.reset();
  }
  reset() {
    this.state=this.doors.map(b=>!!b.disabled);
    this.cells=new Array(this.width*this.width);
    this.trees=new Map();
    this.run=0;
  }
  // Swept footprint along one level. Fast path for the majority of routes.
  clear(a,b,height=1.9) {
    const y=a.y||0, dx=b.x-a.x,dz=b.z-a.z, r=R-EPS;
    if(Math.abs((b.y||0)-y)>EPS) return false;
    // Short waypoint probes fit within one padded collision bin. The
    // midpoint is at most 1.1 m from each end, plus the 0.38 m footprint.
    const walls=Math.max(Math.abs(dx),Math.abs(dz))<=2.2
      ? nearBlocks(this,a.x+dx*.5,a.z+dz*.5) : this.blocks;
    for(const wall of walls) {
      if(wall.disabled || wall.h<=y+EPS || (wall.base||0)>=y+height-EPS) continue;
      const l=wall.x0-r,h=wall.x1+r,n=wall.z0-r,s=wall.z1+r;
      if((a.x<=l && b.x<=l)||(a.x>=h && b.x>=h)||(a.z<=n && b.z<=n)||(a.z>=s && b.z>=s)) continue;
      if(!dx || !dz) return false;
      const t0=(l-a.x)/dx,t1=(h-a.x)/dx,u0=(n-a.z)/dz,u1=(s-a.z)/dz;
      if(Math.max(Math.min(t0,t1),Math.min(u0,u1),0)<=Math.min(Math.max(t0,t1),Math.max(u0,u1),1)) return false;
    }
    if(y>EPS) {
      const steps=Math.ceil(Math.hypot(dx,dz)/.18);
      for(let i=1;i<steps;i++) {
        const x=a.x+dx*i/steps,z=a.z+dz*i/steps;
        if(!nearBlocks(this,x,z).some(w=>!w.disabled && Math.abs(w.h-y)<EPS && contains(w,x,z,R-.15))) return false;
      }
    }
    return true;
  }
  cell(i,j) {
    const half=this.half;
    if(Math.abs(i)>half || Math.abs(j)>half) return null;
    const id=(i+half)+(j+half)*this.width;
    if(this.cells[id]) return this.cells[id];
    const x=i*CELL,z=j*CELL;
    const blocks=nearBlocks(this,x,z).filter(b=>!b.disabled && contains(b,x,z,R+.015));
    const nodes=[];
    const add=(y,wall)=>{
      if(!room(blocks,y,.7) || nodes.some(n=>n.y===y)) return;
      nodes.push({x,z,i,j,y,wall,blocks,stand:room(blocks,y,1.9),links:{}});
    };
    add(0,null);
    for(const b of blocks) add(b.h,b);
    return this.cells[id]={blocks,nodes};
  }
  nearest(p,crawl) {
    const i=clamp(Math.round(p.x/CELL),-this.half,this.half),j=clamp(Math.round(p.z/CELL),-this.half,this.half);
    let best=null,cost=Infinity;
    for(let r=0;r<=3;r++) {
      for(let u=-r;u<=r;u++) for(let v=-r;v<=r;v++) {
        if(Math.max(Math.abs(u),Math.abs(v))!==r) continue;
        const cell=this.cell(i+u,j+v);
        if(!cell) continue;
        for(const n of cell.nodes) {
          if(!crawl && !n.stand) continue;
          const d=dist(p,n)+Math.abs(n.y-(p.y||0))*1.7;
          if(d<cost){cost=d;best=n;}
        }
      }
      if(cost<(r+.5)*CELL) break;
    }
    return best;
  }
  links(a,profile) {
    if(a.links[profile]) return a.links[profile];
    const height=profile==='crawl'?.7:1.9;
    const edges=a.links[profile]=[];
    for(const [di,dj] of directions) {
      const cell=this.cell(a.i+di,a.j+dj);
      if(!cell) continue;
      let floor=false;
      for(const b of cell.nodes) {
        if(height>1 && !b.stand) continue;
        const rise=b.y-a.y, top=Math.max(a.y,b.y), wall=b.wall;
        if(!room(a.blocks,top,height) || !room(b.blocks,top,height)) continue;
        // A drop needs a clear vertical path as well. Without this check a
        // descent can point straight through the roof the horde stands on.
        if((this.canopy||profile!=='walk') && rise< -STEP-EPS && !room(b.blocks,b.y,height-rise)) continue;
        if(di && dj && (!room(this.cell(a.i+di,a.j).blocks,top,height) ||
                        !room(this.cell(a.i,a.j+dj).blocks,top,height))) continue;
        // A grid edge can span two shallow treads. Follow the stair run
        // only uphill, never jump onto a side where the next riser blocks
        // the mantle landing. Keep the coarser grid for large arenas.
        const stairs=wall?.kind==='step' && rise>STEP+EPS;
        if(stairs) {
          if(di&&dj || !cell.blocks.some(w=>w.kind==='step' && w.h>a.y && w.h-a.y<=STEP+EPS &&
              b.y-w.h<=STEP+EPS && (wall.x-w.x)*di+(wall.z-w.z)*dj>0))continue;
        } else if(rise>STEP+EPS) {
          if(di && dj) continue;
          if(!room(a.blocks,a.y,height+rise)) continue;
          const ladder=wall?.ladder, face=di===1?'west':di===-1?'east':dj===1?'north':'south';
          const rung=wall?.ladders?.find(l=>l.side===face && l.base<=a.y+STEP &&
            Math.abs(di?l.z-a.z:l.x-a.x)<.54);
          const climbable=wall?.ladders ? !!rung : ladder===true||ladder===face;
          const limit=climbLimit(wall,climbable,profile!=='walk');
          if(rise>limit+EPS || a.blocks.includes(wall)) continue;
          if(profile!=='walk'){
            // The grid includes a small overlap at an edge, but undead pull
            // their whole body onto the top. Reject overhangs at the grip
            // and walls obstructing the actual landing inside that edge.
            const u=Math.min(.25,(wall.x1-wall.x0)/2),v=Math.min(.25,(wall.z1-wall.z0)/2);
            const x=clamp(a.x,wall.x0+u,wall.x1-u),z=clamp(a.z,wall.z0+v,wall.z1-v);
            const gx=di>0?wall.x0-R:di<0?wall.x1+R:x;
            const gz=dj>0?wall.z0-R:dj<0?wall.z1+R:z;
            if(nearBlocks(this,x,z).some(w=>!w.disabled && (w.base||0)<b.y+height-EPS &&
              (w.h>b.y+EPS && contains(w,x,z,R-EPS) ||
               w.h>a.y+EPS && contains(w,gx,gz,R-EPS))))continue;
          }
        }
        if(Math.abs(rise)<=STEP+EPS) floor=true;
        const gap=a.wall && b.wall && a.wall!==b.wall && Math.abs(rise)<=STEP+EPS &&
          ![.25,.5,.75].every(t=>[a.wall,b.wall].some(w=>contains(w,a.x+di*CELL*t,a.z+dj*CELL*t,R-.03)));
        if(gap && profile!=='walk') continue;
        edges.push({to:b,stairs,cost:(di&&dj?1.414:1)+(rise>STEP+EPS&&!stairs?3+rise:rise<-.36||gap?1:0),gap:!!gap});
      }
      // A narrow break in an elevated walkway can be jumped in one run.
      if(profile!=='walk' || a.y<.75 || floor || di&&dj) continue;
      for(let k=1;k<=4;k++) {
        const over=this.cell(a.i+di*k,a.j+dj*k);
        if(!over || !room(over.blocks,a.y,2.82)) break;
        const land=over.nodes.find(n=>n.stand && Math.abs(n.y-a.y)<.15);
        if(land) { if(k>1) edges.push({to:land,cost:k+.9,gap:true}); break; }
      }
    }
    return edges;
  }
  search(start,goal,profile) {
    // Share suffixes of successful paths toward the same cell across a
    // horde. Gate changes discard both the grid and the route cache.
    let set=this.trees.get(goal);
    if(!set) {
      if(this.trees.size>=32) this.trees.delete(this.trees.keys().next().value);
      this.trees.set(goal,set={});
    }
    const tree=set[profile]??=new Map();
    if(tree.has(start)) return tree;
    const heap=[],run=++this.run,horde=profile!=='walk';
    const offer=(n,cost,prev,edge)=>{
      if(n.run===run && cost>=n.cost) return;
      n.run=run;n.cost=cost;n.prev=prev;n.edge=edge;
      const dx=Math.abs(goal.i-n.i), dz=Math.abs(goal.j-n.j);
      // Each ascent costs a setup plus height. Prefer routes making
      // vertical progress before the search budget fills with lower cells.
      const vertical=Math.abs(goal.y-n.y)*(horde && goal.y>n.y ? 2 : 1);
      const estimate=Math.max(dx,dz)+.414*Math.min(dx,dz)+vertical;
      const entry={n,score:cost+estimate*1.1};
      let k=heap.length;
      while(k) {
        const p=(k-1)>>1;
        if(heap[p].score<=entry.score) break;
        heap[k]=heap[p];k=p;
      }
      heap[k]=entry;
    };
    offer(start,0,null,null);
    let best=start,closest=Infinity,stale=0;
    while(heap.length) {
      const {n}=heap[0],tail=heap.pop();
      if(heap.length) {
        let i=0;
        for(let child=1;child<heap.length;child=i*2+1) {
          if(child+1<heap.length && heap[child+1].score<heap[child].score) child++;
          if(tail.score<=heap[child].score) break;
          heap[i]=heap[child];i=child;
        }
        heap[i]=tail;
      }
      if(n.closed===run) continue;
      n.closed=run;
      if(n===goal || tree.has(n)){best=n;break;}
      const d=distance(n,goal);
      if(d<closest){closest=d;best=n;stale=0;}
      // Bound the search near sealed roofs. Share the best approach until
      // the gate opens or the target moves to a different cell.
      if(horde && goal.y>n.y+STEP && closest<10 && ++stale>440) break;
      for(const edge of this.links(n,profile)) {
        if(edge.to.closed!==run) offer(edge.to,n.cost+edge.cost,n,edge);
      }
    }
    // If the roof is unreachable, visit its nearest approach. Remember
    // that endpoint too, so a group cannot repeatedly search the whole map.
    if(best!==goal && !tree.has(best)) tree.set(best,null);
    while(best.prev) {
      tree.set(best.prev,best.edge);
      best=best.prev;
    }
    return tree;
  }
  next(start,goal,profile) {
    if(this.doors.some((b,i)=>!!b.disabled!==this.state[i])) this.reset();
    // All standing undead can use the same wall routes and search cache.
    // Crawlers can also fit under low slabs, so retain their own graph.
    profile??=start.kind==='crawler'?'crawl':(start.isZombie||start.kind==='climber')?'climb':'walk';
    const crawl=profile==='crawl',height=crawl?.7:1.9;
    if(this.clear(start,goal,height)) return goal;
    const a=this.nearest(start,crawl),b=this.nearest(goal,crawl);
    if(!a || !b || a===b) return goal;
    const tree=this.search(a,b,profile);
    let n=a, next=a;
    for(let k=0;k<7;k++) {
      const link=tree.get(n);
      if(!link) break;
      const dest=link.to;
      if((dest.y-n.y>STEP+EPS && !link.stairs) || link.gap) {
        if(k>0 && dist(start,n)>(profile==='walk'?.56:.22)) break;
        const dx=dest.i-n.i,dz=dest.j-n.j;
        if(!link.gap && dest.wall.base && contains(dest.wall,start.x,start.z,R+.02)) {
          return {x:n.x-.25*dx,y:n.y,z:n.z-.25*dz};
        }
        return {...point(dest),x:dest.x+Math.sign(dx)*.45,z:dest.z+Math.sign(dz)*.45,
          jump:true,ladder:!!dest.wall?.ladder,gap:!!link.gap};
      }
      if(k && !this.clear(start,dest,height)) break;
      next=n=dest;
    }
    // Aim inside the receiving ledge when dropping down. The node's
    // clearance margin can extend past the actual landing surface.
    if(next.wall && start.y-next.y>STEP && !contains(next.wall,next.x,next.z,R-.02)){
      const w=next.wall;
      return {x:clamp(next.x,w.x0,w.x1),y:next.y,z:clamp(next.z,w.z0,w.z1)};
    }
    return point(next);
  }
}

function inSight(m,p,q,skill) {
  if(!q.hp || q.hidden) return false;
  const x=q.x-p.x,z=q.z-p.z;
  const d=Math.hypot(x,z);
  if(q.veiled&&d>3.5||d>45 || -Math.sin(p.yaw)*x-Math.cos(p.yaw)*z<Math.cos(skill.fov*Math.PI/360)*d) return false;
  if(Math.abs(Math.atan2(q.y-p.y,d)-p.pitch)>1.18) return false;
  return m.visible(p,q);
}

function observe(m,p,b,skill) {
  let best=Infinity,contact=null,loudest=Infinity,sound=null,report=null;
  for(const q of m.actors()) {
    if(q===p || !q.hp || q.hidden) continue;
    if(!m.isEnemy(p,q)) {
      const call=q.brain?.memory;
      if(skill.reaction<=.26 && call?.seen && m.time-call.at<.8 && dist(p,q)<15) report=call;
      continue;
    }
    const d=dist(p,q);
    if(q.noise>0 && d<loudest && d<(q.noise>.4?18:q.sprint?10:5)*(q.crouch||q.perk==='feather' ? .42 : 1)) {
      loudest=d;
      sound=q;
    }
    const score=d+(q.shield>0?7:0)-(q.id===b.target?2:0)-
      (q.id===p.attacker && m.time-p.lastHit<2 ? 3 : 0)-
      (m.mode==='hill' && dist(q,m.map.zone)<3.8 ? 5 : 0)-
      (m.mode==='relic' ? flagPriority(m,p,q) : 0);
    if(score<best && inSight(m,p,q,skill)) {best=score;contact=q;}
  }
  if(contact) {
    if(contact.id!==b.target || !b.seen) {
      b.wait=skill.reaction;
      varyAim(m,b,skill);
    }
    b.memory={...point(contact),at:m.time,seen:true};
    b.target=contact.id;
    b.seen=true;
    b.search=null;
    return contact;
  }
  b.seen=false;
  b.target=-1;
  if(b.memory && m.time-b.memory.at>skill.memory+(p.personality==='hunter'?2:0)) b.memory=null;
  // A report conveys only a past sighting. No target lock, no reporting
  // secondhand information and no preserving it by resetting the timestamp.
  if(report && (!b.memory || report.at>b.memory.at)) b.memory={...report,seen:false};
  if(sound && (!b.memory || m.time-b.memory.at>.85)) {
    const jitter=v=>Math.round(v/3)*3+(m.random()-.5)*2;
    b.memory={x:jitter(sound.x),z:jitter(sound.z),y:b.memory?.y||0,at:m.time,seen:false};
  }
  return null;
}

function varyAim(m,b,skill) {
  b.errorX=(2*m.random()-1)*skill.error;
  b.errorY=(2*m.random()-1)*skill.error*.75;
}
function chooseSlot(m,p,q,d) {
  if(m.mode==='infected' && p.team) return 2;
  if(m.restriction>=0) return m.restriction;
  const kit=p.kit??0;
  const reach=weaponStats(kit,slotWeapon(kit,2)).range;
  const javelin=slotWeapon(kit,2)===26;
  if((!javelin||p.javelin)&&Math.hypot(d,p.y-q.y)<reach-.06) return 2;
  if(javelin&&p.javelin&&d>5&&d<15&&!q.guard)return 2;
  const stone=slotWeapon(kit,0), sling=slotWeapon(kit,1);
  const running=q.sprint || Math.hypot(q.vx||0,q.vz||0)>4;
  // Open with frost, then follow with a second family during its effect.
  // Comets are more effective while the two projectiles are close together.
  if(stone===30&&d>4&&d<16&&!q.guard)return 0;
  if(stone===22&&!p.axes||stone===29&&!p.boomerang||stone===30&&!p.hook)return 1;
  if(stone===FROST_ORB) return !q.chill && d<(running?13:9) ? 0 : 1;
  if(sling===TWIN_COMETS && d<10) return 1;
  if(sling===STORM_SLING && (d>10 || running && d>6)) return 1;
  if(stone===EMBER_SEED && d<13 && q.hp>q.maxHp*.5) return q.burn>0 ? 1 : 0;
  if(sling===DAYBREAK_SLING && d>=10) return 1;
  if(stone===STARFALL) return d<10 ? 0 : 1;
  if(stone===SUN_DISC) return d<11 ? 0 : 1;
  return d>13 || p.role%3===1 ? 1 : 0;
}
const closest=(p,list)=>list.reduce((a,b)=>!a || distance(p,b)<distance(p,a)?b:a,null);
function decide(m,p,skill) {
  const b=p.brain,style=p.personality;
  const race=m.mode==='race',zombie=m.mode==='zombies';
  const q=race?null:observe(m,p,b,skill);
  const d=q?dist(p,q):Infinity;
  // Distant contacts still get a live sight check before each shot.
  // Spend less time replanning the same long approach.
  b.think=skill.think*(.85+.3*m.random())*(q&&d>24&&!m.gates&&!m.crystals?1.3:1);
  if(b.shift<=0) {
    b.shift=.65+m.random()*1.1;
    b.strafe=-(b.strafe||1);
  }
  const objective=m.goal(p), zone=m.map.zone;
  const buddy=m.players.find(a=>a.hp && p!==a && !m.isEnemy(p,a));
  const critical=style==='survivor' && p.hp<p.maxHp*.4;
  const press=style==='objective' || style==='defender' || m.mode==='relic' || m.mode==='siege';
  let goal=null;
  b.rescue=null;
  b.hold=false;
  b.breach=b.build=null;
  if(m.crystals)goal=siegeOrder(m,p,skill,q);
  else if(m.mode==='siege'&&m.gates)goal=templeOrder(m,p,q);
  if(zombie && d>3.5) {
    const ally=closest(p,m.players.filter(a=>a!==p && a.downed>0));
    if(ally) {
      b.rescue=ally.id;
      goal=ally;
      b.hold=distance(p,ally)<2.12 && m.visible(p,ally);
      if(b.hold) b.recover=0;
    }
  }
  if(zombie&&m.gates&&!goal){
    // In co-op only the first two engineers spend Obols on repairs.
    const gate=m.gates[p.role%2];
    const breached=m.gates.some(g=>!barrier(g));
    const duty=p.role<2&&m.time>1.5&&(gate.repairAt<=m.time||gate.door.hp&&!gate.wall.hp)&&
      (gate.door.hp<gate.door.maxHp||gate.wall.hp<gate.wall.maxHp);
    if(duty&&d>3.2){
      b.build=gate;
      goal=gate.work;
    }else if(!breached){
      goal={x:(p.role%4<2?1:-1)*3.07,y:0,z:gate.s*4.86};
    }else goal=zone;
    b.hold=distance(p,goal)<.65;
  }
  // A locked loadout (especially a Gun Game stage) must retrieve before
  // it can progress. Otherwise leave combat and objectives uninterrupted.
  if((!goal||m.mode==='siege'&&m.restriction>=0)&&!race&&m.drops?.length){
    const drop=closest(p,m.drops.filter(a=>a.owner===p.id&&a.rest&&a.lodged==null));
    if(drop&&(m.mode==='gun'||m.restriction>=0||d>5&&(!(press||m.mode==='hill')||distance(p,drop)<5))){
      goal=drop;
      b.hold=false;
      if(m.mode==='siege')b.breach=b.build=b.volley=null;
    }
  }
  if(m.mode==='relic' && (!goal || m.state.carriers.includes(p.id)))goal=flagOrder(m,p,q);
  if(!goal && critical && q) {
    const cover=m.map.spawns.filter(s=>dist(s,q)>d+5 && !m.visible({...s,y:0},q));
    goal=closest(p,cover);
  }
  // Commit to a reachable side lane or high position long enough to
  // complete the approach, even if a distant enemy appears on the way.
  if(!goal && !press && !race && !zombie && d>5 && (style==='acrobat'||style==='flanker'||skill.reaction<=.375)) {
    if(b.detourAt==null || m.time>=b.detourAt) {
      b.detourAt=m.time+7+m.random()*4;
      b.detour=null;
      const high=style==='acrobat'||(style!=='flanker'&&m.random()<.38);
      const lanes=high?m.map.checkpoints:style==='flanker'?m.map.points:null;
      if(lanes) {
        const candidates=lanes.filter(t=>distance(p,t)>3 && distance(p,t)<20 && (high || t!==zone));
        b.detour=closest(p,candidates);
        b.commit=m.time+4.5;
      }
    }
    if(b.detour && distance(p,b.detour)<1.3) b.detour=null;
    if(b.detour && m.time<b.commit) goal=b.detour;
  }
  if(!goal&&m.mode==='hill'&&q&&p.role%2===1&&m.players.some(a=>a!==p&&a.hp&&a.team===p.team&&dist(a,zone)<3.8)&&
      dist(p,zone)>4&&dist(p,zone)<10&&d>4){
    // Keep an archer just outside the scrum while another warrior holds the zone.
    goal=p;b.hold=true;
  }
  if(!goal && objective && (press || d>3.4 || race)) {
    goal=objective;
    b.hold=!race && m.mode!=='relic' && distance(p,goal)<1.5;
  }
  if(!goal && buddy && (style==='protector' || zombie) && dist(p,buddy)>7 && d>5) goal=buddy;
  if(!goal && !q && b.memory) {
    goal=b.memory;
    if(distance(p,goal)<1.2) {
      if(!b.search || b.search.at<b.memory.at) {
        const high=skill.reaction<=.26 && closest(p,m.map.checkpoints||[]);
        const yaw=p.yaw+b.strafe*(.45+m.random());
        b.search={...((high && dist(p,high)<8)?point(high):
          {x:p.x-4*Math.sin(yaw),y:p.y,z:p.z-4*Math.cos(yaw)}),at:m.time};
      }
      goal=b.search;
    }
  }
  if(!goal && q) goal=b.memory;
  if(!goal && buddy && zombie) {
    goal=buddy;
    b.hold=distance(p,goal)<3;
  }
  if(!goal) {
    // Duty stations, alternate lanes and patrols use public map geometry.
    if(!b.patrol || m.time>b.until || distance(p,b.patrol)<1.8) {
      const high=m.map.checkpoints||[], sides=m.map.points||[];
      const choose=list=>list[Math.floor(list.length*m.random())];
      const flank=style==='flanker' || (skill.reaction<=.375 && m.random()<.22);
      const climb=style==='acrobat'||(skill.reaction<=.375 && m.random()<.18);
      b.patrol=climb&&high.length?choose(high):flank&&sides.length?choose(sides):
        style==='defender'?zone:(!b.patrol||m.random()<.52)?zone:choose(m.map.spawns);
      b.until=m.time+5+m.random()*3;
    }
    goal=b.patrol;
    b.hold=style==='defender' && distance(p,goal)<1.5;
  }
  const waypoint=m.crystals&&b.hold?p:m.routes.next(p,goal);
  if(waypoint.shaft&&distance(p,waypoint)<.75&&startShaft(m,p,waypoint.shaft)){b.way=null;return;}
  b.route=!!m.crystals || waypoint!==goal || goal!==b.memory;
  b.way={...point(waypoint),jump:waypoint.jump,gap:waypoint.gap};
  if(race || waypoint.jump || p.y>0) b.think=Math.min(b.think,.09);
  b.slot=!m.map.keep && q && m.mode!=='gun' && p.cooldown<=.18 ? chooseSlot(m,p,q,d) : undefined;
  if(b.volley&&p.cooldown<=.18){
    const melee=slotWeapon(p.kit,2);
    const canStrike=b.volley.crystal!=null&&(melee!==26||p.javelin)&&
      distance(p,b.volley)<weaponStats(p.kit,melee).range-.06;
    b.slot=m.restriction>=0?m.restriction:canStrike?2:1;
  }
  if(b.anchor && distance(p,b.anchor)<.22 && !b.hold && !p.climb &&
      (!b.way.jump || p.stamina>=21) && (b.route || !q)) {
    b.stalled+=b.think;
    if(b.stalled>.82) {
      // Reverse out, change the corner of approach and request a fresh path.
      b.recover=.42;
      b.stalled=0;
      b.patrol=null;
      b.escape=(m.random()<.5?-1:1);
    }
  } else { b.stalled=0; b.anchor=point(p); }
}

export function bot(p,dt) {
  const m=this, b=p.brain;
  const skill=SKILL[p.difficulty]||SKILL[m.difficulty]||SKILL.normal;
  if(m.crystals&&m.state.intermission)return {};
  // Exit the upper spawn by the nearest shaft before routing on the
  // ground floor. Stay spread across wide openings to avoid a bottleneck.
  if(!b.deployed&&m.mode==='siege'&&defender(m,p)&&m.map.sanctumDrops){
    if(p.y>.01){
      const hole=closest(p,m.map.sanctumDrops);
      const x=hole.x+clamp(p.x-hole.x,.9-hole.w/2,hole.w/2-.9);
      const z=hole.z+clamp(p.z-hole.z,.9-hole.d/2,hole.d/2-.9);
      const dx=x-p.x,dz=z-p.z;
      const speed=skill.pace/Math.max(.75,Math.hypot(dx,dz));
      return {forward:(-Math.sin(p.yaw)*dx-Math.cos(p.yaw)*dz)*speed,
        right:(Math.cos(p.yaw)*dx-Math.sin(p.yaw)*dz)*speed};
    }
    b.deployed=true;
  }
  b.think-=dt;
  b.wait-=dt;
  b.shift-=dt;
  if(p.climb) { b.think=0; return {forward:1}; }
  const observed=b.think<=0;
  if(observed)decide(m,p,skill);
  if(!b.way) return {};
  if(b.recover>0) {
    b.recover-=dt;
    return {right:b.escape,forward:-.55};
  }
  const rescue=b.rescue!=null && m.actor(b.rescue);
  if(rescue?.downed>0 && distance(p,rescue)<2.12 && m.visible(p,rescue)) {
    const yaw=Math.atan2(p.x-rescue.x,p.z-rescue.z);
    return {use:true,yaw:p.yaw+clamp(angle(yaw-p.yaw),-skill.turn*dt,skill.turn*dt),pitch:-.42};
  }
  const enemy=b.seen && m.actor(b.target);
  // Never steer or aim at a hidden actor between two decisions.
  if(enemy && !observed && !inSight(m,p,enemy,skill)) {b.seen=false; b.think=0;}
  if(b.volley?.disabled||b.breach?.disabled){b.volley=null;b.think=0;}
  const target=b.volley || b.seen&&enemy;
  if(b.build&&distance(p,b.build.work)<1.05&&
      (!b.seen||m.mode==='siege'&&b.build.door.hp&&dist(p,target)>5))
    return {use:true,yaw:b.build.s>0?Math.PI:0,pitch:0};
  if(b.breach&&!b.breach.disabled&&Math.abs(p.x)<1.55&&p.y<.45&&distance(p,b.breach)<2.42 &&
      (!b.seen||dist(p,target)>2)){
    const yaw=Math.atan2(p.x,p.z-b.breach.z);
    const delta=angle(yaw-p.yaw);
    return {weapon:2,pitch:0,yaw:p.yaw+clamp(delta,-skill.turn*dt,skill.turn*dt),
      fire:Math.abs(delta)<.22,forward:distance(p,b.breach)>1.35&&Math.abs(delta)<.25?.42:0};
  }
  const dx=b.way.x-p.x,dz=b.way.z-p.z,len=Math.max(.05,Math.hypot(dx,dz));
  let mx=dx/len,mz=dz/len,yaw=Math.atan2(-dx,-dz),pitch=0;
  let sprint=p.stamina>31,fire=false,guard=false,ability=false,crouch=false,charge=false;
  if(target && !b.way.jump) {
    const w=m.stats(p),d=dist(p,target);
    const cast=p.weapon===26&&p.javelin&&d>4;
    const t=cast?d/45:w.speed ? d/w.speed : 0;
    const lead=t*skill.lead;
    const tx=target.x+(target.vx||0)*lead-p.x, tz=target.z+(target.vz||0)*lead-p.z;
    const spread=target.crystal!=null?.55:1;
    yaw=Math.atan2(-tx,-tz)+b.errorX*spread;
    // Boomerangs fly level. Stay on the throwing line while one is
    // returning so the second pass can connect after a shove.
    const drop=p.weapon===29?0:5*t*t;
    pitch=Math.atan2(target.y+eye(target)*.82-p.y-eye(p)+drop,Math.hypot(tx,tz))+b.errorY*spread;
    const close=!w.speed&&!cast;
    const linedUp=Math.abs(angle(yaw-p.yaw))<(close && p.weapon!==SPEAR ? .56 : .115) && Math.abs(pitch-p.pitch)<.17;
    guard=!p.contact&&!p.cast&&!b.volley&&skill.reaction<=.375&&p.stamina>30&&!p.guard&&(
      d<2.7&&!target.cooldown&&b.wait>.15||
      target.charge>.44&&d<4||target.weapon===30&&d<14&&target.cooldown>2.4);
    const switching=b.slot!=null && p.weapon!=null && weaponSlot(p.weapon)!==b.slot;
    const ready=!(p.weapon===29&&!p.boomerang||p.weapon===30&&!p.hook) && !switching && !p.swap && !p.cast && !(p.reload<1) && !p.cooldown && !p.stun && !guard && !p.guard && !(p.guardWait>.42);
    fire=linedUp && ready && b.wait<=0 && !target.shield &&
      (cast?d<24:close?distance(p,target)<w.range-.06:d<Math.min(36,w.range));
    // Skilled bots sometimes use the same timed input as players. Timing
    // error narrows by difficulty. Both cooldown and release stay in Match.
    if(fire&&!p.charge&&!b.volley&&(p.weapon===24||cast||close&&target.guard&&skill.reaction<=.5)){
      b.releaseAt=p.weapon===24?.81:.76;charge=true;
    }else if(fire && !b.volley && !p.charge && skill.reaction<=.375 && d>6 &&
        (p.weapon===SUN_DISC || p.weapon===STORM_SLING || p.weapon===TWIN_COMETS ||
          p.weapon===STARFALL || p.weapon===WHISPER_SLING && p.stamina<60) &&
        m.random()<.62) {
      b.releaseAt=.55+(m.random()-.5)*skill.error*4;
      charge=true;
    } else if(p.charge>0 && ready && (d>4||close||p.weapon===24) && p.charge<b.releaseAt) {
      charge=fire=true;
    }
    if(!charge && (fire || p.charge>0)) {
      // On the fixed weapon ladder, follow through sooner before the next
      // shove separates the duel. Weapon cooldown and aim checks still apply.
      b.wait=w.cooldown+skill.delay*(.6+m.random())*(m.mode==='gun'?.65:1);
      varyAim(m,b,skill);
    }
    ability=skill.reaction<=.5 && p.hp<p.maxHp*.47 && d<12;
    if(!b.route && !close) {
      const preferred=p.personality==='aggressive'?4:p.personality==='survivor'?12:7+p.role%4*1.6;
      const ideal=p.weapon===TWIN_COMETS?Math.min(6,preferred):p.weapon===STORM_SLING?Math.max(10,preferred):preferred;
      const chase=clamp((d-ideal)*.3,-.8,1);
      const strafe=p.weapon===29&&!p.boomerang?0:b.strafe*(d>ideal+4?.32:.72);
      mx=-Math.sin(yaw)*chase+Math.cos(yaw)*strafe;
      mz=-Math.cos(yaw)*chase-Math.sin(yaw)*strafe;
      sprint=false;
      crouch=skill.reaction<=.375 && p.sprint && d<6 && p.stamina>=30;
    }
  }
  if(b.hold) {
    mx=mz=0;
    if(!target) yaw=b.watch?Math.atan2(p.x-b.watch.x,p.z-b.watch.z)+Math.sin(m.time*1.45+p.id)*.62:
      m.gates&&defender(m,p)?(p.z>0?Math.PI:0):p.yaw+.85*dt;
  }
  if(b.duckUntil>m.time){crouch=true;mx=mz=0;}
  const facing=p.yaw+clamp(angle(yaw-p.yaw),-skill.turn*dt,skill.turn*dt);
  const norm=skill.pace/Math.max(1,Math.hypot(mx,mz));
  const forward=(-Math.sin(facing)*mx-Math.cos(facing)*mz)*norm;
  // Face the takeoff edge before advancing. Otherwise slow-turning bots
  // can run beneath a hanging deck, oscillating across its ladder trigger.
  if(b.way.jump && p.grounded && (p.stamina<21 || forward<.48)) return {yaw:facing};
  const jump=b.way.jump && forward>.28 && p.grounded && !p.heldJump;
  return {
    yaw:facing,pitch:p.pitch+clamp(pitch-p.pitch,-skill.turn*dt,skill.turn*dt),
    forward,right:(Math.cos(facing)*mx-Math.sin(facing)*mz)*norm,
    sprint,fire,aim:charge&&!!m.stats(p).speed,charge,weapon:p.cast||p.contact||p.charge?undefined:b.slot,jump:!!jump,crouch,guard,ability
  };
}

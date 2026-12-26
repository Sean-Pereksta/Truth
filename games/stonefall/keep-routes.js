import {CELL,floorOf} from './forsaken.js';
import {nearBlocks,blockTime} from './movement.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const key=(f,c,r)=>f*225+r*15+c;
const cell=x=>Math.round(x/CELL)+7;
const open=(m,i)=>m.zstate.open.includes(i);
const threshold=(s,y)=>y===s.y?s.foot:s.landing;
const occupied=(m,f)=>f===0||open(m,f-1);

// Reverse breadth-first fields, shared by every pursuer of a target cell.
// Keep the per-match graph separate from the immutable map used by guests.
export class KeepRoutes {
  constructor(m){
    this.m=m;
    this.nodes=new Map();
    this.cache=new Map();
    this.last=new Map();
    this.count=0;this.queues=new Map();
    const keep=m.map.keep;
    for(const n of keep.floors.flat()){
      const id=key(n.floor,n.col,n.row);
      this.nodes.set(id,{...n,id,links:[]});
    }
    const link=(a,b,door,shaft)=>{
      a.links.push({to:b,door,shaft});
      b.links.push({to:a,door,shaft});
    };
    for(const a of this.nodes.values()){
      for(const offset of [1,15]){
        const b=this.nodes.get(a.id+offset);
        if(!b||b.floor!==a.floor||gap(a,b)>CELL+.01)continue;
        const gate=m.map.stations.findIndex(s=>s.type==='vault'&&s.floor===a.floor&&
          Math.hypot((a.x+b.x)/2-s.x,(a.z+b.z)/2-s.z)<.5);
        link(a,b,gate);
      }
    }
    for(const s of keep.shafts)link(this.node(threshold(s,s.y)),this.node(threshold(s,s.h)),s.station,s);
  }
  node(p){
    const f=floorOf(p.y);
    const direct=this.nodes.get(key(f,cell(p.x),cell(p.z)));
    if(direct&&gap(p,direct)<CELL)return direct;
    // A player can be in a well, on its lip or halfway through a climb.
    let best=Infinity,nearest;
    for(const n of this.nodes.values())if(n.floor===f){
      const d=gap(n,p);
      if(d<best){nearest=n;best=d;}
    }
    return nearest;
  }
  field(goal){
    const mask=this.m.zstate.open.reduce((v,i)=>v|1<<i,0);
    if(mask!==this.mask){this.mask=mask;this.cache.clear();}
    if(this.cache.has(goal.id))return this.cache.get(goal.id);
    const cost=new Int16Array(this.m.map.keep.floors.length*225).fill(-1),queue=[goal];
    cost[goal.id]=0;
    for(let i=0;i<queue.length;i++){
      const n=queue[i];
      for(const {to,door} of n.links){
        if(cost[to.id]!==-1||door>=0&&!(mask&1<<door))continue;
        cost[to.id]=cost[n.id]+1;
        queue.push(to);
      }
    }
    if(this.cache.size>=24)this.cache.delete(this.cache.keys().next().value);
    this.cache.set(goal.id,cost);
    return cost;
  }
  distance(p,q){
    const n=this.node(p),d=this.field(this.node(q))[n.id];
    return d<0?Infinity:d*CELL+gap(p,q)*.1;
  }
  next(p,q){
    const a=this.node(p),goal=this.node(q),cost=this.field(goal);
    if(cost[a.id]<0)return a;
    if(a===goal)return q;
    // Vary equal-length routes by actor. Re-centre before a tight turn.
    for(let i=0;i<a.links.length;i++){
      const {to,door,shaft}=a.links[(p.id+i+(p.stuck||0))%a.links.length];
      if(cost[to.id]!==cost[a.id]-1||door>=0&&!open(this.m,door))continue;
      if(shaft)return {...threshold(shaft,a.y),shaft};
      const radius=p.radius||.38;
      for(const b of nearBlocks(this.m,p.x,p.z)){
        if(b.base>=p.y+4.3||b.h<=p.y+.01)continue;
        if(blockTime(b,p.x,b.h,p.z,to.x-p.x,0,to.z-p.z,radius-.001)!==Infinity)return a;
      }
      return to;
    }
    return a;
  }
  // Buckets persist across ticks. A queuing monster only has to check
  // others on its own breach, even as all four floors fill with enemies.
  indexEntries(){
    for(const group of this.queues.values())group.length=0;
    for(const z of this.m.zombies)if(z.hp&&z.entry){
      if(!this.queues.has(z.entry))this.queues.set(z.entry,[]);
      this.queues.get(z.entry).push(z);
    }
  }
  entrance(){
    const m=this.m;
    const live=m.players.filter(p=>p.hp&&occupied(m,floorOf(p.y)));
    const target=live.length?live[this.count++%live.length]:null;
    const f=target?floorOf(target.y):0;
    let best=Infinity,lane;
    for(const e of m.map.keep.entries){
      if(e.floor!==f)continue;
      const age=m.time-(this.last.get(e)??-100);
      const traffic=this.queues.get(e)?.length||0;
      const score=traffic*8+Math.max(0,10-age)+(target?gap(target,e)*.065:0)+m.random()*3;
      if(score<best){best=score;lane=e;}
    }
    this.last.set(lane,m.time);
    const run=5+m.random()*2;
    return {x:lane.x+run*lane.nx,y:0,z:lane.z+run*lane.nz,entry:lane};
  }
}

const smooth=x=>x*x*(3-2*x);
const clip=x=>Math.max(0,Math.min(1,x));
function start(p,ladder,landing,gripX,gripZ){
  p.climb={kind:'ladder',track:true,ladder,fromX:p.x,fromZ:p.z,fromY:p.y,
    gripX,gripZ,x:landing.x,y:landing.y,z:landing.z,
    duration:1.05+Math.abs(p.y-landing.y)/(p.kind==='crawler'?3.5:p.isZombie?4.6:5.5)};
  p.vx=p.vy=p.vz=p.speed=p.slide=p.climbProgress=0;
  p.grounded=p.sprint=false;
  if(p.isZombie)p.yaw=Math.atan2(ladder.nx,ladder.nz);
}
export function atShaft(p,s){
  const out=(p.z-s.z)*s.ladder.nz;
  if(Math.abs(p.x-s.x)>1.18)return false;
  return p.y===s.h ? out>=-CELL-.8&&out<=-CELL/2+.38 :
    p.y===s.y&&out>=-CELL/2&&out<=CELL+.8;
}
export function startShaft(m,p,s){
  if(!open(m,s.station)||!p.hp||p.climb||!p.grounded||p.stun||p.push||!atShaft(p,s))return false;
  const down=p.y===s.h;
  const grip=s.ladder.z+s.ladder.nz*Math.max(.56,(p.radius||.38)+.13);
  if(p.isZombie&&m.zombies.some(q=>q.hp&&q.climb?.ladder===s.ladder&&
      (q.climb.y===p.y||Math.abs(q.y-p.y)<1.95*Math.max(q.scale,p.scale))))return false;
  start(p,s.ladder,down?s.foot:s.landing,s.x,grip);
  // Use is also available from the threshold. Walk the approach and exit
  // at a bounded pace even when the player starts several metres away.
  const c=p.climb;
  c.enter=Math.max(.14,Math.hypot(p.x-s.x,p.z-grip)/7);
  c.exit=Math.abs(c.z-grip)/7;
  c.duration=c.enter+c.exit+(s.h-s.y)/(p.kind==='crawler'?3.5:p.isZombie?4.6:6.7);
  return true;
}
// Approach on terrain, then grip, climb and pull directly into the opening.
// No exterior track is exposed to the player's ordinary grab/ledge search.
export function enterKeep(m,z,dt){
  const e=z.entry;
  if(!e)return false;
  const clearance=Math.max(.6,z.radius+.14);
  const left=gap(z,e)-clearance;
  z.yaw=Math.atan2(e.nx,e.nz);
  // Queue on the ground while a slower climber is still on the first rungs.
  let space=left;
  for(const q of m.routes.queues.get(e)||[]){
    if(q===z||!q.hp||q.entry!==e)continue;
    const ahead=gap(z,e)-gap(q,e);
    if(q.climb){
      if(q.y<1.95*Math.max(q.scale,z.scale))space=Math.min(space,ahead-z.radius-q.radius);
    }else if(ahead>.001||Math.abs(ahead)<=.001&&q.id<z.id){
      space=Math.min(space,ahead-z.radius-q.radius);
    }
  }
  if(space<-.001||space<.001&&left>.001){z.speed=0;return true;}
  if(left>.001){
    z.speed=z.pace*(z.chill?.44:1);
    const d=Math.min(space,z.speed*dt);
    m.move(z,-e.nx*d,-e.nz*d);
  }else{
    start(z,e,e.landing,e.x+clearance*e.nx,e.z+clearance*e.nz);
  }
  return true;
}
export function tickTrack(p,dt){
  const c=p.climb;
  const t=p.climbProgress=Math.min(1,p.climbProgress+dt/c.duration);
  const a=c.enter?c.enter/c.duration:.16,b=c.exit?c.exit/c.duration:.18;
  const enter=smooth(clip(t/a)),exit=smooth(clip((t-1+b)/b));
  let rise=clip((t-a)/(1-a-b));
  if(p.kind==='crawler'){
    const pulls=Math.ceil(Math.abs(c.y-c.fromY)/.95)*Math.PI*2;
    rise-=.78*Math.sin(rise*pulls)/pulls;
  }
  p.x=c.fromX+(c.gripX-c.fromX)*enter+(c.x-c.gripX)*exit;
  p.z=c.fromZ+(c.gripZ-c.fromZ)*enter+(c.z-c.gripZ)*exit;
  p.y=c.fromY+(c.y-c.fromY)*rise;
  if(t<1)return;
  p.x=c.x;p.y=c.y;p.z=c.z;
  p.climb=null;p.climbProgress=0;p.grounded=true;p.climbs++;
  p.entry=null;p.think=0;p.noise=.45;p.landing=.1;
  if(p.brain)p.brain.think=0;
}

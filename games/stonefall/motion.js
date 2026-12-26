import {canStand,eye} from './movement.js';

const clamp=x=>Math.min(1,Math.max(0,x));
const ease=(value,target,rate,dt)=>target+(value-target)*Math.exp(-rate*dt);
const stepLength=1.95;

// Keep only the two most recent 60 Hz positions. The simulation, hit tests
// and input all use the current state. Replicas and replays already blend
// their samples, so only the local game loop calls capture().
export class FrameMotion {
  constructor(){
    this.start=[];
    this.alpha=1;
  }
  capture(match){
    this.time=match.time;
    for(const p of match.players)this.remember(p);
    for(const z of match.zombies)this.remember(z);
  }
  remember(p){
    const s=this.start[p.id]??={};
    s.body=p;
    s.x=p.x;s.y=p.y;s.z=p.z;
    s.alive=!!p.hp;
    if(p.isZombie){s.yaw=p.yaw;s.speed=p.speed;}
    s.climb=p.climb;s.progress=p.climbProgress;
  }
  sample(p){
    const s=this.start[p.id];
    if(!s||s.body!==p||!s.alive||!p.hp||this.alpha>=1)return p;
    const dx=p.x-s.x,dy=p.y-s.y,dz=p.z-s.z;
    if(dx*dx+dy*dy+dz*dz>1)return p; // Teleport, never sweep across the arena.
    const q=s.draw??={};
    q.x=s.x+dx*this.alpha;
    q.y=s.y+dy*this.alpha;
    q.z=s.z+dz*this.alpha;
    if(p.isZombie){
      let turn=p.yaw-s.yaw;
      if(Math.abs(turn)>Math.PI)turn=Math.atan2(Math.sin(turn),Math.cos(turn));
      q.yaw=s.yaw+turn*this.alpha;
      q.speed=s.speed+(p.speed-s.speed)*this.alpha;
    }
    q.climbProgress=p.climb&&p.climb===s.climb?
      s.progress+(p.climbProgress-s.progress)*this.alpha:p.climbProgress;
    return q;
  }
  clock(m){
    if(m.displayTime!=null)return m.displayTime;
    return this.time==null?m.time:this.time+(m.time-this.time)*this.alpha;
  }
}

// Once per fighter, before any per-camera drawing or distant pose throttling.
// One half turn is a footfall. A stopped, sliding or airborne fighter cannot
// keep stepping just because the frame clock advances.
export function stride(v,p,at,pose,dt){
  const dx=at.x-(v.x??at.x),dz=at.z-(v.z??at.z);
  v.x=at.x;v.z=at.z;
  const distance=Math.hypot(dx,dz);
  const walking=!!p.hp&&p.grounded&&!p.slide&&!pose.climb&&!p.downed;
  const speed=p.speed||0;
  const moving=walking&&speed>.03&&distance<=dt*18+.015;
  const phase=v.phase??0;
  v.phase=phase+(moving?distance*Math.PI/stepLength:0);
  v.footfall=moving&&Math.floor(v.phase/Math.PI+.5)>Math.floor(phase/Math.PI+.5);
  v.weight=ease(v.weight??0,moving?clamp(speed/7):0,19,dt);
  v.glide=ease(v.glide??0,p.slide?1:0,18,dt);
  v.run=ease(v.run??0,p.sprint&&walking?clamp(speed/7):0,13,dt);
  const dip=pose.climb?.5*pose.climbProgress**3:clamp((p.landing||0)*6);
  v.landDip=ease(v.landDip??0,dip,dip>(v.landDip||0)?33:18,dt);
  // Express the rendered displacement in the warrior's local axes. This also
  // works for replays without velocity samples and for turning while running.
  if(moving&&distance>1e-6){
    const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw);
    const forward=(-dx*sin-dz*cos)/distance,side=(dx*cos-dz*sin)/distance;
    const blend=v.weight<.05?1:1-Math.exp(-19*dt);
    v.forward=(v.forward??forward)*(1-blend)+forward*blend;
    v.side=(v.side??side)*(1-blend)+side*blend;
  }
  pose.gaitPhase=v.phase;
  pose.gaitWeight=v.weight;
  pose.glide=v.glide;
  pose.landDip=v.landDip;
  pose.strideForward=v.forward??1;
  pose.strideSide=v.side??0;
}

// A critically damped stance transition removes the one-frame plunge when
// crouching. Constrain the eye immediately if already inside a low passage.
export function cameraHeight(v,me,match,dt){
  const goal=eye(me);
  const delta=(v.height??goal)-goal,rate=32,k=Math.exp(-rate*dt);
  const b=(v.lift||0)+rate*delta;
  v.height=goal+(delta+b*dt)*k;
  v.lift=((v.lift||0)-rate*b*dt)*k;
  if(v.height>goal+.09&&match.blocks&&!canStand(match,me.x,me.y,me.z,v.height+.09)){
    v.height=goal+.09;
    v.lift=0;
  }
  return v.height;
}

export function cameraBob(v){
  return .015*Math.cos(2*(v.phase||0))*(v.weight||0)*(1-.85*v.aim);
}

export function motionFov(v){
  return Math.max(4*(v.run||0),6*(v.glide||0))*(1-v.aim);
}

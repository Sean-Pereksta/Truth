// A bounded camera replay. Never rewind the live match or run combat again.
// Samples omit inventories, map geometry, brains and gameplay object graphs.
import {blockTime} from './movement.js';
import {weaponSlot} from './loadouts.js';

// Stage the recorded melee hit from a clear side of the two fighters.
// Test both sight lines across the dolly path. Stay in first person in a
// cramped hallway, for environmental kills, or when a spear was thrown.
function finale(m,hit,frames,aspect){
  if(hit.lava||weaponSlot(hit.weapon)!==2||hit.by===hit.target)return;
  const sample=frames.find(f=>f.time>=hit.time-.001);
  if(!sample)return;
  const a=sample.players[hit.by],b=sample.players[hit.target];
  if(a.weapon!==hit.weapon||!a.hp||a.climb||Math.abs(a.y-b.y)>1.45)return;
  const shot=frames.slice().reverse().find(f=>f.time<=sample.time&&f.time>=sample.time-.45&&
    f.events.some(e=>e.type==='shot'&&e.by===hit.by&&e.weapon===hit.weapon))?.events
    .find(e=>e.type==='shot'&&e.by===hit.by&&e.weapon===hit.weapon);
  if(a.strikeStyle==='throw')return;
  if(shot?.swing==null)return;
  const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
  if(d<.42||d>5.3)return;
  const x=(a.x+b.x)/2,y=(a.y+b.y)/2+.96,z=(a.z+b.z)/2;
  const reach=Math.max(2.7,(.95+d*.55)/(.43*Math.min(1.6,aspect)));
  const at=(side,t)=>{
    const along=(t-.58)*.85,across=side*(reach+.36-.48*t);
    return {x:x+(across*dz+along*dx)/d,y:y+.33+.52*t,z:z+(along*dz-across*dx)/d,
      tx:x+.11*dx,ty:y+.21-.27*t,tz:z+.11*dz};
  };
  for(const side of [1,-1]){
    const clear=[0,.5,1].every(t=>{
      const c=at(side,t);
      if(Math.max(Math.abs(c.x),Math.abs(c.z))>m.edge-.35)return false;
      return [a,b].every(p=>!m.blocks.some(w=>blockTime(w,p.x,p.y+1,p.z,
        c.x-p.x,c.y-p.y-1,c.z-p.z,.16)!==Infinity));
    });
    if(!clear)continue;
    const contact=0; // The recorded hit marks actual contact.
    return (world,time)=>{
      const t=Math.max(0,Math.min(1,(time+.12)/.77));
      world.finishCam=at(side,t*t*(3-2*t));
      // Secondary momentum on the rig only. Damage and scoring are never replayed.
      const drive=Math.sin(Math.PI*Math.min(1,Math.max(0,(time-contact+.105)/.41)));
      const recoil=Math.sin(Math.PI*Math.min(1,Math.max(0,(time-contact)/.36)));
      world.finishPose=(u,id)=>{
        if(id===hit.by){
          u.chest.rotation.x-=.19*drive;
          u.head.rotation.x+=.14*drive;
          u.strides[1].knee.rotation.x-=.24*drive;
          u.hips.position.y-=.055*drive;
          u.reach[0].upper.rotation.z-=.23*drive;
        }else if(id===hit.target){
          u.chest.rotation.z+=side*.42*recoil;
          u.head.rotation.x+=.31*recoil;
          for(const arm of u.reach)arm.upper.rotation.z+=arm.s*.79*recoil;
        }
      };
    };
  }
}

const continuous=['x','y','z','pitch','speed','climbProgress','vy'];
const fields=[...continuous,'yaw','hp','weapon','kit','crouch','slide','grounded','guard','team',
  'landing','respawn','sprint','aim','climb','mastery','shield','burn','chill','charge','armor','maxHp','reload','cooldown','axes','javelin','boomerang','hook','windup','pickup','pickupWeapon','strikeStyle','shots'];
const size=64;
export class Encore {
  constructor(m){
    this.active=['ffa','duel','team','gun','last','infected','lava'].includes(m.mode);
    if(!this.active)return;
    this.buffer=Array.from({length:size},()=>({players:m.players.map(()=>({})),shots:[],events:[]}));
    this.queue=[];this.index=this.count=0;this.next=0;
  }
  capture(m){
    if(!this.active)return;
    for(const e of m.events){
      if(this.queue.length<96)this.queue.push(e);
      if(e.type==='kill')this.kill={...e,time:m.time};
    }
    if(m.time<this.next&&!m.over)return;
    this.next=m.time+1/15-.001;
    const f=this.buffer[this.index];
    f.time=m.time;
    for(const p of m.players){
      const q=f.players[p.id];
      for(const k of fields)q[k]=p[k];
    }
    for(let i=0;i<m.projectiles.length;i++){
      const s=m.projectiles[i];
      Object.assign(f.shots[i]??={},s,{returning:!!s.returning});
    }
    f.shots.length=m.projectiles.length;
    f.drops=(m.drops||[]).map(b=>({...b}));
    f.events.length=0;f.events.push(...this.queue);this.queue.length=0;
    this.index=(this.index+1)%size;
    this.count=Math.min(size,this.count+1);
  }
  start(m,view){
    const e=this.kill;
    if(!this.active||!e||m.time-e.time>1.5||this.count<2||!m.players[e.by]||!m.players[e.target])return false;
    this.frames=Array.from({length:this.count},(_,i)=>this.buffer[(this.index+size-this.count+i)%size]);
    this.current=Math.max(this.frames[0].time,e.time-4);
    this.pos=0;this.indexEvent=-1;
    this.world=Object.assign(Object.create(m),{over:false,players:m.players.map(p=>({...p,push:null,displayClimb:undefined,displayClimbProgress:undefined})),projectiles:[],spent:[]});
    const {players}=this.world;
    this.distance=Math.round(Math.hypot(players[e.by].x-e.x,players[e.by].y-e.y,players[e.by].z-e.z));
    // Identify the projectile arriving at the victim in the penultimate sample.
    let near=4;
    for(const frame of this.frames){
      if(e.time-frame.time>.18||frame.time>e.time||e.lava)continue;
      for(const shot of frame.shots){
        const d=Math.hypot(shot.x-e.x,shot.y-e.y,shot.z-e.z);
        if(shot.owner===e.by&&shot.weapon===e.weapon&&d<near){near=d;this.follow=shot.id;}
      }
    }
    this.finisher=view.settings?.finishers!==false&&this.follow==null?
      finale(m,e,this.frames,view.cam?.aspect||1.6):null;
    view.start(this.world,false);
    return true;
  }
  play(view,dt){
    const {frames,kill,world:m}=this,remain=kill.time-this.current;
    const step=dt*(remain<.31?.36:1);
    this.current+=step;
    while(this.pos+1<frames.length&&frames[this.pos+1].time<=this.current)this.pos++;
    const a=frames[this.pos],b=frames[this.pos+1]||a;
    const f=Math.min(1,Math.max(0,(this.current-a.time)/(b.time-a.time||1)));
    for(const p of m.players){
      const q=a.players[p.id],r=b.players[p.id];
      Object.assign(p,q);
      if(!q.hp||!r.hp||Math.hypot(q.x-r.x,q.z-r.z)>4)continue;
      for(const k of continuous)if(Number.isFinite(q[k])&&Number.isFinite(r[k]))p[k]+=(r[k]-q[k])*f;
      p.yaw+=Math.atan2(Math.sin(r.yaw-q.yaw),Math.cos(r.yaw-q.yaw))*f;
    }
    m.time=this.current;
    m.drops=a.drops;
    m.projectiles.length=a.shots.length;
    m.replayCam=null;
    for(let i=0;i<a.shots.length;i++){
      const s=a.shots[i],q=Object.assign(m.projectiles[i]??={},s);
      const r=b.shots.find(o=>o.id===s.id);
      if(r)for(const k of ['x','y','z'])q[k]+=(r[k]-s[k])*f;
      if(q.id===this.follow&&remain<.46&&this.distance>9)this.camera=m.replayCam={...q};
    }
    if(this.camera&&!m.replayCam)m.replayCam=this.camera;
    while(this.indexEvent<this.pos)for(const e of frames[++this.indexEvent].events)view.effect(e);
    if(this.finisher&&this.current>=kill.time-.12)this.finisher(m,this.current-kill.time);
    view.play(m,[kill.by],[m.players[kill.by]],step,'solo');
    return this.current<kill.time+(this.finisher?.65:.52);
  }
}

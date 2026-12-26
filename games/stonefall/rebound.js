import {nearBlocks,blockTime} from './movement.js';
import {lavaHeight} from './caldera.js';

// A live cast becomes a harmless, tumbling solid after contact. Keep the ID
// and the item, but never feed it back into damage or a second bank shot.
export const SPENT_CAP=48,FADE=.46,RADIUS=.064;
const gravity=15;
export const recoverable=w=>w===22||w===26||w===29;
export function surface(m,wall,y){
  if(!wall)return y<=RADIUS+.001?'dirt':'stone';
  if(wall.material==='wood'||['wood','cargo','crate','awning','door','timber','barricade','plank','bridge','deck'].includes(wall.kind))return 'wood';
  return wall.material==='metal'?'metal':'stone';
}
export function collect(m,p,b){
  if(b.weapon===22)p.axes=Math.min(2,p.axes+1);
  if(b.weapon===26)p.javelin=1;
  if(b.weapon===29)p.boomerang=1;
  p.pickup=.32;
  p.pickupWeapon=b.weapon;
  m.events.push({type:'pickup',by:p.id,weapon:b.weapon,x:b.x,y:b.y,z:b.z});
}
function face(s,b){
  const r=RADIUS;
  // Choose the closest face of the swept, radius-expanded box.
  const u=Math.abs(s.x-(s.vx>0?b.x0-r:b.x1+r));
  const v=Math.abs(s.y-(s.vy>0?b.base-r:b.h+r));
  const w=Math.abs(s.z-(s.vz>0?b.z0-r:b.z1+r));
  return v<=u&&v<=w?'vy':u<=w?'vx':'vz';
}

export function rebound(m,s,target,wall,expired=false,blocked=false){
  const speed=Math.max(1,Math.hypot(s.vx,s.vy,s.vz));
  const k=(s.weapon===4?3.4:s.weapon===6?6.3:4.7)/speed;
  // Keep the live cast's terminal values available to the caller. Spent
  // pieces are a separate, bounded pool; none retains a body reference.
  const b={id:s.id,weapon:s.weapon,owner:s.owner,x:s.x,y:s.y,z:s.z,
    vx:s.vx*k,vy:s.vy*k,vz:s.vz*k,left:target?1.14:.9};
  const permanent=recoverable(s.weapon);
  const soft=surface(m,wall,s.y);
  if(expired){
    // A missed throw still has to fall out of the sky at maximum range.
    b.vy=Math.min(0,b.vy);
  }else if(blocked&&target?.weapon===27&&(b.weapon===24||b.weapon===25)){
    b.stuck=b.rest=true;
    b.shield=target.id;
    b.left=1.14;
    b.dy=Math.max(.6,Math.min(1.29,b.y-target.y));
  }else if(target&&!target.shield&&!blocked&&permanent&&b.weapon!==29){
    b.lodged=target.id;
    b.release=.52;
    b.dx=b.x-target.x;b.dy=b.y-target.y;b.dz=b.z-target.z;
    b.stuck=b.rest=true;
  }else if(!target&&(soft==='wood'||soft==='dirt')&&[22,24,25,26].includes(b.weapon)){
    b.stuck=b.rest=true;
    b.anchor=wall;
  }else if(target){
    let nx=s.x-target.x,nz=s.z-target.z;
    if(Math.hypot(nx,nz)<.001){nx=-s.vx;nz=-s.vz;}
    const inv=1/Math.max(.001,Math.hypot(nx,nz));
    nx*=inv;nz*=inv;
    const dot=Math.min(0,b.vx*nx+b.vz*nz),spin=(s.id%2?1:-1)*1.53;
    b.vx+=nx*(-2*dot+.44)+nz*spin;
    b.vz+=nz*(-2*dot+.44)-nx*spin;
    b.vy=2.68+Math.abs(b.vy)*.41+(s.id%3)*.26;
  }else{
    const axis=wall?face(s,wall):s.y<=RADIUS+.001?'vy':Math.abs(s.x)>Math.abs(s.z)?'vx':'vz';
    b[axis]*=-.74;
    if(axis!=='vy')b.vy=Math.max(1.75,b.vy);
  }
  b.y=Math.max(RADIUS,b.y);
  // Separate from the contact plane before the next sweep.
  if(!b.rest){b.x+=b.vx*.002;b.z+=b.vz*.002;b.y+=b.vy*.002;}
  if(permanent){
    b.rest=!!b.rest;b.stuck=!!b.stuck;
    b.age=0;
    m.drops.push(b);
    return;
  }
  if(m.spent.length===SPENT_CAP)m.spent.shift();
  m.spent.push(b);
}

function tumble(m,b,dt){
  const r=RADIUS;
  const dx=b.vx*dt,dz=b.vz*dt,dy=(b.vy-gravity*dt*.5)*dt;
  let t=dy<0&&b.y+dy<=r?(r-b.y)/dy:Infinity;
  let axis='vy',hit=null;
  for(const wall of nearBlocks(m,b.x,b.z)){
    const entry=blockTime(wall,b.x,b.y,b.z,dx,dy,dz,r);
    if(entry<t){
      t=entry;hit=wall;
      axis=face({x:b.x+dx*t,y:b.y+dy*t,z:b.z+dz*t,vx:dx,vy:dy,vz:dz},wall);
    }
  }
  const f=Math.max(0,Math.min(t,1));
  b.x+=dx*f;b.z+=dz*f;b.y=Math.max(r,b.y+dy*f);
  b.vy-=gravity*dt*f;
  if(t<=1){
    if((b.weapon===22||b.weapon===26)&&(!hit||surface(m,hit,b.y)==='wood')){
      b.stuck=b.rest=true;
      b.anchor=hit;
      return;
    }
    b[axis]*=-.41;
    b.vx*=.75;b.vz*=.75;
    if(axis==='vy'&&Math.abs(b.vy)<.68)b.rest=true;
    else b[axis[1]]+=Math.sign(b[axis])*.002;
  }
  for(const a of ['x','z']){
    if(Math.abs(b[a])<=m.edge-r)continue;
    b[a]=Math.sign(b[a])*(m.edge-r);
    b['v'+a]*=-.44;
  }
}

// A player must physically reach the object, on the same side of cover.
// Test from a crouched grab height so pickups also work below low ceilings.
function reachable(m,p,b){
  const dy=b.y-p.y-.8;
  if(Math.hypot(p.x-b.x,p.z-b.z,dy*.7)>1.6||Math.abs(dy)>1.55)return false;
  return !nearBlocks(m,p.x,p.z).some(w=>blockTime(w,p.x,p.y+.8,p.z,b.x-p.x,dy,b.z-p.z)<1);
}
function relocate(m,b,p,h){
  // Prefer an open point two strides from the owner on their current level.
  // An arena spawn (the summit in Lava) provides a final safe landing.
  if(p.hp&&p.grounded&&p.y>h){
    for(let i=0;i<8;i++){
      const a=p.yaw+i*Math.PI/4,dx=-Math.sin(a)*2.5,dz=-Math.cos(a)*2.5;
      const x=p.x+dx,z=p.z+dz;
      if(Math.max(Math.abs(x),Math.abs(z))>m.edge-.5)continue;
      if(m.blocks.some(w=>blockTime(w,p.x,p.y+.5,p.z,dx,0,dz,.35)<=1))continue;
      if(p.y>.01&&!m.blocks.some(w=>!w.disabled&&Math.abs(w.h-p.y)<.1&&w.x0<x&&x<w.x1&&w.z0<z&&z<w.z1))continue;
      return {x,y:p.y,z};
    }
  }
  return m.mode==='lava'?m.map.zone:m.map.spawns[p.id%m.map.spawns.length];
}
function recover(m,dt){
  if(!m.drops?.length)return;
  const h=m.mode==='lava'?lavaHeight(m):-Infinity;
  for(let i=m.drops.length-1;i>=0;i--){
    const b=m.drops[i],p=m.players[b.owner];
    if(!p||m.mode==='gun'&&p.weapon!==b.weapon){m.drops.splice(i,1);continue;}
    b.age+=dt;
    if(b.lodged!=null){
      const target=m.actor(b.lodged);
      if(target&&(b.release-=dt)>0){
        b.x=target.x+b.dx;b.y=Math.max(RADIUS,target.y+b.dy);b.z=target.z+b.dz;
        continue;
      }
      b.lodged=null;b.stuck=b.rest=false;
      b.vx=b.vy=b.vz=0;
    }
    if(b.anchor?.disabled){b.anchor=null;b.stuck=b.rest=false;}
    for(let t=dt;t>1e-8&&!b.rest;t-=1/60)tumble(m,b,Math.min(t,1/60));
    if(b.age>.16&&p.hp&&b.y>h&&reachable(m,p,b)){
      collect(m,p,b);
      m.drops.splice(i,1);
      continue;
    }
    // Wall mounts above reaching height, inaccessible roofs, out-of-bounds
    // or submerged items relocate in the world, never into the inventory.
    if(b.rest&&b.age>.8&&b.y>2.2&&b.y>h&&!b.checked){
      b.checked=true;
      const deck=m.blocks.some(w=>!w.disabled&&w.h<=b.y+.01&&w.h>b.y-2.2&&
        w.x0-.5<b.x&&b.x<w.x1+.5&&w.z0-.5<b.z&&b.z<w.z1+.5&&(!w.noClimb||w.h<=p.y+.4));
      if(!deck)b.lost=true;
    }
    if(b.lost||b.y<=h||Math.max(Math.abs(b.x),Math.abs(b.z))>m.edge||!b.rest&&b.age>5){
      const at=relocate(m,b,p,h);
      Object.assign(b,{x:at.x,y:(at.y||0)+RADIUS,z:at.z,vx:0,vy:-1,vz:0,anchor:null,
        rest:true,stuck:b.weapon!==29,checked:true,lost:false,age:0});
    }
  }
}
export function settle(m,dt){
  recover(m,dt);
  for(let i=m.spent.length-1;i>=0;i--){
    const b=m.spent[i];
    if(b.shield!=null){
      const p=m.actor(b.shield);
      if(!p?.hp||p.weapon!==27){m.spent.splice(i,1);continue;}
      const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
      const f=p.guard?.53:.36,r=p.guard?-.13:-.36;
      b.x=p.x+c*r-s*f;b.z=p.z-s*r-c*f;
      b.y=p.y+b.dy*(p.crouch?.64:1);
      b.vx=s;b.vz=c;b.vy=0;
    }
    b.left-=dt;
    if(b.left<=0){m.spent.splice(i,1);continue;}
    for(let time=dt;time>1e-8&&!b.rest;time-=1/60)tumble(m,b,Math.min(time,1/60));
  }
}

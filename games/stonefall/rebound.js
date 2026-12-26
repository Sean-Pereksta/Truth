import {nearBlocks,blockTime} from './movement.js';

// A live cast becomes a harmless, tumbling solid after contact. Keep the ID
// and the item, but never feed it back into damage or a second bank shot.
export const SPENT_CAP=48,FADE=.46,RADIUS=.064;
const gravity=15;
function face(s,b){
  const r=RADIUS;
  // Choose the closest face of the swept, radius-expanded box.
  const u=Math.abs(s.x-(s.vx>0?b.x0-r:b.x1+r));
  const v=Math.abs(s.y-(s.vy>0?b.base-r:b.h+r));
  const w=Math.abs(s.z-(s.vz>0?b.z0-r:b.z1+r));
  return v<=u&&v<=w?'vy':u<=w?'vx':'vz';
}

export function rebound(m,s,target,wall){
  const speed=Math.max(1,Math.hypot(s.vx,s.vy,s.vz));
  const k=(s.weapon===4?3.4:s.weapon===6?6.3:4.7)/speed;
  // Keep the live cast's terminal values available to the caller. Spent
  // pieces are a separate, bounded pool; none retains a body reference.
  const b={id:s.id,weapon:s.weapon,owner:s.owner,x:s.x,y:s.y,z:s.z,
    vx:s.vx*k,vy:s.vy*k,vz:s.vz*k,left:target?1.14:.9};
  if(target){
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
  b.x+=b.vx*.002;b.z+=b.vz*.002;b.y+=b.vy*.002;
  if(m.spent.length===SPENT_CAP)m.spent.shift();
  m.spent.push(b);
}

function tumble(m,b,dt){
  const r=RADIUS;
  const dx=b.vx*dt,dz=b.vz*dt,dy=(b.vy-gravity*dt*.5)*dt;
  let t=dy<0&&b.y+dy<=r?(r-b.y)/dy:Infinity;
  let axis='vy';
  for(const wall of nearBlocks(m,b.x,b.z)){
    const entry=blockTime(wall,b.x,b.y,b.z,dx,dy,dz,r);
    if(entry<t){
      t=entry;
      axis=face({x:b.x+dx*t,y:b.y+dy*t,z:b.z+dz*t,vx:dx,vy:dy,vz:dz},wall);
    }
  }
  const f=Math.max(0,Math.min(t,1));
  b.x+=dx*f;b.z+=dz*f;b.y=Math.max(r,b.y+dy*f);
  b.vy-=gravity*dt*f;
  if(t<=1){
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

export function settle(m,dt){
  for(let i=m.spent.length-1;i>=0;i--){
    const b=m.spent[i];
    // Retain the spent-object cap and pickup visibility on every client.
    if(b.weapon===22||b.weapon===26){
      const p=m.players[b.owner];
      if(p?.hp&&Math.hypot(p.x-b.x,p.z-b.z,p.y+1-b.y)<1.64){
        if(b.weapon===22)p.axes=Math.min(2,p.axes+1);
        else if(p.weapon===26)p.cooldown=Math.min(.18,p.cooldown);
        m.spent.splice(i,1);
        continue;
      }
    }
    b.left-=dt;
    if(b.left<=0){m.spent.splice(i,1);continue;}
    for(let time=dt;time>1e-8&&!b.rest;time-=1/60)tumble(m,b,Math.min(time,1/60));
  }
}

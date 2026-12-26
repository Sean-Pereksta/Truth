// A display-only ghost. Use the same wall sweep as the host, never speculate
// on vertical traversal or write the result back to the replicated body.
export function predict(r,input,dt,now){
  const {match:m,me:p}=r;
  if(!p.hp||r.countdown||r.paused||m.over||p.climb||p.slide||m.state.intermission||
      now-r.lastFrame>180||!p.grounded){
    r.ghost=null;return;
  }
  const a=input.yaw??p.yaw,f=input.forward||0,s=input.right||0;
  const speed=(input.sprint?p.passives.sprint:p.passives.walk)*1.2*
    (p.crouch?.53:input.aim?.63:1)/Math.max(1,Math.hypot(f,s));
  const vx=(Math.cos(a)*s-Math.sin(a)*f)*speed,vz=(-Math.sin(a)*s-Math.cos(a)*f)*speed;
  const q=r.ghost??={x:p.x,z:p.z};
  const error=Math.hypot(q.x-p.x,q.z-p.z);
  if(error>1.65){q.x=p.x;q.z=p.z;}
  const k=Math.exp(-dt*9);
  const dx=(q.x-p.x)*k+vx*(1-k)/9,dz=(q.z-p.z)*k+vz*(1-k)/9;
  Object.assign(q,{x:p.x,y:p.y,z:p.z,crouch:p.crouch,grounded:false});
  m.move(q,dx,dz);
  return q;
}

// Only compensate networked casts for the first half of one observed
// round trip. The host still integrates collisions in ordinary fixed steps.
export function flightLead(m,p,input){
  const at=m.sentFrames?.[input?.ack%16];
  if(!p.human||!at||at.seq!==input.ack)return 0;
  const age=m.time-at.time;
  return age>0&&age<.35?Math.min(.08,age*.5):0;
}

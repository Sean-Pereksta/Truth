import {bodyHeight,eye} from './movement.js';

// The action end time is also present on guests. Work back from it so
// a heavy blow is still overhead during its warning and lands on the
// simulation tick, even when a guest misses the start of the animation.
export const clawWind=heavy=>heavy?.63:.32;
export const CLAW_RECOVERY=.24;

const limit=(x,a,b)=>Math.min(b,Math.max(a,x));
const stature=p=>p.isZombie&&p.kind!=='crawler'?1.9*(p.scale||1):bodyHeight(p);

// Pick the surface crossed by the sweep, including off-centre targets
// within its arc. Keep damage rules separate from the cosmetic hit zone.
export function swingContact(attacker,victim) {
  const dx=attacker.x-victim.x,dz=attacker.z-victim.z;
  const sin=Math.sin(attacker.yaw),cos=Math.cos(attacker.yaw);
  const h=stature(victim),size=h/1.9;
  const d=Math.max(.01,Math.hypot(dx,dz));
  const lateral=limit(dx*cos-dz*sin,-.255*size,.255*size);
  const line=attacker.y+eye(attacker)+Math.tan(attacker.pitch||0)*Math.max(.02,d-.22*size);
  const shoulder=Math.abs(lateral)>.155*size;
  const y=victim.y+limit(line-victim.y,.13*size,h*(shoulder?.746:.915));
  const leg=y-victim.y<h*.465;
  const span=leg?limit(lateral,-.168*size,.168*size):lateral;
  const depth=(leg?.143:shoulder?.149:.203)*size;
  return {x:victim.x+(dx*depth+dz*span)/d,y,z:victim.z+(dz*depth-dx*span)/d};
}

// Convert the event into the victim's joint frame once. Use it for the
// flinch and keep the spark attached during movement and delayed contact.
export function localHit(p,event,offsetX=0,offsetZ=0){
  const dx=event.x-p.x-offsetX,dz=event.z-p.z-offsetZ,dy=event.y-p.y;
  const s=Math.sin(p.yaw),c=Math.cos(p.yaw);
  const lateral=dx*c-dz*s,front=-dz*c-dx*s;
  const level=dy/stature(p),scale=p.kind==='crawler'?1:p.scale||1;
  const zone=p.kind==='crawler'&&!event.headshot&&Math.abs(lateral)>.177&&front>.04?'arm':
    event.headshot||level>.785?'head':level<.465?'leg':
    Math.abs(lateral)>.156*scale&&level>.54?'arm':'chest';
  const side=lateral<0?-1:1;
  const strength=limit(.53+event.damage/128,.63,1.32);
  return {zone,side,front:front<0?-1:1,strength,dx,dy,dz};
}

export function flinch(hit,age) {
  if(!hit||age<0||age>=.32)return 0;
  const t=age/.32;
  // A short snap, smaller overshoot, and an eased return.
  return hit.strength*Math.sin(t*Math.PI*1.63)*(1-t)*(1-t)*1.92;
}

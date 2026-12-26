import {tickTrack} from './keep-routes.js';
import {RUNG_SPACING} from './maps.js';
import {weaponSlot} from './loadouts.js';

// All heights are measured from a player's feet. A block fills [base, h].
// Rocks, floors and hanging platforms use the same solid for movement and sight.
const R=.38, HEIGHT=1.9, STEP=.35, EPS=1e-6;
const WARRIOR_PACE=1.2, AIR_RESPONSE=1.12, SLIDE_TIME=.65, SLIDE_COST=15;
// The body and pose use the same normalized time in local and remote views.
export const LEDGE_LIP=.60, LADDER_LIP=.8, ZOMBIE_GRIP=.10, ZOMBIE_LIP=.70;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const axis=v=>Number.isFinite(v)?clamp(v,-1,1):0;
const approach=(v,w,d)=>v+clamp(w-v,-d,d);
const smooth=t=>t*t*(3-2*t);
// Standing warriors can reach 40 cm above the head. Marked grips hang
// another 20 cm below the lip. Airborne grabs use the current feet height.
export const handReach=block=>HEIGHT+(block?.handhold ? .6 : .4);
export function climbLimit(block,ladder,zombie) {
  if(block?.disabled || block?.noClimb || (zombie && block?.station!=null)) return 0;
  return zombie ? 10 : ladder ? 12 : handReach(block);
}
const undead=p=>p.isZombie || p.kind==='climber' || p.kind==='crawler';
const prone=p=>p.downed || p.kind==='crawler';
export const bodyHeight=p=>prone(p) ? .7 : p.crouch || p.slide ? 1.18 : HEIGHT;
export const eye=p=>prone(p) ? .5 : p.crouch || p.slide ? .94 : 1.57;

// First fraction of a swept segment entering an expanded box. Include the
// underside of each slab so both vertical and horizontal paths work below it.
export function blockTime(b,x,y,z,dx,dy,dz,r=0) {
  if (b.disabled) return Infinity;
  const x0=b.x0-r, x1=b.x1+r, z0=b.z0-r, z1=b.z1+r, lo=(b.base??0)-r, hi=b.h+r;
  if ((x<x0 && x+dx<x0) || (x>x1 && x+dx>x1) ||
      (z<z0 && z+dz<z0) || (z>z1 && z+dz>z1) ||
      (y<lo && y+dy<lo) || (y>hi && y+dy>hi)) return Infinity;
  let entry=0, exit=1;
  if (dx) {
    const a=(x0-x)/dx, c=(x1-x)/dx;
    entry=Math.max(entry,Math.min(a,c)); exit=Math.min(exit,Math.max(a,c));
  }
  if (dz) {
    const a=(z0-z)/dz, c=(z1-z)/dz;
    entry=Math.max(entry,Math.min(a,c)); exit=Math.min(exit,Math.max(a,c));
  }
  if (dy) {
    const a=(lo-y)/dy, c=(hi-y)/dy;
    entry=Math.max(entry,Math.min(a,c)); exit=Math.min(exit,Math.max(a,c));
  }
  return entry<=exit ? entry : Infinity;
}

// Static footprints, live references. Opening a gate needs no reindexing.
// Each cell also covers the 1.5 m margin around its four edges for grabs.
const grids=new WeakMap(), empty=[];
const cell=n=>Math.floor(n/4), key=(i,j)=>i*65536+j;
export function nearBlocks(match,x,z) {
  const blocks=match.blocks;
  let g=grids.get(blocks);
  if (!g || g.count!==blocks.length) {
    g={count:blocks.length,cells:new Map()};
    for (const b of blocks) {
      for(let i=cell(b.x0-1.5);i<=cell(b.x1+1.5);i++)
        for(let j=cell(b.z0-1.5);j<=cell(b.z1+1.5);j++) {
          const k=key(i,j);
          if (!g.cells.has(k)) g.cells.set(k,[]);
          g.cells.get(k).push(b);
        }
    }
    grids.set(blocks,g);
  }
  return g.cells.get(key(cell(x),cell(z))) ?? empty;
}
const covers=(b,x,z)=>!b.disabled && x>b.x0-R+EPS && x<b.x1+R-EPS &&
  z>b.z0-R+EPS && z<b.z1+R-EPS;
const overlaps=(b,y,h)=>y<b.h-EPS && y+h>(b.base??0)+EPS;

export function canStand(match,x,y,z,h=HEIGHT) {
  if (Math.max(Math.abs(x),Math.abs(z))>match.edge-R+EPS || y<(match.map?.bed??0)-EPS) return false;
  for (const b of nearBlocks(match,x,z))
    if (covers(b,x,z) && overlaps(b,y,h)) return false;
  return true;
}
export function floorAt(match,x,z,ceiling=Infinity) {
  let y=match.map?.bed??0;
  for (const b of nearBlocks(match,x,z))
    if (b.h>y && b.h<=ceiling+EPS && covers(b,x,z)) y=b.h;
  return y;
}

export function resetMotion(p) {
  Object.assign(p,{
    stamina:100, rest:0, winded:false, climb:null, climbProgress:0, grounded:true, landing:0,
    crouch:false, slide:0, slideSpeed:0, slideCooldown:0, slideBuffer:0,
    heldCrouch:false, heldJump:false, noise:0, roll:0,
    takeoff:p.y, lateJump:0, queuedJump:0, jumpWindow:0, fatigue:0, momentum:0,
    climbs:p.climbs??0, distance:p.distance??0
  });
}

// Sweep each movement axis against the closest face. A shallow rise counts
// as a step only if the head clears the ceiling on both sides of the riser.
function shift(match,p,delta,alongX) {
  if (!delta) return;
  const radius=p.radius||R, height=p.radius?1.9*p.scale:bodyHeight(p);
  const keep=match.map?.keep;
  // A solid movement boundary leaves sight and projectiles through the ports.
  const edge=(keep&&!p.entry?keep.edge:match.edge)-radius;
  let x=alongX ? clamp(p.x+delta,-edge,edge) : p.x;
  let z=alongX ? p.z : clamp(p.z+delta,-edge,edge);
  // A pursuing monster commits to a traversal before crossing a shaft lip.
  if(keep&&p.isZombie&&!p.entry)for(const s of keep.shafts){
    if(p.y===s.h&&Math.abs(x-s.x)<1.7+radius&&Math.abs(z-s.z)<1.7+radius-EPS)return;
  }
  const blocks=nearBlocks(match,x,z);
  let step=false;
  for (const b of blocks) {
    if (b.disabled||x<=b.x0-radius+EPS||x>=b.x1+radius-EPS||
        z<=b.z0-radius+EPS||z>=b.z1+radius-EPS||!overlaps(b,p.y,height)) continue;
    if (p.grounded && b.h<=p.y+STEP+EPS) {step=true;continue;}
    if (alongX) x=delta>0 ? b.x0-radius : b.x1+radius;
    else z=delta>0 ? b.z0-radius : b.z1+radius;
  }
  if (step) {
    const floor=floorAt(match,x,z,p.y+STEP);
    if (floor>p.y) {
      if (!canStand(match,p.x,p.y,p.z,height+floor-p.y) ||
          !canStand(match,x,floor,z,height)) return;
      p.y=floor;
    }
  }
  p.x=x; p.z=z;
}

export function move(p,dx,dz) {
  if (p.climb) return;
  // Bound a substep to less than the diameter even for strong knockback.
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.32));
  for (let i=0;i<n;i++) {
    shift(this,p,dx/n,true);
    shift(this,p,dz/n,false);
    if (p.grounded) {
      const floor=floorAt(this,p.x,p.z,p.y);
      if (p.y-floor<=STEP+EPS) p.y=floor;
      else p.grounded=false;
    }
  }
}

const flowing=p=>p.active>0 && p.ability==='flow';
const canPay=(p,cost)=>p.stamina>=cost || flowing(p);
function pay(p,cost) {
  if (flowing(p)) return;
  p.stamina=Math.max(0,p.stamina-cost);
  p.rest=.8;
}
function noise(p,seconds) {
  p.noise=Math.max(p.noise,p.perk==='feather' ? seconds*.35 : seconds);
}

function startSlide(match,p,duck,moving,scale) {
  // Accept a movement key and slide tap on the same frame, but wait for
  // ground speed. Crouching in place never arms a slide for a later step.
  if (p.slideCooldown>EPS || !p.grounded || p.downed || p.stun || p.isZombie ||
      !canPay(p,SLIDE_COST)) {
    p.slideBuffer=0;
    return;
  }
  if (duck && (moving || p.speed>=2.25)) p.slideBuffer=.11;
  if (!p.slideBuffer || !(p.speed>=2.25)) return;
  pay(p,SLIDE_COST);
  p.slideBuffer=0;
  p.slide=SLIDE_TIME;
  p.slideCooldown=p.armor===4 && match.mode!=='gun' && match.mode!=='race' && match.mode!=='lava' ? 1.05 : 1.45;
  // Keep speed in base units so slows and boosts still apply mid-slide.
  p.slideSpeed=Math.min(p.passives.sprint*1.88,p.speed/scale+5.3+.65*p.momentum);
  p.momentum=0;
  noise(p,.55);
}

function steerSlide(p,dx,dz,scale,dt) {
  // Turn the existing velocity gradually, even if the player looks away.
  // Without directional input the initial heading is preserved.
  const x=p.vx/p.speed, z=p.vz/p.speed;
  const turn=(x*dz-z*dx)*1.65*dt, c=Math.cos(turn), s=Math.sin(turn);
  const pace=p.slideSpeed*scale*(.42+.58*p.slide/SLIDE_TIME);
  p.vx=(x*c-z*s)*pace;
  p.vz=(x*s+z*c)*pace;
  return pace;
}
// Sweep the entire footprint along a horizontal leg of a climb, including
// diagonal approaches.
function clearPull(match,x,y,z,toX,toZ,height) {
  if(!canStand(match,toX,y,toZ,height))return false;
  for(const b of nearBlocks(match,x,z))
    if(overlaps(b,y,height)&&blockTime(b,x,b.h,z,toX-x,0,toZ-z,R-EPS)!==Infinity)return false;
  return true;
}

// A running grab can approach the wall while rising, but only over the
// part of the path with clearance for the entire body throughout the lift.
function clearApproach(match,p,x,y,z,height) {
  let fraction=1;
  for(const b of nearBlocks(match,p.x,p.z)) {
    if(overlaps(b,p.y,y-p.y+height))
      fraction=Math.min(fraction,blockTime(b,p.x,b.h,p.z,x-p.x,0,z-p.z,R));
  }
  return fraction;
}

function climbScale(p,ladder) {
  if(undead(p)) return p.kind==='climber' ? 1 : p.kind==='crawler' ? 1.8 : 1.35;
  return (p.perk==='goat' ? .72 : 1)*(ladder ? .82 : 1);
}

// A crawler drags its weight up in three pulls. Hands move between pulls
// while the body is nearly still, using only the synchronized climb progress.
const pullCycle=6*Math.PI;
export const zombieClimbPhase=t=>pullCycle*clamp((t-ZOMBIE_GRIP)/(ZOMBIE_LIP-ZOMBIE_GRIP),0,1);
function climbWall(p,c,t) {
  const grip=smooth(Math.min(1,t/ZOMBIE_GRIP));
  const phase=zombieClimbPhase(t);
  const rise=p.kind==='crawler' ? (phase-.88*Math.sin(phase))/pullCycle : smooth(phase/pullCycle);
  const pull=smooth(Math.max(0,(t-ZOMBIE_LIP)/(1-ZOMBIE_LIP)));
  p.x=c.fromX+(c.gripX-c.fromX)*grip+(c.x-c.gripX)*pull;
  p.z=c.fromZ+(c.gripZ-c.fromZ)*grip+(c.z-c.gripZ)*pull;
  p.y=c.fromY+(c.y-c.fromY)*rise;
}

// The same face and offset used to draw the rails also define the approach,
// the vertical track and the top landing. No grabs from behind or below.
function ladderAt(match,p,dx,dz,allowDeck) {
  const height=bodyHeight(p), zombie=undead(p);
  // Only the three interior tracks are climbable from inside the keep.
  // Walk or jump into the rails, with the same hang/drop controls as outdoors.
  if(match.map?.keep&&!zombie){
    for(const s of match.map.keep.shafts){
      const {ladder}=s, out=(p.z-ladder.z)*ladder.nz;
      if(p.y<s.y-EPS||p.y>=s.h-STEP||out<.37||out>1.18||Math.abs(p.x-s.x)>.8||
          dz*ladder.nz>-.55*Math.hypot(dx,dz)||dz*ladder.nz>-.18||
          !match.zstate.open.includes(s.station))continue;
      const gripZ=ladder.z+Math.min(.56,out)*ladder.nz;
      if(!canStand(match,s.x,p.y,gripZ,s.h-p.y+height))continue;
      const rise=s.h-p.y;
      return {kind:'ladder',ladder,fromX:p.x,fromY:p.y,fromZ:p.z,
        gripX:s.x,gripZ,x:s.x,y:s.h,z:ladder.z-.96*ladder.nz,
        cost:0,hang:1.25,duration:(.45+rise/5.5)*climbScale(p,true)};
    }
    return null;
  }
  for(const block of nearBlocks(match,p.x,p.z)){
    if(!block.ladders || block.disabled || block.noClimb || block.h<=p.y+STEP)continue;
    if(zombie && (block.h-p.y>climbLimit(block,true,true)+EPS ||
        (!allowDeck && block.base>=p.y+height-EPS))) continue;
    for(const ladder of block.ladders){
      const {x,z,nx,nz,base,h}=ladder;
      const out=(p.x-x)*nx+(p.z-z)*nz, side=(p.z-z)*nx-(p.x-x)*nz;
      if(out<.08 || out>.93 || Math.abs(side)>.61 || p.y<base-STEP ||
          dx*nx+dz*nz>-.18 || dx*nx+dz*nz>-.55*Math.hypot(dx,dz))continue;
      const gripX=x+.56*nx,gripZ=z+.56*nz,landX=x-.32*nx,landZ=z-.32*nz;
      if(!clearPull(match,p.x,p.y,p.z,gripX,gripZ,height) ||
          !canStand(match,gripX,p.y,gripZ,h-p.y+height) ||
          !clearPull(match,gripX,h,gripZ,landX,landZ,height))continue;
      const rise=h-p.y;
      return {kind:'ladder',block,ladder,cost:zombie?0:20,
        fromX:p.x,fromY:p.y,fromZ:p.z,gripX,gripZ,x:landX,y:h,z:landZ,
        duration:(.48+rise*.43)*climbScale(p,true),hang:1.25};
    }
  }
  return null;
}

// Ease into a steady climbing pace, then slow down for the pull-over.
// The small lift between rungs follows distance, so pausing freezes the pose.
function climbLadder(p,c,t) {
  const align=smooth(Math.min(1,t/.095)), pull=smooth(clamp((t-LADDER_LIP)/(1-LADDER_LIP),0,1));
  const u=clamp((t-.095)/(LADDER_LIP-.095),0,1), a=.12;
  const rise=(u<a?u*u/(2*a):u>1-a?1-a-(1-u)**2/(2*a):u-a/2)/(1-a);
  p.x=c.fromX+(c.gripX-c.fromX)*align+(c.x-c.gripX)*pull;
  p.z=c.fromZ+(c.gripZ-c.fromZ)*align+(c.z-c.gripZ)*pull;
  const y=c.fromY+(c.y-c.fromY)*rise;
  p.y=y-.012*Math.sin(2*Math.PI*(y-c.ladder.base)/RUNG_SPACING)*Math.sin(Math.PI*rise);
}

function ledge(match,p,dx,dz,allowDeck) {
  let best=null, reach=.46;
  const zombie=undead(p), height=bodyHeight(p);
  for (const b of nearBlocks(match,p.x,p.z)) {
    const rise=b.h-p.takeoff;
    if (b.disabled || b.h<=p.y+EPS || b.noClimb) continue;
    // A crawler follows a low tunnel unless the route calls for its roof.
    if(zombie && !allowDeck && b.base>=p.y+height-EPS) continue;
    // Catch the far edge of a nearly missed running jump, even when the
    // destination is level with takeoff. Walking off a ledge never grabs it.
    if (rise<=STEP+EPS && !(p.jumpWindow>0 && p.vy<0)) continue;
    // Ray against the four reachable faces. Don't turn to grab a nearby wall
    // or pull someone through a platform from directly underneath it.
    let t=-Infinity, side;
    if (dx>.12 && p.x<=b.x0-R+EPS) {t=(b.x0-R-p.x)/dx;side='west';}
    if (dx<-.12 && p.x>=b.x1+R-EPS) {t=(b.x1+R-p.x)/dx;side='east';}
    if (dz>.12 && p.z<=b.z0-R+EPS && (b.z0-R-p.z)/dz>t) {t=(b.z0-R-p.z)/dz;side='north';}
    if (dz<-.12 && p.z>=b.z1+R-EPS && (b.z1+R-p.z)/dz>t) {t=(b.z1+R-p.z)/dz;side='south';}
    if (!side || t>reach || !covers(b,p.x+(t+.01)*dx,p.z+(t+.01)*dz)) continue;
    // Jump height counts toward reach. A wall is grabbable at the apex
    // only if the hands actually get there, including on a fatigued jump.
    const ladder=!b.ladders && (b.ladder===true || b.ladder===side);
    if (b.h-p.y>(p.strain===5&&p.morph&&!b.noClimb?6:climbLimit(b,ladder,zombie))+EPS) continue;
    const insetX=Math.min(.25,(b.x1-b.x0)/2), insetZ=Math.min(.25,(b.z1-b.z0)/2);
    const x=clamp(p.x+t*dx,b.x0+insetX,b.x1-insetX);
    const z=clamp(p.z+t*dz,b.z0+insetZ,b.z1-insetZ);
    // Line the body up at the solid face before ascending, including a
    // diagonal grab on a corner. Both horizontal legs must sweep clear.
    const gripX=!zombie ? p.x : side==='west' ? b.x0-R : side==='east' ? b.x1+R : x;
    const gripZ=!zombie ? p.z : side==='north' ? b.z0-R : side==='south' ? b.z1+R : z;
    if ((zombie && !clearPull(match,p.x,p.y,p.z,gripX,gripZ,height)) ||
        !canStand(match,gripX,p.y,gripZ,b.h-p.y+height) ||
        !clearPull(match,gripX,b.h,gripZ,x,z,height)) continue;
    reach=t;
    const kind=rise<=.85 ? 'vault' : rise<=1.5 ? 'mantle' : ladder ? 'ladder' : 'grab';
    const cost=zombie ? 0 : rise<=.85 ? 6 : rise<=1.5 ? 12 : 20;
    const duration=zombie||ladder
      ? (rise<=.85 ? .35 : rise<=1.5 ? .54 : .82+Math.max(0,rise-2.1)*.26)
      : (rise<=.85 ? .21 : rise<=1.5 ? .31 : .46+Math.max(0,rise-2.1)*.14);
    best={kind,cost,block:b,x,z,y:b.h,fromX:p.x,fromZ:p.z,fromY:p.y,gripX,gripZ,
      duration:duration*climbScale(p,ladder),hang:1.25};
  }
  if(best && !zombie) best.lead=clearApproach(match,p,best.x,best.y,best.z,height);
  return best;
}

function climb(match,p,f,dt) {
  const c=p.climb;
  p.speed=p.vx=p.vz=p.vy=0;
  p.sprint=p.aim=p.grounded=false;
  p.rest=.8;
  if (f<-.15 || p.downed || c.block?.disabled || c.block?.noClimb || c.hang<=0 ||
      !canStand(match,c.x,c.y,c.z,bodyHeight(p))) {
    p.climb=null;
    p.climbProgress=0;
    return;
  }
  const zombie=undead(p);
  if (!zombie && (c.ladder ? p.climbProgress<LADDER_LIP : p.climbProgress>=.22 && p.climbProgress<LEDGE_LIP) &&
      f<.1 && c.kind!=='vault') {
    c.hang-=dt;
    return;
  }
  const t=p.climbProgress=Math.min(1,p.climbProgress+dt/c.duration);
  if(zombie) climbWall(p,c,t);
  else if(c.ladder) climbLadder(p,c,t);
  else {
    const pull=c.lead*smooth(t)+(1-c.lead)*smooth(Math.max(0,(t-LEDGE_LIP)/(1-LEDGE_LIP)));
    p.y=c.fromY+(c.y-c.fromY)*smooth(Math.min(1,t/LEDGE_LIP));
    p.x=c.fromX+(c.x-c.fromX)*pull;
    p.z=c.fromZ+(c.z-c.fromZ)*pull;
  }
  if (t>=1) {
    p.x=c.x; p.y=c.y; p.z=c.z;
    p.climbs++;
    p.climb=null;
    p.climbProgress=0;
    p.grounded=true;
    p.landing=.1;
    p.momentum=.45;
    if(c.exitX!=null&&f>.1&&c.hang===1.25){
      p.vx=c.exitX;p.vz=c.exitZ;p.speed=Math.hypot(p.vx,p.vz);
    }
    noise(p,.3);
  }
}

function vertical(match,p,dt) {
  const height=bodyHeight(p), wasGrounded=p.grounded;
  let y=p.y+p.vy*dt-10*dt*dt;
  p.vy-=20*dt;
  const floor=floorAt(match,p.x,p.z,p.y);
  if (y>p.y) {
    for (const b of nearBlocks(match,p.x,p.z)) {
      if (b.base>=p.y+height-EPS && b.base<y+height && covers(b,p.x,p.z)) {
        y=b.base-height;
        p.vy=0;
      }
    }
  }
  p.grounded=y<=floor+EPS;
  if (p.grounded) {
    if (!wasGrounded && p.vy< -3) {
      const hard=p.vy< -7;
      p.landing=(hard ? .35 : .1)*(p.roll>0 || p.perk==='acrobat' ? .25 : 1);
      if (hard) p.momentum=p.roll>0 ? .7 : 0;
      noise(p,hard ? .55 : .24);
    }
    p.y=floor;
    p.vy=p.jumpWindow=0;
  } else p.y=y;
}

export function walk(p,input,dt) {
  if(p.climb?.track){tickTrack(p,dt);return;}
  if (Number.isFinite(input.yaw)) p.yaw=input.yaw;
  if (Number.isFinite(input.pitch)) p.pitch=clamp(input.pitch,-1.43,1.43);
  const f=axis(input.forward), r=axis(input.right);
  const jump=input.jump && !p.heldJump, duck=input.crouch && !p.heldCrouch;
  p.heldJump=!!input.jump;
  p.heldCrouch=!!input.crouch;
  p.landing=Math.max(0,p.landing-dt);
  p.noise=Math.max(0,p.noise-dt);
  p.slide=p.downed || p.stun || !p.speed ? 0 : Math.max(0,p.slide-dt);
  p.slideCooldown=Math.max(0,p.slideCooldown-dt);
  p.slideBuffer=Math.max(0,p.slideBuffer-dt);
  p.roll=duck ? .21 : Math.max(0,p.roll-dt);
  p.rest=Math.max(0,p.rest-dt);
  p.fatigue=Math.max(0,p.fatigue-.55*dt);
  p.jumpWindow=Math.max(0,p.jumpWindow-dt);
  const {x,z}=p;
  if (!p.climb) {
    p.grounded=p.vy===0 && Math.abs(floorAt(this,p.x,p.z,p.y)-p.y)<EPS;
    if (p.grounded) p.takeoff=p.y;
    p.aim=!!input.aim && !p.downed;
    const scale=(p.moveScale??1)*(p.isZombie ? 1 : WARRIOR_PACE);
    startSlide(this,p,duck,f*f+r*r>.36,scale);
    p.crouch=!!(input.crouch || p.slide || prone(p) || !canStand(this,p.x,p.y,p.z));
    const c=Math.cos(p.yaw), s=Math.sin(p.yaw), length=Math.max(1,Math.hypot(f,r));
    const dx=(c*r-s*f)/length, dz=(-s*r-c*f)/length;
    const zombie=undead(p);
    if(!zombie){
      p.lateJump=p.grounded?.10:Math.max(0,(p.lateJump||0)-dt);
      p.queuedJump=jump?.12:Math.max(0,(p.queuedJump||0)-dt);
    }
    // After a shove, turn back and press jump to catch a reachable lip.
    // Reuse the mantle sweep and stamina cost. This grants no upward velocity.
    if(!zombie&&!p.grounded&&!p.push&&p.queuedJump>0&&this.time-p.shovedAt<=.38)
      p.jumpWindow=Math.max(p.jumpWindow,.09);
    const takeoff=!zombie && p.queuedJump>0 && p.lateJump>EPS && !p.slide && !p.stun;
    if(takeoff)p.lateJump=p.queuedJump=0;
    // Route intent permits a roof approach but never launches a zombie
    // into an ordinary jump before its feet reach the wall.
    const ready=zombie ? p.grounded && input.climb!==false && !p.downed &&
      (!p.crouch || p.kind==='crawler') : !p.crouch;
    if (ready && f>.1 && !p.stun && !p.push) {
      const grab=takeoff || p.jumpWindow>0 || zombie || p.strain===5&&p.morph;
      const allowDeck=input.climb || input.jump;
      const target=ladderAt(this,p,dx,dz,allowDeck) || (grab && ledge(this,p,dx,dz,allowDeck));
      if (target && canPay(p,target.cost)) {
        // Cache forward momentum through short mantles, never a ladder or hang.
        if(!zombie&&!target.ladder&&!p.slide&&target.kind!=='grab'){
          const carry=Math.min(3.6,Math.max(0,p.vx*dx+p.vz*dz)*.55);
          target.exitX=dx*carry;target.exitZ=dz*carry;
        }
        p.climb=target;
        p.queuedJump=0;
        p.climbProgress=0;
        p.jumpWindow=0;
        pay(p,target.cost);
      }
    }
    if (!p.climb) {
      if (takeoff && !p.downed && canPay(p,8)) {
        pay(p,8);
        p.vy=5.94*(1-.23*p.fatigue);
        p.fatigue=Math.min(1,p.fatigue+.75);
        p.jumpWindow=.68;
        p.grounded=false;
      }
      // Wait for a useful burst after exhaustion instead of alternating
      // between single sprint ticks and the stamina cooldown.
      if (p.stamina<=EPS) p.winded=true;
      if (p.stamina>=12) p.winded=false;
      const melee=!p.isZombie && weaponSlot(p.weapon)===2;
      p.sprint=!!input.sprint && f>.1 && !p.aim && !p.crouch &&
        (!input.fire || melee) && (!p.winded || flowing(p));
      if (p.sprint && p.grounded) {
        pay(p,dt*(p.perk==='marathon' ? 4 : 6));
        p.momentum=Math.min(1,p.momentum+dt*1.5);
      } else if (p.grounded) p.momentum=Math.max(0,p.momentum-dt*2);
      const {walk,sprint}=p.passives;
      const carry=!p.grounded && f>.1 ? p.momentum*(sprint-walk) : 0;
      const speed=p.downed ? 1.35 : (p.sprint ? sprint : walk+carry) *
        (p.crouch && !prone(p) ? .53 : p.aim ? .63 : 1)*scale;
      const pace=speed*(1-Math.max(0,p.landing-.1)*2);
      // The same response time applies to diagonal and axial movement.
      // Keep the old airborne steering and creature/crawl acceleration.
      const runner=p.grounded&&!p.isZombie&&!p.downed;
      const response=p.isZombie||p.downed?1:AIR_RESPONSE;
      const accel=dt*response*(p.grounded?49:p.momentum>.3&&f<.1?6:23);
      let slidePace=0;
      if (p.slide) {
        slidePace=steerSlide(p,dx,dz,scale,dt);
      } else if(runner){
        const ax=dx*pace-p.vx,az=dz*pace-p.vz;
        const braking=!(f||r)||p.vx*dx+p.vz*dz<0;
        const limit=Math.max(p.speed||0,pace,(braking?sprint:walk)*scale)*dt/(braking?.10:.12);
        const blend=Math.min(1,(limit+EPS)/Math.max(Math.hypot(ax,az),EPS));
        p.vx+=ax*blend;
        p.vz+=az*blend;
      } else {
        p.vx=approach(p.vx,dx*pace,accel);
        p.vz=approach(p.vz,dz*pace,accel);
      }
      vertical(this,p,dt);
      move.call(this,p,p.vx*dt,p.vz*dt);
      p.vx=(p.x-x)/dt;
      p.vz=(p.z-z)/dt;
      p.speed=Math.hypot(p.vx,p.vz);
      if (p.slide) {
        // A direct impact ends the slide. On a glancing hit keep only the
        // velocity along the wall, so collisions cannot restore momentum.
        if (!p.grounded || p.speed<slidePace*.5 || p.speed<1) p.slide=0;
        else p.slideSpeed*=Math.min(1,p.speed/slidePace);
      }
      if (p.grounded && p.speed>1.5 && !p.crouch) noise(p,p.sprint ? .38 : .12);
      if (!p.rest) p.stamina=Math.min(100,p.stamina+dt*(p.perk==='gladiator' ? 24 : 16));
    }
  }
  if (p.climb) climb(this,p,f,dt);
  p.distance+=Math.hypot(p.x-x,p.z-z);
}

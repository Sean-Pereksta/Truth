import { fortBlocksActor, fortGround, fortFootprint, FORT_STEP_HEIGHT } from "./solo-forts.js";

const clamp = t => Math.min(1, Math.max(0, t));
const ease = t => t * t * (3 - 2 * t);
const stance = actor => actor?.crouch ? 1.17 : 1.64;

export function canStand(game, x, z, padding, actor, feet) {
  if (actor && feet === undefined) {
    feet = fortGround(game, x, z, actor.y + FORT_STEP_HEIGHT);
    if (feet > actor.y + FORT_STEP_HEIGHT) return false;
    if (actor.jump > 0) feet = Math.max(feet, actor.y);
  }
  const height = stance(actor);
  if (!game.map.canOccupy(x, z, game.removed, feet, height, padding)) return false;
  const head = feet + height;
  for (const p of game.pieces) {
    if (!game.removed.has(p.propIndex) && fortBlocksActor(p, x, z, padding, feet, head)) return false;
  }
  return true;
}

function pose(plan, t) {
  const reach = ease(clamp((t - .49) * 2.4));
  const up = ease(clamp(t * 1.95)), down = ease(clamp((t - .87) / .13));
  return { x: plan.x + plan.dx * reach, z: plan.z + plan.dz * reach,
    y: plan.y + plan.rise * up - plan.drop * down };
}

function free(game, actor, point) {
  return game.map.heightAt(point.x, point.z) <= point.y + .055 &&
    canStand(game, point.x, point.z, .28, actor, point.y);
}

// Sweep up first, then across the lip and down. Both the full body path
// and the final foothold must be clear before any stamina is charged.
export function tryClimb(game, actor) {
  if (actor.mantle || actor.falling || actor.stamina < 5 || actor.dodge > 0 || actor.windup > 0 || actor.stagger > 0) return false;
  const { x, y, z, yaw } = actor;
  const ux = Math.sin(yaw), uz = Math.cos(yaw);
  const nearby = game.pieces.filter(p => !p.open && !game.removed.has(p.propIndex) &&
    Math.abs(x-p.x) < 4 && Math.abs(z-p.z) < 4);
  let vault = 0, ladder = false;
  for (let dist = .18; dist < 1.96; dist += .1) {
    const tx = x + dist*ux, tz = z + dist*uz;
    const top = fortGround(game, tx, tz, y + 2.51);
    for (const p of nearby) {
      if (!fortFootprint(p, tx, tz, .06)) continue;
      if (p.id === "ladder") ladder = true;
      if (["barricade","half_wall"].includes(p.id)) vault = Math.max(vault, p.y + p.h - y);
    }
    const rise = Math.max(vault, top-y);
    if (rise < .44 || rise > 2.51 || top < y-.5 || (dist > 1.6 && !vault && !ladder)) continue;
    if (!canStand(game, tx, tz, .29, actor, top) || game.actors.some(other => other !== actor && other.alive &&
      Math.hypot(other.x-tx,other.z-tz)<.52 && Math.abs(other.y-top)<1.5)) continue;
    const cost = ladder || rise <= 1.2 ? 5 : rise <= 1.8 ? 10 : 18;
    if (actor.stamina < cost) return false;
    const plan = { x, y, z, dx: tx-x, dz: tz-z, rise: rise+.08, drop: y+rise+.08-top,
      elapsed: 0, duration: ladder ? .68 : .22 + .21 * rise };
    let blocked = false;
    for (let i=1; i<=26; i++) {
      if (!free(game,actor,pose(plan,i/26))) { blocked=true; break; }
    }
    if (blocked) continue;
    actor.mantle = plan;
    actor.climb = .001;
    actor.stamina -= cost;
    actor.guard = false;
    actor.verticalSpeed = actor.jump = 0;
    if (actor === game.player) {
      game.cancelCharge();
      game.hold.delete("attack");
      game.cancelRepair();
    }
    game.rivalNoise(actor, ladder ? 9 : 13, "footsteps");
    return true;
  }
  return false;
}

export function climbStep(game, actor, dt) {
  const plan = actor.mantle;
  const hang = actor === game.player && plan.rise > 1.3 && game.input.crouch && !plan.finish;
  if (hang && plan.elapsed + dt >= .32 * plan.duration) {
    actor.hanging = true;
    actor.stamina = Math.max(0, actor.stamina - dt*8);
    plan.elapsed = .32 * plan.duration;
    if (game.input.forward < -.45 || actor.stamina <= 0) {
      actor.hanging = false;
      actor.mantle = null;
      actor.climb = 0;
      return;
    }
    // Move along a continuous lip only. Test both the handhold and the landing.
    const side = (game.input.right || 0) * dt * 1.55;
    if (side) {
      const len = Math.hypot(plan.dx, plan.dz);
      const shifted = { ...plan, x: plan.x + side*plan.dz/len, z: plan.z - side*plan.dx/len };
      const end = pose(shifted,1);
      if (Math.abs(fortGround(game,end.x,end.z,end.y+.05)-end.y)<.08 &&
          [0,.32,.5,.65,.75,.85,1].every(t=>free(game,actor,pose(shifted,t)))) {
        plan.x=shifted.x; plan.z=shifted.z;
      }
    }
  } else {
    actor.hanging = false;
    plan.elapsed += dt;
  }
  const t = clamp(plan.elapsed / plan.duration);
  const point = pose(plan, t);
  actor.speed = 0;
  actor.climb = t;
  if (!free(game, actor, point) || t === 1 && Math.abs(fortGround(game,point.x,point.z,point.y+.05)-point.y)>.09) {
    // A gate closed or a support vanished. Never complete a stale climb.
    if (free(game, actor, plan)) Object.assign(actor,{x:plan.x,y:plan.y,z:plan.z});
  } else {
    Object.assign(actor,point);
    if (t<1) return;
  }
  actor.hanging = false;
  actor.climb = 0;
  actor.mantle = null;
}

function restore(game, actor) {
  const {x,z,y} = actor;
  // Only recover from true penetration. Walking into a wall is legal and
  // must never teleport someone out of an enclosure or through a gate.
  if (Number.isFinite(x+y+z) && free(game,actor,actor)) return;
  const safe = actor.lastStand;
  if (safe && (!Number.isFinite(x+y+z) || Math.hypot(safe.x-x,safe.z-z)<.85) && free(game,actor,safe) &&
      Math.abs(fortGround(game,safe.x,safe.z,safe.y+.05)-safe.y)<.06) {
    Object.assign(actor,safe);
    return;
  }
  for (let radius=0; radius<=5; radius+=.15) {
    for (let n=0; n<24; n++) {
      const tx=x+Math.sin(n*Math.PI/12)*radius, tz=z+Math.cos(n*Math.PI/12)*radius;
      const point={x:tx,z:tz,y:fortGround(game,tx,tz,y+.45)};
      if (!free(game,actor,point)) continue;
      if (game.pieces.some(p=>!p.open && !game.removed.has(p.propIndex) &&
          !fortFootprint(p,x,z,.28) && crosses(p,x,z,tx,tz,point.y))) continue;
      Object.assign(actor,point);
      actor.jump=actor.verticalSpeed=0;
      return;
    }
  }
}

function crosses(p,x,z,tx,tz,y) {
  const steps=Math.ceil(Math.hypot(tx-x,tz-z)/.1);
  for(let i=1;i<=steps;i++) if(fortBlocksActor(p,x+(tx-x)*i/steps,z+(tz-z)*i/steps,.1,y,y+1.64)) return true;
  return false;
}

export function travel(game, actor, right, forward, seconds, speed) {
  if (actor.mantle) return;
  restore(game, actor);
  const oldX=actor.x,oldZ=actor.z;
  const stride = seconds*speed*(1-.23*(actor.strain || 0))/Math.max(1,Math.hypot(right,forward));
  const dx=(Math.sin(actor.yaw)*forward+Math.cos(actor.yaw)*right)*stride;
  const dz=(Math.cos(actor.yaw)*forward-Math.sin(actor.yaw)*right)*stride;
  const steps = Math.max(1,Math.ceil(Math.hypot(dx,dz)/.145));
  const jump = actor.jump || 0;
  let ground = fortGround(game,oldX,oldZ,actor.y+.08);
  const walk=(x,z)=>{
    const base = fortGround(game,x,z,ground+FORT_STEP_HEIGHT);
    if (base > ground + FORT_STEP_HEIGHT) return false;
    const feet = actor.falling ? Math.max(base, actor.y) : base + jump;
    if (!canStand(game,x,z,.28,actor,feet)) return false;
    actor.x=x; actor.z=z; actor.y=feet; ground=base;
    return true;
  };
  for(let i=0;i<steps;i++){
    const x=actor.x+dx/steps,z=actor.z+dz/steps;
    if (walk(x,z)) continue;
    if (dx) walk(x,actor.z);
    if (dz) walk(actor.x,z);
  }
  if (!free(game, actor, actor)) restore(game,actor);
  if (!jump && !actor.falling && !actor.swimming && free(game,actor,actor)) {
    actor.lastStand ??= {};
    actor.lastStand.x=actor.x;actor.lastStand.y=actor.y;actor.lastStand.z=actor.z;
  }
  actor.speed=Math.hypot(actor.x-oldX,actor.z-oldZ)/Math.max(.001,seconds);
  actor.anim+=(1+actor.speed*1.15)*seconds;
}

// Integrate once per tick, independent of how many horizontal sweeps a dodge used.
export function settleDescent(game, actor, previousY, dt) {
  if (actor.mantle || actor.jump > 0 || actor.climb) return;
  const {x,z} = actor;
  const deck = fortGround(game,x,z,Math.max(previousY,actor.y)+.08);
  const surface = game.map.surfaceAt(x,z);
  const floor = Math.max(deck, surface - (actor.crouch ? .73 : 1.18));
  const deep = floor > deck + .02;
  actor.swimming = deep && previousY <= floor + .5;
  if (actor.swimming && canStand(game,x,z,.28,actor,floor)) {
    actor.y = floor;
    actor.falling = null;
    return;
  }
  if (!actor.falling && previousY - floor <= .54) return;
  const fall = actor.falling ||= { top: previousY, velocity: 0 };
  fall.velocity = Math.min(22,fall.velocity + dt*19);
  const next = Math.max(floor, previousY - dt*fall.velocity);
  if (!canStand(game,x,z,.28,actor,next)) {
    actor.falling = null;
    restore(game,actor);
    return;
  }
  actor.y = next;
  if (next > floor + .01) return;
  actor.falling = null;
  const height = fall.top-floor;
  if (height < 3.2 || deep) return;
  const rolled = actor.crouch && actor.speed > .5 && actor.stamina >= 8;
  if (rolled) actor.stamina -= 8;
  game.damage(actor, Math.min(60,(height-3.2)*8)*(rolled ? .3 : 1));
  if (rolled && actor === game.player) game.say("Rolled on landing", .65);
}

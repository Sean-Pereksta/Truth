'use strict';
// Kills settle once, on contact. A separate presentation list keeps the
// four hand-drawn frames alive after collision and targeting let go.
const fallen = [];
let victory = null;
function clearFalls() {
  fallen.length = 0;
  victory = null;
}
const defeatIndex = (f) =>
  f.boss?.keeper ? 32 + f.boss.index : f.retainer ? 24 + f.retainer.index : arts(f);
const enemyHeight = (f) =>
  f.boss?.keeper
    ? 172
    : f.boss
      ? f.boss.major
        ? 157
        : 114
      : f.retainer
        ? 106
        : f.elite
          ? 109
          : f.role === 'shield'
            ? 86
            : 75;
function fall(f, angleOfHit = f.aim + PI) {
  if (f.falling) return;
  f.falling = true;
  f.hp = 0;
  f.cast = f.rush = 0;
  f.attack = null;
  const h = enemyHeight(f),
    facing = cos(f.aim) < 0 ? -1 : 1;
  const travel = f.boss ? 9 : 18;
  const end = { x: f.x, y: f.y };
  slide(end, cos(angleOfHit) * travel, sin(angleOfHit) * travel, f.rad);
  const d = {
    x: f.x,
    y: f.y,
    ox: f.x,
    oy: f.y,
    end,
    age: 0,
    h,
    facing,
    stamp: false,
    actor: f,
    sheet: 'fall' + defeatIndex(f),
    duration: f.boss ? 1.29 : f.elite ? 1.11 : f.decoy ? 0.54 : 0.89,
  };
  fallen.push(d);
}
function afterVictory(f, id, origin, boss, duplicate = 0) {
  const focus = fallen.find((d) => d.actor === f);
  victory = { focus, id, origin, boss, duplicate, delay: focus ? focus.duration + 0.02 : 0 };
  for (const p of squad()) {
    const m = motionOf(p);
    m.buffer =
      m.charge =
      m.burst =
      m.recoil =
      m.leap =
      m.shake =
      m.hit =
      m.freeze =
      m.swing =
      m.dash =
      m.spin =
        0;
    m.walk = false;
  }
}
function defeatPose(d) {
  const u = d.age / d.duration;
  return u < 0.165 ? 0 : u < 0.34 ? 1 : u < 0.5 ? 2 : 3;
}
function stepFalls(dt) {
  for (let j = fallen.length - 1; j >= 0; j--) {
    const d = fallen[j];
    d.age += dt;
    const t = 1 - (1 - min(1, d.age / (d.duration * 0.35))) ** 2;
    d.x = d.ox + (d.end.x - d.ox) * t;
    d.y = d.oy + (d.end.y - d.oy) * t;
    if (!d.stamp && defeatPose(d) === 3) {
      d.stamp = true;
      fx(
        d.x + d.facing * d.h * 0.36,
        d.y,
        d.actor.boss?.keeper ? '#faeabd' : '#e9c29c',
        d.actor.boss ? 14 : 6,
        d.actor.boss ? 115 : 81,
      );
      if (d.actor.boss) {
        shake(4);
        tone('wood');
      }
    }
    if (d.age >= d.duration) fallen.splice(j, 1);
  }
}
// The team is safe during the final beat. Waiting until the last frame
// prevents the victory panel from covering the actual finishing blow.
function victoryBeat(dt) {
  if (!victory) return false;
  P.shake = max(0, P.shake - dt * 20);
  stepTraces(dt);
  victory.delay -= dt;
  if (victory.delay <= 0) {
    const { id, origin, boss, duplicate } = victory;
    victory = null;
    reveal(id, origin, boss, duplicate);
  }
  return true;
}
function drawFall(d) {
  const row = art[d.sheet],
    cell = row.height,
    frame = defeatPose(d);
  const u = d.age / d.duration,
    h = d.h,
    w = h * 1.37;
  const lift = u < 0.21 ? sin((u / 0.21) * PI) * h * 0.047 : 0;
  const alpha = clamp((1 - u) / 0.24, 0, 1) * (d.actor.decoy ? 0.61 : 1);
  c.save();
  c.globalAlpha = alpha;
  c.translate(d.x, d.y * D);
  oval(0, 1, h * (0.4 + 0.18 * min(1, u * 2)), h * 0.112, '#100b1bb8');
  if (d.facing > 0) c.scale(-1, 1);
  const effect =
    u < 0.065
      ? 'brightness(1.5) sepia(.17)'
      : d.actor.boss && !d.actor.boss.major
        ? 'hue-rotate(' + ((d.actor.boss.id % 5) + 1) * 36 + 'deg)'
        : '';
  c.drawImage(colored(row, effect), cell * frame, 0, cell, cell, -w * 0.48, -w + 1 - lift, w, w);
  c.restore();
}

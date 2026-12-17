'use strict';
// The door jamb is part of the wall. Animate only the leaves inside the
// opening. Coordinates are percentages of the original, unscaled gate art.
// Each row gives left jamb, crown, spring line, sill and arch curvature.
const portals = [
  [24, 40, 62, 98, 0.61],
  [22, 32, 61, 98, 0.58],
  [24, 25, 50, 97, 0.77],
  [26, 22, 51, 97, 0.92],
  [20, 30, 58, 97, 0.77],
  [25, 25, 46, 98, 0.88],
  [25, 30, 53, 97, 0.77],
  [26, 27, 54, 98, 0.95],
  [28, 39, 57, 98, 0.87],
];
const gateTints = [
  '255,140,55',
  '255,210,113',
  '75,246,237',
  '219,249,97',
  '255,204,89',
  '218,132,255',
  '239,240,129',
  '117,221,255',
  '255,191,88',
];
function unlockGate(u) {
  if (u.won) return;
  u.won = true;
  u.door.openedAt = S.seconds;
}
function gateTravel(u, t) {
  if (!u.won || u.door.openedAt == null) return 0;
  const n = clamp((t - u.door.openedAt - 0.09) / 0.85, 0, 1);
  return n * n * (3 - 2 * n);
}
function openGate(p, t, height) {
  const r = chamber.r,
    w = p.w,
    x = p.x,
    y = p.y * D;
  const a = gateTravel(chamber, t);
  pic(p.id, x, y, w, height);
  if (!a) return;
  const tint = gateTints[r];
  const [l, cap, spring, base, curve] = portals[r],
    side = 50 - l,
    span = side * 2,
    h = base - cap;
  c.save();
  c.translate(x - w / 2, y - height);
  c.scale(w / 100, height / 100);
  c.beginPath();
  c.moveTo(l, base);
  c.lineTo(l, spring);
  c.bezierCurveTo(l, spring - (spring - cap) * curve, 50 - side * (1 - curve), cap + 1, 50, cap);
  c.bezierCurveTo(
    50 + side * (1 - curve),
    cap + 1,
    100 - l,
    spring - (spring - cap) * curve,
    100 - l,
    spring,
  );
  c.lineTo(100 - l, base);
  c.closePath();
  c.clip();
  c.fillStyle = '#07111c';
  c.fillRect(l, cap, span, h);
  // The stairs recede beyond the thickness of the open leaves.
  const steps = art['stairs' + r],
    deep = span * (0.57 + 0.037 * (1 - a));
  c.drawImage(steps, 50 - deep, cap - 1, deep * 2, h + 2);
  const wall = c.createLinearGradient(l, 0, 100 - l, 0);
  wall.addColorStop(0, '#030413f9');
  wall.addColorStop(0.17, '#03041347');
  wall.addColorStop(0.5, '#04041200');
  wall.addColorStop(0.83, '#03041347');
  wall.addColorStop(1, '#030413f9');
  c.fillStyle = wall;
  c.fillRect(l, cap, span, h);
  const source = art[p.id];
  if (r === 1) {
    // The port has a single round hatch that retracts into the brickwork.
    c.drawImage(source, 0, -h * a, 100, 100);
    line(l, base - h * a, 100 - l, base - h * a, '#f8c568', 1.1);
  } else {
    const turn = a * 1.43,
      reach = side * cos(turn);
    for (const sign of [1, -1]) {
      c.save();
      if (sign < 0) {
        c.translate(100, 0);
        c.scale(-1, 1);
      }
      c.translate(l, 0);
      c.transform(cos(turn), -0.17 * sin(turn), 0, 1, 0, 0);
      const sx = sign > 0 ? l : 50;
      if (sign < 0) {
        c.translate(side, 0);
        c.scale(-1, 1);
      }
      c.drawImage(
        source,
        (sx * source.width) / 100,
        0,
        (side * source.width) / 100,
        source.height,
        0,
        0,
        side,
        100,
      );
      c.fillStyle = 'rgba(5,8,25,' + a * 0.44 + ')';
      c.fillRect(0, 0, side, 100);
      c.restore();
      const edge = 50 + sign * (reach - side);
      line(edge, cap, edge, base - 0.17 * side * sin(turn), '#1a1427', 1.25);
      line(edge, cap, edge, base - 0.17 * side * sin(turn), 'rgba(' + tint + ',' + a + ')', 0.61);
    }
  }
  c.restore();
  const tilt = 0.9 + 0.1 * sin(3.8 * t);
  glow(x, y - height * 0.38, w * 0.36, tint, 0.35 * tilt * a, 1.32);
  glow(x, y + 6, w * 0.55, tint, 0.44 * tilt * a, 0.39);
  for (let j = 0; j < 14; j++) {
    const d = mod(j * 0.376 + t * 0.34, 1),
      xx = x + w * (0.136 + 0.031 * sin(t + j)) * sin(j * 541);
    oval(xx, y + 12 - height * d * 0.51, 1, 0.92, 'rgba(' + tint + ',' + 0.83 * a * sin(d * PI) + ')');
  }
}

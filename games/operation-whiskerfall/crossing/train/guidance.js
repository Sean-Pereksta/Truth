'use strict';
// A breadcrumb and a map pin always refer to the same objective. Plot a path
// using the same footprint as a scout, ignoring the passing train only.
const routeStep = 40;
function pawLine(a, b, radius = 14) {
  const n = Math.ceil(dist(a, b) / 9);
  for (let j = 1; j <= n; ++j)
    if (obstacle(a.x + ((b.x - a.x) * j) / n, a.y + ((b.y - a.y) * j) / n, radius, false, true)) return false;
  return true;
}
class PawRoute {
  constructor(start, goal) {
    this.origin = { x: start.x, y: start.y };
    this.goal = { x: goal.x, y: goal.y };
    this.live = true;
    this.path = [];
    this.heap = [];
    this.cost = new Map();
    this.count = 0;
    if (dist(start, goal) < 550 && pawLine(start, goal)) {
      this.finish({ ...this.goal, from: this.origin });
      return;
    }
    for (let x = round(start.x / routeStep) - 1; x <= round(start.x / routeStep) + 1; x++)
      for (let y = round(start.y / routeStep) - 1; y <= round(start.y / routeStep) + 1; y++) {
        const p = { x: x * routeStep, y: y * routeStep };
        if (pawLine(start, p, 13)) this.push(p, dist(start, p), this.origin);
      }
  }
  push(p, cost, from) {
    const id = p.y * 20000 + p.x;
    if (cost >= (this.cost.get(id) ?? Infinity)) return;
    const d = dist(p, this.goal);
    const node = { ...p, cost, id, from, d, score: cost + d * 1.38 };
    this.cost.set(id, cost);
    if (!this.best || this.best.d > d) this.best = node;
    let k = this.heap.length;
    while (k > 0) {
      const j = (k - 1) >> 1;
      if (this.heap[j].score <= node.score) break;
      this.heap[k] = this.heap[j];
      k = j;
    }
    this.heap[k] = node;
  }
  pop() {
    const h = this.heap,
      item = h[0],
      tail = h.pop();
    if (!h.length) return item;
    let j = 0;
    while (j * 2 + 1 < h.length) {
      let child = j * 2 + 1;
      if (h[child + 1]?.score < h[child].score) child++;
      if (h[child].score >= tail.score) break;
      h[j] = h[child];
      j = child;
    }
    h[j] = tail;
    return item;
  }
  advance(budget = 75) {
    if (!this.live) return;
    while (budget-- > 0) {
      if (!this.heap.length || ++this.count > 8500) {
        this.finish(this.best);
        return;
      }
      const p = this.pop();
      if (p.cost !== this.cost.get(p.id)) continue;
      if (p.d <= 55) {
        this.finish(pawLine(p, this.goal) ? { ...this.goal, from: p } : p);
        return;
      }
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const x = p.x + dx * routeStep,
            y = p.y + dy * routeStep;
          const cost = p.cost + (dx && dy ? 56.57 : 40);
          if (cost >= (this.cost.get(y * 20000 + x) ?? Infinity)) continue;
          const next = { x, y };
          if (!pawLine(p, next)) continue;
          // Prefer lanes, and bridges over working railway trestles.
          this.push(next, cost + (roadDistance(x, y) > 0 ? 4 : 0) + (abs(y - track(y)) < 40 ? 18 : 0), p);
        }
    }
  }
  finish(last) {
    const list = [];
    for (let p = last; p; p = p.from) list.push({ x: p.x, y: p.y });
    this.path = list.reverse();
    let left = 0;
    for (let i = list.length - 1; i >= 0; --i) {
      if (i < list.length - 1) left += dist(list[i], list[i + 1]);
      list[i].left = left;
    }
    this.live = false;
    this.heap = [];
    this.cost.clear();
  }
}
let currentTrail = null,
  trailIndex = 0,
  routeCheck = -1;
function clearTrail() {
  currentTrail = null;
  trailIndex = 0;
  routeCheck = -1;
}
function fieldGoal() {
  if (operation) return operation.target;
  return (
    S.mark ||
    goalForJournal() ||
    lesson() ||
    (generalReady() ? squarePoint() : !S.dead.includes(4) ? bosses[4] : null)
  );
}
function updateTrail(goal, full = false) {
  if (!goal || chamber || defense || goal.fromCamp || activeSlot < 0) {
    clearTrail();
    return;
  }
  if (!currentTrail || dist(currentTrail.goal, goal) > 5) {
    currentTrail = new PawRoute(S, goal);
    trailIndex = 0;
    routeCheck = -1;
  }
  currentTrail.advance(full ? 8501 : 75);
  if (currentTrail.live || (routeCheck > S.seconds && !full)) return;
  routeCheck = S.seconds + 0.19;
  let closest = Infinity,
    found = -1;
  const path = currentTrail.path;
  if (path.length === 2 && dist(S, path[1]) < 550 && pawLine(S, path[1], 13)) {
    trailIndex = 1;
    return;
  }
  for (let k = 0; k < path.length; k++) {
    const d = dist(S, path[k]);
    if (d < closest && d < 115 && pawLine(S, path[k], 13)) {
      closest = d;
      found = k;
    }
  }
  if (found < 0) {
    // In a narrow doorway retry after the scout has moved.
    if (dist(S, currentTrail.origin) > 35) clearTrail();
    return;
  }
  trailIndex = found;
  if (dist(S, path[found]) < 32 && path[found + 1] && pawLine(S, path[found + 1], 13)) trailIndex++;
}
function pawBearing(goal) {
  const path = currentTrail?.path;
  if (!path?.length || dist(currentTrail.goal, goal) > 5) return goal;
  const k = min(path.length - 1, trailIndex + 2);
  return pawLine(S, path[k], 13) ? path[k] : path[trailIndex];
}
function pawLength(goal) {
  const p = currentTrail?.path[trailIndex];
  return p && dist(currentTrail.goal, goal) <= 5 ? dist(S, p) + p.left : dist(S, goal);
}
// Mark the ground, not the screen. A print belongs to one position on the
// route. Only its opacity changes as the scout approaches or passes it.
class Pawprints {
  constructor(stride, size, aqua = false) {
    this.stride = stride;
    this.size = size;
    this.aqua = aqua;
    this.visible = [];
    this.fading = [];
    this.walk = 0;
  }
  layout(walker, goal, route, t) {
    this.fading = this.visible
      .filter((p) => p.alpha > 0.025)
      .map((p) => ({ ...p, startAlpha: p.alpha, retired: t }));
    this.visible = [];
    this.route = route;
    this.goal = goal && { x: goal.x, y: goal.y };
    this.started = t;
    this.firstLeft = null;
    this.prints = [];
    this.edges = [];
    if (!goal) return;
    const line = route || [walker, goal];
    // Measure from the destination so retracing or extending a straight
    // path does not change the stride phase or exchange left and right.
    let back = 0,
      at = this.stride * 1.25;
    for (let i = line.length - 1; i > 0; --i) {
      const a = line[i - 1],
        b = line[i],
        d = dist(a, b);
      if (d < 0.01) continue;
      const u = (b.x - a.x) / d,
        v = (b.y - a.y) / d;
      this.edges.push({ x: b.x, y: b.y, u, v, d, back });
      while (at <= back + d) {
        const side = this.prints.length % 2 ? -1 : 1,
          offset = side * this.stride * 0.102;
        const x = b.x - u * (at - back) + v * offset,
          y = b.y - v * (at - back) - u * offset;
        this.prints.push({ x, y, at, angle: atan2(v, u) + side * 0.068 });
        at += this.stride;
      }
      back += d;
    }
    this.total = back;
  }
  project(p) {
    let closest = Infinity,
      left = 0;
    for (const e of this.edges) {
      const x = e.x - p.x,
        y = e.y - p.y;
      const f = clamp(x * e.u + y * e.v, 0, e.d);
      const d = (x - f * e.u) ** 2 + (y - f * e.v) ** 2;
      if (d < closest) {
        closest = d;
        left = e.back + f;
      }
    }
    return { left, miss: Math.sqrt(closest) };
  }
  follow(p, goal, t, route = null) {
    const dt = clamp(t - (this.time ?? t), 0, 0.12);
    const moved = this.prev ? dist(this.prev, p) : 0;
    if (p !== this.scout || t < this.time || moved > 180 || t - this.time > 0.75) {
      this.goal = null;
      this.visible = [];
      this.fading = [];
      this.walk = 0;
      this.lastMove = t - 2;
    } else if (moved > 0.04) this.lastMove = t;
    this.scout = p;
    this.prev = { x: p.x, y: p.y };
    this.time = t;
    const active = t - this.lastMove < 0.42;
    this.walk += ((active ? 1 : 0) - this.walk) * (1 - Math.exp(-dt * (active ? 8 : 2.2)));
    if (
      Boolean(goal) !== Boolean(this.goal) ||
      (goal && (route !== this.route || dist(goal, this.goal) > 22))
    )
      this.layout(p, goal, route, t);
    if (goal) {
      let { left, miss } = this.project(p);
      // A free walk across a room has no road geometry. Keep its original
      // track unless the cat steps off it, then dissolve to the new bearing.
      if (!route && miss > this.stride * 0.82) {
        this.layout(p, goal, null, t);
        left = this.total;
      }
      this.visible = [];
      this.firstLeft ??= left;
      const reach = this.stride * (3.54 + 3.38 * this.walk);
      const toGoal = steady((dist(p, goal) - this.stride * 1.19) / (this.stride * 1.35));
      for (let i = this.prints.length - 1; i >= 0; i--) {
        const mark = this.prints[i],
          ahead = left - mark.at;
        if (ahead < 0) continue;
        if (ahead > reach) break;
        // Reveal the nearest steps first on a new route. Once walking,
        // advance a soft leading edge and erase each pad at the cat's feet.
        const order = max(0, (this.firstLeft - mark.at) / this.stride - 0.65);
        const appear = steady((t - this.started + 0.038 - 0.055 * order) / 0.31);
        const far = steady((reach - ahead) / (this.stride * 1.78));
        const near = steady(ahead / (this.stride * 0.96));
        const alpha = appear * far * near * toGoal * (0.53 + 0.39 * this.walk);
        if (alpha > 0.003) this.visible.push({ ...mark, alpha });
      }
    }
    this.fading = this.fading.filter((mark) => {
      mark.alpha =
        mark.startAlpha *
        (1 - steady((t - mark.retired) / 0.25)) *
        steady(dist(p, mark) / (this.stride * 0.6));
      return mark.alpha > 0.003;
    });
    return this.fading.concat(this.visible);
  }
  paint(p, goal, t, route, checkTerrain = false) {
    for (const m of this.follow(p, goal, t, route)) {
      if (checkTerrain && obstacle(m.x, m.y, 5, false, true)) continue;
      goldenPaw(m.x, m.y, m.angle, m.alpha, this.size, this.aqua);
    }
  }
}

const pawPadShape =
  'M-6 3 C-4.4 1 -3 -1.1 0 -1.1 C3 -1.1 4.4 1 6 3 C9.5 7 6.9 10.6 3.2 9.3 C1.1 8.6 -1.1 8.6 -3.2 9.3 C-6.9 10.6 -9.5 7 -6 3Z';
function goldenPaw(x, y, heading, alpha, scale = 1, aqua = false) {
  c.save();
  c.translate(x, y);
  c.rotate(heading + PI * 0.5);
  c.scale(scale, scale);
  c.globalAlpha *= alpha;
  const edge = aqua ? '#214d55a3' : '#814115a8';
  glow(0, 0, 22, aqua ? '67,227,247' : '255,174,44', 0.4);
  c.shadowColor = aqua ? '#094c56c4' : '#602a0fbd';
  c.shadowBlur = 2;
  c.shadowOffsetY = 1;
  pen(
    pawPadShape,
    velour(aqua ? '#defeff' : '#fff8bd', aqua ? '#53d8da' : '#ffbc3f', 0, -1, 1, 10),
    edge,
    0.86,
  );
  for (const s of [-1, 1]) {
    c.save();
    c.translate(s * 3.27, -6);
    c.rotate(-s * 0.16);
    oval(0, 0, 2.65, 3.61, aqua ? '#c4ffff' : '#fff3a1', edge, 0.72);
    c.restore();
    c.save();
    c.translate(s * 8.38, -2.05);
    c.rotate(s * 0.52);
    oval(0, 0, 2.27, 3.12, aqua ? '#9cfcff' : '#ffda69', edge, 0.72);
    c.restore();
  }
  c.restore();
}
let groundPrints = null;
function paintPaws(t) {
  const goal = operation?.boss?.director && !operation.relay ? null : fieldGoal();
  updateTrail(goal);
  if (!S.story.paws || activeBoss() || defense) {
    groundPrints = null;
    return;
  }
  const route = goal?.fromCamp ? (laneIndex() >= 0 ? marketLane : null) : currentTrail?.path;
  groundPrints ??= new Pawprints(49, 1);
  c.save();
  c.scale(1, D);
  groundPrints.paint(S, route?.length ? goal : null, t, route?.length > 2 ? route : null, true);
  c.restore();
}
function drawRouteOnMap(g, scale, full) {
  if (chamber || activeSlot < 0) return;
  const goal = fieldGoal();
  if (!goal) return;
  if (full) updateTrail(goal, true);
  const path = goal.fromCamp ? marketSteps.slice(max(0, laneIndex())) : currentTrail?.path.slice(trailIndex);
  g.save();
  if (path?.length && dist(S, goal) > 60) {
    g.beginPath();
    g.moveTo(S.x, S.y);
    for (const p of path) g.lineTo(p.x, p.y);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = '#47210ae3';
    g.lineWidth = (full ? 10 : 6) / scale;
    g.stroke();
    g.strokeStyle = '#ffbf25';
    g.setLineDash([9 / scale, 7 / scale]);
    g.lineWidth = (full ? 6 : 4) / scale;
    g.stroke();
    g.setLineDash([]);
  }
  function pin(p, k) {
    if (!p) return;
    const d = dist(p, S);
    const point = !full && d > 560 ? atPoint(S, 560, angle(S, p)) : p;
    g.save();
    g.translate(point.x, point.y);
    g.scale(1 / scale, 1 / scale);
    const final = k === -1;
    const size = (full ? 16 : 18) * (final ? 1.24 : k ? 0.82 : 1);
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-size * 0.4, -size * 0.64, -size, -size, -size, -size * 1.54);
    g.arc(0, -size * 1.54, size, PI, TAU);
    g.bezierCurveTo(size, -size, size * 0.45, -size * 0.64, 0, 0);
    g.fillStyle = final ? '#99273b' : k ? '#79f6dd' : '#ffce51';
    g.strokeStyle = final ? '#ffd276' : '#362034';
    g.lineWidth = 3;
    g.fill();
    g.stroke();
    g.fillStyle = final ? '#fff1b8' : '#201831';
    g.font = `bold ${size * 1.4}px Georgia`;
    g.textAlign = 'center';
    g.fillText(final ? '♛' : k ? String(k) : '!', 0, -size * 1.05);
    g.restore();
  }
  for (const [k, p] of journalPins().entries()) if (p && dist(p, goal) > 8) pin(p, k + 1);
  const general =
    generalReady() && !operation && (full || dist(S, squarePoint()) < 754 || dist(goal, squarePoint()) < 8);
  if (!general || dist(goal, squarePoint()) >= 8) pin(goal, 0);
  if (general) pin(squarePoint(), -1);
  g.restore();
}

let localAtlas = false;
function routeSummary() {
  const p = fieldGoal();
  if (!p || chamber) return '';
  const key = questFocus();
  // Imported markers carry their own display name. Escape it before adding
  // it to this card, just as the field strip uses textContent.
  const name = S.mark
    ? S.mark.name.slice(0, 80).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    : key
      ? questSeed(key).title
      : 'Next destination';
  const task = S.mark
    ? generalReady() && dist(S.mark, squarePoint()) < 8
      ? 'Final battle · Central Berlin · Nine regions liberated'
      : ''
    : key
      ? taskLine(key)
      : lesson()?.line || '';
  const secondary = S.story.pins
    .map((id, i) =>
      id === key ? '' : btn('focusQuest:' + id, i + 1 + ' · ' + questSeed(id).title, '', !!operation),
    )
    .join('');
  return `<section class="mapTrack"><small>◆ &nbsp; TRACKING &nbsp; · &nbsp; ${round(waypointDistance(p) / 10)} m</small>
    <h3>${name}</h3><p>${task}</p><div class="wrap">
    ${btn('togglePaws', 'Golden paws ' + (S.story.paws ? '✓' : 'off'))}
    ${S.mark ? btn('unmark', 'Resume quest') : ''}${secondary}</div></section>`;
}
function atlasView(w, h) {
  const goal = fieldGoal(),
    world = { x: 0, y: 0, s: min(w / (WX * 2), h / (WY * 2)) };
  if (streetRegion) return { ...zones[pageRegion], s: w / DX };
  if (!localAtlas || !goal || chamber) return world;
  let x1 = min(S.x, goal.x),
    y1 = min(S.y, goal.y);
  let x2 = max(S.x, goal.x),
    y2 = max(S.y, goal.y);
  if (currentTrail && dist(currentTrail.goal, goal) < 5) {
    for (let i = trailIndex; i < currentTrail.path.length; i++) {
      const p = currentTrail.path[i];
      x1 = min(x1, p.x);
      y1 = min(y1, p.y);
      x2 = max(x2, p.x);
      y2 = max(y2, p.y);
    }
  }
  const s = max(world.s, min(w / (x2 - x1 + 640), h / (y2 - y1 + 550), w / 1600));
  return {
    x: clamp((x1 + x2) / 2, -WX + w / 2 / s, WX - w / 2 / s),
    y: clamp((y1 + y2) / 2, -WY + h / 2 / s, WY - h / 2 / s),
    s,
  };
}
function streetSymbols(g, s) {
  for (const p of sites) {
    if (p.action === 'chest' && S.opened.includes(p.code)) continue;
    const icon = { chest: 'n12', forge: 'e0', station: 'l4', shop: 'e11', inn: 'e10', vault: 'l5' }[p.action];
    if (!icon || p.camp != null) continue;
    const target = p.door || p;
    const n = p.action === 'chest' ? 44 : 30;
    if (p.action !== 'chest') {
      if (atlasTab !== 'Places') continue;
      g.beginPath();
      g.arc(target.x, target.y - n / 2 / s, 23 / s, 0, TAU);
      g.fillStyle = '#193938';
      g.fill();
      g.lineWidth = 3 / s;
      g.strokeStyle = '#fce3a2';
      g.stroke();
    }
    g.drawImage(art[icon], target.x - n / (2 * s), target.y - n / s, n / s, n / s);
  }
  for (const b of bosses)
    if (!S.dead.includes(b.id) && (atlasTab === 'Threats' || b.major)) {
      g.beginPath();
      g.arc(b.x, b.y, (b.major ? 12 : 8) / s, 0, TAU);
      g.fillStyle = '#bd4036';
      g.fill();
      g.strokeStyle = '#421728';
      g.lineWidth = 2 / s;
      g.stroke();
    }
}

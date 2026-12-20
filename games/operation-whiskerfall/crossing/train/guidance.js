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
  return S.mark || goalForJournal() || lesson() || (!S.dead.includes(4) ? bosses[4] : null);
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
function goldenPaw(x, y, heading, alpha, scale = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(heading + PI * 0.5);
  c.scale(scale, scale);
  c.globalAlpha = alpha;
  glow(0, 0, 20, '255,171,31', 0.43);
  oval(0, 3, 6.7, 5.9, '#ffdc71', '#713114', 1.25);
  for (const [a, b] of [
    [-7, -2],
    [-2.6, -6],
    [2.6, -6],
    [7, -2],
  ])
    oval(a, b, 2.35, 3.1, '#fff4ae', '#9f5118', 0.75);
  c.restore();
}
function paintPaws(t) {
  const goal = fieldGoal();
  updateTrail(goal);
  if (!S.story.paws || !goal || !currentTrail || activeBoss() || teamDistance(goal) < 95) return;
  const a = currentTrail.path;
  let before = S,
    spacing = 42,
    i = 0;
  c.save();
  c.scale(1, D);
  for (let k = trailIndex; k < a.length && i < 10; k++) {
    const next = a[k],
      d = dist(before, next),
      dir = angle(before, next);
    while (spacing < d && i < 10) {
      const x = before.x + cos(dir) * spacing,
        y = before.y + sin(dir) * spacing;
      const offset = i % 2 ? -4 : 4;
      const strength = (0.73 + 0.23 * cos(t * 4.1 - i * 0.77)) * min(1, (10 - i) / 4);
      if (dist(goal, { x, y }) > 33 && !obstacle(x, y, 5))
        goldenPaw(x + sin(dir) * offset, y - cos(dir) * offset, dir, strength, 1.13);
      i++;
      spacing += 39;
    }
    spacing -= d;
    before = next;
  }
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
    const size = (full ? 16 : 18) * (k ? 0.82 : 1);
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-size * 0.4, -size * 0.64, -size, -size, -size, -size * 1.54);
    g.arc(0, -size * 1.54, size, PI, TAU);
    g.bezierCurveTo(size, -size, size * 0.45, -size * 0.64, 0, 0);
    g.fillStyle = k ? '#79f6dd' : '#ffce51';
    g.strokeStyle = '#362034';
    g.lineWidth = 3;
    g.fill();
    g.stroke();
    g.fillStyle = '#201831';
    g.font = `bold ${size * 1.4}px Georgia`;
    g.textAlign = 'center';
    g.fillText(k ? String(k) : '!', 0, -size * 1.05);
    g.restore();
  }
  for (const [k, p] of journalPins().entries()) if (p && dist(p, goal) > 8) pin(p, k + 1);
  pin(goal, 0);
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
  const task = S.mark ? '' : key ? taskLine(key) : lesson()?.line || '';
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

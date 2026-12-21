'use strict';
// Never put two Pearls on the field. On a paired patrol the other player
// supplies Pearl's exploration skills and has a separate personal build.
function allyInField() {
  if (!friends[S.ally] || (S.ally === 3 && (mate() || operation?.step.type === 'general'))) return false;
  const op = operation;
  if (op && ['team', 'escort'].includes(op.step.type) && op.name === friendNames[S.ally]) return false;
  return true;
}
function bonded(n, s = S) {
  const q = personalQuest(n);
  return !!q && sideFinished(q.id, s);
}
function fieldPower(n, lead) {
  return (
    commandBonus(lead) *
    (companyRank(n) ? 1.23 : 1) *
    (bonded(n) ? 1.12 : 1) *
    (benefit('orchestra') ? 1.08 : 1)
  );
}
function moveEscort(dt) {
  const ally = S.ally,
    lead = S.hp ? S : mate() || S;
  if (!partner || dist(partner, lead) > 580)
    partner = { ...safeAt(lead.x - 58, lead.y + 15), cool: 0.55, rad: 10, step: 0, signal: 0 };
  const a = partner;
  a.cool -= dt;
  a.signal = max(0, (a.signal || 0) - dt);
  a.rethink = max(0, (a.rethink || 0) - dt);
  a.walk = false;
  if (dist(a, lead) > 87) navigate(a, lead, dist(a, lead) > 176 ? 312 : 218, dt);
  if (!a.walk && !a.signal) a.aim = angle(a, lead);
  if (a.cool > 0 || hiddenPath()) return;
  const rank = companyRank(ally),
    signature = rank === 3,
    pace = rank >= 2 ? 0.74 : 1,
    power = fieldPower(ally, lead);
  const close = squad().filter((p) => dist(a, p) < 410);
  const patient = close
    .filter((p) => p.hp && p.hp < life(p) * 0.75)
    .sort((p, q) => p.hp / life(p) - q.hp / life(q))[0];
  const fallen = close.find((p) => !p.hp);
  const ready = (seconds, target) => {
    a.cool = seconds * pace;
    a.signal = 0.52;
    a.aim = angle(a, target);
  };
  if (ally === 5 && fallen && close.some((p) => p.hp)) {
    ready(18, fallen);
    fallen.hp = min(life(fallen), round(life(fallen) * (signature ? 0.48 : 0.24) * power));
    Object.assign(motionOf(fallen), { inv: 2, down: false });
    word(fallen, 'Marta · triage', '#a7ffcc');
    ring(fallen, '#ccfff6');
    return;
  }
  if ((ally === 1 || ally === 5) && patient) {
    ready(ally === 1 ? 6.5 : 8.5, patient);
    for (const p of signature || ally === 5 ? close : [patient]) {
      medic(p, (ally === 1 ? 26 : 34) * power);
      if (ally === 5 && signature) traitWard(p, round(17 * power));
      ring(p, '#80ffb4', 69);
    }
    return;
  }
  const near = nearestEnemy(a, ally === 3 ? 256 : 387);
  if (!near || near.practice || !near.aggro) return;
  ready([5.4, 2.37, 2.45, 1.55, 3.4, 2.5, 3.9][ally], near);
  const aim = a.aim;
  if (ally === 0) {
    const dir = cos(aim) < 0 ? -1 : 1;
    airRun(near, dir, 'ally', round(93 * power));
    if (signature) airRun(near, -dir, 'ally', round(56 * power), 0.35);
    return;
  }
  const pulse = (f, amount, breaks = false) => {
    trails.push({
      x: a.x,
      y: a.y,
      target: f,
      ally: true,
      t: 0.21,
      duration: 0.21,
      hue: ally === 6 ? '#ffc567' : '#76f8e5',
    });
    hit(f, round(amount * power), angle(a, f), 8, breaks);
  };
  if (ally === 2 && defense) defense.health = min(100, defense.health + (signature ? 5 : 2));
  if (ally === 3 && signature) pulse(near, 17);
  pulse(near, [0, 11, 31, 28, 19, 9, 32][ally], ally === 2 || ally === 6);
  if ((ally === 2 && signature) || ally === 6 || ally === 4) {
    for (const f of foes) {
      if (
        !f.hp ||
        f.practice ||
        !f.aggro ||
        dist(near, f) > (signature ? 155 : 1) ||
        (operation && operation.step.type !== 'escort' && f.sortieTag !== operation.token)
      )
        continue;
      if (ally === 2 && f !== near) pulse(f, 17, true);
      if (ally === 4 || ally === 6) {
        if (!f.boss && !f.director) {
          f.cast = f.rush = 0;
          f.attack = null;
        }
        f.stun = max(f.stun || 0, f.boss || f.director ? 0.14 : signature ? 1.4 : 0.78);
      }
    }
    if (ally === 4 && signature) for (const p of close) motionOf(p).hide = max(motionOf(p).hide || 0, 0.87);
    if (ally === 6 && signature) ring(near, '#9af5ff', 155);
  }
}
function patrolSense(q, t) {
  if (chamber || defense || !allyInField() || ![0, 4].includes(S.ally)) return;
  const fritz = S.ally === 4;
  for (const f of foes) {
    if (
      f.hp <= 0 ||
      f.aggro ||
      f.vanish ||
      f.practice ||
      teamDistance(f) > (fritz ? 410 : 488) + companyRank(S.ally) * 41
    )
      continue;
    const a = Number.isFinite(f.aim) ? f.aim : 0;
    const len = fritz ? 107 : 55,
      x = f.x,
      y = f.y * D;
    c.save();
    c.translate(x, y);
    c.scale(1, D);
    c.rotate(a);
    c.fillStyle = fritz ? '#ffbb564f' : '#6fffd236';
    c.strokeStyle = fritz ? '#ffd79476' : '#9af7d369';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(3, 0);
    c.arc(0, 0, len, -0.41, 0.41);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }
}

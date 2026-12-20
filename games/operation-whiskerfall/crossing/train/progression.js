'use strict';
// Total XP is the currency of record. Points left are derived from earned levels
// and allocations, so loading a slot, changing gear or rejoining never mints points.
const attributes = {
  strength: ['Strength', '+1.5% melee damage'],
  precision: ['Precision', '+1.5% ranged damage'],
  vitality: ['Vitality', '+8 health'],
  agility: ['Agility', '+0.5% speed · faster dodges'],
  endurance: ['Endurance', '+4 stamina · faster recovery'],
  engineering: ['Engineering', '+1.5% gadget power'],
  focus: ['Focus', '+1.5% special power'],
  leadership: ['Leadership', 'Stronger allies, healing & revivals'],
};
const fieldSkills = {
  parry: ['Riposte', '+4% counter damage'],
  aim: ['Steady paw', '−4% shot spread'],
  guard: ['Take cover', '−1.5% damage taken'],
  kit: ['Tinkerer', '−2% gadget cooldown'],
  medicine: ['First aid', '+4% medkit strength'],
  pace: ['Second wind', '+3% stamina recovery'],
  charge: ['Quick signals', '−1.5% special cooldown'],
};
const xpFloor = (lv) => (lv - 1) * (500 + 65 * (lv - 2));
const maxExperience = xpFloor(50);
function newBuild(xp = 0, starter = 'airstrike') {
  return {
    xp,
    free: [starter],
    attributes: {},
    skills: {},
    mastery: {},
    reserve: null,
    reserveAt: 0,
    reserveDuration: 1,
    keepsake: '',
  };
}
function scoutLevel(p = S) {
  // Solve the arithmetic series, then correct any floating point boundary.
  const xp = p.rpg.xp;
  const n = Math.floor((Math.sqrt(435 ** 2 + 260 * xp) - 435) / 130);
  return Math.min(50, n + 1);
}
const statPoint = (p, id) => p.rpg.attributes[id] || 0;
const skillPoint = (p, id) => p.rpg.skills[id] || 0;
const maxStamina = (p = S) =>
  100 +
  (scoutLevel(p) - 1) * 2 +
  4 * statPoint(p, 'endurance') +
  (keeps(p, 'watch') ? 5 : keeps(p, 'dinner') ? 20 : 0);
const commandBonus = (p) => 1 + statPoint(p, 'leadership') * 0.012 + (keeps(p, 'picture') ? 0.15 : 0);
const recordObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const integerWithin = (x, a, b) => Number.isSafeInteger(x) && x >= a && x <= b;
function unspent(p = S) {
  const lvl = scoutLevel(p);
  const spent = (dict) => Object.values(dict).reduce((sum, n) => sum + n, 0);
  return {
    attributes: 3 * (lvl - 1) - spent(p.rpg.attributes),
    skills: lvl - 1 - spent(p.rpg.skills),
    mastery:
      Math.floor(lvl / 2) -
      Object.entries(p.rpg.mastery).reduce(
        (sum, [id, tree]) => sum + tree.rank - Number(p.rpg.free.includes(id)),
        0,
      ),
  };
}
function validBuild(p, starter = 'airstrike', s = S) {
  const b = p.rpg;
  if (!recordObject(b) || !integerWithin(b.xp, 0, maxExperience)) return false;
  for (const [group, keys, cap] of [
    ['attributes', attributes, 30],
    ['skills', fieldSkills, 8],
  ]) {
    if (!recordObject(b[group])) return false;
    for (const [id, n] of Object.entries(b[group]))
      if (!Object.hasOwn(keys, id) || !integerWithin(n, 0, cap)) return false;
  }
  // One starter per scout. Pre-campaign saves may also retain a former loadout.
  if (
    !recordObject(b.mastery) ||
    !Array.isArray(b.free) ||
    b.free[0] !== starter ||
    b.free.length > 2 ||
    (b.free.length === 2 && (b.free[1] === starter || !abilityBook.some((a) => a.id === b.free[1])))
  )
    return false;
  for (const [id, tree] of Object.entries(b.mastery)) {
    if (
      !Object.hasOwn(orders, id) ||
      !recordObject(tree) ||
      !integerWithin(tree.rank, 1, 10) ||
      !eligibleOrder(orders[id], p, s)
    )
      return false;
    for (const [k, gate] of [
      ['path', 5],
      ['ultimate', 10],
    ])
      if (tree.rank >= gate ? !integerWithin(tree[k], 0, 1) : tree[k] != null) return false;
  }
  return (
    canOrder(orders[p.special], p) &&
    (b.reserve === null ||
      (typeof b.reserve === 'string' &&
        canOrder(orders[b.reserve], p) &&
        b.reserve !== p.special &&
        scoutLevel(p) >= 5)) &&
    Number.isFinite(b.reserveAt) &&
    b.reserveAt >= 0 &&
    Number.isFinite(b.reserveDuration) &&
    b.reserveDuration > 0 &&
    Object.values(unspent(p)).every((n) => n >= 0)
  );
}
function increaseBuild(p, group, id, amount = 1) {
  const attrs = group === 'attributes';
  if ((!attrs && group !== 'skills') || !Object.hasOwn(attrs ? attributes : fieldSkills, id)) return false;
  const old = p.rpg[group][id] || 0;
  const n = Math.min(amount, unspent(p)[group], (attrs ? 30 : 8) - old);
  if (!integerWithin(n, 1, 30)) return false;
  p.rpg[group][id] = old + n;
  if (attrs && id === 'vitality' && p.hp) p.hp += 8 * n;
  if (attrs && id === 'endurance') p.stamina += 4 * n;
  return true;
}
function atOrchard() {
  return !chamber && !defense && !activeBoss() && teamDistance(camps[4]) < 420;
}
const resetPrice = (p) => 15 + scoutLevel(p);
function resetBuild(p) {
  if (!atOrchard() || S.coins < resetPrice(p)) return false;
  S.coins -= resetPrice(p);
  Object.assign(p.rpg, { attributes: {}, skills: {}, mastery: {}, reserve: null });
  p.special = p.rpg.free[0];
  p.hp = min(p.hp, life(p));
  p.stamina = min(p.stamina, maxStamina(p));
  return true;
}
function giveXP(p, amount, quiet = false) {
  if (!integerWithin(amount, 1, 1000000)) return;
  const old = scoutLevel(p);
  const added = Math.min(maxExperience - p.rpg.xp, amount);
  if (added <= 0) return;
  p.rpg.xp += added;
  const levels = scoutLevel(p) - old;
  if (p.hp) p.hp = Math.min(life(p), p.hp + levels * 5);
  p.stamina = Math.min(maxStamina(p), p.stamina + levels * 2);
  if (quiet) return;
  const m = motionOf(p);
  m.gained = ((m.xpUntil || 0) > S.seconds ? m.gained : 0) + added;
  m.xpUntil = S.seconds + 2.8;
  if (levels) {
    m.levelUntil = S.seconds + 3.2;
    fx(p.x, p.y, '#ffdc66', 36, 163);
    ring(p, '#ffcf50', 115, 0.68);
    word(p, 'Level ' + scoutLevel(p), '#fff192');
    if (typeof audio !== 'undefined' && audio && !S.muted) levelChime();
  }
}
function partyXP(amount) {
  for (const p of squad()) giveXP(p, amount);
}
function levelChime() {
  for (const [i, hz] of [523, 659, 784, 1046, 1318].entries()) {
    const t = audio.currentTime + i * 0.077;
    const gain = audio.createGain(),
      note = audio.createOscillator();
    note.frequency.value = hz;
    gain.gain.setValueAtTime(0.055, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    note.connect(gain).connect(audio.destination);
    note.start(t);
    note.stop(t + 0.7);
  }
}
const isArm = (i) => i?.group === 'Weapons';
const maxRank = (i) => (isArm(i) ? 50 : 5);
const rankScale = (i, n) => 1 + (isArm(i) ? 0.015 : 0.16) * (n - 1);
const convertedRank = (n) => 1 + Math.round(((n - 1) * 0.16) / 0.015);
function validRanks(s, legacy) {
  if (!recordObject(s.rank) || !recordObject(s.workbench)) return false;
  for (const [id, n] of Object.entries(s.rank)) {
    if (!Object.hasOwn(items, id) || !integerWithin(n, 1, legacy ? 5 : maxRank(items[id]))) return false;
    if (legacy && isArm(items[id])) {
      s.rank[id] = convertedRank(n);
      // Preserve the older handling bonuses and the resources spent.
      s.workbench[id] = { scrap: (2 * n + 2) * (n - 1), parts: ((n - 2) * (n - 1)) / 2, legacy: n };
    }
  }
  for (const [id, investment] of Object.entries(s.workbench)) {
    if (
      !Object.hasOwn(items, id) ||
      !isArm(items[id]) ||
      !recordObject(investment) ||
      !integerWithin(investment.scrap, 0, 500) ||
      !integerWithin(investment.parts, 0, 100) ||
      !integerWithin(investment.legacy || 1, 1, 5)
    )
      return false;
    for (const gate of [20, 40])
      if (investment[gate] != null && (!(s.rank[id] >= gate) || !integerWithin(investment[gate], 0, 1)))
        return false;
  }
  return true;
}
const weaponPerk = (i, gate) => S.workbench[i.id]?.[gate];
const weaponStage = (i) => Math.floor(level(i.id) / 10);
const oldStage = (i) => S.workbench[i.id]?.legacy || 1;
const weaponBurns = (i) => level(i.id) === 50 || oldStage(i) === 5;
const weaponReach = (i) => i.range + (i.blade && (weaponPerk(i, 20) === 1 || oldStage(i) >= 3) ? 17 : 0);
const bladeInterval = (i) =>
  (1 / i.rate) * (level(i.id) >= 10 ? 0.94 : 1) * (weaponPerk(i, 20) === 0 ? 0.88 : 1);
const weaponReload = (i) => i.reload * (weaponPerk(i, 20) === 0 || oldStage(i) >= 3 ? 0.76 : 1);
const weaponSpread = (i, p) =>
  (i.spread || 0) *
  (level(i.id) >= 10 || oldStage(i) >= 2 ? 0.86 : 1) *
  (weaponPerk(i, 20) === 1 ? 0.69 : 1) *
  (1 - 0.04 * skillPoint(p, 'aim'));
// An early upgrade may be less than one HP per hit. Keep the fraction on
// the target so the accumulated loss and the integer callouts agree.
function damageDealt(f, raw) {
  const exact = raw + (f.damageRemainder || 0),
    whole = round(exact);
  f.damageRemainder = exact - whole;
  return whole;
}
function weaponPower(i, p, n = level(i.id)) {
  const team = 1 + total('bonus', p) + 0.035 * S.dead.filter((x) => x < 15).length;
  const personal = 1 + 0.015 * statPoint(p, i.gun ? 'precision' : 'strength');
  const m = motionOf(p);
  return (
    i.damage *
    rankScale(i, n) *
    team *
    personal *
    (keeps(p, 'bell') ? 1.08 : 1) *
    (m.rallyAt > S.seconds ? m.rallyPower : 1)
  );
}
function weaponCost(i, qty) {
  const start = level(i.id);
  const count = Math.min(qty, 50 - start);
  let scrap = 0,
    parts = 0;
  for (let n = start; n < start + count; n++) {
    scrap += 1 + Math.floor(n / 12);
    if ((n + 1) % 3 === 0) parts++;
  }
  if (S.story?.tools) scrap = Math.max(count, Math.ceil(scrap * 0.75));
  return { count, scrap, parts, r: i.region };
}
function improveWeapon(i, qty) {
  if (!isArm(i) || !S.bag.includes(i.id) || !integerWithin(qty, 1, 49)) return false;
  const { count, scrap, parts, r } = weaponCost(i, qty);
  if (count <= 0 || S.scrap < scrap || S.parts[r] < parts) return false;
  const record = (S.workbench[i.id] ??= { scrap: 0, parts: 0 });
  S.scrap -= scrap;
  S.parts[r] -= parts;
  record.scrap += scrap;
  record.parts += parts;
  S.rank[i.id] = level(i.id) + count;
  return true;
}
function pickWeaponPerk(i, gate, variant) {
  if (
    !isArm(i) ||
    ![20, 40].includes(gate) ||
    level(i.id) < gate ||
    !S.bag.includes(i.id) ||
    !integerWithin(variant, 0, 1) ||
    weaponPerk(i, gate) != null
  )
    return false;
  const record = (S.workbench[i.id] ??= { scrap: 0, parts: 0 });
  record[gate] = variant;
  return true;
}

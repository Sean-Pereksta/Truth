'use strict';
// The original campaign owns its catalog. Adapt copies so the old items, indices
// and save records remain portable even when the two campaigns balance differently.
const { sin, cos, atan2, hypot, abs, min, max, round, floor, PI } = Math,
  TAU = PI * 2;
const clamp = (x, a, b) => min(b, max(a, x)),
  mod = (x, n) => ((x % n) + n) % n;
const dist = (a, b) => hypot(a.x - b.x, a.y - b.y),
  angle = (a, b) => atan2(b.y - a.y, b.x - a.x);
const turn = (a, b) => mod(b - a + PI, TAU) - PI;
function seed(n) {
  return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296;
}
const C = OW.Content,
  items = {},
  ranks = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'],
  colors = ['#d5d9db', '#7ed997', '#75caff', '#d899ff', '#ffc856'];
const regionNames = [
  'Ruhr Valley',
  'Hamburg',
  'Baltic Reach',
  'Rhine Valley',
  'Berlin',
  'Eastern Front',
  'Black Forest',
  'Bavarian Alps',
  'Elbe Highlands',
];
const resources = ['Steel', 'Amber', 'Sailcloth', 'Silver', 'Brass', 'Carbon', 'Yew', 'Quartz', 'Copper'];
const regionalNames = ['Iron', 'Harbor', 'Gull', 'River', 'Courier', 'Vanguard', 'Pine', 'Glacier', 'Storm'];
const guns = ['pistol', 'rifle', 'shotgun', 'smg', 'sniper', 'lmg', 'rocket', 'plasma', 'flame'];
const fieldArms = {
  field_pistol: 'g0',
  trench_scattergun: 'g5',
  swift_paw: 'g7',
  longtail: 'g4',
  copper_revolver: 'g1',
  foxguard: 'g3',
  briar_smg: 'g6',
  peakwatch: 'g10',
  stonewall: 'g8',
};
function gunIcon(id) {
  return fieldArms[id] || 'gun-' + id;
}
const gear = (slot, index) => C.equipment.find((e) => e.slot === slot && e[slot] === index);
function add(i) {
  i.rarity = clamp(i.rarity || 0, 0, 4);
  i.group =
    i.gun || i.blade
      ? 'Weapons'
      : i.slot === 'gadget'
        ? 'Gadgets'
        : i.slot === 'accessory'
          ? 'Charms'
          : 'Armor';
  i.price = 12 + 9 * i.rarity + floor((i.level || 1) * 0.9);
  items[i.id] = i;
  return i;
}
C.weapons.forEach((w, i) => {
  const spec = gear('weapon', i) || {};
  const damage = round(6 + w.damage ** 0.85 * 1.12),
    pellets = w.pellets || 1;
  add({
    ...w,
    slot: 'weapon',
    rarity: spec.rarity ?? w.rarity,
    gun: true,
    icon: gunIcon(w.id),
    damage,
    pellets,
    range: min(1250, w.range),
    rate: w.fireRate,
    region: i % 9,
    info:
      {
        burst: 'A controlled burst per trigger pull.',
        heat: 'High cadence. Short bursts let the barrel cool.',
        spinup: 'Hold fire to bring the rotor up to speed.',
        penetrate: 'Shots pass through multiple enemies.',
        charge: 'Hold to charge, release to pierce a line.',
        rocket: 'Blasts a circle on impact.',
        homing: 'Rockets curve toward nearby targets.',
        pierce: 'Piercing bolts travel through a crowd.',
        flame: 'A short stream that sets targets alight.',
        ricochet: 'Bank shots off cover.',
        explosive: 'Rounds burst on impact.',
        beam: 'A sustained beam burns through multiple enemies.',
        slug: 'A single armor-breaking slug.',
        spread: 'Fires a fan of projectiles.',
      }[w.mechanic] || (pellets > 1 ? 'A wide volley at close range.' : 'Precise fire while moving.'),
  });
});
function melee(w, i) {
  const heavy = /maul|hammer|pick|axe|cleaver|breaker/i.test(w.name),
    knife = /knife|dagger/i.test(w.name),
    long = /spear|trident|glaive|bayonet/i.test(w.name),
    wide = /shovel|scimitar|machete/i.test(w.name);
  const kind = heavy ? 'Hammer' : knife ? 'Knife' : long ? 'Lance' : wide ? 'Sweep' : 'Saber';
  add({
    ...w,
    kind,
    slot: 'melee',
    blade: true,
    icon: 'e' + (heavy ? 2 : knife ? 1 : wide ? 3 : 0),
    rarity: gear('melee', i)?.rarity ?? w.rarity,
    region: i % 9,
    damage: round((18 + w.damage * 0.32) * (heavy ? 1.6 : knife ? 0.83 : 1)),
    range: (long ? 158 : knife ? 87 : heavy ? 118 : 112) + (i % 4) * 4,
    rate: (knife ? 4.1 : heavy ? 1.48 : wide ? 1.97 : long ? 2.12 : 2.63) * (1 + (i % 3) * 0.036),
    arc: long ? 0.53 : wide ? 1.86 : heavy ? 1.36 : knife ? 0.94 : 1.16,
    info: heavy
      ? 'Break guards and launch foes.'
      : knife
        ? 'Fast cuts with a high critical chance.'
        : long
          ? 'Reach through a line of enemies.'
          : wide
            ? 'Broad sweeps catch enemies on both sides.'
            : 'Chain three cuts. Swing into a strike to parry.',
  });
}
C.melee.forEach(melee);
melee({ id: 'saber', name: 'Officer’s Saber', rarity: 1, damage: 34 }, 24);
melee({ id: 'spade', name: 'Trench Shovel', rarity: 1, damage: 44 }, 25);
C.equipment
  .filter((i) => ['armor', 'helmet', 'accessory'].includes(i.slot))
  .forEach((w, index) => {
    const charm = w.slot === 'accessory';
    add({
      ...w,
      region: index % 9,
      icon: 'kit-' + w.id,
      health: round((w.health || 0) * 0.55),
      armor: (w.armor || 0) * 0.85,
      bonus: charm ? 0.05 + (index % 6) * 0.02 : 0,
      info: charm
        ? 'Worn at the collar to amplify weapon damage.'
        : 'Reinforced field gear. Absorbs incoming damage.',
    });
  });
regionalNames.forEach((name, r) =>
  add({
    id: 'boots' + r,
    name: name + ' Boots',
    region: r,
    slot: 'boots',
    icon: 'kit-boots' + r,
    rarity: 1 + (r % 4),
    speed: 0.08 + r * 0.012,
    info: 'Move faster on every surface.',
  }),
);
const gadgets = [
  ['smoke', 'Smoke Bomb', 14, 'Vanish and stun nearby guards.'],
  [
    'hook',
    'Marshal’s Grappling Hook',
    8,
    'Vault onto marked roofs. Upgrades strip shields, pull, chain and slam.',
  ],
  ['cloak', 'Phantom Cloak', 5, 'Go unseen and restore stamina.'],
  ['tesla', 'Tesla Gauntlets', 9, 'Chain lightning through a group.'],
  ['pulse', 'Signal Beacon', 12, 'Pulse out a ring of concussive force.'],
  ['frost', 'Frost Lantern', 9, 'Freeze every foe in a wide circle.'],
  ['flare', 'Ember Charge', 14, 'Set nearby enemies alight.'],
  ['aid', 'Field Surgeon', 10, 'Recover health and knock pursuers back.'],
  ['ward', 'Iron Ward', 6, 'Become invulnerable for a short time.'],
  ['storm', 'Storm Coil', 9, 'Send a spiral of bolts through enemy ranks.'],
];
gadgets.forEach(([id, name, art, info], r) =>
  add({
    id,
    name,
    slot: 'gadget',
    icon: 'e' + art,
    rarity: r ? 4 : 1,
    region: r % 9,
    info,
    hue: r > 3 ? r * 30 : 0,
  }),
);
const bossNames = [
  'The Engineer',
  'The Admiral',
  'The Corsair',
  'The Ghost',
  'The Marshal',
  'The Iron Commander',
  'The Huntsman',
  'The Avalanche',
  'The Conductor',
  'The Foundry King',
  'The Ferryman',
  'The Harrier',
  'The Watchmaker',
  'The Locksmith',
  'The Falcon',
];
const rewardIds = [
  'tesla',
  'naval',
  'storm',
  'cloak',
  'hook',
  'command',
  'hunters',
  'frost',
  'pulse',
  'flare',
  'aid',
  'ward',
  'zeppelin',
  'clock',
  'talon',
];
for (let [id, name, template, art] of [
  ['naval', 'Naval Revolver', 'copper_revolver', 'g1'],
  ['hunters', 'Hunter’s Rifle', 'longtail', 'g10'],
  ['command', 'Commander’s Saber', 'saber', 'e0'],
  ['zeppelin', 'Zeppelin Cannon', 'firefly', 'g12'],
  ['clock', 'Clockwork Carbine', 'woodland_carbine', 'g11'],
  ['talon', 'Falcon’s Talon', 'melee_0', 'e1'],
]) {
  let t = items[template];
  add({
    ...t,
    id,
    name,
    damage: round(t.damage * 1.72),
    rarity: 4,
    icon: t.gun ? gunIcon(id) : art,
    rate: t.rate * 1.17,
  });
}
// The last dagger hangs from a falcon pommel and is held in reverse.
for (let n = 0; n < 16; n++) items['melee_' + n].icon = 'edge' + n;
[
  'melee_16',
  'melee_17',
  'melee_18',
  'melee_19',
  'leafsaber',
  'bellfoil',
  'latchhammer',
  'turnkey',
  'command',
  'talon',
  'cloak',
  'pulse',
  'frost',
  'flare',
  'ward',
  'storm',
].forEach((id, i) => {
  items[id].icon = 'royal' + i;
  items[id].hue = 0;
});
add({
  id: 'signal_ruby',
  name: 'Signal Ruby',
  slot: 'gadget',
  icon: 'e12',
  rarity: 0,
  region: 4,
  info: 'Pearl’s signal light. Pushes back pursuers and restores stamina to nearby scouts.',
});
const all = Object.values(items);
let chamber = null;
const starter = [
  'saber',
  'field_pistol',
  'woodland_carbine',
  'swift_paw',
  'trench_scattergun',
  'longtail',
  'melee_0',
  'melee_9',
  'spade',
  'armor_0',
  'helmet_0',
  'accessory_0',
  'smoke',
  'signal_ruby',
];
const key = 'whiskerfall.crossing.1';
function fresh() {
  return {
    format: key,
    version: 1,
    rpg: newBuild(),
    story: newStory(),
    workbench: {},
    orchard: null,
    opponents: [],
    second: null,
    perks: {},
    special: 'airstrike',
    specialAt: 0,
    specialDuration: 18,
    x: 0,
    y: 143,
    hp: 120 + round(items.armor_0.health || 0),
    stamina: 100,
    bag: [...starter],
    found: [...starter],
    fav: [],
    load: ['saber', 'woodland_carbine'],
    active: 0,
    kit: { armor: 'armor_0', gadget: 'smoke' },
    ammo: {},
    rank: {},
    coins: 52,
    scrap: 18,
    med: 4,
    parts: Array(9).fill(0),
    keys: 1,
    opened: [],
    dead: [],
    seen: [],
    missions: [],
    kills: Array(9).fill(0),
    mark: null,
    seconds: 0,
    muted: false,
    shake: true,
    weather: 'Auto',
    weatherZone: 4,
    weatherStart: 0,
    snow: Array.from({ length: 9 }, (_, r) => (r === 7 ? 0.6 : 0)),
    thaw: Array(9).fill(0),
    zoom: 1,
    mods: {},
    plans: [],
    tune: {},
    guide: true,
    trials: [],
    passages: [],
    clears: Array(18).fill(0),
    camps: [],
    ally: -1,
    minnow: { serial: 0, hand: null, high: 0, wins: 0, talked: [] },
  };
}
let S = fresh();
const weapon = (player = S) => items[player.load[player.active]],
  level = (id) => S.rank[id] || 1;
const equipped = (player, id) => player.load.includes(id) || Object.values(player.kit).includes(id);
const worn = (id) => equipped(S, id) || !!(S.second && equipped(S.second, id));
const stats = (i, stat) => (i?.[stat] || 0) * rankScale(i, level(i?.id));
const total = (stat, player = S) =>
  Object.values(player.kit).reduce((s, id) => s + stats(items[id], stat), 0);
const life = (player = S, s = S) =>
  120 +
  round(
    Object.values(player.kit).reduce(
      (sum, id) => sum + (items[id].health || 0) * rankScale(items[id], s.rank[id] || 1),
      0,
    ),
  ) +
  (scoutLevel(player) - 1) * 5 +
  statPoint(player, 'vitality') * 8 +
  (keeps(player, 'cap') ? 32 : keeps(player, 'dinner') ? 20 : 0);
const power = (i, player = S, n = level(i.id)) => round(weaponPower(i, player, n) * 100 + 1e-8) / 100;
// The eight field suits include their matching helmets. Coats and vests
// still mix freely with caps. Never displace a deliberately mismatched hat.
const matchingHelm = (id) => (/^armor_[0-7]$/.test(id) ? 'helmet_' + id.slice(-1) : null);
function grant(id) {
  if (!items[id]) return;
  if (!S.found.includes(id)) S.found.push(id);
  const duplicate = S.bag.includes(id) ? 4 + items[id].rarity * 2 : 0;
  if (duplicate) S.scrap += duplicate;
  else S.bag.push(id);
  const helm = matchingHelm(id);
  if (helm && !S.bag.includes(helm)) grant(helm);
  return duplicate;
}
function clearArmorEffects(player) {
  Object.assign(motionOf(player), {
    kiln: false,
    marked: null,
    strikes: 0,
    wardEnds: 0,
    wardHP: 0,
    gale: 0,
    quickStep: 0,
    fastReload: 0,
    braced: 0,
  });
}
function wear(player, item) {
  if (heldByOther(player, item.id)) return false;
  const kit = player.kit;
  if (item.slot === 'armor') clearArmorEffects(player);
  if (kit[item.slot] === item.id && item.slot !== 'gadget') {
    delete kit[item.slot];
    return;
  }
  const helm = matchingHelm(item.id);
  if (
    helm &&
    S.bag.includes(helm) &&
    !heldByOther(player, helm) &&
    (!kit.helmet || kit.helmet === matchingHelm(kit.armor))
  )
    kit.helmet = helm;
  kit[item.slot] = item.id;
}

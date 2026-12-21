'use strict';
// Stable drop identities, shared by the journal and the combat resolver.
// A hunt cannot accidentally become a purchase when the roster grows.
const bossDrops = rewardIds.concat([
  'cinder_pistol',
  'winter_halo',
  'breachmaker',
  'redfoundry',
  'stormcall',
  'sunburst_mortar',
  'wasp_swarm',
  'phoenix_coil',
  'winterswhisper',
  'starlight',
  'forgeheart',
  'melee_12',
  'anvil',
  'triplethunder',
  'cinderwheel',
  'liberator',
  'turnkey',
  'glacier',
  'dawnpiercer',
  'thundercoil',
  'eventide',
  'accessory_29',
  'whiskerfall',
  'rat_kings_rattle',
  'melee_16',
  'rime_fan',
  'freedoms_echo',
  'owlet_guided',
  'melee_17',
  'dunehammer',
]);
const stock = [
  'field_pistol peakwatch wrenwheel melee_0 melee_9 armor_0 cap_1 accessory_5 boots0',
  'woodland_carbine stonewall melee_1 vest_0 cap_3 accessory_6 boots1',
  'trench_scattergun leafsaber melee_2 coat_0 vest_2 accessory_7 boots2',
  'swift_paw snowshoe melee_3 helmet_0 coat_2 accessory_8 boots3',
  'longtail sparrow_burst latchhammer melee_4 cap_0 helmet_2 accessory_0 boots4',
  'copper_revolver badger_slug melee_5 armor_1 cap_2 accessory_1 boots5',
  'foxguard saber melee_6 vest_1 cap_4 accessory_2 boots6',
  'briar_smg skyneedle melee_7 spade coat_1 accessory_3 boots7',
  'barkbreaker lanternline melee_8 helmet_1 coat_3 accessory_4 boots8',
].flatMap((line) => line.split(' '));
const shopPool = stock.map((id) => items[id]);
const bossOwner = (id) => bossDrops.indexOf(id);
const elitePool = Array.from({ length: 9 }, (_, r) =>
  all.filter(
    (i) =>
      i.region === r &&
      bossOwner(i.id) < 0 &&
      !keeperOf(i.id) &&
      !starter.includes(i.id) &&
      !stock.includes(i.id),
  ),
);
const vaultRoster = Array.from({ length: 18 }, (_, v) =>
  Array.from({ length: 3 }, (_, j) => elitePool[floor(v / 2)].filter((_, n) => n % 6 === j * 2 + (v % 2))),
);
const eliteNames = [
  'Powder Jack',
  'Blackglass',
  'The Signalman',
  'Old Thorn',
  'The Quartermaster',
  'White Ember',
  'The Tinker',
  'Hawkeye',
  'Nightwatch',
];
// Everyday gear can also be targeted reliably, even after the local patrols
// have been cleared. A named elite at each vault holds one supply bonus.
const guardGear = Array.from({ length: 18 }, () => [[], [], []]);
for (const z of zones) {
  const regionGear = shopPool.filter((i) => i.group === 'Armor' && i.region === z.r);
  regionGear.forEach((item, n) => guardGear[2 * z.r + (n % 2)][floor(n / 2)].push(item));
}
// This campaign has its own progression. Original catalog rarity is not a
// reliable proxy for difficulty here: an early patrol and an endgame trial
// used to guarantee the same tier. Set grades from actual encounter owners.
function tuneDropTiers() {
  for (const item of all) {
    const trophy = keeperOf(item.id);
    const b = bosses[bossOwner(item.id)];
    if (trophy) item.rarity = item.id === trophy.item ? 4 : 3;
    else if (b) {
      const level = zones[b.r].level;
      item.rarity = b.major ? (level >= 4 ? 3 : 2) : level <= 2 ? 1 : level === 6 ? 3 : 2;
      item.region = b.r;
    } else if (stock.includes(item.id)) {
      const level = item.level || zones[item.region].level;
      item.rarity = level <= 4 ? 0 : level <= 9 ? 1 : 2;
    } else if (item.id === 'smoke') item.rarity = 0;
  }
  for (const [v, floors] of vaultRoster.entries())
    for (const [depth, gear] of floors.entries()) {
      // The first floor teaches the enemy family. Its best equipment lives
      // behind the deeper encounters, especially in dangerous districts.
      for (const item of gear) item.rarity = depth === 2 ? 3 : depth + 1;
    }
  // The three Berlin shotguns have different handling. Their complete
  // salvos should be useful at close range without erasing later commanders.
  for (const [id, dmg] of Object.entries({ triplethunder: 8, anvil: 11, cinderwheel: 14, clock: 21 }))
    items[id].damage = dmg;
}
function originFor(id) {
  if (id === 'signal_ruby') return { text: 'Pearl brings this to camp when she joins the patrol.' };
  const k = keeperOf(id);
  if (k) {
    const entry = vaultEntrance(k.v);
    return {
      entry,
      v: k.v,
      keeper: k,
      text:
        'Defeat ' +
        k.name +
        ' inside ' +
        entry.title +
        ' in ' +
        regionNames[k.r] +
        '. Clear the vault and liberate ' +
        k.need +
        ' regions first.',
    };
  }
  const b = bossOwner(id);
  if (b >= 0)
    return { boss: bosses[b], text: 'Defeat ' + bosses[b].name + ' in ' + regionNames[bosses[b].r] + '.' };
  for (let v = 0; v < vaultRoster.length; v++) {
    let depth = vaultRoster[v].findIndex((a, d) => a.concat(guardGear[v][d]).some((i) => i.id === id));
    if (depth < 0) continue;
    const entry = vaultEntrance(v),
      r = floor(v / 2);
    return {
      entry,
      v,
      depth,
      text:
        regionNames[r] +
        ' • ' +
        entry.title +
        ' • Level ' +
        (depth + 1) +
        '. Win against ' +
        eliteName(v, depth) +
        '. Return for any remaining drops.',
    };
  }
  return {
    text:
      id === 'smoke'
        ? 'Issued at the start of the campaign.'
        : 'Found in ordinary supplies or at a market in ' + regionNames[items[id].region] + '.',
  };
}
function vaultEntrance(v) {
  return sites.find(
    (s) =>
      s.action === 'vault' &&
      zone(s.x, s.y) === floor(v / 2) &&
      Number(s.title === 'Hillside bunker') === v % 2,
  );
}
function eliteName(v, depth) {
  return eliteNames[(v * 3 + floor(v / 2) + depth) % eliteNames.length];
}
function vaultLoot(v, depth) {
  let list = vaultRoster[v][depth];
  return (
    list.find((i) => !S.found.includes(i.id)) ||
    list.find((i) => !S.bag.includes(i.id)) ||
    list[S.clears[v] % list.length]
  );
}
function unclaimed(v) {
  return vaultRoster[v].flat().filter((i) => !S.found.includes(i.id)).length;
}
function huntButton(i) {
  const { entry, boss, v, keeper } = originFor(i.id);
  if (keeper) return btn('vaultPin:' + v, 'Track ' + keeper.name, 'primary');
  if (boss) return btn('boss:' + boss.id, 'Track ' + boss.name, 'primary', S.dead.includes(boss.id));
  if (entry) return btn('vaultPin:' + v, 'Track entrance', 'primary');
  return btn('resource:' + i.region, 'Track market');
}

// Research draws only from market stock. Uncommon plans open with a
// first field victory, Rare plans after two regional liberations.
function canResearch(i) {
  return (
    !!i &&
    stock.includes(i.id) &&
    i.rarity <= (S.dead.filter((n) => n < 9).length >= 2 ? 2 : S.dead.length ? 1 : 0)
  );
}
function supplyItem(o, r) {
  let pool = shopPool.filter((i) => i.region === r && !S.found.includes(i.id));
  if (o.title !== 'Cache' && pool.length) {
    const top = max(...pool.map((i) => i.rarity));
    pool = pool.filter((i) => i.rarity === top);
  }
  return pool.length ? pool[o.code % pool.length].id : 'boots' + r;
}

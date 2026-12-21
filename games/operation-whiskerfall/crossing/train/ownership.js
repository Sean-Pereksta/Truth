'use strict';
// Each id is a single physical item in the team's bag. The absent scout keeps
// her loadout at camp, where it can still be deliberately exchanged.
const otherScoutOf = (p, s = S) => (p === s ? s.second : s);
const usesItem = (p, id) => !!p && equipped(p, id);
const heldByOther = (p, id, s = S) => usesItem(otherScoutOf(p, s), id);
const itemOwner = (id, s = S) => (usesItem(s, id) ? 'Nyx' : usesItem(s.second, id) ? 'Pearl' : '');
function issueKit(s, p) {
  const issue = (id) => {
    if (!s.bag.includes(id)) s.bag.push(id);
    if (!s.found.includes(id)) s.found.push(id);
    return id;
  };
  // Keep every non-conflicting slot, including deliberately mixed outfits.
  for (const [i, id] of p.load.entries()) {
    if (!id || equipped(s, id)) {
      const spare =
        i === 0
          ? ['field_pistol', 'woodland_carbine', 'swift_paw', 'trench_scattergun']
          : ['melee_0', 'saber', 'spade', 'melee_9'];
      const free = (k) => !p.load.includes(k) && !equipped(s, k);
      const preferred = spare.find((k) => free(k) && s.bag.includes(k));
      p.load[i] = issue(preferred || spare.find(free));
    }
  }
  for (const [slot, id] of Object.entries(p.kit))
    if (equipped(s, id)) {
      delete p.kit[slot];
      const free = s.bag.find((k) => items[k].slot === slot && !equipped(s, k));
      if (free) p.kit[slot] = free;
    }
  if (!p.kit.gadget) p.kit.gadget = issue(s.kit.gadget === 'signal_ruby' ? 'smoke' : 'signal_ruby');
  if (!p.kit.armor && !p.kit.accessory && !equipped(s, 'accessory_0')) p.kit.accessory = issue('accessory_0');
  if (p.rpg.keepsake && s.rpg.keepsake === p.rpg.keepsake) p.rpg.keepsake = '';
}
function uniqueGear(s) {
  const p = s.second;
  if (!p) return true;
  const ids = [s, p].flatMap((v) => v.load.concat(Object.values(v.kit)));
  return ids.length === new Set(ids).size && (!p.rpg.keepsake || p.rpg.keepsake !== s.rpg.keepsake);
}
function resetGrip(p) {
  Object.assign(motionOf(p), {
    burst: 0,
    charge: 0,
    swing: 0,
    reload: 0,
    heat: 0,
    spin: 0,
    combo: 0,
    parry: 0,
    buffer: 0,
  });
}
function manageGear(p, id, n, exchange = false) {
  const item = items[id],
    other = otherScoutOf(p);
  if (!item || !S.bag.includes(id) || (isArm(item) && !integerWithin(n, 0, 1))) return false;
  if (heldByOther(p, id)) {
    if (!exchange) return false;
    if (isArm(item)) {
      const slot = other.load.indexOf(id);
      other.load[slot] = p.load[n];
      p.load[n] = id;
      resetGrip(other);
      resetGrip(p);
      p.active = n;
    } else {
      const old = p.kit[item.slot];
      // Remove both before wearing either, so matching hats cannot be cloned.
      delete other.kit[item.slot];
      delete p.kit[item.slot];
      if (old) wear(other, items[old]);
      else if (item.slot === 'armor') clearArmorEffects(other);
      wear(p, item);
    }
    other.hp = min(other.hp, life(other));
  } else if (exchange) return false;
  else if (isArm(item)) {
    if (p.load.includes(id) && p.load[n] !== id) p.load.reverse();
    p.load[n] = id;
    p.active = n;
    resetGrip(p);
  } else wear(p, item);
  p.hp = min(p.hp, life(p));
  return true;
}
function wearMemory(p, id) {
  if (!Object.hasOwn(keepsakes, id) || !keepsakes[id][2](S) || otherScoutOf(p)?.rpg.keepsake === id)
    return false;
  p.rpg.keepsake = p.rpg.keepsake === id ? '' : id;
  p.hp = min(p.hp, life(p));
  p.stamina = min(p.stamina, maxStamina(p));
  return true;
}

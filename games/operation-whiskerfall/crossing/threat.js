'use strict';
// The story's front advances from the orchard to Hamburg, the Baltic coast
// and the east. Going back to Berlin later shouldn't reset the challenge.
// A patrol that liberates regions out of order also keeps its hardest tier.
const threatLimit = 10;
const fronts = [
  [1, 1],
  [5, 1.6],
  [10, 4],
  [17, 6],
  [29, 7.5],
];
function campaignThreat(chapter) {
  if (chapter <= 1) return 1;
  for (let i = 1; i < fronts.length; i++) {
    const [end, level] = fronts[i];
    if (chapter > end) continue;
    const [start, base] = fronts[i - 1];
    return base + ((level - base) * (chapter - start)) / (end - start);
  }
  return fronts.at(-1)[1];
}
function zoneThreat(r, s = S) {
  const experience = s.opponents.length;
  let floorLevel = max(zones[r].level, campaignThreat(s.story.chapter)),
    cleared = 0;
  for (const z of zones)
    if (s.dead.includes(z.r)) {
      floorLevel = max(floorLevel, z.level);
      ++cleared;
    }
  const base = floorLevel + 0.2 * (Number(experience >= 2) + Number(experience >= 5));
  // The last liberation always reaches the maximum. No scaling with gear,
  // XP or repeated kills, so spending an upgrade always helps.
  return base + ((threatLimit - base) * cleared) / zones.length;
}
const threatLabel = (r) => round(zoneThreat(r) * 10) / 10 + ' / ' + threatLimit;
function pressure(f) {
  return f.boss?.keeper || f.retainer || f.raider || f.practice ? 0 : 0.72 * ((f.threat || 1) - 1);
}
function enemyHealth(major, role, threat) {
  const n = threat - 1;
  const base = role === 'boss' ? (major ? 1030 : 620) : role === 'shield' ? 57 : role === 'knife' ? 40 : 46;
  return round(base * (1 + n * 0.46 + n * n * 0.05));
}
const patrolShield = (threat) => round(30 + (threat - 1) * 10);
function patrolVictory(f) {
  if (
    f.practice ||
    f.boss ||
    f.decoy ||
    f.retainer ||
    f.raider ||
    f.source != null ||
    !roles.includes(f.role) ||
    S.opponents.includes(f.role)
  )
    return;
  const old = zoneThreat(4);
  S.opponents.push(f.role);
  if (zoneThreat(4) === old) return;
  toast('Patrols reinforced   •   Threat ' + threatLabel(f.r), 3500);
  reinforceFront();
}
function reinforceFront() {
  // Never grow the health bar or alter the warning mid-fight. Reinforce
  // only untouched patrols. Room bosses and summoned guards keep their tuning.
  const idle = (e) =>
    e.hp === e.max &&
    !e.aggro &&
    !e.cast &&
    !e.rush &&
    !e.returning &&
    !e.intro &&
    !e.lastMove &&
    !e.attack &&
    !e.hurt &&
    !e.practice &&
    !e.elite &&
    !e.raider &&
    !e.retainer &&
    !e.decoy &&
    e.source == null &&
    !e.boss?.keeper;
  const candidates = chamber?.surface?.foes || foes;
  for (const e of candidates)
    if (idle(e) && e.threat !== zoneThreat(e.r)) {
      e.threat = zoneThreat(e.r);
      e.baseHealth = enemyHealth(e.boss?.major, e.role, e.threat);
      if (e.role === 'shield') e.shield = patrolShield(e.threat);
      if (e.boss?.mode === 5) e.shield = e.baseHealth * 0.28;
      e.max = e.hp = round(e.baseHealth * (e.boss ? totalThreat() : 1));
    }
}
function enemyForce(f) {
  const t = pressure(f);
  if (f.boss?.keeper) return keeperDamage(f);
  if (f.escort) return 22 + zones[f.r].level * 2;
  if (f.retainer) return 48 + (f.phase - 1) * 6;
  const base = f.boss ? (f.boss.major ? 26 : 20) : f.elite ? 17 : 8;
  return base + t * (f.boss ? 10.6 : f.elite ? 7.7 : 6.1) + (f.phase - 1) * 3;
}
function projectilePace(f) {
  if (f.boss?.keeper || f.retainer || f.raider || f.practice) return 1;
  return 0.86 + pressure(f) * (f.boss?.major ? 0.079 : 0.107);
}
function warningPace(f) {
  if (f.boss?.keeper || f.retainer || f.raider || f.practice) return 1;
  return 1.18 - pressure(f) * (f.boss?.major ? 0.065 : 0.078);
}
function recoveryPace(f) {
  if (f.boss?.keeper || f.retainer || f.raider || f.practice) return 1;
  return 1.16 - pressure(f) * (f.boss?.major ? 0.065 : 0.079);
}

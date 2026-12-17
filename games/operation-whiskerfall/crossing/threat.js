'use strict';
// Learn from new patrol types, not repeated kills. Meet stronger squads
// after two and five distinct victories. Regions still have their own
// base challenge, shown alongside the current alert level in the journal.
function zoneThreat(r) {
  const experience = S.opponents.length;
  return min(6, zones[r].level + Number(experience >= 2) + Number(experience >= 5));
}
function pressure(f) {
  return f.boss?.keeper || f.retainer || f.raider || f.practice ? 0 : (f.threat || 1) - 1;
}
function enemyHealth(major, role, threat) {
  const n = threat - 1;
  const base = role === 'boss' ? (major ? 1450 : 850) : role === 'shield' ? 81 : role === 'knife' ? 54 : 61;
  return round(base * (1 + n * 0.43 + n * n * 0.032));
}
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
  toast('Patrols reinforced   •   Threat ' + zoneThreat(f.r) + ' / 6', 3500);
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
      if (e.boss?.mode === 5) e.shield = e.baseHealth * 0.28;
      e.max = e.hp = round(e.baseHealth * (e.boss ? totalThreat() : 1));
    }
}
function enemyForce(f) {
  const t = pressure(f);
  if (f.boss?.keeper) return keeperDamage(f);
  if (f.escort) return 22 + zones[f.r].level * 2;
  if (f.retainer) return 48 + (f.phase - 1) * 6;
  const base = f.boss ? (f.boss.major ? 38 : 31) : f.elite ? 25 : 13;
  return base + t * (f.boss ? 6.1 : f.elite ? 4.8 : 3.8) + (f.phase - 1) * 3;
}
function projectilePace(f) {
  return 1 + pressure(f) * (f.boss?.major ? 0.072 : 0.104);
}
function warningPace(f) {
  return 1 - pressure(f) * (f.boss?.major ? 0.041 : 0.054);
}
function recoveryPace(f) {
  return 1 - pressure(f) * (f.boss?.major ? 0.047 : 0.068);
}

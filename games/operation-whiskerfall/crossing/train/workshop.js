'use strict';
function weaponMilestone(i, stage) {
  const blast = ['rocket', 'homing', 'explosive'].includes(i.mechanic);
  const signatures = i.blade
    ? ['Ember edge · flaming combo finishers', 'Rivet · crack shields']
    : blast
      ? ['Firestorm · incendiary blast +46%', 'Shell casing · blast +19%']
      : [
          'Sun lance · flaming shots pierce two more targets',
          'Brass receiver · pierce a target and break guards',
        ];
  return [
    '',
    i.blade ? 'Rewrapped grip · 6% faster recovery' : 'Reinforced stock · 14% less spread',
    'Choose a handling perk',
    signatures[1],
    'Choose a field perk',
    signatures[0],
  ][stage];
}
function workshopPerks(i) {
  const l = level(i.id);
  return [20, 40]
    .map((gate) => {
      if (l < gate) return '';
      const chosen = weaponPerk(i, gate);
      const choices =
        gate === 20
          ? i.blade
            ? ['12% faster recovery', '+17 reach']
            : ['24% faster reload', '31% tighter spread']
          : i.blade
            ? ['Critical hits ×2.25', '35% less stamina']
            : ['21% chance of ×1.85', '23% ammo refund'];
      if (chosen != null) return `<small>Lv. ${gate} · ${choices[chosen]} ✓</small>`;
      return `<small>Level ${gate} · Pick one permanent perk</small><div class="pair">${choices
        .map((choice, k) => btn('armPerk:' + gate + '-' + k, choice))
        .join('')}</div>`;
    })
    .join('');
}
function weaponBench(i) {
  const l = level(i.id),
    p = currentScout(),
    next = weaponStage(i) + 1;
  const owner = itemOwner(i.id);
  const exact = (n) => power(i, p, n).toFixed(2);
  const material = resources[i.region];
  const preview = (qty) => {
    const { count, scrap, parts, r } = weaponCost(i, qty);
    const short = S.scrap < scrap || S.parts[r] < parts;
    const label = `<b>+${count}</b><span class="delta">${exact(l)} → ${exact(l + count)} <em>damage</em></span>
      <span class="materials">${scrap} scrap${parts ? ' · ' + parts + ' ' + material : ''}</span>`;
    return btn(
      count === 1 ? 'upgrade' : 'upgrade:' + count,
      label,
      'costRow' + (count === 1 ? ' primary' : ''),
      short,
    );
  };
  const milestones = [1, 2, 3, 4, 5];
  const strip = milestones
    .map(
      (n) =>
        `<span class="${l >= 10 * n ? 'reached' : ''}" title="${weaponMilestone(i, n)}">${10 * n}</span>`,
    )
    .join('');
  const earned = milestones
    .filter((n) => n * 10 <= l && n % 2)
    .map((n) => `<div>✓ ${weaponMilestone(i, n)}</div>`)
    .join('');
  const amounts = new Set([1, min(5, 50 - l), 10 * next - l]);
  const actions =
    l === 50
      ? ''
      : `<div class="priceList">${[...amounts]
          .sort((a, b) => a - b)
          .map(preview)
          .join('')}</div>
    <div class="materialFind"><span><strong>${S.parts[i.region]} ${material}</strong>
      <br>${regionNames[i.region]} · caches and patrols</span>${btn('materialPin:' + i.region, 'Find on map')}</div>`;
  return `<div class="armBench">
    <div class="benchHero"><span class="itemArt">${icon(i.icon, '', i.hue)}</span>
      <div><small>${i.kind.toUpperCase()} &nbsp; · &nbsp; LEVEL ${l} / 50</small><h2>${i.name}</h2>
      <p>${owner ? 'Equipped by ' + owner : 'In the bag'} &nbsp; · &nbsp; ${exact(l)} damage for ${scoutNames[playerMenu]}</p></div>
      <button data-do="favorite" aria-label="Favorite" title="Protect from salvage" aria-pressed="${S.fav.includes(i.id)}">${S.fav.includes(i.id) ? '★' : '☆'}</button></div>
    <div class="benchTrack" aria-label="Weapon milestones">${strip}</div>
    <p class="next">${l === 50 ? 'Engraved masterwork' : 'Lv. ' + 10 * next + ' · ' + weaponMilestone(i, next)}</p>
    <section class="perks">${workshopPerks(i)}</section>
    ${actions}
    <div class="permanent">${earned}</div>
    <details><summary>Weapon details</summary><p>${i.info}</p>
    <dl>${Object.entries(itemStats(i))
      .map(([name, value]) => `<dt>${name}</dt><dd>${value}</dd>`)
      .join('')}</dl></details>
  </div>`;
}
const reclaimParts = (i) => floor((S.workbench[i.id]?.parts || 0) / 2);

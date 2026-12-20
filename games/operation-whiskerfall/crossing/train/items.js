'use strict';
// Slots implement the tabs. Store and forge groupings are left independent.
const itemTabs = {
  weapon: 'Ranged',
  melee: 'Melee',
  armor: 'Armor',
  helmet: 'Caps',
  boots: 'Boots',
  accessory: 'Trinkets',
  gadget: 'Gadgets',
};
const itemTab = (i) => (isArm(i) ? (i.gun ? 'Ranged' : 'Melee') : itemTabs[i.slot]);
function equipping(i) {
  const p = currentScout(),
    held = heldByOther(p, i.id),
    owner = itemOwner(i.id);
  const op = held ? 'trade' : 'equip';
  const action = isArm(i)
    ? '<div class="pair">' +
      [0, 1]
        .map((n) => {
          const here = p.load[n] === i.id;
          return btn(
            op + ':' + n,
            held ? 'Trade slot ' + (n + 1) : here ? 'Slot ' + (n + 1) + ' ✓' : 'Equip ' + (n + 1),
            n === p.active ? 'primary' : '',
            here && n === p.active,
          );
        })
        .join('') +
      '</div>'
    : btn(
        op,
        held ? 'Trade with ' + owner : owner ? (i.slot === 'gadget' ? 'Equipped' : 'Unequip') : 'Equip',
        'primary',
        !held && owner && i.slot === 'gadget',
      );
  const label = held
    ? `<div class="ownership">${portrait(owner)} <span>Equipped by ${owner}<small>A trade swaps the two items.</small></span></div>`
    : '';
  return label + action;
}
function scoutCard(p) {
  const n = Number(p !== S);
  return `<aside class="scoutCard">
    <div class="portraitStage"><canvas id="model" width="420" height="350" aria-label="Equipped outfit and weapon"></canvas></div>
    <h2>${scoutNames[n]} <small>LV. ${scoutLevel(p)}</small></h2>
    <p>${round(p.hp)} / ${life(p)} HP &nbsp; · &nbsp; ${round(total('armor', p) * 100)}% defense</p>
    <div class="kit">${p.load
      .concat(Object.values(p.kit))
      .map((id) => pick(items[id]))
      .join('')}</div>
    <small>${S.found.length} / ${all.length} DISCOVERED</small></aside>`;
}
function memoryShelf(p) {
  const held = otherScoutOf(p)?.rpg.keepsake;
  const cards = Object.entries(keepsakes)
    .filter(([, m]) => m[2](S))
    .map(
      ([id, [name, description]]) =>
        `<article class="memoryCard"><div><h3>${name}</h3><p>${description}</p></div>
    ${btn(
      'memory:' + id,
      keeps(p, id) ? 'Remove' : held === id ? 'With ' + scoutNames[Number(p === S)] : 'Equip',
      keeps(p, id) ? 'selected' : '',
      held === id,
    )}</article>`,
    )
    .join('');
  return `<section class="wide scroll memoryShelf"><small>TRINKETS &nbsp; / &nbsp; ONE KEEPSAKE PER SCOUT</small>
    <h2>Memories of home</h2>${cards || '<p>Help families and revisit the orchard to find keepsakes.</p>'}
    ${btn('category:Trinkets', 'Show charms')}</section>`;
}
function itemNav() {
  return `<nav class="slotTabs" aria-label="Item slots">${groups
    .map((k) =>
      tab(
        'category',
        k,
        k,
        category === 'Memories' ? 'Trinkets' : category === 'Materials' ? 'Supplies' : category,
      ),
    )
    .join('')}</nav>`;
}
const characterPages = ['growth', 'bag', 'journal'];
const isCharacterPage = (name) => characterPages.includes(name);
function scoutIdentity() {
  const p = currentScout(),
    name = scoutNames[Number(p !== S)];
  const scout =
    portrait(name) + `<span>${name}<small>LV. ${scoutLevel(p)}${mate() ? ' &nbsp; ⇄' : ''}</small></span>`;
  return mate()
    ? `<button data-do="otherScout" title="Switch to ${scoutNames[1 - playerMenu]}" class="scoutChange identity" aria-label="Switch to ${scoutNames[1 - playerMenu]}">${scout}</button>`
    : `<div class="identity">${scout}</div>`;
}
function merchantHeader() {
  return `${scoutIdentity()}<h1>${menu === 'forge' ? 'Workshop' : 'Supply shop'}</h1>
    ${resourcesBar()}${btn('close', '×', 'close')}`;
}
function itemsHeader() {
  const tabs = [
    ['Level', 2],
    ['Items', 3],
    ['Journal', 4],
  ];
  return `${scoutIdentity()}
    <div class="mainTabs" role="group" aria-label="Character pages">
    ${tabs
      .map(
        (
          [title, path],
          i,
        ) => `<button data-do="${characterPages[i]}" aria-pressed="${menu === characterPages[i]}" class="${menu === characterPages[i] ? 'current' : ''}">
      ${sticker(path)}<span>${title}</span></button>`,
      )
      .join('')}</div>
    ${menu === 'journal' ? `<div class="routeExtras">${btn('togglePaws', 'Golden paws ' + (S.story.paws ? '✓' : 'off'))}${btn('map', 'Map')}</div>` : resourcesBar()}
    ${btn('close', '×', 'close')}`;
}

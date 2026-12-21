'use strict';
const growthTabs = ['Attributes', 'Skills', 'Abilities'];
let studyTab = 0,
  studyOrder = 'airstrike';
const studyGroup = () => (studyTab === 0 ? 'attributes' : studyTab === 1 ? 'skills' : 'mastery');
function sticker(index, cls = '') {
  return `<span class="sticker ${cls}" aria-hidden="true" style="background-image:var(--stickers);background-position:${(index % 3) * 50}% ${floor(index / 3) * 100}%"></span>`;
}
function pawIcon(cls = '') {
  return `<svg class="pawIcon ${cls}" aria-hidden="true" viewBox="0 0 30 28" fill="currentColor">
    <ellipse cx="5" cy="11" rx="3.3" ry="4.5" transform="rotate(-23 5 11)"/>
    <ellipse cx="11.6" cy="5.3" rx="3.2" ry="4.6" transform="rotate(-9 11.6 5.3)"/>
    <ellipse cx="19.3" cy="5.4" rx="3.2" ry="4.6" transform="rotate(12 19.3 5.4)"/>
    <ellipse cx="25.5" cy="11" rx="3.3" ry="4.5" transform="rotate(23 25.5 11)"/>
    <path d="M5 21Q5 18 10 14Q15 8 20 14Q26 18 25 22Q24 27 19 26Q15 24 11 26C7 27 5 25 5 21"/></svg>`;
}
function orderImage(a) {
  return a.cell == null
    ? icon(a.icon, a.name)
    : `<span class="orderArt" role="img" aria-label="${a.name}" style="background-image:url('${url('order-art')}');background-position:${((a.cell % 4) * 100) / 3}% ${floor(a.cell / 4) * 100}%"></span>`;
}
const pointsOf = (p) => Object.values(unspent(p));
function growthMenu() {
  const p = currentScout(),
    pts = pointsOf(p);
  const tabs = growthTabs.map((v, i) => tab('study', i, v + ' <i>' + pts[i] + '</i>', studyTab)).join('');
  return (
    `<nav class="studyNav" aria-label="Level tabs">${tabs}</nav>` +
    (studyTab === 2 ? specialMenu() : statsPage(p))
  );
}
function scoutProgress(p) {
  const lvl = scoutLevel(p),
    next = xpFloor(lvl + 1),
    base = xpFloor(lvl);
  const outfit = p.kit.armor ? items[p.kit.armor].name : 'Travel clothes';
  const tag = keepsakes[p.rpg.keepsake]?.[0];
  return `<div class="scroll trainingCard">
    <div class="pupil"><div class="portraitStage"><canvas id="model" width="420" height="350" aria-label="Outfit preview"></canvas></div>
    <div class="grade">${sticker(2)}<span>Level ${lvl}</span></div></div>
    <h2>${scoutNames[Number(p !== S)]}</h2><p>${outfit}${tag ? ' · ' + tag : ''}</p>
    <div class="studyGauge"><i style="width:${lvl === 50 ? 100 : (100 * (p.rpg.xp - base)) / (next - base)}%"></i></div>
    <p class="classXP">${lvl === 50 ? 'Maximum level' : (next - p.rpg.xp).toLocaleString('en-US') + ' XP until level ' + (lvl + 1)}</p>
    <div class="studyPair"><span>♥ &nbsp; ${life(p)} HP</span><span>ϟ &nbsp; ${maxStamina(p)} Stamina</span></div>
    <div class="gearNames">${p.load.map((id) => btn('inspectDrop:' + id, icon(items[id].icon, items[id].name) + '<span>' + items[id].name + '<small>Lv. ' + level(id) + ' &nbsp; · &nbsp; ' + power(items[id], p) + ' damage</small></span>')).join('')}</div>
  </div>`;
}
function statsPage(p) {
  const isStat = studyTab === 0,
    group = studyGroup(),
    left = unspent(p)[group],
    cap = isStat ? 30 : 8;
  const display = Object.entries(isStat ? attributes : fieldSkills)
    .map(([id, [name, help]], i) => {
      const n = p.rpg[group][id] || 0;
      return `<div class="learnRow">
      <span class="studyMark">${icon(isStat ? ['e0', 'g0', 'e10', 'e7', 'e6', 'e11', 'e12', 'e13'][i] : ['edge6', 'g3', 'e6', 'e11', 'e10', 'e7', 'e9'][i])}</span>
      <span class="studyLabel"><strong>${name}</strong><span>${help}</span></span>
      <span class="studyCount"><strong>${n}</strong> / ${cap}
      <span class="dots" style="--percent:${(n * 100) / cap}%;--units:${isStat ? 10 : 8}"></span></span>
      <button data-do="raise:${id}" aria-label="Increase ${name}" class="statPlus" ${!left || n === cap ? 'disabled' : ''}>+</button></div>`;
    })
    .join('');
  return `<div class="growthLayout">${scoutProgress(p)}
    <section class="lessons">
      <div class="studyHead">${sticker(Number(p !== S), 'studyMascot')}
        <div><small>${isStat ? 'THREE POINTS' : 'ONE POINT'} EACH LEVEL</small><h2>${growthTabs[studyTab]}</h2></div>
        <div class="spare">${pawIcon()} ${left} <span>available</span></div></div>
      <div class="scroll statRows">${display}</div>
      <div class="studyFeet"><span>${atOrchard() ? 'Reset refunds all points and restores starter abilities.' : 'Reset your build at Orchard Camp.'}</span>
        ${btn('resetBuild', confirmId === 'build' ? 'Confirm reset' : 'Reset · ' + resetPrice(p) + ' crowns', confirmId === 'build' ? 'warn' : '', !atOrchard() || S.coins < resetPrice(p) || (!Object.values(p.rpg.attributes).length && !Object.keys(p.rpg.skills).length && !Object.keys(p.rpg.mastery).length))}</div>
    </section></div>`;
}
function orderSlot(p, second) {
  const id = second ? p.rpg.reserve : p.special,
    a = orders[id],
    left = second ? chargeReserve(p) : chargeLeft(p),
    i = Number(p !== S);
  const key = second ? reserveHint(i) : hint(i, 'special', i ? 'L' : 'C');
  return `<button class="orderSlot" data-do="${id ? 'order:' + id : 'study:2'}" ${!id ? 'disabled' : ''}>
    ${id ? orderImage(a) : pawIcon()}
    <span><small>SLOT ${second ? 2 : 1} &nbsp; · &nbsp; ${key}</small><strong>${id ? a.name : scoutLevel(p) < 5 ? 'Unlocks at level 5' : 'Select an ability'}</strong></span>
    ${left ? '<em>' + Math.ceil(left) + 's</em>' : ''}</button>`;
}
const sealedIcon =
  '<svg viewBox="0 0 18 20" aria-hidden="true"><path d="M4 10V7a5 5 0 0 1 10 0v3" stroke="currentColor" stroke-width="2.7" fill="none"/><rect x="1" y="8" width="16" height="11" rx="3" fill="currentColor"/><circle cx="9" cy="13" r="1.75" fill="#2a3735"/></svg>';
function specialMenu() {
  const p = currentScout(),
    a = orders[focusItem] || orders[p.special];
  const list = allOrders
    .map((skill) => {
      const equipped = skill.id === p.special ? 1 : skill.id === p.rpg.reserve ? 2 : 0;
      const rank = orderRank(p, skill.id),
        open = canOrder(skill, p),
        ready = eligibleOrder(skill, p);
      const cost = open
        ? 'Rank ' + rank
        : 'Locked · ' + (ready ? '' : skill.unlock + ' + ') + '1 mastery point';
      return `<button class="orderTile ${a === skill ? 'active' : ''} ${open ? '' : 'sealed'}" aria-pressed="${!!equipped}"
      data-do="order:${skill.id}" aria-label="${skill.name} · ${cost}" title="${skill.name} · ${cost}">
      ${orderImage(skill)}<span class="tileName">${skill.name}</span>
      ${equipped ? '<b>' + equipped + '</b>' : ''}${open ? '<i>' + rank + '</i>' : '<i class="' + (ready ? 'priced' : 'gated') + '">' + sealedIcon + (ready ? ' 1' : '') + '</i>'}</button>`;
    })
    .join('');
  return `<div class="abilityPane"><section class="orderChooser">
    <div class="equippedOrders">${orderSlot(p, false)}${orderSlot(p, true)}</div>
    <div class="orderList scroll"><div class="orderGrid">${list}</div></div></section>
    <section class="scroll detail orderInfo">${abilityDetails(a, p)}</section></div>`;
}
function abilityDetails(a, p) {
  const tree = p.rpg.mastery[a.id] || {},
    x = orderBoost(p, a),
    rank = orderRank(p, a.id);
  const count = unspent(p).mastery,
    open = canOrder(a, p),
    second = scoutLevel(p) >= 5;
  const ready = eligibleOrder(a, p);
  const choice = rank === 4 || rank === 9;
  let buttons = '';
  if (!open)
    buttons = btn(
      'master',
      sealedIcon + ' Unlock &nbsp; · &nbsp; 1 mastery point',
      'primary',
      !count || !ready,
    );
  else if (rank < 10) {
    if (choice) {
      buttons = [0, 1]
        .map((k) =>
          btn(
            'master:' + k,
            paths[a.id][k + (rank === 4 ? 0 : 2)] +
              (rank === 4 ? '<small>' + (k === 0 ? '+18% power' : '+22% reach & duration') + '</small>' : ''),
            'pathChoice',
            !count,
          ),
        )
        .join('');
    } else
      buttons = btn(
        'master',
        'Upgrade to rank ' + (rank + 1) + ' &nbsp; · &nbsp; 1 point',
        'primary',
        !count,
      );
  }
  const path = paths[a.id];
  return `<div class="orderHero">${orderImage(a)}<div><small>${a.category.toUpperCase()} &nbsp; · &nbsp; ${x.cooldown}s</small>
    <h2>${a.name}</h2><div class="orderRank">${open ? 'Rank ' + rank + ' / 10' : '<span class="lockState">' + sealedIcon + ' Locked</span>'}</div></div></div>
    <p>${abilityHelp[a.id] || a.description}</p>
    <div class="equipOrders">${
      !open
        ? ready
          ? ''
          : '<strong>Requires ' + a.unlock + '</strong>'
        : btn(
            'assign:' + a.id,
            p.special === a.id ? '✓ Slot 1' : 'Equip 1',
            '',
            p.special === a.id || p.rpg.reserve === a.id,
          ) +
          btn(
            'reserve:' + a.id,
            !second ? 'Lv. 5' : p.rpg.reserve === a.id ? '✓ Slot 2' : 'Equip 2',
            '',
            !second || p.rpg.reserve === a.id || p.special === a.id,
          )
    }</div>
    <div class="masteryCard"><div class="masteryTitle"><h3>Mastery</h3><span>${sticker(5)} ${count} left</span></div>
    <div class="masteryTrail">${Array.from({ length: 10 }, (_, k) => `<span title="${masteryHint(a, k + 1)}" class="${k < rank ? 'spent' : ''} ${k === rank ? 'nextRank' : ''}">${k < rank ? pawIcon() : k + 1}</span>`).join('')}</div>
    ${tree.path != null ? '<p class="learned">✓ ' + path[tree.path] + '</p>' : ''}
    <h3>${rank === 0 ? 'Rank 1 · Learn this ability' : rank === 10 ? path[2 + tree.ultimate] : 'Next · ' + masteryHint(a, rank + 1)}</h3>
    ${buttons}
    ${!count && rank < 10 ? '<p>' + (scoutLevel(p) < 50 ? 'Next mastery point at level ' + (2 * floor(scoutLevel(p) / 2) + 2) + '.' : 'Reset your build at Orchard Camp to recover points.') + '</p>' : ''}
    <details><summary>All ranks &amp; specializations</summary>
      <ol>${Array.from({ length: 10 }, (_, j) => '<li>' + ([4, 9].includes(j) ? path.slice(j === 4 ? 0 : 2, j === 4 ? 2 : 4).join(' or ') : masteryHint(a, j + 1)) + '</li>').join('')}</ol>
    </details></div>`;
}
function studyAction(op, arg) {
  const p = currentScout();
  switch (op) {
    case 'study':
      studyTab = +arg;
      confirmId = '';
      focusItem = studyTab === 2 ? (orders[studyOrder] ? studyOrder : p.special) : '';
      refresh();
      return true;
    case 'order':
      if (!Object.hasOwn(orders, arg)) return true;
      studyOrder = focusItem = arg;
      refresh(true);
      panel.querySelector('.orderTile.active')?.scrollIntoView({ block: 'nearest' });
      return true;
    case 'raise':
      if (!increaseBuild(p, studyGroup(), arg)) return true;
      break;
    case 'assign':
    case 'reserve':
      if (!slotOrder(p, arg, op === 'reserve')) return true;
      focusItem = studyOrder = arg;
      break;
    case 'master':
      if (!investOrder(p, focusItem, arg == null ? undefined : +arg)) return true;
      break;
    case 'resetBuild':
      if (confirmId !== 'build') {
        confirmId = 'build';
        refresh(true);
        return true;
      }
      if (!resetBuild(p)) return true;
      confirmId = '';
      break;
    default:
      return false;
  }
  tone(op === 'raise' ? 'click' : 'craft');
  save();
  refresh(true);
  return true;
}

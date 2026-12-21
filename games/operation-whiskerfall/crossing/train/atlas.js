'use strict';
// The world plate is an illustrated index. Streets, the minimap and the
// plotted line use survey coordinates, down to the footsteps on bridges.
let atlasTab = 'Route',
  mapBounds = [],
  streetRegion = false;
function mapCard(g, x, y, title, active, liberated) {
  g.save();
  g.translate(x, y);
  const size = 29;
  g.font = `bold ${size}px Georgia, serif`;
  const bw = g.measureText(title).width / 2 + (liberated ? 39 : 26);
  const line = (pts, fill, edge, width) => {
    g.beginPath();
    for (let [u, v] of pts) g.lineTo(u, v);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (width) {
      g.strokeStyle = edge;
      g.lineWidth = width;
      g.stroke();
    }
  };
  g.shadowColor = '#2b1709a6';
  g.shadowBlur = 9;
  g.shadowOffsetY = 6;
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    line(
      [
        [bw - 15, -8],
        [bw + 25, -11],
        [bw + 16, 8],
        [bw + 26, 26],
        [bw - 17, 27],
      ],
      active ? '#163e41' : '#be8949',
      '#613716',
      2.4,
    );
    line(
      [
        [bw - 16, 27],
        [bw + 2, 16],
        [bw - 8, 7],
      ],
      '#593314',
    );
    g.restore();
  }
  const paper = g.createLinearGradient(-bw, 0, bw, 0);
  paper.addColorStop(0, active ? '#0c2e31' : '#dfad62');
  paper.addColorStop(0.12, active ? '#105056' : '#ffe8af');
  paper.addColorStop(0.5, active ? '#17636a' : '#fff3c7');
  paper.addColorStop(0.88, active ? '#105056' : '#ffe8af');
  paper.addColorStop(1, active ? '#0c2e31' : '#dfad62');
  g.beginPath();
  g.moveTo(-bw, -20);
  g.quadraticCurveTo(0, -31, bw, -20);
  g.lineTo(bw, 17);
  g.quadraticCurveTo(0, 9, -bw, 17);
  g.closePath();
  g.fillStyle = paper;
  g.fill();
  g.shadowColor = 'transparent';
  g.lineWidth = 3;
  g.strokeStyle = active ? '#fbd578' : '#633916';
  g.stroke();
  g.beginPath();
  g.moveTo(-bw + 5, -15);
  g.quadraticCurveTo(0, -26, bw - 5, -15);
  g.moveTo(-bw + 5, 12);
  g.quadraticCurveTo(0, 4, bw - 5, 12);
  g.strokeStyle = active ? '#fad98388' : '#ab703dab';
  g.lineWidth = 1.25;
  g.stroke();
  g.fillStyle = active ? '#fff3c1' : '#422713';
  g.textAlign = 'center';
  g.fillText(title, liberated ? 9 : 0, 5);
  if (liberated) {
    g.fillStyle = active ? '#fddd80' : '#146253';
    g.fillText('✓', -bw + 22, 5);
  }
  g.restore();
  return bw + 20;
}
function mapCompass(g, x, y, r) {
  g.save();
  g.translate(x, y);
  g.scale(r / 50, r / 50);
  g.fillStyle = '#fdf0baed';
  g.strokeStyle = '#4d3220';
  g.lineWidth = 2.3;
  g.beginPath();
  g.arc(0, 0, 48, 0, TAU);
  g.fill();
  g.stroke();
  for (let i = 0; i < 32; i++) {
    g.rotate(TAU / 32);
    g.beginPath();
    g.moveTo(0, -46);
    g.lineTo(0, i % 4 ? -43 : -36);
    g.lineWidth = 1.6;
    g.stroke();
  }
  for (let i = 0; i < 8; i++) {
    g.rotate(PI / 4);
    const l = i % 2 ? 36 : 23;
    for (const sign of [-1, 1]) {
      g.beginPath();
      g.moveTo(0, -l);
      g.lineTo(sign * 6, 0);
      g.lineTo(0, 0);
      g.fillStyle = sign < 0 ? '#f1ba59' : i === 7 ? '#bb3c26' : '#1e4a51';
      g.fill();
      g.stroke();
    }
  }
  g.fillStyle = '#301c10';
  g.textAlign = 'center';
  g.font = 'bold 20px Georgia';
  g.fillText('N', 0, -53);
  g.restore();
}
function mapPin(g, o, symbol, color) {
  g.save();
  g.translate(o.x, o.y);
  g.shadowColor = '#241808bc';
  g.shadowBlur = 4;
  g.shadowOffsetY = 4;
  g.beginPath();
  g.arc(0, 0, 13, 0, TAU);
  g.fillStyle = color;
  g.fill();
  g.shadowColor = 'transparent';
  g.strokeStyle = '#ffeab1';
  g.lineWidth = 2;
  g.stroke();
  g.font = 'bold 17px Georgia';
  g.fillStyle = '#fff4cd';
  g.textAlign = 'center';
  g.fillText(symbol, 0, 5.5);
  g.restore();
}
function worldPlate(g, w, h) {
  g.save();
  g.scale(w / 1374, h / 1145);
  g.drawImage(art['atlas-world'], 0, 0, 1374, 1145);
  const shade = g.createRadialGradient(687, 572, 410, 687, 572, 884);
  shade.addColorStop(0, '#24190900');
  shade.addColorStop(1, '#49220a62');
  g.fillStyle = shade;
  g.fillRect(0, 0, 1374, 1145);
  const scale = 1374 / (WX * 2);
  const xy = (o) => ({ x: 687 + o.x * scale, y: 572.5 + o.y * scale });
  const goal = fieldGoal(),
    party = squad();
  const avoid = [...party, goal, ...journalPins()].filter(Boolean).map(xy);
  if (generalReady()) avoid.push(xy(squarePoint()));
  const anchors = [
    [218, 263],
    [685, 244],
    [1156, 270],
    [213, 570],
    [691, 611],
    [1158, 569],
    [211, 926],
    [683, 1008],
    [1155, 940],
  ];
  mapBounds = [];
  for (const [r, [x, sy]] of anchors.entries()) {
    let y = sy;
    const collides = (u) => avoid.some((o) => abs(o.x - x) < 160 && o.y > u - 44 && o.y < u + 74);
    if (collides(y))
      y = [sy + 46, sy - 224, sy - 168, sy + 86].find((a) => a > 40 && a < 1085 && !collides(a)) ?? sy;
    const half = mapCard(g, x, y, regionNames[r], pageRegion === r, S.dead.includes(r));
    mapBounds.push({ x, y, half });
  }
  if (atlasTab === 'Threats') {
    for (const b of bosses) if (b.major && !S.dead.includes(b.id)) mapPin(g, xy(b), '✦', '#9c3526');
    for (const k of keepers)
      if (k.r === pageRegion && !S.trials.includes(k.index))
        mapPin(g, xy(vaultEntrance(k.v)), '♛', '#573365');
  } else if (atlasTab === 'Places') {
    for (const town of towns.filter((o) => o.i))
      mapPin(g, xy(town), S.seen.includes(town.code) ? '●' : '◇', '#4b5435');
    for (const camp of camps) mapPin(g, xy(camp), '⚑', '#235048');
  }
  mapCompass(g, 83, 1064, 57);
  g.save();
  g.translate(687, 572.5);
  g.scale(scale, scale);
  drawRouteOnMap(g, scale, true);
  g.restore();
  for (const [i, p] of party.entries()) {
    const a = xy(p);
    if (i && dist(S, p) < 270) a.x += 27;
    mapPin(g, a, '', i ? '#872e33' : '#116e69');
    g.beginPath();
    g.arc(a.x, a.y, 7, 0, TAU);
    g.fillStyle = i ? '#fff5db' : '#96fff0';
    g.fill();
  }
  g.lineWidth = 4;
  g.strokeStyle = '#482715';
  g.strokeRect(3, 3, 1368, 1139);
  g.lineWidth = 2;
  g.strokeStyle = '#ffe6a2';
  g.strokeRect(8, 8, 1358, 1129);
  for (const x of [0, 1374])
    for (const y of [0, 1145]) {
      g.save();
      g.translate(x, y);
      g.scale(x ? -1 : 1, y ? -1 : 1);
      g.fillStyle = '#54301b';
      g.strokeStyle = '#edc87b';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(1, 1);
      g.lineTo(72, 1);
      g.quadraticCurveTo(16, 16, 1, 72);
      g.fill();
      g.stroke();
      g.fillStyle = '#ffd37e';
      g.beginPath();
      g.arc(13, 13, 5, 0, TAU);
      g.fill();
      g.restore();
    }
  g.restore();
}
function atlasLabelHit(u, v) {
  if (localAtlas || streetRegion) return false;
  if (generalReady() && !operation && !chamber && hypot(u * 1374 - 687, v * 1145 - 542) < 27) {
    mark(squarePoint(), generalName);
    return true;
  }
  const r = mapBounds.findIndex((p) => abs(u * 1374 - p.x) < p.half && abs(v * 1145 - p.y) < 34);
  if (r < 0) return false;
  pageRegion = r;
  refresh();
  return true;
}
function atlasRegionButtons(r) {
  return `<div class="atlasChooser">${btn('region:' + mod(r - 1, 9), '‹', 'atlasArrow')}<div><small>DISTRICT &nbsp; 0${r + 1} &nbsp; / &nbsp; 09</small>
    <h2>${regionNames[r]}</h2></div>${btn('region:' + mod(r + 1, 9), '›', 'atlasArrow')}</div>`;
}
function atlasDetails(r) {
  if (atlasTab === 'Places')
    return `<h3>Settlements</h3><div class="atlasPlaces">
    ${towns
      .filter((t) => t.r === r)
      .map((t) => btn('town:' + t.code, (S.seen.includes(t.code) ? '◆ ' : '◇ ') + t.name))
      .join('')}
    ${btn('camp:' + r, '⚑ ' + campNames[r])}
    ${btn('minnowPin', 'Copper Minnow')}
    ${btn('forgePin', 'Nearest workshop')}
    ${btn('resource:' + r, resources[r] + ' supplies')}</div>
    ${
      S.missions.some((id) => sideStories[id].r === r)
        ? '<h3>Back in town</h3><div class="atlasPlaces">' +
          sideStories
            .filter((q) => q.r === r && sideFinished(q.id))
            .map((q) => btn('returnLocal:' + q.id, q.who + ' · ' + q.reward))
            .join('') +
          '</div>'
        : ''
    }`;
  if (atlasTab === 'Threats')
    return `<h3>Command posts &nbsp; · &nbsp; Threat ${threatLabel(r)}</h3><div class="atlasPlaces">
    ${bosses
      .filter((b) => b.r === r)
      .map((b) =>
        btn(
          'boss:' + b.id,
          (S.dead.includes(b.id) ? '✓ ' : b.major ? '♛ ' : '◇ ') + b.name,
          '',
          S.dead.includes(b.id),
        ),
      )
      .join('')}
    </div><h3>Elite hunts</h3><div class="wrap">${[2 * r, 2 * r + 1].map((v) => btn('vaultPin:' + v, vaultEntrance(v).title + ' · ' + unclaimed(v) + ' relics')).join('')}</div>
    ${[2 * r, 2 * r + 1].map((v) => trialCard(v)).join('')}`;
  return (
    routeSummary() +
    `<div class="routeTools">
    ${btn('journal', 'Quest journal')}${btn('camp:' + r, '⚑ ' + campNames[r])}</div>
    <p class="mapNote" id="atlasGuide">Choose a ribbon to inspect its region. Click elsewhere to place a pin.</p>`
  );
}
function railwayAtlas() {
  const r = pageRegion;
  const count = jobs.filter((j) => j.r === r && S.missions.includes(j.id)).length;
  const status = S.dead.includes(r) ? 'Liberated' : 'Occupied';
  return `<div class="railAtlas">
    <div class="plate"><canvas width="1374" height="1145" id="atlas" aria-label="Interactive railway map. Select a regional banner or place a waypoint."></canvas></div>
    <section class="folio"><div class="mapHeading"><span>✦ &nbsp; RAILWAY ATLAS</span>${btn('close', '×', 'close')}</div>
    <div class="scroll mapSheet">${atlasRegionButtons(r)}
    <div class="mapStat">${status} &nbsp; · &nbsp; ${restoration(r)}% restored &nbsp; · &nbsp; ${count} of 7 quests</div>
    <nav class="mapTabs">${['Route', 'Places', 'Threats'].map((s) => tab('atlasTab', s, s, atlasTab)).join('')}</nav>
    ${atlasTab === 'Threats' || (atlasTab === 'Route' && (generalReady() || atFinalGate()) && !operation && !(S.mark && dist(S.mark, squarePoint()) < 8)) ? liberationCard() : ''}
    ${atlasDetails(r)}
    </div>
    <div class="atlasBottom"><div class="mapKey"><b>●</b> You <em>◆</em> Tracked <strong>1</strong> Side quest</div>
    <div class="mapSwitch">${btn('atlasWorld', 'World', !localAtlas && !streetRegion ? 'selected' : '')}
    ${btn('atlasStreets', 'Streets', streetRegion ? 'selected' : '')}
    ${btn('mapFocus', 'Follow route', localAtlas ? 'selected' : '', !fieldGoal() || !!chamber)}</div></div></section></div>`;
}

'use strict';
let pauseSection = 0;
function patrolMenu() {
  const r = region(),
    v = S.story.visit,
    op = operation,
    k = questFocus(),
    q = questSeed(k);
  const title =
    v?.kind === 'room'
      ? interiors[v.token].title
      : v
        ? visitNames[v.kind]
        : op?.rehearse
          ? 'Training exercise'
          : lesson()
            ? lessonLabel(S)
            : q?.title || regionNames[r];
  const task = v
    ? visitGoal(v, 0)?.text
    : op?.rehearse
      ? 'No supplies or rewards leave this exercise.'
      : lesson()
        ? lessonInstruction()
        : q
          ? taskLine(k)
          : 'Choose another story or return to camp.';
  const lost =
    disconnected >= 0
      ? '<p class="disconnected">' +
        scoutNames[disconnected] +
        ' lost connection. Reconnect or use the keyboard.</p>'
      : '';
  const mode = mate() ? 'Local co-op' : 'Solo';
  let buttons = '',
    tip = '';
  const maps = !v && !chamber;
  const preference = (id, name, value) => btn(id, name + ' <b>' + value + '</b>');
  if (pauseSection === 0) {
    buttons =
      btn('close', 'Resume', 'primary') +
      btn('saveNow', 'Save game') +
      (op
        ? btn('endMission', op.rehearse ? 'Finish practice' : 'Leave mission', 'cancelRun')
        : chamber
          ? btn('surface', 'Leave vault')
          : btn(
              'partner',
              mate() ? 'Return Pearl to camp' : 'Add player 2',
              '',
              !!victory || !!defense || !!activeBoss(),
            )) +
      btn('controllers', 'Controllers') +
      btn('toTitle', 'Save &amp; exit') +
      (v?.kind === 'room' ? btn('exitRoom', 'Return outside') : btn('saveCopy', 'Save a copy'));
    tip =
      op && !op.rehearse
        ? 'Leaving keeps your last completed objective.'
        : saveError
          ? 'Save unavailable. Export a copy from Files.'
          : 'Autosaving to ' + slotLabel(activeSlot) + ' · ' + questTotal(S) + ' complete';
  } else if (pauseSection === 1) {
    buttons =
      btn('saveNow', 'Save game', 'primary') +
      btn('loadRun', 'Load game') +
      btn('saveCopy', 'Save a copy') +
      btn('new', 'New game') +
      btn('export', 'Export save') +
      btn('import', 'Import save') +
      (window.crossingArt ? '' : '<a href="index.html">Original campaign ↗</a>');
    tip = 'Three slots with backups. The original campaign has its own saves.';
  } else if (pauseSection === 2) {
    buttons =
      preference('sound', 'Sound', S.muted ? 'Off' : 'On') +
      preference('shake', 'Shake', S.shake ? 'On' : 'Off') +
      preference('zoom', 'Zoom', round(S.zoom * 100) + '%') +
      preference('weather', 'Weather', S.weatherZone === r ? S.weather : 'Auto') +
      preference('togglePaws', 'Golden paws', S.story.paws ? 'On' : 'Off') +
      preference('reading', 'Reading', S.story.speed + '×') +
      preference('autoDialog', 'Auto text', S.story.auto ? 'On' : 'Off') +
      btn('controllers', 'Controller setup');
    tip = 'During scenes, hold Escape, B or Skip to move ahead. A story choice will always wait for you.';
  } else {
    buttons =
      btn('controllers', 'Set up controllers', 'primary') +
      (maps
        ? btn('map', 'World map') + btn('camp:' + r, 'Track camp') + btn('forgePin', 'Track workshop')
        : '');
    tip = `<strong>Nyx</strong> &nbsp; WASD move · Shift run · E interact · K attack · Space dodge · Q gadget · C / V abilities · H heal · R reload · Tab swap · N Level · I Items · J Journal
      <br><strong>Pearl</strong> &nbsp; Arrows move · / interact · Enter attack · Right Shift dodge · . gadget · L / O abilities · ; heal · ' reload · , swap · F4 Level · F3 Items
      <br><strong>Co-op</strong> &nbsp; F2 or ${binding(1, 'pause')} on the second pad to join. A single pad controls ${scoutNames[controls.single]}.
      <br><strong>Story</strong> &nbsp; Space advance · P pause · T auto · H history · hold Escape to skip`;
  }
  return `<div class="breakTime"><section class="breakArt" style="background-image:linear-gradient(transparent 30%,#0d2824b3 62%,#0c221ff5),url('${url('porch')}')">
    <div class="breakTitle"><small>${mode} &nbsp; · &nbsp; ${regionNames[r]}</small><h2>${title}</h2><p>${task || ''}</p></div>
    <div class="breakLinks">${['Level', 'Items', 'Journal'].map((s, i) => btn(characterPages[i], sticker(i + 2) + s)).join('')}
      ${maps ? btn('map', sticker(5) + 'Map') : ''}</div></section>
    <section class="breakSide scroll"><nav>${['Patrol', 'Files', 'Options', 'Help'].map((s, i) => tab('breakTab', i, s, pauseSection)).join('')}</nav>
      ${lost}<div class="breakButtons">${buttons}</div><p>${tip}</p>
    </section></div>`;
}
function patrolAction(op, n) {
  switch (op) {
    case 'breakTab':
      pauseSection = n;
      break;
    case 'exitRoom':
      leaveInterior(S.story.visit);
      return true;
    case 'reading':
      S.story.speed = filmRate[mod(filmRate.indexOf(S.story.speed) + 1, filmRate.length)];
      save();
      break;
    case 'autoDialog':
      S.story.auto = !S.story.auto;
      save();
      break;
    default:
      return false;
  }
  tone('click');
  refresh(true);
  return true;
}

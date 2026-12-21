'use strict';
function addMeters() {
  for (const i of [0, 1]) {
    const panel = $(i ? 'secondScout' : 'vitals');
    panel.querySelector('.st').insertAdjacentHTML('beforeend', `<b id="stText${i}"></b>`);
    panel.insertAdjacentHTML(
      'beforeend',
      `<button class="xpInfo" data-do="profile${i}"><span class="xpTrack"><i id="xpFill${i}"></i></span><span id="xpLabel${i}"></span></button><span class="xpBurst" hidden id="xpAdd${i}"></span>`,
    );
  }
}
function updateMeter(p, i) {
  const lv = scoutLevel(p),
    xp = p.rpg.xp - xpFloor(lv);
  const span = xpFloor(lv + 1) - xpFloor(lv);
  const level = scoutNames[i].toUpperCase() + '  ·  LV. ' + lv;
  setText($('name' + i), level + '     ' + round(p.hp) + '/' + life(p));
  setText($('stText' + i), round(p.stamina) + ' / ' + maxStamina(p));
  $('xpFill' + i).style.width = (lv >= 50 ? 100 : (100 * xp) / span) + '%';
  const m = motionOf(p),
    gain = $('xpAdd' + i);
  const compact = W <= 920 || H <= 650;
  const earning = m.xpUntil > S.seconds;
  const rising = m.levelUntil > S.seconds;
  const text = (rising ? 'Level ' + lv + '  ·  ' : '') + '+' + m.gained + ' XP';
  const normal =
    lv >= 50 ? 'Level 50  ·  Master' : xp + ' / ' + span + ' XP   ·   ' + (span - xp) + ' to Lv. ' + (lv + 1);
  const label = $('xpLabel' + i);
  setText(
    label,
    compact && earning
      ? text + (!rising && lv < 50 ? '   ·   ' + (span - xp) + ' to Lv. ' + (lv + 1) : '')
      : normal,
  );
  label.classList.toggle('earning', compact && earning);
  gain.hidden = compact || !earning;
  $(i ? 'secondScout' : 'vitals').classList.toggle('rankUp', rising);
  if (!gain.hidden) setText(gain, text);
}

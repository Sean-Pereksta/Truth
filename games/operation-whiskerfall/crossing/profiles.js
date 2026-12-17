'use strict';
// Slot 1 keeps the original key. Opening the title or inspecting an export
// must never write the preview world's clock over a player's checkpoint.
const slotCount = 3;
const slotKey = (n) => (n === 0 ? key : key + '.slot' + (n + 1));
const slotLabel = (n) => 'Slot ' + (n + 1);
let activeSlot = -1,
  expectedSave = null,
  lastSaved = 0;
function stored(name) {
  try {
    return localStorage.getItem(name);
  } catch {
    return null;
  }
}
function readSlot(n) {
  const primary = stored(slotKey(n));
  const rawBackup = stored(slotKey(n) + '.bak');
  const original = parseSave(primary),
    backup = parseSave(rawBackup);
  const data = original || backup;
  const time = data && JSON.parse(original ? primary : rawBackup).savedAt;
  const stamp = Number.isSafeInteger(time) && time > 0 && time <= 8640000000000000 ? time : 0;
  return {
    n,
    primary,
    backup,
    rawBackup,
    data,
    stamp,
    recovered: !original && !!backup,
    occupied: !!(primary || rawBackup),
  };
}
function stories() {
  return Array.from({ length: slotCount }, (_, n) => readSlot(n));
}
function latest(list = stories()) {
  return list.filter((s) => s.data).sort((a, b) => b.stamp - a.stamp)[0];
}
function restore() {
  return (activeSlot < 0 ? latest() : readSlot(activeSlot))?.data || fresh();
}
function selectSlot(n) {
  activeSlot = n;
  expectedSave = stored(slotKey(n));
  saveError = false;
  lastSaved = 0;
}
function save() {
  if (!window.ready || activeSlot < 0 || (!S.hp && !mate()?.hp)) return false;
  const id = slotKey(activeSlot);
  try {
    const prev = localStorage.getItem(id);
    if (prev !== expectedSave) {
      if (!saveError) toast('This slot changed in another window. Export this game or save a copy.', 5000);
      saveError = true;
      return false;
    }
    const stamp = Date.now();
    const next = JSON.stringify({ ...checkpoint(), savedAt: stamp });
    if (prev && parseSave(prev) && prev !== next) localStorage.setItem(id + '.bak', prev);
    localStorage.setItem(id, next);
    expectedSave = next;
    lastSaved = stamp;
    saveError = false;
    return true;
  } catch {
    if (!saveError) toast('Storage unavailable. Export a save from Pause.', 5000);
    saveError = true;
    return false;
  }
}
// One restoration point is kept separately when deliberately replacing a
// run. Automatic backups can rotate without destroying that recovery path.
function archiveSlot(s) {
  if (!s.occupied) return true;
  try {
    localStorage.setItem(slotKey(s.n) + '.prior', s.recovered ? s.rawBackup : s.primary || s.rawBackup);
    return true;
  } catch {
    toast('Could not back up this slot. Export a copy first.');
    return false;
  }
}
function downloadSave(data, n) {
  const link = document.createElement('a');
  link.download = 'Golden-Crossing-' + (n + 1) + '.json';
  const href = URL.createObjectURL(
    new Blob([typeof data === 'string' ? data : JSON.stringify(data)], { type: 'application/json' }),
  );
  link.href = href;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 2500);
}
function chooseImport() {
  $('import').value = '';
  $('import').click();
}
async function importFile(e) {
  const f = e.target.files[0];
  if (!f) return;
  if (f.size > 1000000) {
    toast('Save file too large.');
    return;
  }
  let raw;
  try {
    raw = await f.text();
  } catch {
    toast('Could not open that file.');
    return;
  }
  const incoming = parseSave(raw);
  if (incoming) {
    if (activeSlot >= 0 && !save()) {
      show('leaveRun');
      return;
    }
    // A file always goes through the same slot selection and overwrite
    // confirmation as a new run, including imports made from Pause.
    pendingRun = incoming;
    openShelf('import');
    return;
  }
  try {
    const a = JSON.parse(raw);
    if (a.format !== 'operation-whiskerfall' || !Array.isArray(a.data?.players)) throw Error();
    if (activeSlot < 0) {
      toast('Open a Golden Crossing game first to bring in original campaign gear.', 5000);
      return;
    }
    const found = new Set();
    for (const p of a.data.players) {
      for (const i of p.inventory || []) found.add(i.id || i);
      for (const name of ['weapon', 'secondary', 'melee'])
        found.add((name === 'melee' ? C.melee : C.weapons)[p[name]]?.id);
    }
    const ids = [...found].filter(
      (id) => typeof id === 'string' && Object.hasOwn(items, id) && !S.bag.includes(id) && stock.includes(id),
    );
    if (!ids.length) {
      toast('No additional compatible equipment found.');
      return;
    }
    if (
      confirm(
        'Add ' +
          ids.length +
          ' compatible items to Golden Crossing? Your other campaign will stay unchanged.',
      )
    ) {
      ids.forEach(grant);
      save();
      toast('Imported ' + ids.length + ' items');
    }
  } catch {
    toast('This file is not a supported Whiskerfall save.');
  }
}

// Run independently with node --test asianwide/errands.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { course } from './career.js';
import {
  errands, jobs, officeJob, newJob, description, validJob, activeErrand,
  pickUp, choosePiece, supplyList, stampOrPrint, filePages, finishJob
} from './errands.js';

const actions = ['deliver', 'stamp', 'copy', 'pack', 'order', 'sort'];
const coworkers = new Set(['Pim', 'Arun', 'Nida', 'Lek', 'Jin', 'Kwan', 'Mali', 'Somchai', 'Dao']);
const mainFile = index => ({ id: 7, kind: 'main', index });
const initial = errand => ({ points: 75, shift: 4, history: [], errand });
const reload = value => JSON.parse(JSON.stringify(value));

function brief(task) {
  assert.ok(actions.includes(task.action));
  assert.ok(coworkers.has(task.from) || task.from === 'Shop');
  assert.ok(coworkers.has(task.to) || task.to === 'Desk');
  assert.notEqual(task.from, task.to);
  for (const field of ['ask', 'reply', 'label', 'item']) {
    assert.ok(task[field]?.trim(), field);
    assert.doesNotMatch(task[field], /undefined|NaN/);
  }
  if (task.action === 'copy') assert.ok(Number.isInteger(task.copies) && task.copies >= 2 && task.copies <= 9);
  if (task.action === 'stamp') assert.ok(['Draft','Received','Revised'].includes(task.stamp));
  if (task.action === 'pack') {
    assert.equal(task.from, 'Shop');
    assert.equal(new Set(task.list).size, 3);
  }
  if (task.action === 'sort') assert.equal(task.to, 'Desk');
  if (task.action === 'order') {
    const sorted = [...task.months].sort((a,b) => a-b);
    assert.equal(sorted.length, 3);
    assert.ok(sorted[0] >= 1 && sorted[2] <= 12);
    assert.deepEqual(sorted, [sorted[0], sorted[0] + 1, sorted[0] + 2]);
    assert.notDeepEqual(sorted, task.months);
  }
}

// Checkpoint after every meaningful interaction. Continue using the parsed save,
// never a cached reference to the old errand or its generated instructions.
function play(state, file) {
  const expected = reload(description(state));
  const { action, from, to, item } = expected;
  const award = action === 'deliver' ? 10 : 20;
  const points = state.points, jobsDone = state.jobsDone ?? 0;
  const previous = reload(state.history);
  let s = state;
  function checkpoint(stage) {
    assert.equal(validJob(s.errand), true, item + ' • ' + stage);
    const before = activeErrand(s, file);
    s = reload(s);
    assert.equal(validJob(s.errand), true);
    assert.deepEqual(description(s), expected);
    const task = activeErrand(s, file);
    assert.deepEqual(task, before);
    assert.equal(task.stage, stage);
    assert.equal(task.target, stage === 'pickup' ? from : stage === 'desk' ? 'Desk' : to);
    assert.equal(task.carry, stage === 'pickup' ? '' : action === 'pack' ? 'parcel' : 'carry');
    assert.equal(task.reward, award);
    assert.equal(s.points, points);
    assert.equal(s.jobsDone ?? 0, jobsDone);
    assert.deepEqual(s.history, previous);
    return task;
  }
  function reject(run) {
    const saved = reload(s);
    assert.equal(run(), false, item);
    assert.deepEqual(s, saved, 'Rejected action changed progress on ' + item);
  }
  let task = checkpoint('pickup');
  reject(() => finishJob(s, file));
  reject(() => stampOrPrint(s.errand, task, task.stamp));
  if (action === 'pack') {
    const shelf = supplyList(s.errand, task);
    assert.equal(shelf.length, 6);
    assert.equal(new Set(shelf).size, 6);
    reject(() => choosePiece(s.errand, task, shelf.findIndex(x => !task.list.includes(x))));
    const first = shelf.indexOf(task.list[0]);
    assert.ok(choosePiece(s.errand, task, first));
    assert.ok(choosePiece(s.errand, task, first));
    assert.deepEqual(s.errand.picked, [], 'Tapping the same supply twice should undo that choice');
    for (const label of expected.list) {
      reject(() => pickUp(s.errand, task));
      assert.ok(choosePiece(s.errand, task, shelf.indexOf(label)));
      task = checkpoint('pickup');
      assert.deepEqual(supplyList(s.errand, task), shelf);
    }
  } else {
    reject(() => choosePiece(s.errand, task, 0));
  }
  assert.ok(pickUp(s.errand, task));
  reject(() => pickUp(s.errand, task));
  if (!['pack','deliver'].includes(action)) {
    task = checkpoint('desk');
    reject(() => finishJob(s, file));
    if (action === 'copy') {
      reject(() => stampOrPrint(s.errand, task));
      s.errand.count = task.copies;
      task = checkpoint('desk');
      assert.equal(s.errand.count, task.copies);
      assert.ok(stampOrPrint(s.errand, task));
    } else if (action === 'stamp') {
      const wrong = task.stamp === 'Draft' ? 'Received' : 'Draft';
      reject(() => stampOrPrint(s.errand, task, wrong));
      task = checkpoint('desk');
      assert.ok(stampOrPrint(s.errand, task, task.stamp));
    } else {
      reject(() => stampOrPrint(s.errand, task, 'Draft'));
      const sequence = action === 'order'
        ? [...task.months].sort((a,b) => a-b).map(m => task.months.indexOf(m))
        : [0,1,2].map(i => (s.errand.serial + i) % 3);
      for (const [i, correct] of sequence.entries()) {
        reject(() => finishJob(s, file));
        reject(() => filePages(s.errand, task));
        reject(() => choosePiece(s.errand, task, (correct + 1) % 3));
        assert.ok(choosePiece(s.errand, task, correct));
        task = checkpoint('desk');
      }
      if (action === 'sort') reject(() => filePages(s.errand, task));
      else {
        reject(() => finishJob(s, file));
        assert.ok(filePages(s.errand, task));
        assert.deepEqual(s.errand.picked, []);
        reject(() => filePages(s.errand, task));
      }
    }
  }
  if (action !== 'sort') {
    task = checkpoint('drop');
    reject(() => pickUp(s.errand, task));
    reject(() => choosePiece(s.errand, task, 0));
    reject(() => stampOrPrint(s.errand, task, task.stamp));
  }
  reject(() => finishJob(s, { ...file, id: -1 }));
  if (s.errand.story) {
    reject(() => finishJob(s, { ...file, kind: 'additional' }));
    reject(() => finishJob(s, { ...file, index: file.index + 1 }));
  }
  assert.equal(finishJob(s, file), true);
  assert.equal(s.points, points + award);
  assert.equal(s.jobsDone, jobsDone + 1);
  assert.deepEqual(s.history, [{ name: item + ' • ' + to, amount: award, shift: s.shift }, ...previous].slice(0,50));
  assert.equal(s.errand, undefined);
  assert.equal(description(s), undefined);
  assert.equal(activeErrand(s, file), undefined);
  reject(() => finishJob(s, file));
  s = reload(s);
  reject(() => finishJob(s, file));
  return s;
}

test('Authored errands lead to their intended lesson and only interrupt that work', () => {
  assert.equal(errands.length, 16);
  assert.equal(new Set(errands.map(e => e.before)).size, errands.length);
  assert.deepEqual(new Set(errands.map(e => e.action)), new Set(actions));
  for (const task of errands) {
    brief(task);
    const file = mainFile(task.before), s = initial(newJob(task.before, true));
    assert.equal(course[task.before]?.type, 'Lesson');
    assert.equal(course[task.before].steps[0].who, task.to === 'Desk' ? task.from : task.to);
    assert.deepEqual(description(s), task);
    assert.equal(activeErrand(s, { ...file, index: task.before + 1 }), undefined);
    assert.equal(activeErrand(s, { ...file, kind: 'additional' }), undefined);
    assert.equal(activeErrand(s, { ...file, id: -1 }), undefined);
    play(s, file);
  }
});

test('Repeatable work stays deterministic through multiple rotations and caps history at 50', () => {
  const file = { id: 53, kind: 'additional', index: 14 };
  let s = initial();
  assert.equal(jobs.length, actions.length);
  // Vary serial and task independently to cover every rotating tray, stamp,
  // copy count, month order, supply shelf and coworker.
  for (let serial = 0; serial < 30; serial++) {
    for (const [index, action] of actions.entries()) {
      const task = officeJob(index, serial);
      brief(task);
      assert.equal(task.action, action);
      s.errand = newJob(index, false, serial);
      assert.deepEqual(description(s), task);
      s = play(s, file);
    }
  }
  assert.equal(s.jobsDone, 180);
  assert.equal(s.points, 75 + 30 * (10 + 5 * 20));
  assert.equal(s.history.length, 50);
});

test('Save validator handles missing errands and rejects malformed or impossible jobs', () => {
  assert.equal(validJob(undefined), true);
  assert.equal(validJob(null), true);
  const base = newJob(0);
  for (const bad of [false, 1, {}, [], 'mail']) assert.equal(validJob(bad), false);
  for (const bad of [
    {serial: -1}, {serial: 1.5}, {serial: Number.MAX_SAFE_INTEGER+1},
    {story: 999}, {story: '1'}, {job: -1}, {job: jobs.length}, {job: .5}, {stage: 'done'},
    {picked: '012'}, {picked: [1, 1]}, {picked: [-1]}, {picked: [6]}, {picked: [0,1,2,3]},
    {count: 0}, {count: 10}, {count: 1.5}, {stage: 'desk'}, {job: 3, stage: 'desk'},
    {job: 5, stage: 'drop'}, {job: 2, stage:'drop', count:1}, {job: 3, picked: [0, 1, 2]}, {job: 4, stage: 'desk', picked: [0, 1, 2]},
    {job: 5, stage: 'desk', picked: [1]}, {job: 5, stage: 'desk', picked: [3,4,5]}
  ]) {
    const value = { ...base, ...bad };
    assert.equal(validJob(value), false, JSON.stringify(value));
  }
});

test('A tampered mail save cannot skip sorting to claim points', () => {
  const s = initial({ ...newJob(5), stage: 'desk', picked: [3,4,5] });
  const before = reload(s);
  assert.equal(validJob(s.errand), false);
  assert.equal(finishJob(s, mainFile(0)), false);
  assert.deepEqual(s, before);
});

'use strict';
// Gold and blue are jobs, not player numbers. Either scout can take either
// job. A living companion fills an empty position in solo play.
const teamOrders = {
  'c2.3': ['lift', 'Raise the tent', 'Feed rope', 2],
  'c3.3': ['supply', 'Hold the lamp', 'Dressings', ['lamp', 'medicine', 'list']],
  'c5.2': ['climb', 'Hold the sash', 'Ticket window'],
  'c6.7': ['call', 'Swap the codes', 'Lookout', '201'],
  'c7.3': ['lift', 'Signal the tug', 'Harbor lamp', 1],
  'c10.2': ['climb', 'Lift the latch', 'Laundry window'],
  'c11.3': ['drive', 'Align the belt', 'Inner wheel', 2],
  'c12.5': ['switch', 'Isolate the drive', 'Door power', ['Fire door', 'Motor', 'Main fuse']],
  'c14.5': ['drive', 'Close the brake', 'Release hitch', 2],
  'c14.6': ['bridge', 'Latch the lever', 'East bank'],
  'c17.4': ['supply', 'Check the papers', 'Distract the clerk', ['book', 'ticket', 'list']],
  'c18.2': ['lift', 'Lift the bed', 'Steady the rail', 1],
  'c19.5': ['call', 'Send the proof', 'Keep power', '0210'],
  'c20.4': ['supply', 'Set up the ward', 'Roll the beds', ['case', 'lamp', 'medicine']],
  'c21.2': ['drive', 'Wind the cable', 'Set the clutch', 2],
  'c21.5': ['supply', 'Mark the trail', 'Scout ahead', ['map', 'case', 'lamp']],
  'c22.4': ['drive', 'Free the points', 'Break the ice', 3],
  'c24.2': ['climb', 'Feed the ladder', 'Gantry'],
  'c25.0': ['drive', 'Mind the pressure', 'Drive', 2],
  'c26.1': ['call', 'Call each district', 'Read the list', '11020'],
  'c27.4': ['supply', 'Raise the shelter', 'Clear a space', ['tools', 'case', 'medicine']],
  'c28.1': ['call', 'Relay the message', 'Unlock', '02011'],
  'c28.5': ['switch', 'Isolate the circuit', 'Hold the return', ['Hospital', 'Bridge', 'Railway', 'Signal']],
  'c29.2': ['climb', 'Raise the shutter', 'Side window'],
  's1.3': ['lift', 'Lift the tray', 'Guide the drawer', 2],
  's3.2': ['call', 'Test the strings', 'Carve the bridge', '01210'],
  's12.2': ['drive', 'Turn the drum', 'Hold the brake', 2],
  's14.2': ['lift', 'Lift the chair', 'Fit wheels', 1],
  's24.3': ['supply', 'Stitch the pockets', 'Pin the seams', ['list', 'case', 'medicine']],
  's30.2': ['lift', 'Flash the mirror', 'Lookout', 2],
  's31.2': ['lift', 'Raise the stone', 'Take the tin', 2],
  's42.2': ['supply', 'Plant the trees', 'Tie the branches', ['tree', 'tree', 'tree']],
  's45.1': ['climb', 'Steady the rope', 'Hollow oak'],
  's50.2': ['switch', 'Test the points', 'Watch the gap', ['North', 'West', 'East']],
  's54.2': ['drive', 'Secure the plank', 'Set the nails', 3],
};
const teamPlan = (op) => teamOrders[op.token];
const assistantNeeded = (op) => op.automatic || !companionOf(missionPlayer(op))?.hp;
const inCircle = (p, o) => !!p && dist(p, o) <= 59;
const teamItemName = {
  case: 'Unpack',
  list: 'Check names',
  lamp: 'Light the lamp',
  medicine: 'Stock medicine',
  tools: 'Fit the frame',
  book: 'Read the record',
  ticket: 'Check the date',
  tree: 'Plant the shoot',
  map: 'Mark the path',
};
function guideTeam(step, token) {
  const kind = teamOrders[token][0];
  const ally = mate() ? 'Either cat can take blue.' : step.who + ' will take blue.';
  const goal = {
    climb: 'Stand on gold. Keep the rope taut until the climber waves, then interact to release it.',
    drive: 'Stand on gold and interact as the needle passes through the green zone.',
    lift: 'Take the gold post. Interact when the needle turns green.',
    supply: 'Visit each gold marker and interact while your partner works at blue.',
    switch: 'Throw the gold switches in order. Keep a partner at the blue control.',
    call: 'Take the gold post and interact to repeat the call.',
    bridge:
      'Hold the gold lever on the west bank while your partner crosses. Interact to lock it, then join them.',
  }[kind];
  return goal + ' ' + ally;
}
function teamPositions(op) {
  const [kind, title, role, work] = teamPlan(op);
  const point = op.base;
  op.helper = { ...point, rad: 9, step: 0 };
  if (kind === 'bridge') {
    const y = bridgeY(point.y),
      x = river(round(point.x / DX), y);
    op.base = { x: x - 215, y, name: 'West lever' };
    op.pair = { x: x + 215, y, name: 'East bank' };
    op.posts = [op.base];
  } else {
    const angle = op.step.r * 1.4;
    op.pair = { ...workingPoint(point, 183, angle), name: role };
    op.posts = [{ ...point, name: title }];
    if (kind === 'supply' || kind === 'switch') {
      for (let n = 1; n < work.length; n++) {
        let best,
          score = -1;
        // Place each task where it can be reached with the other player
        // still on the switch and leave room for the labels.
        for (let k = 0; k < 14; k++) {
          const pos = workingPoint(point, 192 + (n % 2) * 25, angle + k * 0.47);
          const clearance = min(...[op.pair, ...op.posts].map((p) => dist(pos, p)));
          if (clearance > score) {
            score = clearance;
            best = pos;
          }
        }
        op.posts.push({ ...best, name: title });
      }
    }
  }
  op.target = op.posts[0];
  op.phase = 0;
  op.misses = 0;
  op.progress = 0;
  op.tick = 0;
  op.ready = false;
  op.cool = 0;
  op.autoWait = 0;
  op.prompt = 'Gold · ' + title + '    Blue · ' + role;
}
function takePosts(op) {
  const p = missionPlayer(op),
    other = companionOf(p),
    ai = assistantNeeded(op);
  const second = ai ? op.helper : other,
    post = op.posts[op.phase] || op.posts[0];
  const swapped = !ai && dist(p, op.pair) + dist(second, post) < dist(p, post) + dist(second, op.pair);
  return { runner: swapped ? second : p, partner: swapped ? p : second, post, ai };
}
function teamButton(op, p) {
  const [kind, title, , work] = teamPlan(op);
  if (op.locked) return;
  if (op.ready && op.cool <= 0) {
    const { post, ai } = takePosts(op);
    if (inCircle(p, post) || (!ai && inCircle(p, op.pair))) {
      let label = title;
      if (kind === 'supply') label = teamItemName[work[op.phase]];
      if (kind === 'switch') label = 'Switch · ' + work[op.phase];
      if (kind === 'climb') label = 'Release rope';
      return { action: 'activity', title: label };
    }
  }
  if (mate() && !op.automatic && op.autoWait >= 4 && !op.ready)
    return { action: 'activity', title: 'Call for help', call: true };
}
function onGreen(op) {
  const [kind] = teamPlan(op),
    trained = companyRank(friendNames.indexOf(op.name));
  const aim = 0.5 + 0.12 * (op.phase % 2 ? 1 : -1);
  const value = 0.5 - 0.48 * cos(op.tick * (kind === 'drive' ? 2.12 : 1.76));
  const width = min(
    0.52,
    0.157 + 0.02 * trained + (benefit('tools') && op.name === 'Cinder' ? 0.04 : 0) + op.misses * 0.093,
  );
  return { value, aim, width, ready: abs(value - aim) <= width };
}
function teamAction(op, p) {
  const button = teamButton(op, p);
  if (!button) return;
  if (button.call) {
    op.automatic = true;
    op.lead = p === S ? 0 : 1;
    op.ready = false;
    op.helper.rethink = 0;
    return;
  }
  const [kind, title, , work] = teamPlan(op);
  if (kind === 'call') {
    return callSignal(op.name, op.step.text, op.step.detail, work, () => finishTask(op));
  }
  if (kind === 'bridge') {
    op.locked = true;
    op.target = op.pair;
    tone('craft');
    word(p, 'Latched!', '#f9e886');
    clearTrail();
    return;
  }
  if (kind === 'drive' || kind === 'lift') {
    if (!onGreen(op).ready) {
      op.misses++;
      op.cool = 0.36;
      tone('wood');
      word(p, 'Wait for green', '#ffdfaa');
      return;
    }
    op.cool = 0.57;
    op.tick = 0;
  }
  ring(op.posts[op.phase] || op.base, '#aaffca', 57);
  tone('craft');
  op.phase++;
  op.ready = false;
  if (op.phase < (typeof work === 'number' ? work : op.posts.length)) {
    word(p, '✓ ' + op.phase, '#c9ffe1');
    op.target = op.posts[op.phase] || op.base;
    clearTrail();
  } else finishTask(op);
}

function advanceTeam(op, dt) {
  const [kind, title, role, work] = teamPlan(op),
    { runner, partner, ai, post } = takePosts(op);
  op.cool = max(0, op.cool - dt);
  if (op.locked) {
    op.prompt = 'The bridge is open · cross to the east bank';
    if (inCircle(runner, op.pair) && inCircle(partner, op.pair)) finishTask(op);
    return;
  }
  const here = inCircle(runner, post);
  if (ai) {
    partner.walk = false;
    partner.rethink = max(0, (partner.rethink || 0) - dt);
    if (kind !== 'bridge' || here) {
      if (dist(partner, op.pair) > 13) navigate(partner, op.pair, 141, dt);
      if (!partner.walk && dist(partner, op.pair) > 55) {
        op.stalled = (op.stalled || 0) + dt;
        if (op.stalled > 2.4) Object.assign(partner, op.pair);
      } else op.stalled = 0;
    }
  }
  const there = inCircle(partner, op.pair);
  op.target = !here ? post : !there ? op.pair : post;
  const connected = here && there;
  const fast = 1 + 0.16 * companyRank(friendNames.indexOf(op.name));
  op.progress = clamp(
    op.progress + (dt * (connected ? fast : -1.1)) / (kind === 'climb' ? 1.74 : 0.36),
    0,
    1,
  );
  op.ready = connected && op.progress >= 1;
  op.autoWait = there ? 0 : op.autoWait + dt;
  if (op.ready) op.tick += dt;
  if (!here)
    op.prompt =
      kind === 'bridge'
        ? 'Hold the lever on the west bank'
        : 'Go to gold · ' + (kind === 'switch' ? work[op.phase] : title);
  else if (!there) op.prompt = ai ? 'Hold here · wait for ' + op.name : 'Second scout · ' + role + ' in blue';
  else if (!op.ready)
    op.prompt = (kind === 'climb' ? 'Climbing · ' : 'Together · ') + round(op.progress * 100) + '%';
  else if (kind === 'drive' || kind === 'lift')
    op.prompt = op.phase + 1 + '/' + work + ' · ' + (onGreen(op).ready ? 'Interact now!' : 'Wait for green');
  else
    op.prompt =
      (op.posts.length > 1 ? op.phase + 1 + '/' + op.posts.length + ' · ' : '') +
      (teamButton(op, runner)?.title || title);
}
function climbingHeight(player) {
  const op = operation;
  if (!op || !withPartner(op) || teamPlan(op)?.[0] !== 'climb') return 0;
  const { partner } = takePosts(op);
  return player === partner ? climbRise(op) : 0;
}
function alignmentBar(op, runner) {
  const { aim, value, width, ready } = onGreen(op);
  const x = runner.x,
    y = runner.y * D - 112;
  const a = max(0, aim - width),
    b = min(1, aim + width),
    tip = x - 81 + 162 * value;
  c.save();
  c.lineCap = 'round';
  line(x - 81, y, x + 81, y, '#211726', 26);
  line(x - 81, y, x + 81, y, '#f9ce7f', 21);
  line(x - 81, y, x + 81, y, '#4b3833', 16);
  line(x - 81 + 162 * a, y, x - 81 + 162 * b, y, '#55e7a3', 14);
  c.translate(tip, y);
  pen('M-6 -20H6L1 -10V10L6 20H-6L-1 10V-10Z', ready ? '#ffffc0' : '#f7c891', '#261b21', 1.5);
  if (ready) glow(0, 0, 18, '255,254,152', 0.57, 1);
  c.restore();
}
const climbKind = (op) => ({ 'c10.2': 1, 'c24.2': 2, 's45.1': 3 })[op.token] || 0;
const climbRise = (op) => [51, 51, 91, 36][climbKind(op)] * steady(op.progress);
function climbFrame(x, y, op) {
  const kind = climbKind(op);
  railwayProp(kind, x + (kind === 2 ? 14 : 0), y, 163);
  if (op.progress > 0) glow(x, y - climbRise(op) - 18, 37, '255,201,106', 0.48 * op.progress, 1);
}
function paintTeam(q, t, op) {
  const [kind, title, role, work] = teamPlan(op);
  const { runner, partner, post, ai } = takePosts(op);
  const blue = inCircle(partner, op.pair),
    gold = inCircle(runner, post);
  const rise = kind === 'climb' ? steady(op.progress) : 0;
  if (kind === 'climb') {
    const { x, y } = op.pair;
    q.push({ x, y: y - 65, render: () => climbFrame(x, y * D, op) });
    line(x, y * D - 112, post.x, post.y * D - 29, '#a37741', 2.4);
  } else if (kind === 'bridge') {
    const x = post.x,
      y = post.y * D;
    q.push({
      x,
      y: post.y - 12,
      render: () => {
        c.save();
        c.translate(x, y);
        c.scale(0.46, 0.46);
        signalLever(-92, -2, gold || op.locked ? 1 : 0);
        c.restore();
      },
    });
    for (let i = 1; i <= 9; i++)
      oval(x + 43 * i, y - 29, 5, 4, op.locked || gold ? '#a7ffe1' : '#ff8653', '#3b272b', 2);
  }
  const equipment =
    kind === 'drive' ? 5 : kind === 'switch' ? 6 : op.token === 'c2.3' ? 4 : kind === 'lift' ? 7 : null;
  if (equipment !== null) {
    const x = op.pair.x,
      y = op.pair.y - 45;
    q.push({ x, y, render: () => railwayProp(equipment, x, y * D, equipment === 4 ? 146 : 104) });
  }
  const gauge = (kind === 'lift' || kind === 'drive') && op.ready;
  if (gauge) q.push({ x: runner.x, y: runner.y + 207, render: () => alignmentBar(op, runner) });
  for (const [n, pos] of [post, op.pair].entries()) {
    const color = n ? '#79f7e8' : '#ffdb7f',
      r = n ? blue : gold;
    if (op.locked && !n) continue;
    oval(pos.x, pos.y * D, 58, 58 * D, n ? '#0c7e7154' : '#e59e2754', color, r ? 4.5 : 2.3);
    if (r) oval(pos.x, pos.y * D, 51, 51 * D, null, color, 1.6);
    const name = n
      ? role
      : kind === 'switch'
        ? work[op.phase]
        : kind === 'supply'
          ? teamItemName[work[op.phase]]
          : title;
    q.push({ x: pos.x, y: pos.y + 210, render: () => label(name, pos.x, pos.y * D + 39, color, 15) });
  }
  if (['supply', 'switch', 'drive', 'call'].includes(kind)) {
    const id =
      kind === 'call'
        ? op.token === 's3.2'
          ? 'violin'
          : 'radio'
        : kind === 'drive'
          ? 'tools'
          : kind === 'switch'
            ? 'lever'
            : work[op.phase];
    q.push({
      x: post.x,
      y: post.y - 14,
      render: () => {
        if (id === 'lever' || id === 'tree') stageProp(id, post.x - 35, post.y * D, 62);
        else evidenceProp(id, post.x - 31, post.y * D - 7, 43);
      },
    });
    for (let i = 0; i < op.phase && i < op.posts.length; i++) {
      const { x, y } = op.posts[i];
      if (work[i] === 'tree') q.push({ x, y, render: () => stageProp('tree', x, y * D, 88) });
      oval(x, y * D, 28, 17, '#4e977e70', '#aef89e', 2);
      label('✓', x, y * D - 2, '#e5ffd3');
    }
  }
  if (ai)
    q.push({
      x: partner.x,
      y: partner.y,
      render: () => {
        const size = 0.251;
        fieldCast(
          op.name,
          partner.x,
          partner.y,
          t,
          {
            walk: +!!partner.walk || (rise > 0 && rise < 1 ? 0.64 : 0),
            stretch: blue ? 0.76 : 0,
            mood: op.ready ? 'joy' : 'calm',
            hop: rise ? -climbRise(op) / size : 0,
            look: partner.x > post.x ? -0.68 : 0.68,
            reach: blue ? 0.67 : 0,
          },
          size,
        );
      },
    });
}

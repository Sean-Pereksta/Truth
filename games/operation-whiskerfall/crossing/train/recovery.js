'use strict';
// Every completed assignment gets a permanent, reachable destination in its
// own district. Roadside services never displace a quest, doorway or chest.
const districtPosts = new Map();
const plotPoint = (i) => (i === 8 ? rangePost : storySpot(4, plots[i].site));
function localPost(q) {
  if (districtPosts.has(q.id)) return districtPosts.get(q.id);
  const home = storySpot(q.r, q.home);
  const others = sideStories.filter((s) => s.id < q.id && s.r === q.r).map(localPost);
  let best = home,
    score = -Infinity;
  for (let n = 0; n < 24; n++) {
    const a = q.id * 1.8 + n * 2.4,
      r = 97 + 4 * n;
    const candidate = safeAt(home.x + cos(a) * r, home.y + sin(a) * r, 19, true);
    if (zone(candidate.x, candidate.y) !== q.r || abs(candidate.y - track(candidate.y)) < 67) continue;
    let gap = dist(candidate, home);
    for (const o of others) gap = min(gap, dist(o, candidate));
    for (const o of sites) gap = min(gap, dist(o.door || o, candidate));
    if (q.r === 4) for (const b of plots) gap = min(gap, dist(plotPoint(b.i), candidate));
    if (gap > score) {
      score = gap;
      best = candidate;
    }
    if (score >= 136) break;
  }
  const result = {
    x: best.x,
    y: best.y,
    action: 'resident',
    name: q.who + ' · ' + q.reward,
    title: 'Visit ' + q.who,
    id: q.id,
  };
  districtPosts.set(q.id, result);
  return result;
}
function nearService(player, best) {
  if (lesson() || chamber || defense || operation || S.story.visit) return;
  const r = zone(player.x, player.y);
  let choose,
    d = best ? dist(best.door || best, player) : 73;
  if (r === 4 && dist(player, camps[4]) < 550) {
    for (const { i, name } of plots) {
      if (!staffed(i) || (!built(i) && [0, 6].includes(i))) continue;
      const p = plotPoint(i),
        gap = dist(player, p);
      if (gap < min(d, 64)) {
        d = gap;
        choose = {
          ...p,
          action: 'facility',
          title: built(i) ? name : i === 2 ? 'Medical tent' : 'Workshop tent',
          index: i,
        };
      }
    }
  }
  for (const id of S.missions) {
    const q = sideStories[id];
    if (q.r !== r) continue;
    const post = localPost(q),
      gap = dist(post, player);
    if (gap < min(77, d)) {
      choose = post;
      d = gap;
    }
  }
  return choose;
}
function crewAtMarker(o) {
  if (o.r !== region() || lesson()) return false;
  const name = friendNames[o.crew];
  if (operation?.name === name) return true;
  return fieldMarkers(o.r).some((m) => m.step.who === name && dist(o, m) < 262);
}
function visitNeighbor(o, player) {
  if (!sideFinished(o.id) || dist(o, player) > 88) return;
  const q = sideStories[o.id],
    n = q.benefit,
    id = 'post' + q.id;
  const ready = readyToday(id),
    tag = ready ? '' : ' · Back tomorrow';
  let button = '',
    use;
  if (n === 'bread') {
    const cost = 2;
    button = S.coins >= cost ? 'Buy fresh bread · 2 crowns' : 'A loaf costs two crowns';
    use = () => {
      if (S.coins < cost) return;
      S.coins -= cost;
      S.med++;
      tone('heal');
      toast('A warm loaf · +1 field ration');
    };
  }
  if (['kitchen', 'shelter', 'clinic', 'doctor'].includes(n)) {
    button = n === 'kitchen' ? 'Share a hot meal' : n === 'shelter' ? 'Rest here' : 'Treat the scouts';
    use = () => {
      if (n === 'kitchen') shareMeal(true);
      else partyRest();
      tone('heal');
      toast(n === 'kitchen' ? 'Well fed · faster stamina recovery' : 'Health and stamina restored');
    };
  }
  if (['market', 'boots', 'snow'].includes(n)) {
    button = 'Trade';
    use = () => show('shop');
  }
  if (['station', 'post'].includes(n) || q.id === 62 || q.id === 23) {
    button = n === 'post' ? 'Read the postcard' : 'Use the railway';
    use = () =>
      n === 'post'
        ? speak(
            'Ida',
            'A postcard from home',
            '“I told my daughter Marta to write you often. She says she has filled a drawer already. We both hope you’ll forgive the handwriting. With love, Grandma.”',
          )
        : show('station');
  }
  if (n === 'tools') {
    button = 'Use the workbench';
    use = () => show('forge');
  }
  if (n === 'rod') {
    button = 'Cast a line';
    use = () => castLine(q.who);
  }
  if (n === 'minnow') {
    button = 'Track the Minnow';
    use = () => mark(minnowHouse.door, 'Copper Minnow');
  }
  if (n === 'photo' || n === 'chair' || n === 'kittens') {
    button = 'Look at keepsakes';
    use = () => {
      show('bag');
      menuAct('category:Trinkets');
    };
  }
  if (n === 'deserter' || n === 'watch') {
    button = 'Review the district';
    use = () => {
      show('journal');
      openJournalTab(4, q.r);
      refresh();
    };
  }
  if (['music', 'orchestra'].includes(n)) {
    button = 'Play a tune';
    use = () => {
      lastTune = -1;
      festivalStart = S.seconds;
      villageTune(0);
    };
  }
  if (n === 'school') {
    button = 'Help with a lesson';
    use = () =>
      speak(
        q.who,
        'An afternoon at school',
        'Three kittens have four apples each. Six apples go into the pie. How many are left?',
        ['Four', 'Six', 'Eight'],
        () => {
          if (!S.story.greetings[id]) {
            partyXP(180);
            usedToday(id);
            save();
          }
          tone('heal');
        },
        { correct: 1, again: 'They started with twelve and used half.' },
      );
  }
  if (n === 'apples' || n === 'supply') {
    button = (n === 'apples' ? 'Pick apples' : 'Collect supplies') + tag;
    use = () => {
      if (!readyToday(id)) return;
      usedToday(id);
      S.med++;
      if (n === 'supply') {
        S.scrap += 2;
        S.parts[q.r]++;
      }
      tone('heal');
      toast(
        n === 'apples' ? 'Apple preserves · +1 field ration' : 'One medkit, two scrap and a regional part',
      );
    };
  }
  speak(
    q.who,
    q.title,
    q.after,
    button ? [button, 'Goodbye'] : null,
    (i) => {
      if (i === 0 && use) use();
      save();
    },
    { aside: q.reward },
  );
}
function castLine(who, attempt = 0) {
  const rod = { time: 0, attempt, position: 0 };
  speak(
    who,
    'Henrik’s fishing rod',
    'Wait until the float reaches the gold patch. Pull the line while the fish is biting.',
    ['Reel in', 'Pack up'],
    (n) => {
      if (n === 1) return;
      if (abs(rod.position - 0.65) > 0.11 + min(0.18, attempt * 0.06)) {
        speak(
          who,
          'A flash of silver',
          'It slipped off the hook. Give it another go with a wider net.',
          ['Cast again', 'Back to shore'],
          (i) => {
            if (!i) castLine(who, attempt + 1);
          },
        );
        return;
      }
      if (readyToday('fish')) {
        S.med += 2;
        usedToday('fish');
        toast('River trout · two field rations');
      } else toast('Catch and release · more rations tomorrow');
      tone('heal');
      save();
    },
    {
      rod,
      aside:
        '<span class="casting"><i style="width:' +
        (22 + min(36, attempt * 12)) +
        '%"></i><b id="float"></b></span>',
    },
  );
}
function moveFloat(dt) {
  const r = encounter.rod;
  r.time += dt;
  r.position = 0.5 - 0.48 * cos(r.time * 2.72);
  const node = $('float');
  if (node) node.style.left = r.position * 100 + '%';
}
let festivalStart = -1000;
function stepDistrict(dt) {
  if (operation || defense || chamber || !S.missions.length || lesson()) return;
  const r = region();
  if ((P.neighborAt || 0) > S.seconds) return;
  P.neighborAt = S.seconds + 0.15;
  const nearby = S.missions.filter(
    (id) => sideStories[id].r === r && teamDistance(localPost(sideStories[id])) < 368,
  );
  const music = nearby.some((id) => ['music', 'orchestra'].includes(sideStories[id].benefit));
  if (music) villageTune(S.seconds - festivalStart);
  for (const id of nearby) {
    const q = sideStories[id];
    if (q.benefit !== 'watch') continue;
    if ((P.guardAt || 0) > S.seconds) break;
    const a = localPost(q),
      f = foes.find((f) => f.aggro && f.hp && !f.practice && dist(a, f) < 387 && clearLine(a, f));
    if (!f) continue;
    P.guardAt = S.seconds + 4;
    trails.push({ x: a.x, y: a.y, target: f, ally: true, t: 0.22, duration: 0.22, hue: '#88efbe' });
    hit(f, 26, angle(a, f), 7);
    word(a, 'Road watch', '#c2ffda');
    break;
  }
}

const streetBuildings = [
  [0, -675, 1084, 133],
  [3, -51, 1104, 129],
  [4, -483, 1018, 94],
  [5, -232, 976, 76],
  [6, -354, 1104, 112],
  [7, -610, 1264, 108],
];
function paintDistrict(q, t) {
  const r = region();
  if (r === 4 && teamDistance(camps[4]) < 1180 && !defense) {
    for (const [i, x, y, w] of streetBuildings)
      if (built(i)) {
        q.push({
          x,
          y: y - 22,
          render: () => {
            const behind = squad().some(
              (a) => abs(a.x - x) < w * 0.55 && a.y < y + 2 && a.y > y - w / D - 44,
            );
            c.save();
            if (behind) c.globalAlpha = 0.45;
            building(i, x, y * D, w);
            c.restore();
          },
        });
      }
  }
  const cleared = S.dead.includes(r);
  if (cleared || restoration(r) >= 36) {
    const z = zones[r];
    for (let i = 0; i < (cleared ? 4 : 2); i++) {
      const a = t * 0.85 + i * 1.9,
        x = z.x - 72 + i * 61 + 36 * sin(a),
        y = z.y + 133 + 29 * cos(a);
      q.push({
        x,
        y,
        render: () =>
          fieldCast(
            ['Fritz', 'Lumi', 'Cinder', 'Pearl'][i],
            x,
            y,
            t,
            { child: true, walk: 1, pace: t * 9, hop: -6 * abs(sin(5 * t + i)), look: cos(a), mood: 'laugh' },
            0.149,
          ),
      });
    }
  }
  if (!operation) {
    for (const id of S.missions) {
      const story = sideStories[id];
      if (story.r !== r) continue;
      const a = localPost(story);
      if (dist(cam, a) > 1350) continue;
      q.push({ ...a, render: () => drawService(story, a, t) });
    }
  }
}
function drawService(q, a, t) {
  const x = a.x,
    y = a.y * D,
    b = q.benefit,
    r = q.r;
  c.save();
  if (teamDistance(a) < 37) c.globalAlpha = 0.65;
  if (b === 'apples') stageProp('tree', x - 36, y - 7, 116);
  if (b === 'kitchen' || b === 'bread') building(4, x - 26, y - 17, 116);
  if (b === 'tools') stageProp('bench', x - 25, y - 9, 83);
  if (b === 'shelter') pic('camp1', x - 21, y - 13, 95);
  if (b === 'market') pic('vendor' + r, x - 32, y - 11, 109);
  if (b === 'post' || b === 'station') pic('camp7', x - 27, y, 60);
  if (b === 'supply') pic('camp8', x - 31, y - 3, 55);
  if (['clinic', 'doctor'].includes(b)) stageProp('medicine', x - 30, y, 56);
  if (['music', 'orchestra'].includes(b)) {
    for (let i = 0; i < 3; i++) {
      const v = mod(0.52 * t + i / 3, 1);
      label(i % 2 ? '♪' : '♫', x + 22 * sin(t + i * 2), y - 59 - v * 38, '#ffed94', 18);
    }
  }
  if (b === 'watch') {
    line(x - 24, y, x - 24, y - 84, '#5f3c1e', 4);
    c.save();
    c.translate(x - 23, y - 84);
    c.rotate(0.05 * sin(t * 3));
    pen('M0 0Q17 -5 29 1T52 -1L42 12L52 25Q36 29 24 23T0 25Z', '#21866d', '#ffcb73', 2);
    oval(12, 12, 4, 4, '#ffda82');
    c.restore();
  }
  if (['school', 'kittens'].includes(b))
    for (let n = 0; n < 3; n++)
      fieldCast(
        ['Fritz', 'Nyx', 'Pearl'][n],
        x + sin(t + n) * 25 - 41 * n,
        a.y + 5,
        t,
        { mood: 'joy', child: true, walk: 1, pace: t * 5 },
        0.135,
      );
  const scheduled =
    q.ally != null && (q.ally === S.ally || (q.ally === 3 && mate()) || !availableFriend(q.ally));
  if (scheduled) pic('camp8', x, y, 49);
  else {
    const patrol = b === 'watch',
      s = sin(t * 0.68 + q.id);
    const dx = patrol ? 65 * s : 16;
    fieldCast(
      q.who,
      x + dx,
      a.y,
      t,
      { walk: +patrol, pace: t * 6, look: patrol ? cos(t * 0.68 + q.id) : S.x < x ? -0.6 : 0.6, mood: 'joy' },
      0.207,
    );
    if (b === 'rod') line(x, y - 18, x - 74, y - 68, '#cc8e3f', 2.5);
  }
  c.restore();
  if (teamDistance(a) < 272) label(q.who, x, y - 61, '#aeffdf', 14);
}

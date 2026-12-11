/* Ranked multiplayer for Triple Frontier. Loaded after the offline campaign. */
(() => {
  'use strict';

  const config = {
    apiKey: 'AIzaSyC_Pf_pwVsBKhX0hxJimSqOj_HYCM-fi0w',
    authDomain: 'magic-servers-1ca0c.firebaseapp.com',
    projectId: 'magic-servers-1ca0c',
    storageBucket: 'magic-servers-1ca0c.firebasestorage.app',
    messagingSenderId: '1049266140212',
    appId: '1:1049266140212:web:dde51f78995df28e8a4661',
    measurementId: 'G-16JE9TH3DZ'
  };
  const sdkUrl = 'https://www.gstatic.com/firebasejs/11.10.0/';
  const fronts = ['Ruined Village', 'River Crossing', 'Eastern Front'];
  const types = { G: 'Ground', F: 'Aircraft', A: 'Armored' };
  const terrain = ['village', 'bridge', 'airfield'];
  const html = value => String(value ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const catalog = () => window.TripleFrontierCatalog;
  const cards = () => catalog().CARDS;
  const cardName = id => cards()[id]?.n || 'Unknown unit';
  const roomCode = v => String(v || '').trim().toUpperCase();
  const millis = v => v?.toMillis?.() ?? new Date(v || 0).getTime();
  function stored(key, fallback = '') {
    try { return localStorage.getItem('tf-ranked-' + key) || fallback; }
    catch { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem('tf-ranked-' + key, value); } catch {}
  }
  let SDK, initPromise, session = 0, root = null, page = 'lobby';
  let profile = null, rooms = [], room = null, battle = null, roomId = '';
  let name = stored('name', 'Commander'), serverName = '', codeInput = '';
  let deckId = stored('deck'), selected = null, panel = null, notice = '';
  let connecting = false, live = false, busy = false, retryPayload = null, waitRevision = 0;
  let profileOff, listOff, roomOff, refreshTimer, lastFx = -1, profileLoaded = false;
  let connectionFailure = false, listFailure = false, roomFailure = false;
  let viewFromCache = false, activeRoomAtOpen = true, clockNow = Date.now(), focusAfterDialog;
  const stripCode = error => String(error?.code || '').split('/').pop();
  function errorText(error) {
    const code = stripCode(error);
    if (code === 'operation-not-allowed' || code === 'admin-restricted-operation')
      return 'Guest sign-in is disabled on the Firebase project. The project owner can enable Anonymous Authentication.';
    if (code === 'unauthorized-domain') return 'The project owner must authorize this site in Firebase Authentication.';
    if (code === 'permission-denied') return 'Firebase denied access to this game. Check the published Three Fronts rules and your session.';
    if (code === 'api-key-not-valid' || code === 'invalid-api-key') return 'Firebase rejected this project’s web configuration.';
    if (code === 'unauthenticated') return 'Your Firebase sign-in expired. Reconnect to continue.';
    if (code === 'network-request-failed' || code === 'unavailable' || code === 'deadline-exceeded' || code === 'internal' || error instanceof TypeError)
      return 'Firebase could not confirm the request. Check your connection and retry.';
    return String(error?.message || 'The request could not be completed.').slice(0, 280);
  }
  async function firebaseSession() {
    if (SDK) return SDK;
    if (!initPromise) {
      initPromise = (async () => {
        const [base, authAPI, dbAPI] = await Promise.all(
          ['app', 'auth', 'firestore'].map(id => import(sdkUrl + 'firebase-' + id + '.js'))
        );
        const appName = 'triple-frontier-ranked';
        const instance = base.getApps().find(a => a.name === appName) || base.initializeApp(config, appName);
        const auth = authAPI.getAuth(instance);
        const db = dbAPI.getFirestore(instance);
        const localEmulators = ['localhost','127.0.0.1','[::1]'].includes(location.hostname) &&
          new URLSearchParams(location.search).get('emulators') === '1';
        if (localEmulators && !instance.__threeFrontsEmulated) {
          authAPI.connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings:true});
          dbAPI.connectFirestoreEmulator(db, '127.0.0.1', 8080);
          instance.__threeFrontsEmulated = true;
        }
        await auth.authStateReady();
        if (!auth.currentUser) await authAPI.signInAnonymously(auth);
        return SDK = window.ThreeFrontsStore.create({db, dbAPI, uid:auth.currentUser.uid});
      })().catch(e => { initPromise = null; throw e; });
    }
    return initPromise;
  }
  function decks() { return Object.values(catalog().DECKS); }
  const deck = id => decks().find(d => d.id === id);
  const deckTitle = id => deck(id)?.name || id;
  const muted = (label, small = false) => '<p class="tf-muted' + (small ? ' tf-small' : '') + '">' + html(label) + '</p>';
  const icon = (mark, label) => '<span class="tf-glyph" aria-hidden="true">' + mark + '</span>' + html(label);
  function button(act, label, { key = '', cls = '', disabled = false, title = '' } = {}) {
    return '<button type="button" class="tf-btn ' + cls + '" data-tfon="' + act + '" data-key="' + html(key) + '"' +
      (disabled ? ' disabled' : '') + (title ? ' title="' + html(title) + '"' : '') + '>' + label + '</button>';
  }
  const img = (id, extra = '') => '<img data-tf-art="' + html(id) + '" class="tf-art ' + extra + '" alt="" draggable="false">';
  function rankBadge(p) {
    const rank = p?.rank || 'Unranked';
    const rating = Number(p?.elo || 0);
    const tier = [900, 1100, 1300, 1500, 1700, 1900].filter(n => rating >= n).length;
    const insignia = html(p?.badge || '◇');
    return '<span class="tf-rank tf-tier-' + tier + '"><span aria-hidden="true">' + insignia + '</span><b>' + html(rank) + '</b></span>';
  }
  function resetSubs() {
    profileOff?.(); listOff?.(); roomOff?.();
    profileOff = listOff = roomOff = null;
    clearInterval(refreshTimer);
  }
  function close() {
    session++;
    resetSubs();
    root?.remove();
    root = null;
    document.body.classList.remove('tf-online-open');
    mainMenu = true;
    render();
  }
  function open() {
    if (root) return;
    const host = document.getElementById('app');
    root = document.createElement('div');
    root.className = 'tf-online';
    root.tabIndex = -1;
    for (const id of terrain) root.style.setProperty('--tf-' + id, 'url("' + new URL(A[id], document.baseURI).href + '")');
    host.replaceChildren(root);
    document.body.classList.add('tf-online-open');
    if (!deck(deckId)) deckId = decks()[0].id;
    page = 'lobby'; panel = null; selected = null; profile = null; rooms = [];
    roomId = ''; room = battle = null; waitRevision = 0; retryPayload = null;
    notice = ''; live = false; busy = false; activeRoomAtOpen = true; profileLoaded = false;
    connectionFailure = listFailure = roomFailure = false;
    connect();
  }
  async function connect() {
    resetSubs();
    const token = ++session;
    connecting = true; connectionFailure = listFailure = roomFailure = false; notice = ''; live = false;
    draw();
    try {
      const s = await firebaseSession();
      if (token !== session) return;
      await s.call({ op: 'profile' });
      if (token !== session) return;
      const failure = kind => error => {
        if (token !== session) return;
        if (kind === 'list') listFailure = true; else connectionFailure = true;
        notice = errorText(error); draw();
      };
      profileOff = s.watchProfile(value => {
        if (token !== session || !value) return;
        profile = value; profileLoaded = true;
        if (activeRoomAtOpen) {
          activeRoomAtOpen = false;
          if (profile.activeRoom) watchRoom(profile.activeRoom);
        }
        draw();
      }, failure('profile'));
      listOff = s.watchLobbies(value => {
        if (token !== session) return;
        rooms = value; draw();
      }, failure('list'));
      live = true; connecting = false;
      if (roomId && !roomOff) watchRoom(roomId);
      refreshTimer = setInterval(() => {
        const before = clockNow; clockNow = Date.now();
        if (page === 'lobby' && rooms.some(r => millis(r.expiresAt) > before && millis(r.expiresAt) <= clockNow)) draw();
      }, 15000);
      draw();
    } catch (e) {
      if (token !== session) return;
      connecting = false; live = false; connectionFailure = true; notice = errorText(e); draw();
    }
  }
  function watchRoom(id) {
    if (!SDK) return;
    roomOff?.();
    page = 'room'; roomId = id; room = battle = selected = panel = null; fxLanes.clear();
    notice = ''; retryPayload = null; lastFx = -1; waitRevision = 0; roomFailure = false;
    const token = session;
    roomOff = SDK.watchRoom(id, (data, metadata) => {
      if (token !== session || id !== roomId || page !== 'room') return;
      viewFromCache = Boolean(metadata?.fromCache);
      if (!data) {
        if (!viewFromCache) { roomFailure = true; notice = 'This match is unavailable for the current commander.'; }
        draw(); return;
      }
      const previous = room;
      room = data; roomFailure = false;
      try { battle = room.viewJson ? JSON.parse(room.viewJson) : null; }
      catch { battle = null; roomFailure = true; notice = 'Unable to read this battle. Reconnect to load the latest turn.'; }
      if (room.revision >= waitRevision) waitRevision = 0;
      if (!battle?.hand.some(c => c.u === selected)) selected = null;
      if (previous && previous.status !== room.status && panel?.kind === 'confirm') panel = null;
      draw();
      if (battle) animateEvents(battle.events || []);
    }, e => {
      if (token !== session || id !== roomId || page !== 'room') return;
      roomFailure = true; notice = errorText(e); draw();
    });
    draw();
  }
  function lobby() {
    roomOff?.(); roomOff = null;
    page = 'lobby'; roomId = ''; room = battle = panel = selected = null;
    retryPayload = null; waitRevision = 0; notice = ''; roomFailure = false;
    draw();
  }
  function requestId() {
    if (crypto.randomUUID) return crypto.randomUUID();
    return [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  function unavailable() { return !live || busy || Boolean(waitRevision || retryPayload || connectionFailure || roomFailure); }
  async function send(payload, retry = false) {
    if (!live || busy || (!retry && unavailable())) return;
    const packet = retry ? payload : { ...payload, requestId: requestId() };
    const token = session;
    busy = true; retryPayload = null; notice = ''; draw();
    try {
      const data = await SDK.call(packet);
      if (token !== session) return;
      if (packet.op === 'create' || packet.op === 'join') watchRoom(data.roomId);
      else if (room?.revision < data.revision) waitRevision = data.revision;
      if (packet.action?.type === 'place') selected = null;
      panel = null;
    } catch (e) {
      if (token !== session) return;
      notice = errorText(e);
      if (['network-request-failed', 'deadline-exceeded', 'unavailable', 'internal'].includes(stripCode(e)) || e instanceof TypeError)
        retryPayload = packet;
    } finally {
      if (token === session) { busy = false; draw(); }
    }
  }
  function submitOp(op, id) {
    if (profile?.activeRoom) { watchRoom(profile.activeRoom); return; }
    const label = name.trim();
    if (!label) { notice = 'Enter a commander name first.'; draw(); root.querySelector('[data-tf-input="name"]')?.focus(); return; }
    save('name', label); save('deck', deckId);
    const payload = { op, name: label, deckId };
    if (op === 'join') {
      payload.roomId = roomCode(id);
      if (!/^[A-HJ-NP-Z2-9]{7}$/.test(payload.roomId)) { notice = 'Enter the seven-character room code.'; draw(); return; }
    } else if (serverName.trim()) payload.roomName = serverName.trim();
    send(payload);
  }
  function act(action) {
    if (room?.status !== 'playing') return;
    send({ op: 'act', roomId, revision: room.revision, action });
  }
  function noticeMarkup() {
    const status = busy ? 'Sending to Firebase…' : waitRevision ? 'Updating the battlefield…' : '';
    if (status && !notice) return '<div class="tf-progress" role="status">' + status + '</div>';
    const action = retryPayload ? button('retry-action','Retry request') :
      connectionFailure || roomFailure || listFailure ? button('reconnect','Reconnect') : '';
    if (!notice && !viewFromCache) return '';
    if (!notice && (page !== 'room' || !viewFromCache)) return '';
    return '<div class="tf-notice" role="status"><span>' +
      html(notice || 'Reconnecting to the battlefield…') + '</span>' + action + '</div>';
  }
  function top() {
    const title = page === 'lobby' ? 'Multiplayer command' : room?.roomName || 'Match room';
    return '<div class="tf-top"><div class="tf-title"><span class="tf-emblem" aria-hidden="true">✦</span><div><small>TRIPLE FRONTIER</small><h1>' +
      html(title) + '</h1></div></div><nav aria-label="Game controls">' +
      '<button type="button" class="tf-btn tf-square" data-tf-fullscreen title="Toggle fullscreen" aria-label="Toggle fullscreen">⛶</button>' +
      button(page === 'lobby' ? 'exit' : 'lobby', page === 'lobby' ? 'Main menu' : 'Lobby', {disabled:busy}) + '</nav></div>';
  }
  function commander() {
    return '<div class="tf-commander"><label>Commander name<input data-tf-input="name" maxlength="28" autocomplete="nickname" value="' +
      html(name) + '" placeholder="Commander"></label>' + (profile ? '<div class="tf-rating" title="Your guest rank and match history belong to this browser profile.">' + rankBadge(profile) +
      '<strong>' + html(profile.elo) + ' <small>Elo</small></strong><small>' + html(profile.wins) + 'W · ' +
      html(profile.losses) + 'L · ' + html(profile.draws) + 'D</small><small class="tf-guest-id">Guest rank on this browser</small></div>' : muted(connecting ? 'Signing in…' : 'Commander profile', true)) + '</div>';
  }
  function deckPicker() {
    return '<section class="tf-panel"><div class="tf-section-title"><h2>Select a deck</h2>' +
      button('deck-info', 'View deck', {key:deckId}) + '</div><div class="tf-decks" data-tf-scroll="decks">' +
      decks().map(d => '<button class="tf-deck' + (d.id === deckId ? ' chosen' : '') + '" data-tfon="deck" data-key="' +
        html(d.id) + '" aria-pressed="' + (d.id === deckId) + '">' + img(deckArt(d)) +
        '<span><b>' + html(d.name) + '</b><small>' + html(d.cards.length) + ' cards</small></span></button>').join('') +
      '</div><p class="tf-deck-desc">' + html(deck(deckId).description) + '</p></section>';
  }
  function lobbyScreen() {
    const paused = unavailable() || !profileLoaded;
    const active = profile?.activeRoom;
    const available = rooms.filter(r => millis(r.expiresAt) > Date.now());
    return '<div class="tf-lobby" data-tf-scroll="lobby">' + commander() + (active ?
      '<div class="tf-resume"><div><b>Match in progress</b><small>Room ' + html(active) + '</small></div>' +
        button('resume','Resume match',{cls:'tf-primary',key:active,disabled:busy}) + '</div>' : '') +
      deckPicker() + '<div class="tf-lobby-grid"><section class="tf-panel"><div class="tf-section-title"><h2>Open rooms</h2>' +
      '<span class="tf-count">' + available.length + '</span></div><div class="tf-room-list">' +
      (available.map(r => '<div class="tf-room-row"><div><b>' + html(r.roomName) + '</b><small>' +
        html(r.hostName) + ' · ' + html(r.hostRank) + ' · 1/2</small></div>' +
        button('join', 'Join', {key:r.roomId, disabled:paused || !!active}) + '</div>').join('') ||
        muted(live && !listFailure ? 'No open rooms. Create one to host the next match.' :
          (connecting ? 'Checking for open rooms…' : 'Room list unavailable.'))) +
      '</div><form class="tf-form" data-tf-form="join"><label>Room code<input data-tf-input="code" value="' + html(codeInput) +
      '" maxlength="7" placeholder="7-character code" autocapitalize="characters" spellcheck="false"></label>' +
      '<button type="submit" class="tf-btn"' + (paused || active ? ' disabled' : '') + '>Join by code</button></form></section>' +
      '<section class="tf-panel"><h2>Host a match</h2>' + muted('Both commanders plan in secret. Control two of the three fronts after seven turns to win.') +
      '<form class="tf-form" data-tf-form="create"><label>Room name<input maxlength="40" data-tf-input="server" value="' +
      html(serverName) + '" placeholder="Your command room"></label><button type="submit" class="tf-btn tf-primary"' +
      (paused || active ? ' disabled' : '') + '>Create room</button></form></section></div>' +
      (profile?.lastRoom && !active ? button('resume','View last match',{key:profile.lastRoom}) : '') +
      '<p class="tf-credit">Original game by Jay Johnson</p></div>';
  }
  function waitingRoom() {
    const p = room.players[0];
    return '<section class="tf-wait tf-panel"><small class="tf-kicker">RANKED MULTIPLAYER</small><h2>Waiting for a challenger</h2>' +
      '<p>' + html(p.name) + ' · ' + html(deckTitle(p.deckId)) + '</p><div class="tf-code" aria-label="Room code">' + html(roomId) +
      '</div><div class="tf-buttons">' + button('copy','Copy room code') + button('lobby','Browse lobby') + '</div>' +
      muted('A second commander can join from the room list or enter this code. The battle starts when they join.') +
      button('confirm','Cancel room',{key:'cancel',cls:'tf-subtle',disabled: unavailable()}) + '</section>';
  }
  function linePlayer(p, me) {
    return '<span class="tf-player ' + (me ? 'friendly' : 'hostile') + '"><strong>' + html(p?.name) + '</strong>' +
      (me ? ' <small>(you)</small>' : '') + '<small>' + html(deckTitle(p?.deckId)) + '</small></span>';
  }
  function unitSlot(unit) {
    return button('inspect', img(unit.id) + '<b>' + html(unit.power) + '</b>', {
      key:unit.id, cls:'tf-unit', title:cardName(unit.id) + ' · ' + unit.power + ' power'
    });
  }
  function lane(index, mine, theirs, selectedUnit, canPlan) {
    const v = battle;
    const placed = v.queued.filter(u => u.lane === index);
    const scouted = v.enemyOrders.filter(u => u.lane === index);
    const own = v.board[mine][index], enemy = v.board[theirs][index];
    const isBlocked = v.blocked[mine][index] === v.round;
    const legal = canPlan && selectedUnit?.legalLanes.includes(index);
    const power = v.totals[mine][index], foe = v.totals[theirs][index];
    const state = power === foe ? 'Contested' : power > foe ? 'Yours' : 'Enemy';
    const order = (id, hidden) => hidden ? '<span class="tf-hidden" aria-label="Hidden enemy order">✦</span>' :
      button('inspect', img(id) + '<i>◷</i>', {key:id, cls:'tf-unit tf-order', title:cardName(id) + ' · ordered'});
    const fill = n => '<span class="tf-empty" aria-hidden="true"></span>'.repeat(Math.max(0, 5 - n));
    const modifier = v.mods?.[index]?.n;
    return '<section class="tf-front' + (legal ? ' target' : '') + '" data-tf-lane="' + index + '"><button type="button" data-tfon="front" data-key="' + index +
      '" title="Inspect ' + fronts[index] + '" class="tf-lane-header"' +
      ' style="--tf-terrain:var(--tf-' + terrain[index] + ')"><small>FRONT ' + (index + 1) + '</small><h3>' + fronts[index] +
      '</h3><span class="tf-control ' + (power === foe ? '' : power > foe ? 'friendly' : 'hostile') + '">' + state + '</span><i aria-hidden="true">⌕</i></button>' +
      '<div class="tf-line hostile"><span title="Enemy power">▼ ' + html(foe) + '</span><div>' + enemy.map(unitSlot).join('') +
      scouted.map(o => order(o.id, !o.id)).join('') + fill(enemy.length + scouted.length) + '</div></div>' +
      '<div class="tf-line friendly"><span title="Your power">▲ ' + html(power) + '</span><div>' + own.map(unitSlot).join('') +
      placed.map(o => order(o.id,false)).join('') + fill(own.length + placed.length) + '</div></div>' +
      (modifier ? '<small class="tf-mod">' + html(modifier) + '</small>' : '') +
      button('place', isBlocked ? 'Suppressed' : legal ? 'Place here' : selectedUnit ? 'Unavailable' : 'Select a card', {
        key:index, cls:'tf-place', disabled:!legal || unavailable()
      }) + '</section>';
  }
  function hand(canPlan) {
    const v = battle, current = v.hand.find(c => c.u === selected);
    const shortfall = current ? cards()[current.id].c - (v.supply - v.spent) : 0;
    const hint = !current ? 'Tap a card to inspect or deploy' : shortfall > 0 ? 'Needs ' + shortfall + ' more supply' :
      !current.legalLanes.length ? 'No eligible fronts' : 'Tap a highlighted front';
    return '<section class="tf-handarea"><div class="tf-section-title"><h2>Your hand <small>' + v.hand.length +
      '</small></h2><p>' + html(hint) + (current ? ' · ' + button('inspect','Details',{key:current.id,cls:'tf-text'}) : '') +
      '</p></div><div class="tf-hand" data-tf-scroll="hand">' + (v.hand.map(c => {
        const d = cards()[c.id];
        return '<button type="button" data-tfon="select" data-key="' + c.u + '" class="tf-hand-card' +
          (c.u === selected ? ' chosen' : '') + (canPlan && !c.legalLanes.length ? ' unfunded' : '') +
          '" aria-pressed="' + (c.u === selected) + '" aria-label="' + html(d.n + ', ' + d.c + ' supply, ' + d.p + ' power') + '">' +
          img(c.id) + '<span><b>' + html(d.n) + '</b><small>' + html(d.c) + ' supply · ' + html(d.p) + ' power</small></span></button>';
      }).join('') || muted('Your hand is empty.')) + '</div></section>';
  }
  function promptPanel() {
    const p = battle.prompt;
    if (!p) return '';
    return '<section class="tf-prompt" aria-label="Choose a card effect"><strong>' + icon('✦',p.message) + '</strong><div>' +
      p.options.map((o,i) => button('choose', (o.id ? img(o.id) : '') + html(o.label), {key:i,disabled:unavailable()})).join('') +
      (p.skip ? button('choose','Skip',{key:-1, disabled:unavailable()}) : '') + '</div></section>';
  }
  function board() {
    const v = battle, mine = room.seat, theirs = 1 - mine;
    const canPlan = v.phase === 'plan' && !v.committed[mine] && room.status === 'playing';
    const sel = v.hand.find(c => c.u === selected);
    const message = room.awaitingAgreement ? 'Final score ready · waiting for both confirmations' : v.phase === 'finished' || room.status === 'finished' ? 'Battle complete' :
      v.prompt ? 'Choose your effect' : v.waitingChoiceSeat === theirs ? 'Opponent choosing an effect' :
      v.committed[mine] ? 'Orders locked · waiting for opponent' : v.committed[theirs] ? 'Opponent ready · plan your orders' : 'Plan your orders';
    return '<div class="tf-battle"><div class="tf-matchbar">' + linePlayer(room.players[mine],true) +
      '<div class="tf-round"><small>TURN</small><b>' + html(v.round) + ' / 7</b></div>' + linePlayer(room.players[theirs],false) + '</div>' +
      '<div class="tf-orders"><div><b>' + icon('▧', Math.max(0,v.supply - v.spent) + ' supply') +
      '</b><small>' + html(message) + '</small></div><div class="tf-buttons">' +
      button('undo','Undo',{disabled:!canPlan || !v.queued.length || unavailable()}) +
      button('commit',v.committed[mine] ? 'Locked' : 'Lock orders',{cls:'tf-primary',disabled:!canPlan || unavailable()}) +
      button('field-info','Intel',{title:'Battle log, discard piles, and match options'}) + '</div></div>' +
      promptPanel() + '<div class="tf-fronts">' + fronts.map((_, l) => lane(l, mine, theirs, sel, canPlan)).join('') +
      '</div>' + hand(canPlan) + '</div>';
  }
  function result() {
    const r = room.result, m = room.seat, row = r?.ratings?.[m];
    const drawMatch = r?.winner == null || r.winner === -1;
    const title = drawMatch ? 'Stalemate' : r.winner === m ? 'Victory' : 'Defeat';
    return '<section class="tf-panel tf-results"><div><small class="tf-kicker">AFTER-ACTION REPORT</small><h2>' + title +
      '</h2>' + (r?.reason === 'forfeit' ? '<p>Match ended by surrender.</p>' : '<p>Seven turns complete.</p>') + '</div>' +
      (row ? '<div class="tf-result-rating">' + rankBadge({...row, elo:row.after}) + '<strong>' + html(row.after) + ' Elo</strong> <span>' +
      (row.delta > 0 ? '+' : '') + html(row.delta) + '</span></div>' : '') + '<div class="tf-buttons">' +
      button('lobby','Return to lobby',{cls:'tf-primary'}) + (battle ? button('field-info','Battle record') : '') + '</div></section>';
  }
  function roomScreen() {
    if (!room) return '<div class="tf-wait tf-panel"><h2>' + (roomFailure ? 'Match unavailable' : 'Loading match…') + '</h2>' + button('lobby','Return to lobby') + '</div>';
    if (room.status === 'open') return waitingRoom();
    if (room.status === 'cancelled') return '<section class="tf-panel tf-wait"><h2>Room closed</h2>' + button('lobby','Return to lobby') + '</section>';
    return '<div class="tf-arena" data-tf-scroll="battle">' + (room.status === 'finished' ? result() : '') +
      (battle ? board() : room.status === 'playing' ? muted('Retrieving the battlefield…') : '') + '</div>';
  }
  function deckArt(d) {
    return ({vanguard:'commander',airwing:'warblimp',armored:'goliath',raiders:'dingo',siege:'shockmortar',signals:'scanner'})[d.id] || d.cards[0];
  }
  function unitList(ids) {
    const counts = new Map();
    for (const id of ids) counts.set(id, (counts.get(id) || 0) + 1);
    return [...counts].map(([id, n]) => button('inspect', img(id) +
      '<span><b>' + html(cardName(id)) + '</b><small>' + html(cards()[id].c) + ' supply · ' + html(cards()[id].p) +
      ' power</small></span><em>×' + n + '</em>', {key:id,cls:'tf-list-unit'})).join('') || muted('Empty pile.');
  }
  function dialog() {
    if (!panel) return '';
    const {kind, key} = panel;
    let title, content;
    if (kind === 'card') {
      const d = cards()[key];
      title = d.n;
      content = '<div class="tf-inspect">' + img(key) + '<div><span class="tf-chip">' + html(types[d.t]) +
        '</span><h3>' + html(d.c) + ' supply · ' + html(d.p) + ' power</h3>' +
        '<p>' + html(d.a || 'Deploy this unit to add its power to the front.') + '</p></div></div>';
    } else if (kind === 'deck') {
      const d = deck(key);
      title = d.name; content = '<p>' + html(d.description) + '</p><div class="tf-roster">' + unitList(d.cards) + '</div>';
    } else if (kind === 'front') {
      const lane = Number(key), own = room.seat, selectedUnit = battle.hand.find(c => c.u === selected);
      title = fronts[lane];
      const forces = [own,1-own].map((side,i) => {
        const units = battle.board[side][lane];
        const orders = (i ? battle.enemyOrders : battle.queued).filter(o => o.lane === lane && o.id);
        return '<section class="tf-front-detail"><h3>' + (i ? 'Enemy' : 'Your forces') + ' · ' +
          html(battle.totals[side][lane]) + ' power</h3><div class="tf-roster">' +
          (units.length || orders.length ? units.map(u => button('inspect', img(u.id) +
            '<span><b>' + html(cardName(u.id)) + '</b><small>' + html(u.power) + ' current power</small></span>',
            {key:u.id,cls:'tf-list-unit'})).join('') + orders.map(u => button('inspect',img(u.id) +
              html(cardName(u.id)) + ' · ordered',{key:u.id,cls:'tf-list-unit'})).join('') : muted('No units here.')) + '</div></section>';
      }).join('');
      content = (selectedUnit?.legalLanes.includes(lane) ? button('place','Place ' + html(cardName(selectedUnit.id)) +
        ' here',{key:lane,cls:'tf-primary',disabled:unavailable()}) : '') + forces;
    } else if (kind === 'intel') {
      title = 'Field intelligence';
      content = '<div class="tf-intel-grid">' + [room.seat,1-room.seat].map((s,i) =>
        '<div><b>' + (i ? 'Opponent' : 'Your forces') + '</b><p>' + battle.handCounts[s] + ' in hand · ' +
        battle.pileCounts[s] + ' in deck</p>' + button('discard','Discard pile · ' + battle.discard[s].length,{key:s}) +
        '</div>').join('') + '</div><h3>Battle log</h3><ol class="tf-log">' +
        battle.logs.map(l => '<li>' + html(l) + '</li>').join('') + '</ol>' + (room.status === 'playing' ?
        button('confirm','Surrender match',{key:'forfeit',cls:'tf-danger',disabled:unavailable()}) : '');
    } else if (kind === 'discard') {
      title = (Number(key) === room.seat ? 'Your' : 'Opponent’s') + ' discard pile';
      content = '<div class="tf-roster">' + unitList(battle.discard[Number(key)].map(u => u.id)) + '</div>';
    } else if (kind === 'confirm') {
      const surrender = key === 'forfeit';
      title = surrender ? 'Surrender this match?' : 'Close this waiting room?';
      content = '<p>' + (surrender ? 'Your opponent wins and both Elo ratings update.' :
        'The room code will close and your commander can host another match.') +
        '</p><div class="tf-buttons">' + button('dismiss','Keep playing') +
        button('confirm-op',surrender ? 'Surrender' : 'Close room',{key,cls:'tf-danger',disabled: unavailable()}) + '</div>';
    } else return '';
    return '<div class="tf-overlay"><section class="tf-dialog" aria-modal="true" role="dialog" aria-labelledby="tf-dialog-title" data-tf-scroll="dialog">' +
      '<div class="tf-section-title"><h2 id="tf-dialog-title">' + html(title) + '</h2>' +
      button('dismiss',panel.prev ? 'Back' : 'Close') + '</div>' + content + '</section></div>';
  }
  function draw() {
    if (!root) return;
    const scroll = new Map([...root.querySelectorAll('[data-tf-scroll]')].map(el =>
      [el.dataset.tfScroll, [el.scrollLeft, el.scrollTop]]));
    const el = document.activeElement;
    const focus = root.contains(el) ? el.dataset.tfInput ? {input:el.dataset.tfInput,start:el.selectionStart,end:el.selectionEnd} :
      el.dataset.tfon ? {act:el.dataset.tfon,key:el.dataset.key} : null : null;
    root.innerHTML = top() + noticeMarkup() + (page === 'room' ? roomScreen() : lobbyScreen()) + dialog() +
      '<div class="tf-sr" aria-live="polite">' + html(busy ? 'Sending order' : waitRevision ? 'Synchronizing match' : '') + '</div>';
    for (const image of root.querySelectorAll('[data-tf-art]')) {
      const id = image.dataset.tfArt;
      const art = A[id] || A[id === 'bunker' ? 'outpost' : id === 'shockmortar' ? 'mortar' : id];
      if (art) image.src = art;
    }
    for (const item of root.querySelectorAll('[data-tf-scroll]')) {
      const pos = scroll.get(item.dataset.tfScroll);
      if (pos) { item.scrollLeft = pos[0]; item.scrollTop = pos[1]; }
    }
    const target = focus?.input ? root.querySelector('[data-tf-input="' + focus.input + '"]') :
      focus?.act ? [...root.querySelectorAll('[data-tfon]')].find(b => b.dataset.tfon === focus.act && b.dataset.key === focus.key) : null;
    if (target && !target.disabled && (!panel || target.closest('.tf-dialog'))) {
      target.focus({preventScroll:true});
      if (focus.input && target.type === 'text' && focus.start !== null) target.setSelectionRange(focus.start,focus.end);
    } else if (panel) root.querySelector('.tf-dialog button')?.focus({preventScroll:true});
    for (const [l, burst] of fxLanes) {
      if (burst.until > Date.now()) root.querySelector('[data-tf-lane="' + l + '"]')?.classList.add(burst.cls);
      else fxLanes.delete(l);
    }
  }
  const fxLanes = new Map();
  function animateEvents(events) {
    const end = events.reduce((v,e) => Math.max(v,e.seq), 0);
    const newEvents = lastFx < 0 ? [] : events.filter(e => e.seq > lastFx);
    lastFx = Math.max(lastFx,end);
    if (typeof fx !== 'undefined' && !fx || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const blasts = new Set(['destroy','blast','suppress']);
    for (const e of newEvents) {
      if (!Number.isInteger(e.lane) || e.lane < 0 || e.lane > 2 || e.kind === 'draw') continue;
      const l = root?.querySelector('[data-tf-lane="' + e.lane + '"]');
      if (!l) continue;
      const previous = fxLanes.get(e.lane);
      const cls = blasts.has(e.kind) || previous?.cls === 'tf-blast' && previous.until > Date.now() ? 'tf-blast' : 'tf-reveal';
      l.classList.remove('tf-reveal','tf-blast'); void l.offsetWidth; l.classList.add(cls);
      fxLanes.set(e.lane,{cls,until:Date.now()+660});
    }
    if (newEvents.some(e => e.kind === 'reveal' || blasts.has(e.kind))) soundCue('reveal');
  }
  function openPanel(kind,key) {
    if (!panel) focusAfterDialog = {act:document.activeElement?.dataset.tfon,key:document.activeElement?.dataset.key};
    panel = {kind,key,prev:panel}; draw();
  }
  function dismiss() {
    panel = panel?.prev || null; draw();
    if (!panel && focusAfterDialog?.act) {
      [...root.querySelectorAll('[data-tfon]')].find(el => el.dataset.tfon === focusAfterDialog.act &&
        el.dataset.key === focusAfterDialog.key)?.focus({preventScroll:true});
      focusAfterDialog = null;
    }
  }
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(roomId); notice = 'Room code copied.';
    } catch { notice = 'Room code: ' + roomId; }
    draw();
  }
  document.addEventListener('click', event => {
    if (event.target.closest('[data-three-fronts-online]')) { open(); return; }
    if (!root || !root.contains(event.target)) return;
    const b = event.target.closest('[data-tfon]');
    if (!b) { if (event.target.classList.contains('tf-overlay')) dismiss(); return; }
    if (b.disabled) return;
    const k = b.dataset.key, n = Number(k);
    switch (b.dataset.tfon) {
      case 'exit': close(); break;
      case 'lobby': lobby(); break;
      case 'reconnect': connect(); break;
      case 'retry-action': if (retryPayload) send(retryPayload,true); break;
      case 'deck': if (deck(k)) { deckId = k; save('deck',k); draw(); } break;
      case 'deck-info': openPanel('deck',k); break;
      case 'join': submitOp('join',k); break;
      case 'resume': watchRoom(k); break;
      case 'copy': copyCode(); break;
      case 'confirm': openPanel('confirm',k); break;
      case 'confirm-op': send({op:k, roomId, revision:room.revision}); break;
      case 'select': {
        const unit = battle?.hand.find(c => c.u === n);
        if (!unit) break;
        if (selected === n || battle.phase !== 'plan' || battle.committed[room.seat]) openPanel('card',unit.id);
        else { selected = n; draw(); }
        break;
      }
      case 'place': if (selected != null) act({type:'place',unit:selected,lane:n}); break;
      case 'undo': act({type:'undo'}); break;
      case 'commit': act({type:'commit'}); break;
      case 'choose': act({type:'choose',option:n}); break;
      case 'front': openPanel('front',n); break;
      case 'field-info': openPanel('intel'); break;
      case 'discard': openPanel('discard',n); break;
      case 'inspect': if (cards()[k]) openPanel('card',k); break;
      case 'dismiss': dismiss(); break;
    }
  });
  document.addEventListener('input', e => {
    if (!root?.contains(e.target)) return;
    const key = e.target.dataset.tfInput;
    if (key === 'name') { name = e.target.value; save('name',name); }
    if (key === 'server') serverName = e.target.value;
    if (key === 'code') { codeInput = e.target.value.toUpperCase(); e.target.value = codeInput; }
  });
  document.addEventListener('submit', e => {
    if (!root?.contains(e.target) || !e.target.dataset.tfForm) return;
    e.preventDefault(); submitOp(e.target.dataset.tfForm,codeInput);
  });
  document.addEventListener('keydown', e => {
    if (!root || !panel) return;
    if (e.key === 'Escape') { dismiss(); return; }
    if (e.key !== 'Tab') return;
    const links = [...root.querySelectorAll('.tf-dialog button:not(:disabled)')];
    const target = e.shiftKey ? links[links.length-1] : links[0];
    if (links.length && document.activeElement === (e.shiftKey ? links[0] : links[links.length-1])) {
      e.preventDefault(); target.focus();
    }
  });
  window.ThreeFrontsOnline = Object.freeze({ open, close });
  if (new URLSearchParams(location.search).get('online') === '1') open();
})();

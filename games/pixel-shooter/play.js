'use strict';
// Only the game served by a host opens a match socket. The host and protocol
// always come from this page, never an address supplied by a query string.
const param = new URLSearchParams(location.search);
const byId = id => document.getElementById(id);
const isServer = param.get('server') === '1';
let started = false;

function directory() {
  if (!window.CatnmiceServers) {
    byId('choices').querySelector('p').textContent = 'The server directory could not load. Refresh to try again.';
    return;
  }
  window.CatnmiceServers.open('pixelshooter', {onJoin(server) {
    // The gateway forbids framing its code prompt and uses a first-party
    // session cookie. In the arcade iframe, let the player open a new tab.
    if (server.visibility !== 'code' || window.top === window) {
      location.assign(server.url);
      return;
    }
    const invite = byId('invite');
    const link = invite.querySelector('a');
    link.href = server.url;
    link.onclick = () => setTimeout(() => invite.close(), 0);
    invite.querySelector('button').onclick = () => invite.close();
    invite.onclose = () => link.removeAttribute('href');
    invite.showModal();
  }});
}
window.pixelShooterLobby = () => {
  if (document.pointerLockElement) document.exitPointerLock();
  if (isServer) {
    location.assign('https://sean-pereksta.github.io/Truth/games/pixel-shooter/?online=1');
  } else {
    directory();
  }
};

// Warm up the renderer and load the game's assets while the player is
// choosing a server or a name. Only the explicit join starts a match socket.
async function prepareGame() {
  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.onload = resolve;
    script.onerror = () => reject(Error('The game engine could not load.'));
    script.src = './index.js';
    document.head.append(script);
  });
  const missing = Engine.getMissingFeatures({ threads: false });
  if (missing.length) throw Error('Required browser features missing: ' + missing.join(', '));
  const progress = document.querySelector('progress');
  const label = byId('graphics-label');
  const engine = new Engine({
    canvas:byId('canvas'), executable:'index', canvasResizePolicy:2, focusCanvas:true,
    onProgress(current, total) {
      if (progress.hidden) return;
      if (total > 0) { progress.max = total; progress.value = current; }
      label.textContent = 'Loading graphics · ' + (current / 1048576).toFixed(1) + ' MB';
    },
    onExit() { location.replace(isServer ? 'https://sean-pereksta.github.io/Truth/games/pixel-shooter/?online=1' : location.pathname); }
  });
  await Promise.all([engine.init('index'), engine.preloadFile('index.pck', 'index.pck')]);
  progress.hidden = true;
  label.textContent = 'Graphics ready';
  return engine;
}

// Retain the result when preloading completes before the player clicks Play.
const prepared = prepareGame().then(engine => ({engine}), error => {
  byId('graphics-label').textContent = 'Graphics could not load. Refresh to try again.';
  document.querySelector('progress').hidden = true;
  return {error};
});

async function launch() {
  if (started) return;
  started = true;
  byId('choices').hidden = byId('admit').hidden = true;
  byId('loading').hidden = false;
  if (isServer) {
    byId('status').textContent = 'Opening the lobby…';
    byId('cancel').hidden = false;
  }
  try {
    const {engine,error} = await prepared;
    if (error) throw error;
    const canvas = byId('canvas');
    canvas.hidden = false;
    await engine.start({args:['--main-pack','index.pck']});
    byId('menu').hidden = true;
    canvas.focus();
  } catch (error) {
    byId('status').textContent = error.message || 'The game could not start. Check your connection and try again.';
    byId('graphics').hidden = true;
    byId('retry').hidden = false;
  }
}
byId('retry').onclick = () => location.reload();
byId('local').onclick = launch;
byId('online').onclick = directory;
if (isServer) {
  byId('choices').hidden = true;
  byId('admit').hidden = false;
  const field = byId('name');
  field.value = (param.get('name') || '').slice(0,22);
  byId('admit').onsubmit = event => {
    event.preventDefault();
    const url = new URL('/ws', location.origin);
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    window.pixelShooterOnline = {url:url.href, name:field.value.trim() || 'Player'};
    launch();
  };
} else if (param.get('online') === '1') {
  directory();
} else if (param.get('local') === '1') {
  launch();
}

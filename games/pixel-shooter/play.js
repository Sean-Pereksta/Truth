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

async function launch() {
  if (started) return;
  started = true;
  byId('choices').hidden = byId('admit').hidden = true;
  byId('loading').hidden = false;
  const progress = document.querySelector('progress');
  try {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.onload = resolve;
      script.onerror = () => reject(Error('The game engine could not load.'));
      script.src = './index.js';
      document.head.append(script);
    });
    const missing = Engine.getMissingFeatures({ threads: false });
    if (missing.length) throw Error('Required browser features missing: ' + missing.join(', '));
    const canvas = byId('canvas');
    canvas.hidden = false;
    const engine = new Engine({canvas, executable:'index', canvasResizePolicy:2, focusCanvas:true});
    await engine.startGame({
      onProgress(current, total) {
        if (total > 0) { progress.max = total; progress.value = current; }
      },
      onExit() { location.replace(location.pathname); }
    });
    byId('menu').hidden = true;
    canvas.focus();
  } catch (error) {
    byId('status').textContent = error.message || 'The game could not start. Check your connection and try again.';
    progress.hidden = true;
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

import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { lstat } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Arena, HZ } from './arena.mjs';

// The pack builder copies the same pinned, MIT-licensed ws tree used by Acorn Rally.
const { WebSocketServer, WebSocket } = await import(
  existsSync(new URL('./vendor/ws/wrapper.mjs', import.meta.url))
    ? './vendor/ws/wrapper.mjs' : '../../acorn-rally/server/vendor/ws/wrapper.mjs'
);

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm', '.pck': 'application/octet-stream',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8'
};

async function serve(req, res, publicRoot, arena) {
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
  const path = req.url.split('?')[0];
  if (path === '/health') {
    return res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      .end(JSON.stringify(arena.status()));
  }
  // Only regular files from the flat web export. No directories, escaped
  // paths, symbolic links, host scripts, manager state or credentials.
  const file = path === '/' ? 'index.html' : path.slice(1);
  const type = types[extname(file)];
  if (!path.startsWith('/') || !/^[\w-][\w.-]*$/.test(file) || !type) return res.writeHead(404).end();
  const target = join(publicRoot, file);
  const stat = await lstat(target).catch(() => null);
  if (!stat?.isFile()) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': stat.size });
  if (req.method === 'HEAD') return res.end();
  await pipeline(createReadStream(target), res);
}

const PING_MS = 4000;
const LOAD_GRACE_MS = 90000;

function beginLoading(peer, now) {
  peer.lastInput = now;
  peer.loadUntil = now + LOAD_GRACE_MS;
  peer.lastSnapshot = -Infinity;
}

function ping(socket) {
  const token = randomBytes(8);
  socket.probe = { token, sent: performance.now() };
  socket.ping(token);
}

function roster(arena, sockets) {
  const peers = new Map([...sockets.clients].map(s => [s.playerId, s]));
  const now = performance.now();
  return [...arena.players.values()].map(p => {
    const row = { name: p.name, connected: true, transport: 'websocket', host: p.id === arena.leaderId };
    const sample = peers.get(p.id)?.latency;
    if (sample && now - sample.at < 3 * PING_MS) {
      row.rttMs = sample.rtt;
      row.latencyAgeMs = Math.floor(now - sample.at);
    }
    return row;
  });
}

function connect(socket, arena) {
  let count = 0, since = performance.now();
  socket.lastSeen = since;
  const handshake = setTimeout(() => socket.terminate(), 10000);
  function reject(message) {
    if (socket.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify({ type: 'error', message }));
    socket.close(1008, message);
  }
  socket.on('error', () => socket.terminate());
  socket.on('close', () => {
    clearTimeout(handshake);
    arena.leave(socket.playerId);
  });
  socket.on('pong', data => {
    const probe = socket.probe;
    if (!probe || !probe.token.equals(data)) return;
    socket.probe = null;
    const now = performance.now(), rtt = now - probe.sent;
    if (rtt < 0 || rtt > PING_MS) return;
    socket.lastSeen = now;
    socket.latency = { at: now, rtt: Math.round(rtt * 10) / 10 };
  });
  socket.on('message', (data, binary) => {
    if (socket.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    if (now - since >= 1000) { since = now; count = 0; }
    if (binary || ++count > 120) return reject('Send only regular game inputs.');
    let packet;
    try { packet = JSON.parse(data.toString()); }
    catch { return reject('Invalid game message.'); }
    if (!socket.playerId) {
      if (packet?.type !== 'join') return reject('Join the lobby first.');
      const welcome = arena.join(packet.name, packet.waitForRender === true);
      if (!welcome) return reject('The server is full or between rounds. Try again shortly.');
      clearTimeout(handshake);
      socket.playerId = welcome.id;
      if (arena.phase === 'playing') beginLoading(socket, now);
      socket.send(JSON.stringify(welcome));
      socket.send(JSON.stringify(arena.state()));
      ping(socket);
    } else if (!arena.input(socket.playerId, packet)) {
      return reject('Invalid player input.');
    } else if (packet.type === 'input' && arena.phase === 'playing') {
      socket.lastInput = now;
    }
    socket.lastSeen = now;
  });
}

// The Magic gateway owns all LAN/tunnel exposure, private code checks and
// Firebase leases. Keep this HTTP server on an ephemeral loopback port.
export async function start({ packRoot, signal, onFailure } = {}) {
  signal?.throwIfAborted();
  const publicRoot = packRoot ? join(packRoot, 'game') : join(import.meta.dirname, '..');
  const arena = new Arena();
  const server = createServer((req, res) => {
    serve(req, res, publicRoot, arena).catch(() => {
      if (!res.headersSent) res.writeHead(500).end();
      else res.destroy();
    });
  });
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024, closeTimeout: 1500 });
  sockets.on('connection', socket => connect(socket, arena));
  await new Promise((resolve, reject) => {
    server.once('error', reject).listen(0, '127.0.0.1', () => {
      server.off('error', reject);
      resolve();
    });
  });
  const host = '127.0.0.1:' + server.address().port;
  const origin = 'http://' + host;
  if (onFailure) server.on('error', onFailure);
  server.on('upgrade', (req, client, head) => {
    if (req.url.split('?')[0] !== '/ws' || req.headers.host !== host ||
        (req.headers.origin && req.headers.origin !== origin) || sockets.clients.size >= 16) {
      return client.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    }
    sockets.handleUpgrade(req, client, head, peer => sockets.emit('connection', peer));
  });
  let last = performance.now(), elapsed = 0, ticks = 0, lastPhase = arena.phase;
  const gameLoop = setInterval(() => {
    const now = performance.now();
    // Integrate at the same fixed timestep despite OS timer jitter. Never
    // replay a backlog of old inputs when a host resumes from sleep.
    elapsed += Math.min(100, now - last);
    last = now;
    if (!arena.players.size) { elapsed = ticks = 0; return; }
    while (elapsed >= 1000 / HZ) {
      arena.step();
      elapsed -= 1000 / HZ;
      ticks++;
    }
    // Publish phase changes immediately. Lobby and score screens need fewer
    // updates than live combat, where a frame goes out every two ticks.
    const interval = HZ / (arena.phase === 'playing' ? 30 : 5);
    if (lastPhase === arena.phase && ticks < interval) return;
    const changed = lastPhase !== arena.phase;
    ticks = lastPhase === arena.phase ? ticks % interval : 0;
    lastPhase = arena.phase;
    const state = JSON.stringify(arena.state());
    for (const peer of sockets.clients) {
      if (!peer.playerId || peer.readyState !== WebSocket.OPEN) continue;
      if (changed) {
        if (arena.phase === 'playing') beginLoading(peer, now);
        else peer.loadUntil = 0;
      }
      // Shader compilation can block a browser's main thread. Don't fill
      // its receive queue with hundreds of obsolete positions. Resume the
      // full 30 Hz immediately when that client starts sending controls.
      if (!changed && arena.phase === 'playing' && now - peer.lastInput > 500 && now - peer.lastSnapshot < 300) continue;
      if (peer.bufferedAmount < 8192) {
        peer.send(state);
        peer.lastSnapshot = now;
      }
    }
  }, 1000 / HZ);
  const heartbeat = setInterval(() => {
    const now = performance.now();
    for (const peer of sockets.clients) {
      if (now - peer.lastSeen > 25000 && !(peer.loadUntil > now)) peer.terminate();
      else if (peer.playerId && peer.readyState === WebSocket.OPEN) ping(peer);
    }
  }, PING_MS);
  let stopping;
  function close() {
    if (stopping) return stopping;
    clearInterval(gameLoop);
    clearInterval(heartbeat);
    signal?.removeEventListener('abort', close);
    for (const peer of sockets.clients) peer.terminate();
    sockets.close();
    stopping = new Promise(resolve => server.close(resolve));
    server.closeAllConnections();
    return stopping;
  }
  signal?.addEventListener('abort', close, { once: true });
  if (signal?.aborted) { await close(); signal.throwIfAborted(); }
  return { origin, joinPath: () => '/index.html?server=1', getStatus: () => arena.status(),
    getRoster: () => roster(arena, sockets),
    close };
}

if (import.meta.main) {
  const host = await start();
  console.log('Pixel Shooter local test lobby: ' + host.origin + host.joinPath());
  process.once('SIGINT', host.close).once('SIGTERM', host.close);
}

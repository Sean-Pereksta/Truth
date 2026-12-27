import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { setImmediate } from 'node:timers/promises';

const script = await readFile(new URL('../play.js', import.meta.url), 'utf8');

async function open(search) {
  const elements = new Map();
  function byId(id) {
    if (!elements.has(id)) elements.set(id, { value:'', focus() {} });
    return elements.get(id);
  }
  const calls = [];
  const context = {
    location: { origin: 'https://example.trycloudflare.com', protocol:'https:', search },
    URL, URLSearchParams,
    document: { getElementById:byId, querySelector:byId, createElement:()=>({}), head:{append:s=>s.onload()} },
    Engine: class {
      static getMissingFeatures() { return []; }
      init(name) { calls.push(name+'.wasm'); }
      preloadFile(path) { calls.push(path); }
      start({args}) { calls.push(args.join(' ')); }
    },
    window: { CatnmiceServers:{open:game=>calls.push(game)} }
  };
  vm.runInNewContext(script,context);
  await setImmediate();
  return { calls, byId, window:context.window };
}

test('graphics preload before admission, joining reuses the prepared game', async () => {
  const {calls, byId, window} = await open('?server=1&name=Jay');
  assert.deepEqual(calls,['index.wasm','index.pck']);
  assert.equal(window.pixelShooterOnline,undefined);
  byId('admit').onsubmit({preventDefault(){}});
  byId('admit').onsubmit({preventDefault(){}});
  await setImmediate();
  assert.equal(window.pixelShooterOnline.name,'Jay');
  assert.equal(window.pixelShooterOnline.url,'wss://example.trycloudflare.com/ws');
  assert.deepEqual(calls,['index.wasm','index.pck','--main-pack index.pck']);
});

test('local tile starts directly while the online picker waits for a server selection', async () => {
  const local = await open('?local=1');
  assert.deepEqual(local.calls,['index.wasm','index.pck','--main-pack index.pck']);
  const online = await open('?online=1');
  assert.deepEqual(online.calls,['pixelshooter','index.wasm','index.pck']);
  assert.equal(online.window.pixelShooterOnline,undefined);
});

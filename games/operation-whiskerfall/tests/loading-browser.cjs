'use strict';
// A synthetic web origin lets us exercise HTTP retries without a live server.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const origin = 'https://station.test';
const card = '/assets/tavern/card-back.webp';
const porch = '/crossing/art/porch.webp';
const shield = '/crossing/art/relay.webp';

async function check(browser, touch) {
  const page = await browser.newPage({
    hasTouch: touch,
    viewport: touch ? { width: 390, height: 844 } : { width: 1366, height: 768 },
  });
  const failures = [],
    requests = new Map();
  let missing = touch;
  page.on('pageerror', (error) => failures.push(error.message));
  await page.context().setOffline(true);
  await page.addInitScript(() => {
    localStorage.setItem('whiskerfall.crossing.1', 'previous slot');
    window.requestAnimationFrame = () => 1;
  });
  await page.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    const file = path.resolve(root, '.' + u.pathname);
    if (u.origin !== origin || !file.startsWith(root + path.sep)) return route.abort();
    const calls = requests.get(u.pathname) || [];
    requests.set(u.pathname, calls);
    calls.push(u.search);
    if ((u.pathname === card && calls.length === 1) || (u.pathname === shield && missing))
      return route.fulfill({ status: 503, body: 'Temporarily unavailable' });
    if (u.pathname === porch && calls.length <= 2)
      return route.fulfill({ status: 200, contentType: 'image/webp', body: 'incomplete' });
    // Hold one response open until the game cancels it and tries again.
    if (!touch && u.pathname === shield && calls.length === 1) return;
    return route.fulfill({ path: file });
  });
  await page.goto(origin + '/crossing.html', { waitUntil: 'domcontentloaded' });
  if (touch) {
    const retry = page.getByRole('button', { name: 'Try again', exact: true });
    await retry.waitFor({ timeout: 45000 });
    assert.equal(requests.get(shield).length, 3);
    const progress = () =>
      page.evaluate(() => [
        document.getElementById('loadLabel').textContent,
        document.getElementById('loadProgress').value,
        !!window.ready,
      ]);
    const stopped = await progress();
    assert.match(stopped[0], /didn’t load/);
    assert(stopped[1] > 0 && !stopped[2]);
    await page.waitForTimeout(400);
    assert.deepEqual(await progress(), stopped);
    assert(await retry.evaluate((b) => b === document.activeElement));
    await page.setViewportSize({ width: 568, height: 320 });
    assert(await retry.evaluate((b) => b.getBoundingClientRect().bottom <= innerHeight));
    missing = false;
    await retry.tap();
  }
  await page.waitForFunction(() => window.ready, null, { polling: 80, timeout: 65000 });
  assert.equal(requests.get(card).length, 2);
  assert.equal(requests.get(porch).length, 3);
  assert.equal(requests.get(shield).length, touch ? 4 : 2);
  for (const key of [card, porch, shield]) {
    const calls = requests.get(key);
    assert.equal(calls[0], '');
    assert.equal(new Set(calls).size, calls.length);
  }
  assert.equal(requests.get('/crossing/art/title-heroes.webp').length, 1);
  assert.equal(requests.get('/crossing.html').length, 1);
  assert.deepEqual(
    await page.evaluate(() => {
      const bar = document.getElementById('loadProgress');
      return [
        bar.value === bar.max,
        document.getElementById('loading').hidden,
        !!document.getElementById('retryLoad'),
        Boolean(art['inn-card-back'].naturalWidth && art.relay.naturalWidth),
        document.documentElement.style.getPropertyValue('--porch').includes(art.porch.src),
        localStorage.getItem('whiskerfall.crossing.1'),
      ];
    }),
    [true, true, false, true, true, 'previous slot'],
  );
  assert.deepEqual(failures, []);
  console.log('PASS · Network recovery · ' + (touch ? 'retry in place' : 'automatic including timeout'));
  await page.context().close();
}
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });
  try {
    await check(browser, true);
    await check(browser, false);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

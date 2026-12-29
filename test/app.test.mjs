// Runs the built app in a phone-sized browser, under a subfolder as on GitHub Pages.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { chromium } from 'playwright';

const dist = fileURLToPath(new URL('../dist/', import.meta.url)), BASE = '/daily-calisthenics-for-longevity/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let server, browser, url;
const edits = {};                                    // file name to replaced text, to play a newly published version

before(async () => {
  server = createServer((req, res) => {
    const path = new URL(req.url, 'http://x').pathname, f = path.slice(BASE.length) || 'index.html';
    if (!path.startsWith(BASE) || !/^[\w.-]+$/.test(f) || !existsSync(dist + f)) return void res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'text/plain' }).end(edits[f] ?? readFileSync(dist + f));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${server.address().port}${BASE}`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); });

async function open(t, { path = '', saved, clock = true } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, serviceWorkers: clock ? 'block' : 'allow' });
  t.after(() => context.close());
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  if (clock) await page.clock.install({ time: new Date(2027, 0, 13, 9) });
  if (saved) await page.addInitScript(s => localStorage.getItem('workout-log') ?? localStorage.setItem('workout-log', s), JSON.stringify(saved));
  await page.goto(url + path);
  return { context, page, errors };
}
// Moves the page's clock on a second at a time. (runFor would draw every animation frame, which takes minutes.)
const wait = async (page, sec) => { for (let k = 0; k < sec; k++) await page.clock.fastForward(1000); };
const entry = (day, len = 5) => ({ day, len, done: 8, of: 8 });

describe('the app', { concurrency: 4 }, () => {
test('every move in every workout has a figure to draw', () => {
  const { MOVES, ROUTINES, POSES } = vm.runInNewContext(readFileSync(dist + 'moves.js', 'utf8') + ';({ MOVES, ROUTINES, POSES })');
  for (const [id, m] of Object.entries(MOVES)) for (const v of [m, m.easy].filter(Boolean)) {
    assert.ok(v.name && v.cue, `${id} needs a name and a cue`);
    assert.ok(POSES[v.pose], `${id} uses the missing pose ${v.pose}`);
  }
  for (const [len, { steps }] of Object.entries(ROUTINES)) {
    for (const s of steps) assert.ok(s.sec > 0 && (s.kind === 'rest' || MOVES[s.move]), `bad step in the ${len} minute workout`);
    const minutes = steps.reduce((a, s) => a + s.sec, 0) / 60;
    assert.ok(Math.abs(minutes - len) <= 1.5, `the ${len} minute workout takes ${minutes.toFixed(1)} minutes`);
  }
});

for (const len of [5, 10, 15]) test(`the ${len} minute workout runs to the end and is saved`, async t => {
  const { page, errors } = await open(t);
  await page.click('#len' + len);
  await page.click('#go');
  await wait(page, (len + 2) * 60);
  assert.equal(await page.textContent('#dtitle'), 'Workout done');
  await page.click('[data-f=right]');
  await page.reload();
  assert.match(await page.textContent('#week'), /1 day streak/);
  const [saved] = Object.values(await page.evaluate(() => JSON.parse(localStorage.getItem('workout-log')).all));
  assert.equal(saved.len, len); assert.equal(saved.done, saved.of); assert.equal(saved.feel, 'right');
  assert.deepEqual(errors, []);
});

test('pause holds the clock, and a mostly skipped workout does not count', async t => {
  const { page } = await open(t);
  await page.click('#go'); await page.click('#pause');
  const at = await page.textContent('#clock');
  await wait(page, 30);
  assert.equal(await page.textContent('#clock'), at);
  await page.click('#pause');
  while (await page.isVisible('#skip')) await page.click('#skip');
  assert.equal(await page.textContent('#dtitle'), 'Workout ended');
  assert.equal(await page.evaluate(() => Log.list().length), 0);
});

test('workouts saved by an earlier version still count', async t => {
  const { page } = await open(t, { saved: { all: { w1799900000000: entry('2027-01-11'), w1799990000000: entry('2027-01-12', 10) }, synced: { w1799900000000: 1 } } });
  assert.match(await page.textContent('#week'), /2 day streak/);
  assert.equal(await page.textContent('#go'), 'Start 15 minutes');
});

test('a streak moves over with a code or a link, and bad codes are refused', async t => {
  const code = Buffer.from(JSON.stringify({ w1799990000000: entry('2027-01-12') })).toString('base64');
  const { page } = await open(t, { path: '#streak=' + encodeURIComponent(code) });
  assert.match(await page.textContent('#week'), /1 day streak/);
  assert.ok(!page.url().includes('streak='));
  await page.click('summary');
  await page.fill('#bcode', code); await page.click('#badd');
  assert.match(await page.textContent('#bmsg'), /already here/);
  await page.fill('#bcode', 'nonsense'); await page.click('#badd');
  assert.match(await page.textContent('#bmsg'), /didn't work/);
});

test('no screen scrolls sideways on a small phone', async t => {
  const { page } = await open(t);
  await page.setViewportSize({ width: 320, height: 640 });
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  assert.equal(await wide(), false, 'start screen');
  await page.click('#go');
  assert.equal(await wide(), false, 'workout screen');
  await wait(page, 7 * 60);
  assert.equal(await wide(), false, 'finish screen');
});

test('the app opens offline, and a new version arrives by the second opening', async t => {
  const { context, page } = await open(t, { clock: false });
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await page.click('#go');
  assert.ok(await page.isVisible('#run'));
  await context.setOffline(false);

  t.after(() => { for (const f in edits) delete edits[f]; });
  edits['index.html'] = readFileSync(dist + 'index.html', 'utf8').replace(/Version [^<]*/, 'Version next');
  edits['sw.js'] = readFileSync(dist + 'sw.js', 'utf8').replace(/workout-[0-9a-f]{10}/, 'workout-next');
  await page.reload();                               // first opening fetches it in the background
  const kept = () => page.evaluate(async () => (await caches.keys()).join());
  for (let k = 0; k < 100 && await kept() !== 'workout-next'; k++) await new Promise(r => setTimeout(r, 100));
  assert.equal(await kept(), 'workout-next');
  await page.reload();
  assert.equal(await page.textContent('#version'), 'Version next');
});

test('the install details point to files that exist', () => {
  const m = JSON.parse(readFileSync(dist + 'manifest.webmanifest', 'utf8'));
  assert.equal(m.id, './');                          // changing it makes phones treat this as a different app
  assert.equal(m.short_name, 'DCL');
  for (const { src } of [...m.icons, ...m.screenshots]) assert.ok(existsSync(dist + src), src);
});
});

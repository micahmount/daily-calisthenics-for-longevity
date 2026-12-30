// What the app does: whole workouts, the streak, backup codes and offline use.
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { dist, entry, expect, test, wait } from './fixtures.mjs';

test('every move in every workout has a figure to draw', () => {
  const { MOVES, ROUTINES, POSES } = vm.runInNewContext(readFileSync(dist + 'moves.js', 'utf8') + ';({ MOVES, ROUTINES, POSES })');
  for (const [id, m] of Object.entries(MOVES)) for (const v of [m, m.easy].filter(Boolean)) {
    expect(v.name && v.cue, `${id} needs a name and a cue`).toBeTruthy();
    expect(POSES[v.pose], `${id} uses the missing pose ${v.pose}`).toBeTruthy();
  }
  for (const [len, { steps }] of Object.entries(ROUTINES)) {
    for (const s of steps) expect(s.sec > 0 && (s.kind === 'rest' || !!MOVES[s.move]), `bad step in the ${len} minute workout`).toBe(true);
    const minutes = steps.reduce((a, s) => a + s.sec, 0) / 60;
    expect(Math.abs(minutes - len), `the ${len} minute workout takes ${minutes.toFixed(1)} minutes`).toBeLessThanOrEqual(1.5);
  }
});

test('the install details point to files that exist', () => {
  const m = JSON.parse(readFileSync(dist + 'manifest.webmanifest', 'utf8'));
  expect(m.id).toBe('./');                           // changing it makes phones treat this as a different app
  expect(m.short_name).toBe('Workout');
  for (const { src } of [...m.icons, ...m.screenshots]) expect(existsSync(dist + src), src).toBe(true);
});

for (const len of [5, 10, 15]) test(`the ${len} minute workout runs to the end and is saved`, async ({ page, open }) => {
  await open();
  await page.tap('#len' + len);
  await page.tap('#go');
  await wait(page, (len + 2) * 60);
  await expect(page.locator('#dtitle')).toHaveText('Workout done');
  await page.tap('[data-f=right]');
  await page.reload();
  await expect(page.locator('#week')).toContainText('1 day streak');
  const [saved] = Object.values(await page.evaluate(() => JSON.parse(localStorage.getItem('workout-log')).all));
  expect(saved).toMatchObject({ len, done: saved.of, feel: 'right' });
});

test('pause holds the clock, and a mostly skipped workout does not count', async ({ page, open }) => {
  await open();
  await page.tap('#go'); await page.tap('#pause');
  const at = await page.textContent('#clock');
  await wait(page, 30);
  await expect(page.locator('#clock')).toHaveText(at);
  await page.tap('#pause');
  while (await page.isVisible('#skip')) await page.tap('#skip');
  await expect(page.locator('#dtitle')).toHaveText('Workout ended');
  expect(await page.evaluate(() => Log.list().length)).toBe(0);
});

test('workouts saved by an earlier version still count', async ({ page, open }) => {
  await open({ saved: { all: { w1799900000000: entry('2027-01-11'), w1799990000000: entry('2027-01-12', 10) }, synced: { w1799900000000: 1 } } });
  await expect(page.locator('#week')).toContainText('2 day streak');
  await expect(page.locator('#go')).toHaveText('Start 15 minutes');
});

test('a streak moves over with a code or a link, and bad codes are refused', async ({ page, open }) => {
  const code = Buffer.from(JSON.stringify({ w1799990000000: entry('2027-01-12') })).toString('base64');
  await open({ path: '#streak=' + encodeURIComponent(code) });
  await expect(page.locator('#week')).toContainText('1 day streak');
  expect(page.url()).not.toContain('streak=');
  await page.tap('summary');
  await page.fill('#bcode', code); await page.tap('#badd');
  await expect(page.locator('#bmsg')).toContainText('already here');
  await page.fill('#bcode', 'nonsense'); await page.tap('#badd');
  await expect(page.locator('#bmsg')).toContainText("didn't work");
});

test('the app opens offline, and a new version arrives by the second opening', async ({ page, context, open, server, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright can only control service workers in Chromium');
  await open({ clock: false });
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await page.tap('#go');
  await expect(page.locator('#run')).toBeVisible();
  await context.setOffline(false);

  const { edits } = server;
  try {
    edits['index.html'] = readFileSync(dist + 'index.html', 'utf8').replace(/Version [^<]*/, 'Version next');
    edits['sw.js'] = readFileSync(dist + 'sw.js', 'utf8').replace(/workout-[0-9a-f]{10}/, 'workout-next');
    await page.reload();                             // first opening fetches it in the background
    await expect.poll(() => page.evaluate(async () => (await caches.keys()).join())).toBe('workout-next');
    await page.reload();
    await expect(page.locator('#version')).toHaveText('Version next');
  } finally { for (const f in edits) delete edits[f]; }
});

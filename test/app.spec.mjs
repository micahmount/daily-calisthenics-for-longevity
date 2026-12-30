// What the app does: whole workouts, the streak, backup codes and offline use.
import { existsSync, readFileSync } from 'node:fs';
import { dist, entry, expect, library, test, wait } from './fixtures.mjs';

test('the libraries are complete', () => {
  const { EXERCISES, FOCUS, WORKOUTS, POSES, stepsOf, minutesOf } = library;
  for (const [id, e] of Object.entries(EXERCISES)) {
    expect(FOCUS, `${id} has an unknown focus`).toContain(e.focus);
    expect(e.muscles.length, `${id} needs muscles`).toBeGreaterThan(0);
    for (const v of [e, e.easy].filter(Boolean)) {
      expect(v.name && v.cue && v.how.length > 1, `${id} needs a name, a cue and steps`).toBeTruthy();
      expect(POSES[v.pose], `${id} uses the missing pose ${v.pose}`).toBeTruthy();
    }
  }
  expect(new Set(WORKOUTS.map(w => w.id)).size, 'workout ids must differ').toBe(WORKOUTS.length);
  for (const w of WORKOUTS) {
    for (const b of w.blocks) for (const e of b.exercises) expect(EXERCISES[e], `${w.id} uses the missing exercise ${e}`).toBeTruthy();
    for (const s of stepsOf(w)) expect(s.sec, `bad step in ${w.id}`).toBeGreaterThan(0);
    expect(w.name && w.about && minutesOf(w)).toBeTruthy();
  }
  // People's saved workouts and settings use these ids.
  for (const id of ['core-5', 'legs-10', 'upper-15']) expect(WORKOUTS.map(w => w.id)).toContain(id);
  for (const id of ['highKnees', 'deadBug', 'plank', 'squat', 'lunge', 'calf', 'bridge', 'pushUp', 'snowAngel', 'pike', 'birdDog', 'sidePlank']) expect(EXERCISES[id]?.easy, id).toBeTruthy();
});

test('the install details point to files that exist', () => {
  const m = JSON.parse(readFileSync(dist + 'manifest.webmanifest', 'utf8'));
  expect(m.id).toBe('./');                           // changing it makes phones treat this as a different app
  expect(m.short_name).toBe('Workout');
  for (const { src } of [...m.icons, ...m.screenshots]) expect(existsSync(dist + src), src).toBe(true);
});

for (const w of library.WORKOUTS) test(`${w.name} runs to the end and is saved`, async ({ page, open }) => {
  const len = library.minutesOf(w);
  await open();
  await page.tap('[data-t=workouts]');
  await page.tap(`[data-id=${w.id}]`);
  await page.tap('#lgo');
  await wait(page, (len + 2) * 60);
  await expect(page.locator('#dtitle')).toHaveText('Workout done');
  await page.tap('[data-f=right]');
  await page.reload();
  await expect(page.locator('#week')).toContainText('1 day streak');
  const [saved] = Object.values(await page.evaluate(() => JSON.parse(localStorage.getItem('workout-log')).all));
  expect(saved).toMatchObject({ workout: w.id, len, done: saved.of, feel: 'right' });
});

test('the version picked in the exercise library is used in workouts, and Back retraces the way in', async ({ page, open }) => {
  await open();
  await page.tap('[data-t=exercises]');
  await page.tap('.chips [data-f=Core]');
  await expect(page.locator('#llist')).not.toContainText('Push-up');
  await page.tap('[data-id=plank]');
  await expect(page.locator('#ltop h1')).toHaveText('Knee plank');
  await page.tap('[data-std="1"]');
  await expect(page.locator('#ltop h1')).toHaveText('Forearm plank');
  await page.tap('#llist [data-id=core-5]');
  await expect(page.locator('#llist')).toContainText('Forearm plank');
  await page.goBack();                               // the phone's own back button
  await expect(page.locator('#ltop h1')).toHaveText('Forearm plank');
  await page.tap('#up');
  await expect(page.locator('#ltop h1')).toHaveText('Exercises');
  await page.goBack();
  await expect(page.locator('#home')).toBeVisible();
  await expect(page.locator('#moves')).toContainText('Forearm plank');
});

test('the back button pauses a workout started from the library, then leaves it', async ({ page, open }) => {
  await open();
  await page.tap('[data-t=workouts]'); await page.tap('[data-id=legs-10]'); await page.tap('#lgo');
  await expect(page.locator('#tabs')).toBeHidden();
  await page.goBack();
  await expect(page.locator('#phase')).toHaveText('Paused');
  await page.goBack();
  await expect(page.locator('#home')).toBeVisible();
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
  const custom = Buffer.from(JSON.stringify({ w1799800000000: { ...entry('2027-01-10', 22), workout: 'my-own' } })).toString('base64');
  await page.fill('#bcode', custom); await page.tap('#badd');
  await expect(page.locator('#bmsg')).toContainText('Added 1 workout');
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

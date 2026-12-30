// What the app does: whole workouts, the streak, backup codes and offline use.
import { existsSync, readFileSync } from 'node:fs';
import { dist, entry, expect, library, newList, test, wait } from './fixtures.mjs';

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
  expect(m).not.toHaveProperty('theme_color');       // Chrome on Android paints the strip under the app with it, also in dark mode
  for (const { src } of [...m.icons, ...m.screenshots]) expect(existsSync(dist + src), src).toBe(true);
});

test('Cloudflare is told not to add its visitor-counting script, and phones are not asked to fetch that instruction', () => {
  expect(readFileSync(dist + '_headers', 'utf8')).toMatch(/^\/\*\n  Cache-Control: .*no-transform$/m);
  expect(readFileSync(dist + 'sw.js', 'utf8')).not.toContain('_headers');      // it isn't served, and one missing file stops the offline copy
});

for (const w of library.WORKOUTS) test(`${w.name} runs to the end and is saved`, async ({ page, open }) => {
  const len = library.minutesOf(w);
  await open();
  await page.tap('[data-t=workouts]');
  await page.tap(`[data-id=${w.id}]`);
  await page.tap('#lgo');
  await wait(page, (len + 2) * 60);
  await expect(page.locator('#dtitle')).toHaveText('Day 1');
  await expect(page.locator('#dstick')).toBeVisible();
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

test('people can build, run, change and delete their own workout', async ({ page, open }) => {
  await open();
  const name = 'Séance <b>1</b> 💪';
  await page.tap('[data-t=workouts]'); await page.tap('[data-act=new]');
  await expect(page.locator('#save')).toBeDisabled();
  await page.fill('#wname', name);
  await page.tap('#add-work');
  await page.tap('#b-put-work-squat'); await page.tap('#b-put-work-plank'); await page.tap('#b-put-work-plank');
  await expect(page.locator('.pickable output')).toHaveText(['2', '1']);   // core comes before legs
  await page.tap('#up');
  await page.tap('#b-out-work-2');
  await page.tap('#b-down-work-0');                  // plank, squat
  await page.tap('#b-more-work-rounds'); await page.tap('#b-less-work-work'); await page.tap('#b-less-work-rest');
  await expect(page.locator('.save .num')).toHaveText('2:00');   // 2 exercises, 25 + 5 seconds, 2 rounds
  await page.reload();                               // the unsaved workout is still there
  await page.tap('[data-t=workouts]'); await page.tap('[data-go=edit]');
  await expect(page.locator('#wname')).toHaveValue(name);
  await page.tap('#save');
  await expect(page.locator('#ltop h1')).toHaveText(name);
  await expect(page.locator('#llist .item b')).toHaveText(['Knee plank', 'Half squat']);
  const id = await page.getAttribute('#lgo', 'data-id');

  await page.tap('#lgo'); await wait(page, 150);
  await expect(page.locator('#dsum')).toContainText('4 of 4 moves');
  await page.tap('#again');
  await expect(page.locator('#go')).toHaveText('Start 5 minutes');   // the daily turn is not used up
  await page.reload();
  await expect(page.locator('#week')).toContainText('1 day streak');
  expect(await page.evaluate(() => Log.list()[0])).toMatchObject({ workout: id, len: 2 });

  await page.tap('[data-t=workouts]'); await page.tap(`[data-id=${id}]`); await page.tap('[data-act=edit]');
  await page.fill('#wname', 'Second try'); await page.tap('#save');
  await expect(page.locator('#ltop h1')).toHaveText('Second try');
  await page.tap('#up');
  await expect(page.locator('#llist .item b').first()).toHaveText('Second try');
  await page.tap(`[data-id=${id}]`);
  await page.tap('[data-act=delete]'); await page.tap('[data-act=delete]');
  await expect(page.locator('#llist')).not.toContainText('Second try');
  await page.reload();
  await expect(page.locator('#week')).toContainText('1 day streak');
});

test('an exercise picked by mistake can be taken out again on the same screen', async ({ page, open }) => {
  await open();
  await page.tap('[data-t=workouts]'); await page.tap('[data-act=new]'); await page.tap('#add-work');
  const picked = () => page.evaluate(() => JSON.parse(localStorage.getItem('workout-timer')).draft.blocks.find(b => b.kind === 'work').exercises);
  await page.tap('#b-put-work-plank'); await page.tap('#b-put-work-squat'); await page.tap('#b-again-work-plank');
  expect(await picked()).toEqual(['plank', 'squat', 'plank']);
  await page.tap('#b-drop-work-plank');              // the last one added goes first
  expect(await picked()).toEqual(['plank', 'squat']);
  await page.tap('#b-drop-work-plank');
  expect(await picked()).toEqual(['squat']);
  await expect(page.locator('#b-drop-work-plank')).toHaveCount(0);
  await expect(page.locator('#b-put-work-plank')).toBeFocused();
  for (let n = 1; n < 20; n++) await page.tap('#b-again-work-squat');
  await expect(page.locator('#b-again-work-squat')).toBeDisabled();
  await page.tap('#b-drop-work-squat');
  await expect(page.locator('#b-again-work-squat')).toBeEnabled();
});

test('copying a daily workout keeps its exercises and times', async ({ page, open }) => {
  await open();
  for (const w of library.WORKOUTS) {
    await page.tap('[data-t=workouts]'); await page.tap(`[data-id=${w.id}]`); await page.tap('[data-act=copy]'); await page.tap('#save');
    const same = await page.evaluate(id => JSON.stringify(stepsOf(Mine.all.at(-1))) === JSON.stringify(stepsOf(workoutById(id))), w.id);
    expect(same, w.name).toBe(true);
    await page.clock.fastForward(1000);              // ids come from the time
  }
});

test('an unsaved workout is never lost without a second tap', async ({ page, open }) => {
  await open();
  await page.tap('[data-t=workouts]'); await page.tap('[data-act=new]'); await page.fill('#wname', 'Half done'); await page.tap('#up');
  await expect(page.locator('[data-act=new]')).toHaveCount(0);
  await page.tap('[data-id=core-5]'); await page.tap('[data-act=copy]');
  await expect(page.locator('[data-act=copy]')).toContainText('Tap again');
  await page.tap('#up'); await page.tap('[data-go=edit]');
  await expect(page.locator('#wname')).toHaveValue('Half done');
  await page.tap('#up'); await page.tap('[data-act=discard]'); await page.tap('[data-act=discard]');
  await expect(page.locator('[data-act=new]')).toBeVisible();
});

test('own workouts move over in the backup code, and damaged ones are left out', async ({ page, open }) => {
  await open();
  await page.evaluate(() => { Mine.save({ id: 'my-1', name: 'Séance 💪', blocks: [{ kind: 'work', rounds: 2, work: 40, rest: 0, exercises: ['squat'] }] }); });
  await page.tap('#profile'); await page.tap('summary'); await page.tap('#bcopy');
  await expect(page.locator('#bcode')).not.toHaveValue('');
  const code = await page.inputValue('#bcode');
  await page.evaluate(() => localStorage.clear()); await page.reload();
  await page.tap('#profile'); await page.tap('summary'); await page.fill('#bcode', code); await page.tap('#badd');
  await expect(page.locator('#bmsg')).toHaveText('Added 1 you built.');
  await page.reload();
  expect(await page.evaluate(() => Mine.all.map(w => w.name))).toEqual(['Séance 💪']);
  const bad = { mine: [null, { id: 'my-2' }, { id: 'core-5', name: 'x', blocks: [{ kind: 'work', exercises: ['squat'] }] }, { id: 'my-3', blocks: [{ kind: 'work', work: 1e9, exercises: ['constructor', 'plank'] }] }] };
  await page.tap('#profile'); await page.tap('summary'); await page.fill('#bcode', Buffer.from(JSON.stringify(bad)).toString('base64')); await page.tap('#badd');
  await expect(page.locator('#bmsg')).toHaveText('Added 1 you built.');
  expect(await page.evaluate(() => Mine.all.at(-1))).toEqual({ id: 'my-3', name: 'My workout', blocks: [{ kind: 'work', rounds: 1, work: 180, rest: 0, exercises: ['plank'] }] });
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
  await expect(page.locator('#dstick')).toBeHidden();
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
  await page.tap('#profile'); await page.tap('summary');
  await page.fill('#bcode', code); await page.tap('#badd');
  await expect(page.locator('#bmsg')).toContainText('already here');
  const custom = Buffer.from(JSON.stringify({ w1799800000000: { ...entry('2027-01-10', 22), workout: 'my-own' } })).toString('base64');
  await page.fill('#bcode', custom); await page.tap('#badd');
  await expect(page.locator('#bmsg')).toContainText('Added 1 workout');
  await page.fill('#bcode', 'nonsense'); await page.tap('#badd');
  await expect(page.locator('#bmsg')).toContainText("didn't work");
});

test('the old address hands saved workouts to the new one, and only the old one says the app has moved', async ({ page, context }, info) => {
  const OLD = 'https://micahmount.github.io/daily-calisthenics-for-longevity/', NEW = 'https://dailycalisthenics.app/', sent = [];
  for (const base of [OLD, NEW]) await context.route(base + '**', r => { sent.push(r.request().url()); return r.fulfill({ path: dist + (new URL(r.request().url()).href.slice(base.length) || 'index.html') }); });
  await page.goto(OLD);
  await page.evaluate(e => { Log.save('w1799990000000', e); Mine.save({ id: 'my-1', name: 'Séance 💪', blocks: [{ kind: 'work', rounds: 1, work: 40, rest: 0, exercises: ['squat'] }] }); }, entry('2027-01-12'));
  await expect(page.locator('#moved')).toBeVisible();
  await page.tap('#profile');
  await expect(page.locator('#backup')).toBeVisible();       // people with an iPhone need the code
  await expect(page.locator('[data-go=pro]')).toHaveCount(0);   // nothing about Pro on GitHub Pages
  await page.tap('#up');
  await info.attach('old address', { body: await page.screenshot(), contentType: 'image/png' });
  const [next] = await Promise.all([context.waitForEvent('page'), page.tap('#movego')]);
  await expect(next.locator('#hello')).toHaveText('Added 1 workout to your streak and 1 you built.');
  await expect(next.locator('#moved')).toBeHidden();
  expect(next.url()).toBe(NEW);
  await next.reload();
  expect(await next.evaluate(() => [Log.list().length, Mine.all[0].name])).toEqual([1, 'Séance 💪']);
  expect(await page.evaluate(() => Log.list().length)).toBe(1);      // nothing is taken away from the old address
  expect(sent.join()).not.toContain('streak');
});

test('a profile is saved on the phone, moves over in the backup code, and can be cleared', async ({ page, open }) => {
  await open();
  const sent = []; page.on('request', r => { if (r.method() !== 'GET') sent.push(r.url()); });
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('workout-profile')));
  await page.tap('#profile'); await page.tap('#me-units-us');
  await page.fill('#who', 'Zoë "Z" <b>'); await page.fill('#born', '1985'); await page.fill('#ft', '5'); await page.fill('#inch', '11'); await page.fill('#kg', '165');
  await page.tap('#me-goal-strong'); await page.tap('#me-level-back'); await page.tap('#me-gear-bands'); await page.tap('#me-gear-bar'); await page.tap('#me-gear-bands');
  await page.fill('#avoid', 'Left knee');
  const all = { name: 'Zoë "Z" <b>', born: 1985, cm: 180.3, kg: 74.8, goal: 'strong', level: 'back', gear: ['bar'], avoid: 'Left knee', units: 'us' };
  expect(await saved()).toEqual(all);
  await page.reload(); await page.tap('#profile');
  for (const [id, v] of Object.entries({ who: all.name, born: '1985', ft: '5', inch: '11', kg: '165', avoid: 'Left knee' })) await expect(page.locator('#' + id)).toHaveValue(v);
  await page.tap('#me-units-metric');
  await expect(page.locator('#cm')).toHaveValue('180'); await expect(page.locator('#kg')).toHaveValue('74.8');
  await page.tap('#me-goal-strong');                 // a second tap takes the choice back
  expect((await saved()).goal).toBeUndefined();
  await page.fill('#born', '85'); await page.locator('#born').blur();
  await expect(page.locator('#bad-born')).toContainText('such as 1985');
  expect((await saved()).born).toBeUndefined();
  await page.fill('#born', '1985');
  await expect(page.locator('#bad-born')).toBeEmpty();

  await page.tap('summary'); await page.tap('#bcopy');
  await expect(page.locator('#bcode')).not.toHaveValue('');
  const code = await page.inputValue('#bcode');
  await page.evaluate(() => localStorage.clear()); await page.reload();
  await page.tap('#profile'); await page.fill('#who', 'Already here');
  await page.tap('summary'); await page.fill('#bcode', code); await page.tap('#badd');
  await expect(page.locator('#bmsg')).toHaveText('Added your profile.');
  await expect(page.locator('#born')).toHaveValue('1985');   // the screen shows it right away
  expect(await saved()).toMatchObject({ name: 'Already here', born: 1985, gear: ['bar'], avoid: 'Left knee' });
  await page.tap('#badd');
  await expect(page.locator('#bmsg')).toContainText('already here');

  await page.tap('[data-me=clear]');
  expect(await saved()).not.toBeNull();
  await page.tap('[data-me=clear]');
  expect(await saved()).toBeNull();
  await expect(page.locator('#who')).toHaveValue('');
  expect(await page.evaluate(() => { const ids = [...document.querySelectorAll('[id]')].map(e => e.id); return ids.filter((x, k) => ids.indexOf(x) !== k); }), 'ids used twice').toEqual([]);
  expect(sent).toEqual([]);
});

test('a damaged profile keeps only what makes sense', async ({ page, open }) => {
  await open();
  const clean = x => page.evaluate(x => Profile.clean(x), x);
  for (const bad of [null, 5, 'x', [], { name: 5, born: 3000, cm: '180', kg: -1, goal: 'constructor', level: {}, gear: 'bar', units: 'x' }]) expect(await clean(bad)).toEqual({});
  expect(await clean({ name: ' a ', gear: ['bar', 'nope'], more: 1 })).toEqual({ name: 'a', gear: ['bar'] });
});

test('people can join the interest list for Pro and leave it again', async ({ page, open, server }) => {
  await open();
  const sent = []; page.on('request', r => { if (r.method() !== 'GET') sent.push(r.postDataJSON()); });
  await page.tap('#profile'); await page.tap('[data-go=pro]');
  await expect(page.locator('.pro li')).toHaveCount(await page.evaluate(() => PRO.features.length));
  await page.tap('[data-go=interest]');
  await page.tap('[data-pro=join]');
  await expect(page.locator('#promsg')).toHaveText('Pick Yes, Maybe or No first.');
  await page.tap('[data-pro=maybe]'); await page.tap('[data-pro=yes]');
  await page.fill('#email', 'nonsense'); await page.tap('[data-pro=join]');
  await expect(page.locator('#promsg')).toHaveText('Type your email address.');
  expect(sent).toEqual([]);
  await page.fill('#email', 'Someone@Example.com'); await page.tap('[data-pro=join]');
  await expect(page.locator('#llist')).toContainText('You are on the list');
  expect(server.list.people()).toMatchObject([{ email: 'someone@example.com', answer: 'yes', price: await page.evaluate(() => PRO.year) }]);
  expect(Object.keys(sent[0]).sort()).toEqual(['answer', 'email', 'key', 'price']);   // nothing about workouts
  await page.reload(); await page.tap('#profile'); await page.tap('[data-go=pro]');
  await expect(page.locator('#llist')).toContainText('Someone@Example.com');
  await page.tap('[data-pro=leave]');
  await expect(page.locator('[data-go=interest]')).toBeVisible();
  expect(server.list.people()).toEqual([]);
  await page.goBack();                               // the phone's own back button
  await expect(page.locator('#ltop h1')).toHaveText('Profile');
  await page.goBack();
  await expect(page.locator('#home')).toBeVisible();
});

test('leaving the list after joining again on another phone explains what to do', async ({ page, open }) => {
  await open();
  await page.evaluate(() => { Interest.keep({ email: 'a@example.com', key: 'old' }); fetch = async () => new Response('{}', { status: 404 }); });
  await page.tap('#profile'); await page.tap('[data-go=pro]'); await page.tap('[data-pro=leave]');
  await expect(page.locator('#promsg')).toContainText('another phone');
  await page.tap('#up'); await page.tap('[data-go=pro]');
  await expect(page.locator('[data-go=interest]')).toBeVisible();
});

test('joining with no connection says so and keeps what was typed', async ({ page, open }) => {
  await open();
  // Not page.route: in WebKit it misses requests once the service worker is running, and the sign-up would go through.
  await page.evaluate(() => { fetch = async () => { throw new TypeError('offline'); }; });
  await page.tap('#profile'); await page.tap('[data-go=pro]'); await page.tap('[data-go=interest]'); await page.tap('[data-pro=no]');
  await page.fill('#email', 'someone@example.com'); await page.tap('[data-pro=join]');
  await expect(page.locator('#promsg')).toContainText('No connection');
  await expect(page.locator('#email')).toHaveValue('someone@example.com');
  await page.tap('#up'); await page.tap('#up'); await page.tap('#up');
  await expect(page.locator('#home')).toBeVisible();
});

test('the interest list refuses bad sign-ups, other websites and strangers', async () => {
  const list = newList(), key = 'a'.repeat(32), good = { email: 'a@example.com', answer: 'yes', price: '$29.99 a year', key };
  const call = async (method, body, origin = 'https://dailycalisthenics.app') => (await list.call(new Request('https://dailycalisthenics.app/api/interest', { method, headers: { origin }, body: typeof body === 'string' ? body : JSON.stringify(body) }))).status;
  for (const bad of ['', 'null', '[]', '{', { ...good, email: 'a@b' }, { ...good, email: 5 }, { ...good, email: 'a b@example.com' }, { ...good, answer: 'x' }, { ...good, price: '<b>' }, { ...good, key: '' }, { ...good, more: 'x'.repeat(1000) }]) expect(await call('POST', bad), JSON.stringify(bad)).toBe(400);
  expect(await call('POST', good, 'https://example.com')).toBe(403);
  expect(list.people()).toEqual([]);
  expect(await call('POST', good)).toBe(200);
  expect(await call('POST', { ...good, email: 'A@example.com ', answer: 'no' })).toBe(200);
  expect(list.people()).toMatchObject([{ email: 'a@example.com', answer: 'no' }]);
  expect(await call('DELETE', { ...good, key: 'b'.repeat(32) })).toBe(404);
  expect(list.people()).toHaveLength(1);
  expect(await call('DELETE', good)).toBe(200);
  expect(list.people()).toEqual([]);
});

test('the interest list gives its counts, and nothing else, only to the owner', async () => {
  const list = newList(), at = 'https://dailycalisthenics.app/api/interest';
  const get = (key, method = 'GET') => list.call(new Request(at + '/counts', { method, headers: key ? { authorization: `Bearer ${key}` } : {} }));
  for (const bad of [undefined, 'wrong', 'x'.repeat(64)]) expect((await get(bad)).status).toBe(403);
  expect((await get('counts key', 'POST')).status).toBe(405);
  expect(await (await get('counts key')).json()).toEqual({ total: 0, yes: 0, maybe: 0, no: 0, week: 0 });
  for (const [i, answer] of ['yes', 'yes', 'maybe', 'no'].entries()) await list.call(new Request(at, { method: 'POST', headers: { origin: 'https://dailycalisthenics.app' },
    body: JSON.stringify({ email: `a${i}@example.com`, answer, price: '$29.99 a year', key: 'a'.repeat(32) }) }));
  expect(await (await get('counts key')).json()).toEqual({ total: 4, yes: 2, maybe: 1, no: 1, week: 4 });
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
    edits['index.html'] = readFileSync(dist + 'index.html', 'utf8').replace(/(id="version">)[^<]*/, '$1v next');
    edits['sw.js'] = readFileSync(dist + 'sw.js', 'utf8').replace(/workout-[0-9a-f]{10}/, 'workout-next');
    await page.reload();                             // first opening fetches it in the background
    await expect.poll(() => page.evaluate(async () => (await caches.keys()).join())).toBe('workout-next');
    await page.reload();
    await expect(page.locator('#version')).toHaveText('v next');
  } finally { for (const f in edits) delete edits[f]; }
});

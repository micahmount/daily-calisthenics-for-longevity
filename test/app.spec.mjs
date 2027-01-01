// What the app does: whole workouts, the streak, backup codes and offline use.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dist, entry, expect, library, openHome, quiet, test, wait } from './fixtures.mjs';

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
  // The start screen and the landing page promise 5, 10 and 15 minutes, so a move added to a daily workout needs time taken from elsewhere.
  expect(WORKOUTS.filter(w => w.daily).map(w => stepsOf(w).reduce((sum, s) => sum + s.sec, 0))).toEqual([300, 600, 900]);
  // People's saved workouts and settings use these ids.
  for (const id of ['core-5', 'legs-10', 'upper-15', 'yoga-10']) expect(WORKOUTS.map(w => w.id)).toContain(id);
  for (const id of ['highKnees', 'deadBug', 'plank', 'squat', 'lunge', 'calf', 'bridge', 'pushUp', 'snowAngel', 'pike', 'birdDog', 'sidePlank']) expect(EXERCISES[id]?.easy, id).toBeTruthy();
});

test('the figures of the stretches stay in the picture', async ({ page, open }) => {
  await open();
  const cut = await page.evaluate(() => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), cut = [];
    svg.setAttribute('class', 'fig'); svg.setAttribute('viewBox', '0 0 200 130'); document.body.append(svg);
    for (const e of Object.values(EXERCISES).filter(e => e.focus === 'Warm-up and stretch' && !POSES[e.pose][0].circle)) for (const t of [0, .5, 1]) {
      draw(svg, e.pose, t); const b = svg.getBBox();
      if (b.x < 0 || b.y < 0 || b.x + b.width > 200 || b.y + b.height > 130) cut.push(`${e.pose} at ${t}`);
    }
    svg.remove(); return cut;
  });
  expect(cut).toEqual([]);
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
  await page.tap('#more'); await page.tap('#profile'); await page.tap('summary'); await page.tap('#bcopy');
  await expect(page.locator('#bcode')).not.toHaveValue('');
  const code = await page.inputValue('#bcode');
  await page.evaluate(() => localStorage.clear()); await page.reload();
  await page.tap('#more'); await page.tap('#profile'); await page.tap('summary'); await page.fill('#bcode', code); await page.tap('#badd');
  await expect(page.locator('#bmsg')).toHaveText('Added 1 you built.');
  await page.reload();
  expect(await page.evaluate(() => Mine.all.map(w => w.name))).toEqual(['Séance 💪']);
  const bad = { mine: [null, { id: 'my-2' }, { id: 'core-5', name: 'x', blocks: [{ kind: 'work', exercises: ['squat'] }] }, { id: 'my-3', blocks: [{ kind: 'work', work: 1e9, exercises: ['constructor', 'plank'] }] }] };
  await page.tap('#more'); await page.tap('#profile'); await page.tap('summary'); await page.fill('#bcode', Buffer.from(JSON.stringify(bad)).toString('base64')); await page.tap('#badd');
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
  await page.tap('#more'); await page.tap('#profile'); await page.tap('summary');
  await page.fill('#bcode', code); await page.tap('#badd');
  await expect(page.locator('#bmsg')).toContainText('already here');
  const custom = Buffer.from(JSON.stringify({ w1799800000000: { ...entry('2027-01-10', 22), workout: 'my-own' } })).toString('base64');
  await page.fill('#bcode', custom); await page.tap('#badd');
  await expect(page.locator('#bmsg')).toContainText('Added 1 workout');
  await page.fill('#bcode', 'nonsense'); await page.tap('#badd');
  await expect(page.locator('#bmsg')).toContainText("didn't work");
});

test('the old address hands saved workouts to the new one, and only the old one says the app has moved', async ({ page, context }, info) => {
  const OLD = 'https://micahmount.github.io/daily-calisthenics-for-longevity/', NEW = 'https://dailycalisthenics.app/app/', sent = [];
  for (const base of [OLD, NEW]) await context.route(base + '**', r => { sent.push(r.request().url()); return r.fulfill({ path: dist + (new URL(r.request().url()).href.slice(base.length) || 'index.html') }); });
  await context.addInitScript(quiet);
  await page.goto(OLD);
  await page.evaluate(e => { Log.save('w1799990000000', e); Mine.save({ id: 'my-1', name: 'Séance 💪', blocks: [{ kind: 'work', rounds: 1, work: 40, rest: 0, exercises: ['squat'] }] }); }, entry('2027-01-12'));
  await expect(page.locator('#moved')).toBeVisible();
  await page.tap('#more'); await page.tap('#profile');
  await expect(page.locator('#backup')).toBeVisible();       // people with an iPhone need the code
  await expect(page.getByText('Upgrade to Pro')).toHaveCount(0);   // nothing about Pro on GitHub Pages, or on other people's copies
  await page.tap('#up');
  await info.attach('old address', { body: await page.screenshot(), contentType: 'image/png' });
  const [next] = await Promise.all([context.waitForEvent('page'), page.tap('#movego')]);
  await expect(next.locator('#hello')).toHaveText('Added 1 workout to your streak and 1 you built.');
  await expect(next.locator('#moved')).toBeHidden();
  expect(next.url()).toBe(NEW);
  await next.reload();
  await next.tap('#more'); await next.tap('#profile');
  await expect(next.getByRole('link', { name: 'Upgrade to Pro' })).toHaveAttribute('href', 'https://dailycalisthenics.app/#pro');
  expect(await next.evaluate(() => [Log.list().length, Mine.all[0].name])).toEqual([1, 'Séance 💪']);
  expect(await page.evaluate(() => Log.list().length)).toBe(1);      // nothing is taken away from the old address
  expect(sent.join()).not.toContain('streak');
});

test('feedback is sent without anything about the person unless they add an email, and a failed try keeps the text', async ({ page, context }) => {
  await openHome(page, context);
  // Stands in for the server. WebKit's page.route misses requests once the offline copy is running.
  await page.evaluate(() => { window.sent = []; window.answer = 200; fetch = async (url, o) => { if (answer === 'wait') await new Promise(r => { window.release = r; }); if (answer === 'offline') throw new TypeError(answer); sent.push([url, o.method, JSON.parse(o.body)]); return new Response('{}', { status: +answer || 200 }); }; Profile.save({ name: 'Zoë' }); });
  const sent = () => page.evaluate(() => window.sent), answer = a => page.evaluate(a => { window.answer = a; }, a), says = page.locator('#fbmsg');
  await page.tap('#more'); await page.tap('#feedback');
  await page.fill('#fbtext', '  '); await page.tap('#fbsend');
  await expect(says).toHaveText('Write something first.'); expect(await sent()).toEqual([]);
  await page.fill('#fbtext', ' More <b>stretches</b> & "yoga"\n💪 ');
  await answer('offline'); await page.tap('#fbsend'); await expect(says).toContainText('No connection');
  await answer(429); await page.tap('#fbsend'); await expect(says).toContainText('Wait a minute');
  await answer(500); await page.tap('#fbsend'); await expect(says).toContainText("didn't work");
  await page.tap('#up'); await page.tap('#more'); await page.tap('#feedback');       // still there after a look elsewhere
  await expect(page.locator('#fbtext')).toHaveValue(' More <b>stretches</b> & "yoga"\n💪 ');
  await page.evaluate(() => { window.sent = []; });
  await page.fill('#fbemail', 'nonsense'); await page.tap('#fbsend');
  await expect(says).toContainText('Check your email'); await expect(page.locator('#fbemail')).toBeFocused(); expect(await sent()).toEqual([]);
  await page.fill('#fbemail', '');
  await answer('wait'); await page.tap('#fbsend'); await expect(says).toHaveText('One moment.');
  await page.tap('#up'); await page.tap('#more'); await page.tap('#feedback');       // coming back can't send it twice
  await expect(page.locator('#fbsend')).toBeDisabled();
  await page.evaluate(() => release());
  await expect(page.locator('#llist')).toContainText('Your feedback was sent.');
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  expect(await sent()).toEqual([['/api/feedback', 'POST', { text: 'More <b>stretches</b> & "yoga"\n💪', version: 'v' + version }]]);
  await page.getByRole('button', { name: 'Write more' }).tap(); await expect(page.locator('#fbtext')).toHaveValue(''); await expect(page.locator('#up')).toHaveText('Back to today');
  // An email address goes along only when someone types one, and is not kept for the next message.
  await page.evaluate(() => { window.answer = 200; window.sent = []; });
  await page.fill('#fbtext', 'Please write back'); await page.fill('#fbemail', 'zoe@example.com'); await page.tap('#fbsend');
  await expect(page.locator('#fbdone')).toBeFocused();
  expect((await sent())[0][2]).toEqual({ text: 'Please write back', email: 'zoe@example.com', version: 'v' + version });
  await page.tap('#fbmore'); await expect(page.locator('#fbemail')).toHaveValue('');
});

test('the staging copy says what it is and keeps to its own address', async ({ page, context }) => {
  const trial = fileURLToPath(new URL('../cloudflare-staging/', import.meta.url)), home = 'https://staging.dailycalisthenics.app/app/';
  await openHome(page, context, home, trial + 'app/');
  await expect(page.locator('#staging')).toBeVisible(); await expect(page).toHaveTitle(/^Staging/);
  await page.evaluate(() => { window.sent = []; fetch = async url => { sent.push(new URL(url, location.href).href); return new Response('{}'); }; });
  await page.tap('#more'); await page.tap('#feedback'); await page.fill('#fbtext', 'Trying it out'); await page.tap('#fbsend');
  await expect(page.locator('#llist')).toContainText('Your feedback was sent.');
  expect(await page.evaluate(() => sent)).toEqual(['https://staging.dailycalisthenics.app/api/feedback']);
  await page.tap('#up'); await page.tap('#more'); await page.tap('#profile');
  await expect(page.getByRole('link', { name: 'Upgrade to Pro' })).toHaveAttribute('href', 'https://staging.dailycalisthenics.app/#pro');
  expect(JSON.parse(readFileSync(trial + 'app/manifest.webmanifest', 'utf8')).short_name).toBe('Staging');
  expect(readFileSync(trial + '_headers', 'utf8')).toContain('\n  X-Robots-Tag: noindex');
  // The real app has none of it.
  for (const f of ['index.html', 'manifest.webmanifest', '_headers', 'pro.js', 'feedback.js']) expect(readFileSync(dist + f, 'utf8'), f).not.toMatch(/staging|noindex/i);
});

test("other people's copies of the app have no feedback button", async ({ page, open }) => {
  await open(); await page.tap('#more');
  await expect(page.locator('#about')).toBeVisible(); await expect(page.locator('#feedback')).toBeHidden();
});

test('a profile is saved on the phone, moves over in the backup code, and can be cleared', async ({ page, open }) => {
  await open();
  const sent = []; page.on('request', r => { if (r.method() !== 'GET') sent.push(r.url()); });
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('workout-profile')));
  await page.tap('#more'); await page.tap('#profile'); await page.tap('#me-units-us');
  await page.fill('#who', 'Zoë "Z" <b>'); await page.fill('#born', '1985'); await page.fill('#ft', '5'); await page.fill('#inch', '11'); await page.fill('#kg', '165');
  await page.tap('#me-goal-strong'); await page.tap('#me-level-back'); await page.tap('#me-gear-bands'); await page.tap('#me-gear-bar'); await page.tap('#me-gear-bands');
  await page.fill('#avoid', 'Left knee');
  const all = { name: 'Zoë "Z" <b>', born: 1985, cm: 180.3, kg: 74.8, goal: 'strong', level: 'back', gear: ['bar'], avoid: 'Left knee', units: 'us' };
  expect(await saved()).toEqual(all);
  await page.reload(); await page.tap('#more'); await page.tap('#profile');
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
  await page.tap('#more'); await page.tap('#profile'); await page.fill('#who', 'Already here');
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

test('the health notice comes before the first workout, once, and stays in About', async ({ page, open }) => {
  await open({ notice: true });
  await page.tap('#go');
  await expect(page.locator('#care')).toBeVisible(); await expect(page.locator('#run')).toBeHidden();
  await page.tap('#carelater');
  await expect(page.locator('#care')).toBeHidden(); await expect(page.locator('#home')).toBeVisible();
  await page.tap('[data-t=workouts]'); await page.tap('[data-id=legs-10]'); await page.tap('#lgo');      // a no is not remembered
  await expect(page.locator('#care')).toContainText('not medical advice');
  await page.tap('#careok');
  await expect(page.locator('#run')).toBeVisible();
  await page.reload(); await page.tap('#go');
  await expect(page.locator('#run')).toBeVisible(); await expect(page.locator('#care')).toBeHidden();
  await page.tap('#end'); await page.tap('#more'); await page.tap('#about');
  await expect(page.locator('#llist')).toContainText(await page.evaluate(() => document.querySelector('#caretext p').textContent));
  await expect(page.locator('#llist')).toContainText("can't tell whether an exercise is safe for you");
});

test('the link from the landing page opens the health notice, without the install panel over it', async ({ page, open }) => {
  await iphone(page, false);
  await open({ path: '#safety', asks: true });
  await expect(page.locator('#llist h2').first()).toHaveText('Health and safety');
  await expect(page.locator('#ask')).toBeHidden();
  expect(page.url()).not.toContain('#');
  await page.goBack();
  await expect(page.locator('#home')).toBeVisible();
});

test('the settings are saved, and names are only spoken with the sound on', async ({ page, open }) => {
  await open();
  await page.tap('#more'); await page.tap('#settings');
  await page.locator('#voice').uncheck(); await page.locator('#snd').uncheck();
  await expect(page.locator('#voice')).toBeDisabled();
  await page.reload(); await page.tap('#more'); await page.tap('#settings');
  await expect(page.locator('#snd')).not.toBeChecked(); await expect(page.locator('#voice')).not.toBeChecked(); await expect(page.locator('#fitted')).toBeChecked();
  await page.tap('#up'); await page.tap('#go');
  await expect(page.locator('#mute')).toHaveText('Unmute');
  await page.tap('#mute'); await page.tap('#end'); await page.tap('#more'); await page.tap('#settings');
  await expect(page.locator('#snd')).toBeChecked(); await expect(page.locator('#voice')).toBeEnabled();
});

test('no equipment is a choice of its own', async ({ page, open }) => {
  await open();
  const gear = () => page.evaluate(() => JSON.parse(localStorage.getItem('workout-profile')).gear);
  await page.tap('#more'); await page.tap('#profile'); await page.tap('#me-gear-bar'); await page.tap('#me-gear-bands');
  await page.tap('#me-gear-none');                   // takes the others off
  expect(await gear()).toEqual(['none']);
  await expect(page.locator('#me-gear-none')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#me-gear-bar')).toHaveAttribute('aria-pressed', 'false');
  await page.tap('#me-gear-weights');                // and the other way around
  expect(await gear()).toEqual(['weights']);
  await page.tap('#me-gear-none'); await page.tap('#me-gear-none');
  expect(await gear()).toBeUndefined();
});

test('the bottom of the profile says it is saved, only when it is, and leads back to today', async ({ page, open }) => {
  await open();
  const saved = page.locator('#mesaved');
  await page.tap('#more'); await page.tap('#settings'); await page.tap('[data-go=profile]'); await page.tap('#me-units-us');
  await expect(saved).toContainText('Nothing filled in yet');
  await page.fill('#who', 'Zoë');
  await expect(saved).toHaveText('Your profile has been saved.');
  await page.fill('#born', '85'); await page.fill('#inch', '15');
  await expect(saved).toContainText('Not saved yet: your birth year and height.');
  await page.fill('#born', '1985'); await page.fill('#ft', '5'); await page.fill('#inch', '11');
  await expect(saved).toHaveText('Your profile has been saved.');
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('full'); }; });
  await page.fill('#who', 'Zoë Z');
  await expect(saved).toContainText("didn't let the app save");
  await page.reload(); await page.tap('#more'); await page.tap('#profile');
  await expect(saved).toHaveText('Your profile has been saved.');
  await page.tap('#meend button');
  await expect(page.locator('#home')).toBeVisible(); await expect(page.locator('#lib')).toBeHidden();
  await page.tap('#more'); await page.tap('#profile'); await page.tap('[data-me=clear]'); await page.tap('[data-me=clear]');
  await expect(saved).toContainText('Nothing filled in yet');
});

test('a damaged profile keeps only what makes sense', async ({ page, open }) => {
  await open();
  const clean = x => page.evaluate(x => Profile.clean(x), x);
  for (const bad of [null, 5, 'x', [], { name: 5, born: 3000, cm: '180', kg: -1, goal: 'constructor', level: {}, gear: 'bar', units: 'x' }]) expect(await clean(bad)).toEqual({});
  expect(await clean({ name: ' a ', gear: ['bar', 'nope'], more: 1 })).toEqual({ name: 'a', gear: ['bar'] });
});

test('every combination of level, goal and body part leaves a workout without the parts named', () => {
  const { EXERCISES, WORKOUTS, Fit, Profile, stepsOf, minutesOf } = library, parts = Fit.PARTS.map(p => p[1]);
  for (const [id, e] of Object.entries(EXERCISES)) {
    expect(e.uses?.length, `${id} needs uses`).toBeGreaterThan(0);
    for (const p of e.uses) expect(parts, id).toContain(p);
    for (const x of e.swap) expect(EXERCISES[x] && x !== id, `${id} swaps for ${x}`).toBeTruthy();
  }
  expect(Object.keys(Fit.LEVEL)).toEqual(Object.keys(Profile.LEVELS));
  expect(Object.keys(Fit.GOAL)).toEqual(Object.keys(Profile.GOALS));
  const wrong = [];                                  // collected, because an expect for each of the thousands of steps takes minutes
  for (const w of WORKOUTS) {
    expect(JSON.stringify(stepsOf(Fit.workout(w, {})))).toBe(JSON.stringify(stepsOf(w)));   // an empty profile changes nothing
    for (const level of [undefined, ...Object.keys(Fit.LEVEL)]) for (const goal of [undefined, ...Object.keys(Fit.GOAL)]) for (const a of ['', ...parts]) for (const b of ['', ...parts]) {
      const now = Fit.workout(w, { level, goal, avoid: `${a}, ${b}` }), steps = stepsOf(now), at = `${w.id} ${level} ${goal} ${a} ${b}`;
      if (steps.some(s => !(s.sec > 0))) wrong.push(`${at}: a step without time`);
      if (!now.stuck && steps.some(s => s.move && EXERCISES[s.move].uses.some(p => p === a || p === b))) wrong.push(`${at}: uses a part to avoid`);
      if (a === b && (now.stuck || minutesOf(now) !== minutesOf(w))) wrong.push(`${at}: one body part empties or shortens the workout`);
    }
  }
  expect(wrong.slice(0, 20)).toEqual([]);
  expect(Fit.workout(WORKOUTS[0], { avoid: parts.join() }).stuck).toBe(true);
});

test('the text about injuries is read with care', () => {
  const out = t => Object.keys(library.Fit.out(t)).sort();
  expect(out('push-ups')).toEqual(['pike', 'pushUp', 'wallPush']);
  expect(out('No pushups!')).toEqual(out('press ups'));
  expect(out('side planks')).toEqual(['sidePlank']);
  expect(out('High knees')).toEqual(['highKnees']);  // the move, not the body part
  expect(out('Calf raises')).toEqual(['calf']);
  for (const [t, id] of [['calf stretch', 'calfStretch'], ['Hamstring stretches', 'hamstring'], ['hip flexor stretch', 'hipFlexor'], ['figure four', 'figureFour'], ['twisting', 'spinalTwist'], ['side bends', 'sideBend'], ['shoulder stretch', 'shoulderStretch'], ['chest stretch', 'chestStretch'], ['cobra', 'cobra'], ['butterfly stretch', 'butterfly'], ['downward-facing dog', 'downDog'], ['forward bends', 'forwardFold'], ['warrior 2', 'warrior'], ['tree pose', 'tree']]) expect(out(t), t).toEqual([id]);
  for (const t of ['Left knee', 'ACL surgery', 'no squats, knee pain']) expect(out(t), t).toEqual(expect.arrayContaining(['squat', 'lunge', 'highKnees']));
  for (const t of ['', undefined, 'None', 'No injuries', 'no knee problems', 'Getting back into it', 'Handstand', 'constructor']) expect(out(t), String(t)).toEqual([]);
});

test('the profile changes the daily workouts, and each change can be undone', async ({ page, open }) => {
  await open();
  await expect(page.locator('#fitbox')).toBeHidden();
  await page.tap('#more'); await page.tap('#profile');
  await page.fill('#avoid', 'Left knee');
  await expect(page.locator('#outs')).toContainText('squat');
  await page.tap('#me-level-active'); await page.tap('#me-goal-strong');
  await expect(page.locator('#llist')).toContainText(await page.evaluate(() => Fit.LEVEL.active));
  await page.tap('#up'); await page.tap('#pick-legs-10');
  const names = () => page.locator('#moves .row b').allTextContents();
  expect(await names()).toEqual(expect.arrayContaining(['Dead bug', 'Calf raise', 'Glute bridge']));
  expect(await names()).not.toContain('Squat');
  await expect(page.locator('#fit')).toContainText('swapped');
  await expect(page.locator('#go')).toHaveText('Start 10 minutes');

  await page.tap('[data-keep=squat]');               // one move put back, the others stay swapped
  expect(await names()).toContain('Squat'); expect(await names()).not.toContain('Reverse lunge');
  await expect(page.locator('[data-keep=squat]')).toContainText('You put this back');
  await page.reload(); await page.tap('#pick-legs-10');
  expect(await names()).toContain('Squat');
  await page.tap('[data-keep=squat]');
  expect(await names()).not.toContain('Squat');
  await page.tap('[data-keep=squat]');
  await page.tap('#more'); await page.tap('#profile'); await page.fill('#avoid', 'Both knees'); await page.tap('#up');
  expect(await names(), 'a new injury is not ignored').not.toContain('Squat');

  await page.tap('#fitset'); await page.locator('#fitted').uncheck(); await page.tap('[data-go=profile]');
  await expect(page.locator('#outs')).toContainText('fitting is off'); await page.tap('#up'); await page.tap('#up');
  await expect(page.locator('#fit')).toContainText('not used');
  expect(await names()).toEqual(expect.arrayContaining(['Half squat', 'Short reverse lunge']));
  await expect(page.locator('.swap')).toHaveCount(0);
  await page.tap('#fitset'); await page.locator('#fitted').check(); await page.tap('#up');
  expect(await names()).not.toContain('Half squat');

  const plan = await page.evaluate(() => stepsOf(Fit.workout(workoutById('legs-10'))).filter(s => s.move).map(s => s.move));
  await page.tap('#go'); await page.tap('#pause');
  const run = []; while (await page.isVisible('#run')) { run.push(await page.textContent('#name')); await page.tap('#skip'); }
  expect(run.join()).not.toMatch(/squat|lunge/i);
  expect(new Set(run).size).toBe(new Set(plan).size);
});

test("the profile's level is a starting point, and people's own choices win", async ({ page, open }) => {
  await open();
  await page.tap('#all'); await page.tap('#all');    // standard and back, which saves the easier version for each move
  await page.tap('#more'); await page.tap('#profile'); await page.tap('#me-level-active'); await page.tap('#up');
  await expect(page.locator('#moves')).toContainText('Forearm plank');
  await page.tap('[data-e=plank]');
  await expect(page.locator('#moves')).toContainText('Knee plank');
  await page.reload();
  await expect(page.locator('#moves')).toContainText('Knee plank');
  await page.tap('#more'); await page.tap('#profile'); await page.tap('#me-level-fresh'); await page.tap('#up');
  await expect(page.locator('#moves')).toContainText('25 seconds');
  await expect(page.locator('#go')).toHaveText('Start 5 minutes');
});

test("people's own workouts keep their moves, whatever the profile says", async ({ page, open }) => {
  await open();
  await page.evaluate(() => { Mine.save({ id: 'my-1', name: 'Mine', blocks: [{ kind: 'work', rounds: 1, work: 40, rest: 10, exercises: ['squat'] }] }); Profile.save({ avoid: 'knee', level: 'fresh', goal: 'weight' }); });
  await page.tap('[data-t=workouts]'); await page.tap('[data-id=my-1]');
  await expect(page.locator('#llist')).toContainText('Half squat'); await expect(page.locator('#llist')).toContainText('40 seconds each');
  // Copying a daily workout copies what is on the screen.
  await page.tap('#up'); await page.tap('[data-id=legs-10]'); await expect(page.locator('#llist')).not.toContainText('squat');
  await page.tap('[data-act=copy]'); await page.tap('#save');
  await expect(page.locator('#llist')).not.toContainText('squat');
});

// What an iPhone's browser has and Chrome doesn't. Playwright's WebKit is not a real iPhone, so the tests set it themselves.
const iphone = (page, standalone) => page.addInitScript(v => {
  Object.defineProperty(navigator, 'standalone', { value: v, configurable: true });
  Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1' });
}, standalone);

test('an iPhone is shown how to install, less often after each no, and the steps stay one tap away', async ({ page, open }, info) => {
  await iphone(page, false);
  await open({ asks: true });
  const sheet = page.locator('#ask'); let now = +new Date(2027, 0, 13, 9);
  const later = async times => { await page.tap('#asklater'); await page.waitForFunction(n => JSON.parse(localStorage.getItem('workout-install'))?.times === n, times); };   // saved a moment after the sheet closes
  const days = async n => { await page.clock.setSystemTime(now += n * 864e5); await page.reload(); };
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText('Add to Home Screen');
  await expect(page.locator('#askgo')).toBeHidden(); await expect(page.locator('#askcode')).toBeHidden();
  await info.attach('install, iPhone', { body: await page.screenshot(), contentType: 'image/png' });
  await later(1);
  await expect(sheet).toBeHidden();
  await days(6); await expect(page.locator('#install')).toBeVisible(); await expect(sheet).toBeHidden();
  await days(2); await expect(sheet).toBeVisible();
  await later(2);
  await days(29); await expect(sheet).toBeHidden();
  await days(2); await expect(sheet).toBeVisible();
  await later(3);
  await days(400); await expect(sheet).toBeHidden();
  await page.tap('#install');
  await expect(sheet).toBeVisible();
});

test('each iPhone and iPad browser gets its own steps', async ({ page, open }) => {
  await open();
  const phone = (version, system = 'iPhone; CPU iPhone OS 18_7 like Mac OS X') => `Mozilla/5.0 (${system}) AppleWebKit/605.1.15 (KHTML, like Gecko) ${version} Mobile/15E148 Safari/604.1`;
  const cases = [[phone('Version/27.1'), 'menu'], [phone('Version/28.0'), 'menu'], [phone('Version/26.2'), 'dots'], [phone('Version/18.7'), 'share'], [phone('CriOS/148.0.0.0'), 'chrome'], [phone('FxiOS/150.0'), 'other'], [phone('Version/26.0 EdgiOS/148.0'), 'other'],
    [phone('Version/27.0', 'Macintosh; Intel Mac OS X 10_15_7'), 'ipad'], [phone('Version/27.0', 'iPad; CPU OS 18_7 like Mac OS X'), 'ipad'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 400.0', 'inside']];
  for (const [ua, kind] of cases) expect(await page.evaluate(u => Install.which(u), ua), ua).toBe(kind);
  // How much taller the page gets when Safari's bars shrink, in its Compact, Bottom and Top layouts.
  const layouts = [[27, 40, 'menu'], [27, 100, 'row'], [27, 152, 'row'], [27, 214, 'row'], [26, 40, 'dots'], [26, 100, 'row'], [18, 100, 'share'], [27, 0, 'menu']];
  for (const [v, px, kind] of layouts) expect(await page.evaluate(([u, p]) => Install.which(u, p), [phone(`Version/${v}.0`), px]), `iOS ${v}, ${px}`).toBe(kind);
});

test('inside another app, an iPhone gets the link to open in Safari', async ({ page, open, server }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 400.0' });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.copied = t; } } });
  });
  await open({ asks: true });
  await page.tap('#asklink');
  await expect(page.locator('#asklink')).toHaveText('Link copied');
  expect(await page.evaluate(() => copied)).toBe(server.url);
});

test('an iPhone with saved workouts can take them to the installed app', async ({ page, open }) => {
  await iphone(page, false);
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.copied = t; } } }));
  await open({ asks: true, saved: { all: { w1799990000000: entry('2027-01-12') } } });
  await page.tap('#askcode summary'); await page.tap('#askcopy');
  await expect(page.locator('#askmsg')).toContainText('Code copied');
  expect(JSON.parse(atob(await page.evaluate(() => copied)))).toHaveProperty('w1799990000000');
});

test('the installed app on an iPhone does not ask', async ({ page, open }) => {
  await iphone(page, true);
  await open({ asks: true });
  await expect(page.locator('#install')).toBeHidden(); await expect(page.locator('#ask')).toBeHidden();
});

const chromeCan = page => page.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = async () => { window.asked = (window.asked || 0) + 1; }; dispatchEvent(e); });

test("Android is asked on opening, and gets the phone's own window once Chrome offers it", async ({ page, open, browserName }, info) => {
  test.skip(browserName !== 'chromium', 'only Android');
  await open({ asks: true });
  await expect(page.locator('#ask')).toBeVisible();      // Chrome takes 30 seconds and a tap before it offers anything
  await expect(page.locator('#askandroid')).toBeVisible(); await expect(page.locator('#askapple')).toBeHidden(); await expect(page.locator('#askgo')).toBeHidden();
  await info.attach('install, Android, first visit', { body: await page.screenshot(), contentType: 'image/png' });
  await chromeCan(page);
  await expect(page.locator('#askgo')).toBeVisible(); await expect(page.locator('#askandroid')).toBeHidden();
  await info.attach('install, Android', { body: await page.screenshot(), contentType: 'image/png' });
  await page.tap('#askgo');
  await expect(page.locator('#ask')).toBeHidden();
  expect(await page.evaluate(() => asked)).toBe(1);
  await page.tap('#install');                            // after a no in the phone's window, the steps are still there
  await expect(page.locator('#askandroid')).toBeVisible();
  await page.tap('#asklater');
  await page.reload(); await chromeCan(page);
  await expect(page.locator('#ask')).toBeHidden();
  await page.tap('#install');
  expect(await page.evaluate(() => asked)).toBe(1);
});

test('Android is not asked in the middle of a workout, or when the app is already there', async ({ page, open, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Android');
  await page.addInitScript(() => { navigator.getInstalledRelatedApps = async () => [{ platform: 'webapp' }]; });
  await open({ asks: true });
  await page.evaluate(() => new Promise(r => requestAnimationFrame(r)));
  await expect(page.locator('#ask')).toBeHidden(); await expect(page.locator('#install')).toBeHidden();
  await page.tap('[data-t=workouts]'); await page.tap('[data-id=core-5]'); await page.tap('#lgo'); await chromeCan(page);
  await expect(page.locator('#ask')).toBeHidden();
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
    edits['index.html'] = readFileSync(dist + 'index.html', 'utf8').replace(/(name="version" content=")[^"]*/, '$1v next');
    edits['sw.js'] = readFileSync(dist + 'sw.js', 'utf8').replace(/workout-[0-9a-f]{10}/, 'workout-next');
    await page.reload();                             // first opening fetches it in the background
    await expect.poll(() => page.evaluate(async () => (await caches.keys()).join())).toBe('workout-next');
    await page.reload();
    await page.tap('#more'); await page.tap('#about');
    await expect(page.locator('#version')).toHaveText('v next');
  } finally { for (const f in edits) delete edits[f]; }
});

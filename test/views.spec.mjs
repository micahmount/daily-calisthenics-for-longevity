// How each screen fits on a phone. Runs on every phone in playwright.config.mjs, upright and sideways.
import { entry, expect, library, openHome, test, wait } from './fixtures.mjs';

// Lists what is wrong with the screen being shown. `fixed` names parts that must be fully on screen and not overlap.
const problems = (page, fixed = []) => page.evaluate(fixed => {
  const out = [], W = innerWidth, H = innerHeight, box = e => e.getBoundingClientRect();
  const seen = e => e.checkVisibility({ visibilityProperty: true }) && box(e).height > 0;
  if (document.documentElement.scrollWidth > W) out.push(`scrolls sideways: ${document.documentElement.scrollWidth} wide on ${W}`);
  for (const e of document.querySelectorAll('button, summary, input')) {
    if (!seen(e)) continue;
    const r = box(e.closest('label') || e), name = e.id || e.textContent || e.ariaLabel;
    if (r.height < 43.5) out.push(`${name} is only ${r.height.toFixed()} high, hard to tap`);
    if (r.left < 0 || r.right > W + .5) out.push(`${name} is cut off at the side`);
    if (!e.matches('input') && e.scrollWidth > e.clientWidth + 1) out.push(`${name} has text wider than the button`);
  }
  const parts = fixed.map(s => [s, document.querySelector(s)]).filter(([, e]) => seen(e)).map(([s, e]) => {
    const range = document.createRange(); range.selectNodeContents(e);
    return [s, s === '#clock' || e.matches('button, svg, .ctl, .bar') ? box(e) : range.getBoundingClientRect()];
  }).filter(([, r]) => r.height > 0);
  for (const [s, r] of parts) if (r.top < -.5 || r.bottom > H + .5 || r.left < -.5 || r.right > W + .5) out.push(`${s} is not fully on screen (${r.top.toFixed()} to ${r.bottom.toFixed()} of ${H})`);
  parts.forEach(([s, a], i) => { for (const [t, b] of parts.slice(i + 1))
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) out.push(`${s} overlaps ${t}`); });
  return out;
}, fixed);
const shot = async (page, info, name) => info.attach(name, { body: await page.screenshot(), contentType: 'image/png' });
const RUN = ['.bar', '#fig', '#phase', '#name', '#cue', '#clock', '#easy', '#next', '.ctl'];

test('the start screen fits', async ({ page, open }, info) => {
  await open({ saved: { all: { w1799900000000: entry('2027-01-11'), w1799990000000: entry('2027-01-12', 10) } } });
  await shot(page, info, 'start');
  for (const w of library.WORKOUTS.filter(w => w.daily)) { await page.tap('#pick-' + w.id); expect(await problems(page), w.name).toEqual([]); }
  await page.evaluate(() => scrollTo(0, 1e6));
  expect(await problems(page), 'at the bottom').toEqual([]);
  await shot(page, info, 'start, bottom');
});

for (const w of library.WORKOUTS) for (const level of ['easier', 'standard']) test(`every step of ${w.name} fits, ${level} moves`, async ({ page, open }, info) => {
  await open();
  if (level === 'standard') await page.evaluate(ids => localStorage.setItem('workout-timer', JSON.stringify({ std: Object.fromEntries(ids.map(id => [id, true])) })), Object.keys(library.EXERCISES)).then(() => page.reload());
  await page.tap('[data-t=workouts]'); await page.tap(`[data-id=${w.id}]`); await page.tap('#lgo'); await page.tap('#pause');
  const wrong = {};
  for (let n = 1; await page.isVisible('#run'); n++) {
    const found = await problems(page, RUN), name = await page.textContent('#name');
    if (found.length) wrong[`step ${n}, ${name}`] = found;
    if (n === 6) await shot(page, info, 'workout');
    await page.tap('#skip');
  }
  expect(wrong).toEqual({});
});

test('the install steps fit in every iPhone browser', async ({ page, open }, info) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'userAgent', { value: 'iPhone Version/27.0' }));
  await open({ asks: true, saved: { all: { w1799990000000: entry('2027-01-12') } } });
  await page.tap('#askcode summary');
  for (const kind of await page.evaluate(() => Install.kinds)) {
    await page.evaluate(k => { document.querySelector('#asksteps').innerHTML = Install.show(k); document.querySelector('#ask').scrollTop = 0; }, kind);
    await shot(page, info, `install, ${kind}`);
    expect(await problems(page), kind).toEqual([]);
    const wide = await page.evaluate(() => { const a = document.querySelector('#ask'); return a.scrollWidth - a.clientWidth; });
    expect(wide, `${kind} scrolls sideways`).toBeLessThan(1);
    await page.locator('#asklater').scrollIntoViewIfNeeded();
    await expect(page.locator('#asklater')).toBeInViewport({ ratio: 1 });
  }
});

test('the install steps fit, Android', async ({ page, open }, info) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'userAgent', { value: 'Android' }));
  await open({ asks: true, saved: { all: { w1799990000000: entry('2027-01-12') } } });
  await expect(page.locator('#ask')).toBeVisible();
  await shot(page, info, 'install');
  expect(await problems(page)).toEqual([]);
  await page.locator('#asklater').scrollIntoViewIfNeeded();
  await expect(page.locator('#asklater')).toBeInViewport({ ratio: 1 });
});

test('the health notice fits', async ({ page, open }, info) => {
  await open({ notice: true });
  await page.tap('#go');
  await expect(page.locator('#care')).toBeVisible();
  await shot(page, info, 'health notice');
  expect(await problems(page)).toEqual([]);
  await page.locator('#carelater').scrollIntoViewIfNeeded();
  await expect(page.locator('#carelater')).toBeInViewport({ ratio: 1 });
});

test('the finish screen fits', async ({ page, open }, info) => {
  await open();
  await page.tap('#go');
  await wait(page, 7 * 60);
  await page.tap('[data-f=easy]');
  expect(await problems(page)).toEqual([]);
  await page.locator('#undo').scrollIntoViewIfNeeded();
  await expect(page.locator('#undo')).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => scrollTo(0, 0));
  await expect(page.locator('#dtitle')).toBeInViewport({ ratio: 1 });
  await shot(page, info, 'finish');
});

test('the library screens fit', async ({ page, open }, info) => {
  await open();
  const wrong = {}, check = async name => { const found = await problems(page); if (found.length) wrong[name] = found; };
  await page.tap('[data-t=workouts]'); await check('workouts'); await shot(page, info, 'workouts');
  for (const w of library.WORKOUTS) {
    await page.tap(`[data-id=${w.id}]`); await check(w.name);
    if (w === library.WORKOUTS[1]) await shot(page, info, 'one workout');
    await page.tap('#up');
  }
  await page.tap('[data-t=exercises]'); await check('exercises'); await shot(page, info, 'exercises');
  for (const [id, e] of Object.entries(library.EXERCISES)) {
    await page.tap(`#llist [data-id=${id}]`); await check(id);
    if (e.easy) { await page.tap('[data-std="1"]'); await check(`${id}, standard`); }
    if (id === 'squat') await shot(page, info, 'one exercise');
    await page.tap('#up');
  }
  await page.evaluate(() => scrollTo(0, 1e6));       // the tab bar must not hide the end of the list
  const last = await page.locator('#llist .item').last().boundingBox(), tabs = await page.locator('#tabs').boundingBox();
  expect(last.y + last.height).toBeLessThanOrEqual(tabs.y);
  expect(wrong).toEqual({});
});

test('workouts fitted to a profile fit the screen', async ({ page, open }, info) => {
  await open();
  await page.tap('#more'); await page.tap('#profile'); await page.tap('#me-level-fresh'); await page.tap('#me-goal-weight'); await page.tap('#me-gear-bar'); await page.fill('#avoid', 'Left knee, push-ups');
  expect(await problems(page), 'profile').toEqual([]);
  await page.locator('#me-goal-weight').scrollIntoViewIfNeeded(); await shot(page, info, 'profile, goal');
  await page.locator('#outs').evaluate(e => e.scrollIntoView({ block: 'center' })); await shot(page, info, 'profile, avoid');
  await page.tap('#up');
  for (const w of library.WORKOUTS.filter(w => w.daily)) {
    await page.tap('#pick-' + w.id); expect(await problems(page), w.name).toEqual([]);
    if (w.id === 'legs-10') { await shot(page, info, 'fitted'); await page.locator('.swap').first().scrollIntoViewIfNeeded(); await shot(page, info, 'fitted, moves'); }
  }
  await page.tap('[data-keep]'); expect(await problems(page), 'put back').toEqual([]);
  await page.evaluate(() => Profile.save({ avoid: 'knee, back, shoulder, hip, ankle, wrist' })); await page.reload();
  await expect(page.locator('#fit')).toContainText('none were swapped'); expect(await problems(page), 'nothing left').toEqual([]);
});

test('the menu and what is in it fit', async ({ page, open }, info) => {
  await open();
  await page.tap('#more'); expect(await problems(page, ['#menu']), 'menu').toEqual([]); await shot(page, info, 'menu');
  await page.touchscreen.tap(20, 200); await expect(page.locator('#menu')).toBeHidden();      // a tap beside it closes it
  for (const name of ['settings', 'about']) { await page.tap('#more'); await page.tap('#' + name); expect(await problems(page), name).toEqual([]); await shot(page, info, name); await page.goBack(); await expect(page.locator('#home')).toBeVisible(); }
});

test('the menu with Feedback in it, and the Feedback screen, fit', async ({ page, context }, info) => {
  await openHome(page, context);
  await page.tap('#more'); expect(await problems(page, ['#menu']), 'menu').toEqual([]); await shot(page, info, 'menu with feedback');
  await page.tap('#feedback'); await page.fill('#fbemail', 'a.rather.long.address@mail.example.com'); await page.fill('#fbtext', 'I would like a longer workout for the weekend. '.repeat(8));
  expect(await problems(page), 'feedback').toEqual([]); await shot(page, info, 'feedback');
  await page.evaluate(() => { fetch = async () => new Response('{}'); }); await page.tap('#fbsend'); await expect(page.locator('#fbdone')).toBeFocused();
  expect(await problems(page), 'feedback, sent').toEqual([]); await shot(page, info, 'feedback, sent');
});

test('the profile screen fits', async ({ page, open }, info) => {
  await open();
  await page.tap('#more'); await page.tap('#profile');
  for (const units of ['metric', 'us']) { await page.tap('#me-units-' + units); expect(await problems(page), 'profile, ' + units).toEqual([]); }
  await shot(page, info, 'profile');
  await page.tap('summary'); expect(await problems(page), 'profile, with the backup section open').toEqual([]);
  await page.evaluate(() => scrollTo(0, 1e6)); await shot(page, info, 'profile, bottom');
  const last = await page.locator('#badd').boundingBox(), tabs = await page.locator('#tabs').boundingBox();
  expect(last.y + last.height).toBeLessThanOrEqual(tabs.y);
});

test('the workout builder fits', async ({ page, open }, info) => {
  await open();
  await page.tap('[data-t=workouts]'); await page.tap('[data-id=upper-15]'); await page.tap('[data-act=copy]');
  await page.fill('#wname', 'A name that is quite long, forty letters');
  expect(await problems(page), 'the builder').toEqual([]);
  await shot(page, info, 'builder');
  await page.locator('#b-more-work-rounds').scrollIntoViewIfNeeded();
  await shot(page, info, 'builder, times');
  await page.tap('#add-work');
  await page.tap('#b-put-work-highKnees');
  expect(await problems(page), 'adding exercises').toEqual([]);
  await shot(page, info, 'adding exercises');
  await page.tap('#up'); await page.tap('#save');
  expect(await problems(page), 'the saved workout').toEqual([]);
  await page.tap('[data-act=edit]'); await page.tap('#up'); await page.tap('#up');
  expect(await problems(page), 'the list with an unsaved workout').toEqual([]);
  await shot(page, info, 'own workouts');
});

test('the navigation keeps clear of the strip where phones are swiped', async ({ page, open }, info) => {
  await open();
  await page.evaluate(() => document.documentElement.style.setProperty('--edge', '34px'));
  const bar = await page.locator('#tabs').boundingBox(), height = page.viewportSize().height;
  for (const b of await page.locator('#tabs button').all()) {
    const r = await b.boundingBox();
    expect(r.y + r.height).toBeLessThanOrEqual(height - 34);
  }
  expect(bar.y + bar.height).toBeCloseTo(height, 0);
  await shot(page, info, 'navigation');
  await page.tap('#go');
  const ctl = await page.locator('.ctl').boundingBox();
  expect(ctl.y + ctl.height).toBeLessThanOrEqual(height - 34);
});

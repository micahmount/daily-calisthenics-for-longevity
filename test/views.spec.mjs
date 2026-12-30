// How each screen fits on a phone. Runs on every phone in playwright.config.mjs, upright and sideways.
import { entry, expect, test, wait } from './fixtures.mjs';

// Lists what is wrong with the screen being shown. `fixed` names parts that must be fully on screen and not overlap.
const problems = (page, fixed = []) => page.evaluate(fixed => {
  const out = [], W = innerWidth, H = innerHeight, box = e => e.getBoundingClientRect();
  const seen = e => e.checkVisibility({ visibilityProperty: true }) && box(e).height > 0;
  if (document.documentElement.scrollWidth > W) out.push(`scrolls sideways: ${document.documentElement.scrollWidth} wide on ${W}`);
  for (const e of document.querySelectorAll('button, summary, input[type=checkbox]')) {
    if (!seen(e)) continue;
    const r = box(e.closest('label') || e), name = e.id || e.textContent;
    if (r.height < 43.5) out.push(`${name} is only ${r.height.toFixed()} high, hard to tap`);
    if (r.left < 0 || r.right > W + .5) out.push(`${name} is cut off at the side`);
    if (e.scrollWidth > e.clientWidth + 1) out.push(`${name} has text wider than the button`);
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
  for (const len of [5, 10, 15]) { await page.tap('#len' + len); expect(await problems(page), `${len} minutes`).toEqual([]); }
  await page.tap('summary');
  await page.locator('#version').scrollIntoViewIfNeeded();
  expect(await problems(page), 'with the backup section open').toEqual([]);
  await shot(page, info, 'start, bottom');
});

for (const len of [5, 10, 15]) for (const level of ['easier', 'standard']) test(`every step of the ${len} minute workout fits, ${level} moves`, async ({ page, open }, info) => {
  await open();
  await page.tap('#len' + len);
  if (level === 'standard') await page.tap('#all');
  await page.tap('#go'); await page.tap('#pause');
  const wrong = {};
  for (let n = 1; await page.isVisible('#run'); n++) {
    const found = await problems(page, RUN), name = await page.textContent('#name');
    if (found.length) wrong[`step ${n}, ${name}`] = found;
    if (n === 6) await shot(page, info, 'workout');
    await page.tap('#skip');
  }
  expect(wrong).toEqual({});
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

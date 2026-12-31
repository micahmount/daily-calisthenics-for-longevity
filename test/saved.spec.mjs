// Opens the app with what older versions saved. Each file in test/saved/ was made by running that version, with made-up data:
//   storage  what it kept on the phone, by storage key
//   code     the backup code it made from that, if any
//   shows    text that must then be on the start screen
// When a pull request changes what is saved, add a file named after its version. Never edit or delete an old one:
// people still have that data, and after an undo an older app has to open what a newer one saved.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from './fixtures.mjs';

const folder = new URL('./saved/', import.meta.url);
const DATA = ['workout-log', 'workout-mine', 'workout-profile'];
const kept = page => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, JSON.parse(localStorage.getItem(k))])));

for (const file of readdirSync(folder).sort()) {
  const { storage, code, shows } = JSON.parse(readFileSync(new URL(file, folder), 'utf8')), version = file.replace('.json', '');

  test(`what ${version} saved still opens, and stays saved`, async ({ page, open }) => {
    await page.addInitScript(s => { for (const [k, v] of Object.entries(s)) localStorage.getItem(k) ?? localStorage.setItem(k, JSON.stringify(v)); }, storage);
    await open();
    for (const text of shows) await expect(page.getByText(text).first()).toBeVisible();
    expect(await kept(page)).toMatchObject(storage);
    // The app now saves everything again, as it does when something changes. What it couldn't read would be lost here.
    await page.evaluate(() => { Log.keep(); Mine.keep(); if (Profile.filled) Profile.save({}); });
    await page.tap('#pick-core-5');
    const { workout, ...settings } = storage['workout-timer'];
    expect(await kept(page)).toMatchObject({ ...storage, 'workout-timer': settings });
    await page.tap('[data-t=workouts]');
    for (const w of storage['workout-mine'] || []) await expect(page.getByText(w.name).first()).toBeVisible();
    await page.tap('[data-t=home]'); await page.tap('#more'); await page.tap('#profile');
    await expect(page.locator('#who')).toHaveValue(storage['workout-profile']?.name || '');
  });

  if (code) test(`a backup code from ${version} still works`, async ({ page, open }) => {
    await open({ path: '#streak=' + encodeURIComponent(code) });
    for (const text of shows) await expect(page.getByText(text).first()).toBeVisible();
    expect(await kept(page)).toMatchObject(Object.fromEntries(DATA.filter(k => storage[k]).map(k => [k, storage[k]])));
  });
}

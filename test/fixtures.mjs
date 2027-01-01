// Serves the built app under a subfolder, as on GitHub Pages, and opens it with a clock the tests control.
import { test as base, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

export { expect };
export const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const BASE = '/daily-calisthenics-for-longevity/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

export const library = vm.runInNewContext(['poses', 'exercises', 'mine', 'workouts', 'profile', 'fit'].map(f => readFileSync(`${dist}${f}.js`, 'utf8')).join('\n') +
  ';({ POSES, FOCUS, EXERCISES, WORKOUTS, stepsOf, minutesOf, Profile, Fit })');

// Stops the app from asking to install itself, which would cover the screen.
export const quiet = () => localStorage.setItem('workout-install', '{"times":9,"at":0}');

// Opens the built app at its real address, where the parts that need the owner's server show. Nothing reaches the network.
export const HOME = 'https://dailycalisthenics.app/app/';
export const openHome = async (page, context, home = HOME, files = dist) => {
  await context.route(new URL('/**', home).href, r => { const u = r.request().url(); return u.startsWith(home) ? r.fulfill({ path: files + (u.slice(home.length) || 'index.html') }) : r.abort(); });
  await page.addInitScript(quiet);
  await page.goto(home); await page.evaluate(() => document.fonts.ready);
};

// Someone who has already read the health notice, which would hold up the first workout.
const agreed = () => localStorage.setItem('workout-care', '1');

export const test = base.extend({
  // edits maps a file name to replaced text, to play a newly published version.
  server: [async ({}, use) => {
    const edits = {}, server = createServer((req, res) => {
      const path = new URL(req.url, 'http://x').pathname, f = path.slice(BASE.length) || 'index.html';
      if (!path.startsWith(BASE) || !/^[\w.-]+$/.test(f) || !existsSync(dist + f)) return void res.writeHead(404).end();
      res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'text/plain' }).end(edits[f] ?? readFileSync(dist + f));
    });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    await use({ url: `http://127.0.0.1:${server.address().port}${BASE}`, edits });
    server.closeAllConnections(); server.close();
  }, { scope: 'worker' }],
  // Any script error or missing file fails the test.
  open: async ({ page, server }, use) => {
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    await use(async ({ path = '', saved, clock = true, asks = false, notice = false } = {}) => {
      if (clock) await page.clock.install({ time: new Date(2027, 0, 13, 9) });
      if (!asks) await page.addInitScript(quiet);
      if (!notice) await page.addInitScript(agreed);
      if (saved) await page.addInitScript(s => localStorage.getItem('workout-log') ?? localStorage.setItem('workout-log', s), JSON.stringify(saved));
      await page.goto(server.url + path);
      await page.evaluate(() => document.fonts.ready);
    });
    expect(errors).toEqual([]);
  }
});

// Moves the page's clock on five seconds at a time, which is shorter than any step of a workout. Each hop is a round trip
// to the browser, so smaller hops make WebKit time out. (runFor would draw every animation frame, which is slower still.)
export const wait = async (page, sec) => { for (let k = 0; k < sec; k += 5) await page.clock.fastForward(5000); };
export const entry = (day, len = 5) => ({ day, len, done: 8, of: 8 });

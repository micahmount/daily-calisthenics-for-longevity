// Serves the built app under a subfolder, as on GitHub Pages, and opens it with a clock the tests control.
import { test as base, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import vm from 'node:vm';
import worker, { InterestList } from '../server/worker.js';

export { expect };
export const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const BASE = '/daily-calisthenics-for-longevity/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

export const library = vm.runInNewContext(['poses', 'exercises', 'mine', 'workouts'].map(f => readFileSync(`${dist}${f}.js`, 'utf8')).join('\n') +
  ';({ POSES, FOCUS, EXERCISES, WORKOUTS, stepsOf, minutesOf })');

// Runs server/worker.js as Cloudflare would, with an empty database.
export function newList() {
  const db = new DatabaseSync(':memory:'), all = (q, ...v) => { const s = db.prepare(q); return s.all(...v); };
  const object = new InterestList({ storage: { sql: { exec: (q, ...v) => { const rows = all(q, ...v); return { toArray: () => rows }; } } } });
  const env = { COUNTS_KEY_SHA256: createHash('sha256').update('counts key').digest('hex'), LIST: { idFromName: n => n, get: () => ({ fetch: (u, o) => object.fetch(new Request(u, o)) }) } };
  return { people: () => all('SELECT * FROM people').map(r => ({ ...r })), call: req => worker.fetch(req, env) };
}

export const test = base.extend({
  // edits maps a file name to replaced text, to play a newly published version.
  server: [async ({}, use) => {
    const edits = {}, list = newList(), server = createServer(async (req, res) => {
      if (req.url === '/api/interest') {
        let body = ''; for await (const c of req) body += c;
        const r = await list.call(new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers: { origin: req.headers.origin }, body }));
        return void res.writeHead(r.status, { 'content-type': 'application/json' }).end(await r.text());
      }
      const path = new URL(req.url, 'http://x').pathname, f = path.slice(BASE.length) || 'index.html';
      if (!path.startsWith(BASE) || !/^[\w.-]+$/.test(f) || !existsSync(dist + f)) return void res.writeHead(404).end();
      res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'text/plain' }).end(edits[f] ?? readFileSync(dist + f));
    });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    await use({ url: `http://127.0.0.1:${server.address().port}${BASE}`, edits, list });
    server.closeAllConnections(); server.close();
  }, { scope: 'worker' }],
  // Any script error or missing file fails the test.
  open: async ({ page, server }, use) => {
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    await use(async ({ path = '', saved, clock = true } = {}) => {
      if (clock) await page.clock.install({ time: new Date(2027, 0, 13, 9) });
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

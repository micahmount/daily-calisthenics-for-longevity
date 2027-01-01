// Builds the published app: copies app/ to dist/ and fills in the version and the list of files to keep offline.
// It also makes two folders for Cloudflare, which serves the files at /app: cloudflare/ has the same files in a folder named app,
// and cloudflare-staging/ has the copy for trying things out at staging.dailycalisthenics.app, which says that it is one.
// Run: npm run build. The version people see comes from package.json.
import { createHash } from 'node:crypto';
import { cpSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), app = root + 'app/';
const edit = (file, change) => writeFileSync(file, change(readFileSync(file, 'utf8')));
const swap = (file, values) => edit(file, s => {
  for (const [k, v] of Object.entries(values)) {
    if (s.split(k).length !== 2) throw new Error(`${file} should contain ${k} exactly once`);
    s = s.replace(k, () => v);
  }
  return s;
});

function build(dir, change = () => {}) {
  rmSync(dir, { recursive: true, force: true });
  cpSync(app, dir, { recursive: true });
  swap(dir + 'index.html', { __APP_VERSION__: JSON.parse(readFileSync(root + 'package.json', 'utf8')).version });
  change(dir);
  // The page itself is './'. _headers is only for Cloudflare, which doesn't serve it. Install screenshots and the font license are published but not kept offline.
  const files = readdirSync(dir).filter(f => !/^(_headers|index\.html|sw\.js|shot-.*|.*\.txt)$/.test(f)).sort();
  const hash = createHash('sha256');
  for (const f of ['index.html', ...files]) hash.update(f).update(readFileSync(dir + f));
  swap(dir + 'sw.js', { __VERSION__: hash.digest('hex').slice(0, 10), __FILES__: JSON.stringify(['./', ...files]) });
  return files.length + 1;
}
const top = cloud => renameSync(cloud + 'app/_headers', cloud + '_headers');   // Cloudflare reads it only at the top

// The staging copy has its own name on the home screen, a label on every screen, and its own links, and stays out of search engines.
function staging(dir) {
  const own = s => s.replaceAll('dailycalisthenics.app', 'staging.dailycalisthenics.app');
  for (const f of readdirSync(dir).filter(f => f.endsWith('.js'))) edit(dir + f, own);
  swap(dir + 'manifest.webmanifest', { '"name": "Daily Calisthenics"': '"name": "Daily Calisthenics staging"', '"short_name": "Workout"': '"short_name": "Staging"' });
  swap(dir + 'index.html', {
    '<title>': '<title>Staging: ',
    'apple-mobile-web-app-title" content="Workout"': 'apple-mobile-web-app-title" content="Staging"',
    '</body>': '<div id="staging" style="position:fixed;z-index:9;top:env(safe-area-inset-top,0px);left:50%;transform:translateX(-50%);padding:1px 10px 2px;border-radius:0 0 8px 8px;background:#b3261e;color:#fff;font:600 12px/1.3 Barlow,sans-serif;pointer-events:none">Staging</div>\n</body>'
  });
  edit(dir + '_headers', s => s.trimEnd() + '\n  X-Robots-Tag: noindex\n');
}

const count = build(root + 'dist/'), cloud = root + 'cloudflare/', trial = root + 'cloudflare-staging/';
rmSync(cloud, { recursive: true, force: true });
cpSync(root + 'dist/', cloud + 'app/', { recursive: true });
top(cloud);
rmSync(trial, { recursive: true, force: true });
build(trial + 'app/', staging);
top(trial);
console.log(`Built dist/, cloudflare/ and cloudflare-staging/ with ${count} offline files`);

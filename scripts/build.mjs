// Builds the published app: copies app/ to dist/ and fills in the version and the list of files to keep offline.
// It also makes cloudflare/, the same files in a folder named app, because Cloudflare serves them at /app.
// Run: npm run build. The version people see comes from package.json.
import { createHash } from 'node:crypto';
import { cpSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), app = root + 'app/', dist = root + 'dist/';
const fill = (file, values) => {
  let s = readFileSync(app + file, 'utf8');
  for (const [k, v] of Object.entries(values)) {
    if (s.split(k).length !== 2) throw new Error(`${file} should contain ${k} exactly once`);
    s = s.replace(k, () => v);
  }
  writeFileSync(dist + file, s);
};
rmSync(dist, { recursive: true, force: true });
cpSync(app, dist, { recursive: true });
fill('index.html', { __APP_VERSION__: JSON.parse(readFileSync(root + 'package.json', 'utf8')).version });

// The page itself is './'. _headers is only for Cloudflare, which doesn't serve it. Install screenshots and the font license are published but not kept offline.
const files = readdirSync(dist).filter(f => !/^(_headers|index\.html|sw\.js|shot-.*|.*\.txt)$/.test(f)).sort();
const hash = createHash('sha256');
for (const f of ['index.html', ...files]) hash.update(f).update(readFileSync(dist + f));
fill('sw.js', { __VERSION__: hash.digest('hex').slice(0, 10), __FILES__: JSON.stringify(['./', ...files]) });

const cloud = root + 'cloudflare/';
rmSync(cloud, { recursive: true, force: true });
cpSync(dist, cloud + 'app/', { recursive: true });
renameSync(cloud + 'app/_headers', cloud + '_headers');   // Cloudflare reads it only at the top
console.log(`Built dist/ and cloudflare/ with ${files.length + 1} offline files`);

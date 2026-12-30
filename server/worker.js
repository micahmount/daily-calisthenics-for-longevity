// The one part of the app that runs on a server: the interest list for Pro, at /api/interest.
// Cloudflare serves the app's own files itself and only calls this for other addresses.
const reply = (status, body = {}) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const ANSWERS = ['yes', 'maybe', 'no'];
const sha256 = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/interest/counts') return counts(req, env);
    if (url.pathname !== '/api/interest') return new Response('Not found', { status: 404 });
    if (!['POST', 'DELETE'].includes(req.method)) return reply(405);
    // Only the app itself may use this, not other websites.
    if (req.headers.get('origin') !== url.origin) return reply(403);
    if (env.LIMIT && !(await env.LIMIT.limit({ key: req.headers.get('cf-connecting-ip') || '' })).success) return reply(429);
    let x;
    try { const text = await req.text(); x = text.length <= 1000 && JSON.parse(text); } catch {}
    const email = typeof x?.email === 'string' ? x.email.trim().toLowerCase() : '';
    if (email.length > 254 || !/^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[^\s@<>"',;:]{2,}$/.test(email) || !/^[0-9a-f]{32}$/.test(x.key)) return reply(400);
    const join = req.method === 'POST';
    if (join && (!ANSWERS.includes(x.answer) || !/^\$\d{1,3}\.\d\d a year$/.test(x.price))) return reply(400);
    const list = env.LIST.get(env.LIST.idFromName('interest'));
    return list.fetch('https://list/', { method: req.method, body: JSON.stringify({ email, key: x.key, answer: x.answer, price: x.price }) });
  }
};

// How many people are on the list, never who. Only for the owner: the request carries a key, and COUNTS_KEY_SHA256 in
// wrangler.jsonc is that key's hash, which is safe to publish because the key is 32 random bytes.
async function counts(req, env) {
  if (req.method !== 'GET') return reply(405);
  if (env.LIMIT && !(await env.LIMIT.limit({ key: req.headers.get('cf-connecting-ip') || '' })).success) return reply(429);
  const key = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  if (!env.COUNTS_KEY_SHA256 || await sha256(key) !== env.COUNTS_KEY_SHA256) return reply(403);
  return env.LIST.get(env.LIST.idFromName('interest')).fetch('https://list/');
}

// One small database. To read it: Cloudflare dashboard, Durable Objects, InterestList, Data Studio, and enter the name interest.
export class InterestList {
  constructor(state) {
    this.sql = state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS people (email TEXT PRIMARY KEY, answer TEXT NOT NULL, price TEXT NOT NULL, joined TEXT NOT NULL, key TEXT NOT NULL)');
  }
  async fetch(req) {
    if (req.method === 'GET') {
      const since = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
      return reply(200, this.sql.exec("SELECT COUNT(*) AS total, COUNT(CASE WHEN answer = 'yes' THEN 1 END) AS yes, COUNT(CASE WHEN answer = 'maybe' THEN 1 END) AS maybe, COUNT(CASE WHEN answer = 'no' THEN 1 END) AS no, COUNT(CASE WHEN joined >= ? THEN 1 END) AS week FROM people", since).toArray()[0]);
    }
    const { email, key, answer, price } = await req.json();
    // The same answer comes back whether or not someone was already on the list, so nobody can look people up.
    if (req.method === 'POST') this.sql.exec('INSERT INTO people VALUES (?, ?, ?, ?, ?) ON CONFLICT (email) DO UPDATE SET answer = excluded.answer, price = excluded.price, key = excluded.key', email, answer, price, new Date().toISOString().slice(0, 10), key);
    else if (!this.sql.exec('DELETE FROM people WHERE email = ? AND key = ? RETURNING email', email, key).toArray().length) return reply(404);
    return reply(200);
  }
}

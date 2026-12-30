// The one part of the app that runs on a server: the interest list for Pro, at /api/interest.
// Cloudflare serves the app's own files itself and only calls this for other addresses.
const reply = (status, body = {}) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const ANSWERS = ['yes', 'maybe', 'no'];

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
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

// One small database. To read it: Cloudflare dashboard, Durable Objects, InterestList, Data Studio, and enter the name interest.
export class InterestList {
  constructor(state) {
    this.sql = state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS people (email TEXT PRIMARY KEY, answer TEXT NOT NULL, price TEXT NOT NULL, joined TEXT NOT NULL, key TEXT NOT NULL)');
  }
  async fetch(req) {
    const { email, key, answer, price } = await req.json();
    // The same answer comes back whether or not someone was already on the list, so nobody can look people up.
    if (req.method === 'POST') this.sql.exec('INSERT INTO people VALUES (?, ?, ?, ?, ?) ON CONFLICT (email) DO UPDATE SET answer = excluded.answer, price = excluded.price, key = excluded.key', email, answer, price, new Date().toISOString().slice(0, 10), key);
    else if (!this.sql.exec('DELETE FROM people WHERE email = ? AND key = ? RETURNING email', email, key).toArray().length) return reply(404);
    return reply(200);
  }
}

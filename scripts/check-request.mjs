// Runs on GitHub for each exercise request (.github/workflows/exercise-requests.yml). It uses the same rules as the app.
// A good request gets the label. Anything else is emptied and closed, so that links in it are not left on show.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const Wish = vm.runInNewContext(readFileSync(new URL('../app/request.js', import.meta.url), 'utf8') + ';Wish');
export const LABEL = 'exercise request';

// Returns what to change on the issue, and whether it gets the label.
export function review(body) {
  const said = /^\s*### Describe the exercise\s+([\s\S]+)$/.exec(body || '');
  const { text, error } = said ? Wish.check(said[1]) : { error: 'Please use the form.' };
  if (error) return { ok: false, change: { title: 'Exercise request (not accepted)', state: 'closed', state_reason: 'not_planned',
    body: 'An automatic check closed this request and removed its text. Requests can only hold a short description in plain words, with no links or code.\n\nYou are welcome to send a new one.' } };
  return { ok: true, change: { title: 'Exercise request: ' + (text.length > 60 ? text.slice(0, 60).replace(/\s+\S*$/, '') + '…' : text), body: `### Describe the exercise\n\n${text}` } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { issue } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const url = `${process.env.GITHUB_API_URL}/repos/${process.env.GITHUB_REPOSITORY}/issues/${issue.number}`;
  const call = async (method, path, data) => {
    const r = await fetch(url + path, { method, headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'content-type': 'application/json' }, body: data && JSON.stringify(data) });
    if (!r.ok) throw new Error(`${method} ${path || 'issue'}: ${r.status}`);
  };
  const { ok, change } = review(issue.body), labelled = issue.labels.some(l => l.name === LABEL);
  if (!ok && labelled) await call('DELETE', '/labels/' + encodeURIComponent(LABEL));
  await call('PATCH', '', change);
  if (ok && !labelled && issue.state === 'open') await call('POST', '/labels', { labels: [LABEL] });
  console.log(ok ? 'Accepted' : 'Not accepted');
}

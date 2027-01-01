// The timer and the screens. The content lives in exercises.js, workouts.js and poses.js.
{
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const store = {
  get() { try { return JSON.parse(localStorage.getItem('workout-timer')) || {}; } catch { return {}; } },
  set() { try { localStorage.setItem('workout-timer', JSON.stringify(S)); } catch {} }
};
// std holds the version picked for a move, true for standard. A move without one follows the profile, or else runs the easier one.
// nofit is true when workouts should not follow the profile. kept lists the moves someone put back after a swap.
const S = Object.assign({ sound: true, voice: true, std: {} }, store.get());
const isEasy = id => !!EXERCISES[id].easy && !(S.std[id] ?? (!S.nofit && Profile.me.level === 'active'));
// What was put back counts only for the goal and injuries it was put back under, so a new injury is never ignored.
const reason = () => JSON.stringify([Profile.me.goal, Profile.me.avoid]);
const kept = () => S.kept?.reason === reason() ? S.kept.ids : [];
const plan = w => S.nofit || !WORKOUTS.includes(w) ? w : Fit.workout(w, Profile.me, kept());      // people's own workouts stay as they made them
const daily = WORKOUTS.filter(w => w.daily);
Mine.load(); Profile.load();
let W = workoutById(S.workout) || daily[0];         // the workout that is picked or running
const pick = w => { W = w; S.workout = w.id; };

// ---------- figure: hips, torso angle, hands and feet are given; elbows and knees are solved ----------
const ARM = 19, LEG = 25, TORSO = 36;
const joint = (a, b, l, side) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, r = Math.min(d, 2 * l - .01);
  const end = [a[0] + dx / d * r, a[1] + dy / d * r], h = Math.sqrt(l * l - r * r / 4) * side;
  return [[(a[0] + end[0]) / 2 - dy / d * h, (a[1] + end[1]) / 2 + dx / d * h], end];
};
const mix = (a, b, t) => a + (b - a) * t;
function draw(svg, id, t) {
  const [A, B] = POSES[id], m = k => A[k].map((v, i) => mix(v, (B || A)[k][i], t));
  const hip = m('hip'), lean = mix(A.lean, (B || A).lean, t) * Math.PI / 180;
  const u = [Math.sin(lean), -Math.cos(lean)], sh = [hip[0] + u[0] * TORSO, hip[1] + u[1] * TORSO];
  const nod = mix(A.nod || 0, (B || A).nod || 0, t) * Math.PI / 180, hu = [Math.sin(lean + nod), -Math.cos(lean + nod)];
  const head = [sh[0] + hu[0] * 16, sh[1] + hu[1] * 16];
  const E = A.elbow || [1, 1], K = A.knee || [-1, -1];
  let h1 = m('h1'), h2 = m('h2');
  const reach = a => [sh[0] + Math.sin(a) * ARM * 1.95, sh[1] + Math.cos(a) * ARM * 1.95];
  if (A.circle) { h1 = reach(t * 2 * Math.PI); h2 = reach(t * 2 * Math.PI + Math.PI); }
  if (A.sweep) { const a = mix(A.sweep, B.sweep, t) * Math.PI / 180; h1 = reach(-a); h2 = reach(a); }
  const bow = mix(A.arch || 0, (B || A).arch || 0, t), f1 = m('f1'), f2 = m('f2');
  // A.front is half the width of the shoulders of a figure that faces you. From the side both arms start at one point.
  const beside = (p, k) => [p[0] + (A.front || 0) * k, p[1]], far = A.top || A.front ? '' : 'far';
  const toe = (f, c) => A.toe ? `<line class="${c}" stroke-width="7" x1="${f[0]}" y1="${f[1]}" x2="${f[0] + 10}" y2="120"/>` : '';
  const limb = (from, to, l, s, w, c) => {
    const [j, e] = joint(from, to, l, s);
    return `<polyline class="${c}" stroke-width="${w}" points="${from} ${j} ${e}"/>`;
  };
  svg.innerHTML =
    (A.top ? '' : `<line x1="8" x2="192" y1="124" y2="124" stroke-width="2"/>`) + (A.wall ? `<line x1="${A.wall}" x2="${A.wall}" y1="10" y2="124" stroke-width="3"/>` : '') +
    limb(beside(sh, -1), h2, ARM, E[1], 7, far) + limb(beside(hip, -.5), f2, LEG, K[1], 9, far) + toe(f2, 'far') +
    `<path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="13" d="M${sh} Q${(sh[0] + hip[0]) / 2} ${(sh[1] + hip[1]) / 2 + bow} ${hip}"/>` +
    `<circle cx="${head[0]}" cy="${head[1]}" r="8.5" fill="currentColor"/>` +
    (A.front ? `<polyline stroke-width="9" points="${beside(sh, -1)} ${beside(sh, 1)}"/>` : '') +
    limb(beside(hip, .5), f1, LEG, K[0], 9, '') + toe(f1, '') + limb(beside(sh, 1), h1, ARM, E[0], 7, '');
}
const swing = now => calm.matches ? 1 : (1 - Math.cos(now / 1000 * Math.PI * .8)) / 2;

// ---------- sound ----------
let ac;
function wakeAudio() {
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume().catch(() => {}); } catch {}
}
function tone(f, at = 0, len = .14, vol = .35) {
  if (!S.sound || !ac) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = 'triangle'; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + .02);
}
const cue = {
  tick: () => tone(660), go: () => tone(1175, 0, .5, .45), rest: () => { tone(587, 0, .2); tone(392, .2, .4); },
  half: () => { tone(880, 0, .12); tone(880, .18, .12); }, done: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .16, .45))
};
function say(text) {
  if (!S.sound || !S.voice || !window.speechSynthesis) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; speechSynthesis.speak(u); } catch {}
}
const hush = () => { try { window.speechSynthesis?.cancel(); } catch {} };

// ---------- keep the screen on where the browser allows it ----------
let lock;
async function stayAwake(on) {
  try {
    if (!on) { const l = lock; lock = null; await l?.release(); }
    else if (!lock || lock.released) lock = await navigator.wakeLock.request('screen');
  } catch { lock = null; }
}

// ---------- workout ----------
let steps = [], i = 0, endAt = 0, left = 0, state = 'home', lastSec = -1, halfDone = false;
const skipped = new Set();
const show = s => ({ ...EXERCISES[s.move], ...(isEasy(s.move) && EXERCISES[s.move].easy) });
const pose = s => { const m = EXERCISES[s.move]; return isEasy(s.move) ? m.easy.pose : m.pose; };
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const build = w => [{ kind: 'ready', sec: 5 }, ...stepsOf(w)];
const track = () => { $('track').innerHTML = steps.map(s => `<i class="${s.move ? '' : 'gap'}" style="flex:${s.kind === 'ready' ? 0 : s.sec}"><b></b></i>`).join(''); };
const upNext = () => steps.slice(i + 1).find(s => s.move);

function view(name) {
  state = name;
  for (const v of ['home', 'lib', 'run', 'done']) $(v).hidden = v !== (name === 'paused' ? 'run' : name);
  $('tabs').hidden = !['home', 'lib'].includes(name);
  scrollTo(0, 0);
}
function enter(n, sec, quiet) {
  i = n; skipped.delete(i); const s = steps[i];
  left = (sec ?? s.sec) * 1000; endAt = Date.now() + left; lastSec = -1; halfDone = left <= s.sec * 500;
  if (!quiet) announce(s);
  paint();
}
function announce(s) {
  const n = upNext();
  if (s.move) { cue.go(); say(show(s).name); }
  else if (s.kind === 'rest') { cue.rest(); if (n) say(`Rest. Next, ${show(n).name}`); }
  else if (n) say(`Get ready. ${show(n).name}`);
}
function paint() {
  const s = steps[i], n = upNext(), shown = s.move ? s : n, m = shown && show(shown);
  const kind = { ready: 'rest', rest: 'rest', warm: 'warm', cool: 'warm' }[s.kind] || 'work';
  $('run').dataset.k = kind;
  const moves = steps.filter(x => x.move), at = shown ? moves.indexOf(shown) + 1 : moves.length;
  $('phase').textContent = state === 'paused' ? 'Paused' : { ready: 'Get ready for', rest: n ? 'Rest. Next is' : 'Last rest', warm: 'Warm-up', cool: 'Cool-down' }[s.kind] || (s.round ? `Round ${s.round}` : 'Work');
  $('name').textContent = m ? m.name : 'Breathe';
  $('cue').textContent = m ? m.cue + (shown.half ? ' Switch sides at the beep.' : '') : '';
  const after = s.move ? steps[i + 1] : steps[steps.indexOf(n) + 1];
  const nn = s.move ? n : steps.slice(steps.indexOf(n) + 1).find(x => x.move);
  $('next').textContent = s.move ? (nn ? (after?.kind === 'rest' ? `Then rest ${after.sec} seconds. Next: ` : 'Next: ') : 'Last one') : (shown ? `${shown.sec} seconds of work` : '');
  if (shown && !s.move && ['warm', 'cool'].includes(shown.kind)) $('next').textContent = `${shown.sec} seconds`;
  if (s.move && nn) { const b = document.createElement('b'); b.textContent = show(nn).name; $('next').append(b); }
  $('easy').style.visibility = shown && EXERCISES[shown.move].easy ? 'visible' : 'hidden';
  $('easy').textContent = shown && isEasy(shown.move) ? 'Use the standard version' : 'Make it easier';
  $('pause').textContent = state === 'paused' ? 'Resume' : 'Pause';
  $('mute').textContent = S.sound ? 'Mute' : 'Unmute';
  $('back').disabled = false;
  $('where').dataset.at = `${at} of ${moves.length}`;
  tickView();
}
function tickView() {
  const s = steps[i], sec = Math.max(0, Math.ceil(left / 1000));
  $('clock').textContent = sec >= 100 ? clock(sec) : sec;
  $('drain').style.transform = `scaleY(${Math.max(0, Math.min(1, left / 1000 / s.sec))})`;
  const total = (s.kind === 'ready' ? 0 : sec) + steps.slice(i + 1).reduce((a, x) => a + x.sec, 0);
  for (const [k, b] of [...$('track').children].entries()) b.firstChild.style.width = `${k < i ? 100 : k > i ? 0 : 100 - Math.max(0, left / 10 / s.sec)}%`;
  $('where').textContent = `Move ${$('where').dataset.at}, ${clock(total)} left`;
}
function advance() {
  let over = Math.max(0, Date.now() - endAt);        // carry lost time over if the phone slept
  while (i + 1 < steps.length && over >= steps[i + 1].sec * 1000) { over -= steps[i + 1].sec * 1000; i++; }
  if (i + 1 >= steps.length) return finish();
  enter(i + 1); endAt -= over; left -= over;
}
function tick() {
  if (state !== 'run') return;
  left = endAt - Date.now();
  if (left <= 0) return advance();
  const s = steps[i], sec = Math.ceil(left / 1000);
  if (s.half && !halfDone && left <= s.sec * 500) { halfDone = true; cue.half(); say('Switch sides'); }
  if (sec !== lastSec) { if (sec <= 3 && lastSec !== -1) cue.tick(); lastSec = sec; tickView(); }
}
// The health notice comes up before the first workout on this phone, and again until someone taps I understand.
let agreed = false;
try { agreed = !!localStorage.getItem('workout-care'); } catch {}
const start = () => agreed ? begin() : $('care').showModal();
$('careok').onclick = () => { agreed = true; try { localStorage.setItem('workout-care', '1'); } catch {} $('care').close(); begin(); };
$('carelater').onclick = () => $('care').close();
function begin() {
  wakeAudio(); steps = build(plan(W)); track(); skipped.clear(); view('run'); enter(0); stayAwake(true);
}
let last = null;                                     // id of the workout just logged
function finish() {
  cue.done(); stayAwake(false);
  const of = steps.filter(s => s.move).length, done = of - skipped.size, counts = done * 2 >= of;
  last = counts ? 'w' + Date.now() : null;
  if (counts) Log.save(last, { day: Log.key(new Date(Date.now())), workout: W.id, len: minutesOf(plan(W)), done, of });
  const n = Log.stats().streak;
  say(counts ? `Workout done. ${n > 1 ? `That makes ${n} days in a row.` : 'Day one is in the bag.'}` : 'Workout ended.');
  $('dsum').textContent = `${W.name}, ${minutesOf(plan(W))} minutes. ${done} of ${of} moves done.` + (counts ? '' : ' Finish at least half the moves for it to count toward your streak.');
  $('dtitle').textContent = counts ? `Day ${n}` : 'Workout ended';
  $('feel').hidden = $('undo').hidden = $('dstick').hidden = !counts; $('advice').textContent = ''; $('level').hidden = true;
  for (const b of $('feel').querySelectorAll('button')) b.setAttribute('aria-pressed', false);
  picked = false; week($('dweek')); view('done'); if (counts) confetti();
}
function confetti() {
  if (calm.matches) return;
  const colors = ['--warm2', '--rest2', '--ink', '--panel'];
  $('bits').innerHTML = Array.from({ length: 60 }, (_, k) => `<i style="left:${Math.random() * 100}%;background:var(${colors[k % 4]});animation-delay:${(Math.random() * .7).toFixed(2)}s;animation-duration:${(1.8 + Math.random() * 1.6).toFixed(2)}s;--x:${(Math.random() * 160 - 80).toFixed()}px"></i>`).join('');
  setTimeout(() => $('bits').textContent = '', 4500);
}
// How it felt decides what to suggest, one step at a time, and not in the first two weeks.
let offer = null;
function feel(f) {
  if (!last || !Log.all[last]) return;
  Log.save(last, { ...Log.all[last], feel: f });
  for (const b of $('feel').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.f === f);
  const same = Log.list().filter(e => workoutOf(e) === W), before = same[same.length - 2];
  const ids = [...new Set(stepsOf(plan(W)).filter(s => s.move && EXERCISES[s.move].easy).map(s => s.move))];
  const up = ids.find(isEasy), down = ids.filter(id => !isEasy(id)).pop();
  const [y, m, d] = Log.list()[0].day.split('-').map(Number), ready = new Date(y, m - 1, d + 14, 12);
  let text; offer = null;
  if (f === 'right') text = 'That is the level to stay at.';
  else if (f === 'hard') { offer = down; text = down ? 'Ease one move back and build up again.' : 'Pause or skip whenever you need to. It gets easier with repeats.'; }
  else if (!up) text = 'Every move is already on standard. Go for more controlled reps.';
  else if (Log.day(0) < ready) text = `Good sign. Stay on the easier moves until ${ready.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}, while your joints catch up.`;
  else if (before?.feel === 'easy') { offer = up; text = 'Two easy ones in a row. Time to step up one move.'; }
  else text = `If this workout feels easy next time too, you'll be ready to step up a move.`;
  $('advice').textContent = text; $('level').hidden = !offer;
  if (offer) $('level').textContent = `Switch to ${(isEasy(offer) ? EXERCISES[offer] : EXERCISES[offer].easy).name.toLowerCase()}`;
}
function week(el) {
  const { days, streak, today, count, minutes } = Log.stats(), wd = (Log.day(0).getDay() + 6) % 7;
  const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  el.innerHTML = `<p><b>${!count ? 'Your streak starts today' : streak ? `${streak} day streak` : 'Start a new streak today'}</b>${count ? `<span>${count} workout${count > 1 ? 's' : ''}, ${minutes} minutes</span>` : ''}</p><div>` +
    names.map((n, k) => { const on = days.has(Log.key(Log.day(k - wd))); return `<span class="${on ? 'on' : ''} ${k === wd ? 'now' : ''}" role="img" aria-label="${n}: ${on ? 'done' : k > wd ? 'to come' : 'no workout'}">${on ? '<svg viewBox="0 0 20 20"><path d="M4 11l4 4 8-9"/></svg>' : n[0]}</span>`; }).join('') + '</div>';
}
function pause(on) {
  if (on && state === 'run') { left = Math.max(1, endAt - Date.now()); state = 'paused'; hush(); stayAwake(false); }
  else if (!on && state === 'paused') { wakeAudio(); endAt = Date.now() + left; state = 'run'; stayAwake(true); }
  paint();
}
function jump(d) {
  const was = state;
  if (d > 0) { if (steps[i].move) skipped.add(i); if (i + 1 >= steps.length) return finish(); hush(); state = was; enter(i + 1, null, was === 'paused'); }
  else {                                             // back: restart this step, or go to the one before if it has just begun
    const fresh = steps[i].sec * 1000 - (was === 'run' ? endAt - Date.now() : left) < 3000;
    hush(); enter(fresh ? Math.max(0, i - 1) : i, null, was === 'paused');
  }
}
function home() { hush(); stayAwake(false); view('home'); tab('home'); renderHome(); }

// ---------- start screen ----------
const esc = t => t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const allStd = () => stepsOf(plan(W)).every(s => !s.move || !isEasy(s.move));
let picked = false;                                  // until a workout is picked, take turns through the daily ones
function renderHome() {
  const past = Log.list().filter(e => daily.includes(workoutOf(e))), prev = past[past.length - 1];
  const next = daily[prev ? (daily.indexOf(workoutOf(prev)) + 1) % daily.length : 0], now = plan(W), len = minutesOf(now);
  if (!picked && W !== next) { pick(next); return renderHome(); }
  week($('week'));
  $('all').textContent = allStd() ? 'Make every move easier' : 'Make every move standard';
  $('pick').innerHTML = daily.map(w => `<button id="pick-${w.id}" data-w="${w.id}" aria-pressed="${w === W}"><span class="num">${minutesOf(plan(w))}</span>${w === next && past.length ? 'up next' : 'minutes'}</button>`).join('');
  $('go').textContent = `Start ${len} minutes`;
  $('ltitle').textContent = W.name;
  renderFit(now);
  const groups = [];
  for (const s of stepsOf(now).filter(s => s.move)) {
    const label = { warm: 'Warm-up', cool: 'Cool-down' }[s.kind] || 'Workout';
    let g = groups.find(g => g.label === label); if (!g) groups.push(g = { label, rows: [] });
    const r = g.rows.find(r => r.move === s.move && r.sec === s.sec && r.was?.id === s.was?.id); r ? r.n++ : g.rows.push({ ...s, n: 1 });
  }
  $('moves').innerHTML = groups.map(g => `<h3>${g.label}</h3>` + g.rows.map(r => {
    const m = show(r), e = EXERCISES[r.move].easy;
    return `<div class="row"><svg class="fig" viewBox="0 0 200 130" data-p="${pose(r)}" aria-hidden="true"></svg><div><b>${esc(m.name)}</b><small>${r.sec} seconds${r.n > 1 ? `, ${r.n} times` : ''}. ${esc(m.cue)}</small>${swapped(r)}</div>${e ? `<button data-e="${r.move}" aria-label="${esc(m.name)}: switch to the ${isEasy(r.move) ? 'standard' : 'easier'} version">${isEasy(r.move) ? 'Make standard' : 'Make easier'}</button>` : '<span></span>'}</div>`;
  }).join('')).join('');
  for (const v of $('moves').querySelectorAll('svg')) draw(v, v.dataset.p, 1);
}
// Says what the profile changed, with a way to undo each swap or all of it.
const swapped = r => r.was ? `<button class="swap" data-keep="${r.was.id}">In place of ${esc(EXERCISES[r.was.id].name.toLowerCase())}: ${r.was.why}. <u>Put it back</u></button>`
  : kept().includes(r.move) && !S.nofit ? `<button class="swap" data-keep="${r.move}">You put this back. <u>Swap it again</u></button>` : '';
function renderFit(now) {
  const { level, goal, avoid } = Profile.me, on = !S.nofit, n = new Set(stepsOf(now).filter(s => s.was).map(s => s.was.id)).size, gone = on ? new Set(W.blocks.flatMap(b => b.exercises)).size - new Set(now.blocks.flatMap(b => b.exercises.map((e, k) => b.was?.[k]?.id || e))).size : 0;
  const some = WORKOUTS.includes(W) && (level || Fit.SWAPS[goal] || Object.keys(Fit.out(avoid)).length);
  $('fitbox').hidden = !some;
  $('fit').innerHTML = !some ? '' : !on ? 'Your profile is not used in this workout.' : now.stuck ? '<b>Every main move here uses something you want to avoid, so none were swapped for that.</b> Skip what you need to, or build your own workout.'
    : [n && `${n} ${n > 1 ? 'moves' : 'move'} swapped`, gone && `${gone} left out`, level === 'fresh' && 'a little more rest', level === 'active' ? 'moves start on standard' : level && 'moves start on easier'].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase()) + '.' + (n || gone ? ' See the list below.' : '');
  $('start').textContent = on && level === 'active' ? 'You need no equipment. You said you are already active, so moves start on the standard version. Make any of them easier whenever you like.' : 'You need no equipment. Moves start on the easier version, which suits your first two weeks. After that, switch one or two at a time to standard.';
}
const flip = id => { S.std[id] = isEasy(id); store.set(); };
$('all').onclick = () => { const on = !allStd(); for (const s of stepsOf(plan(W))) if (s.move) S.std[s.move] = on; store.set(); renderHome(); };

$('pick').onclick = e => { const b = e.target.closest('button'); if (b) { pick(workoutById(b.dataset.w)); picked = true; store.set(); renderHome(); $('pick-' + W.id).focus(); } };
$('moves').onclick = e => {
  const k = e.target.closest('[data-keep]')?.dataset.keep;
  if (k) { S.kept = { reason: reason(), ids: kept().includes(k) ? kept().filter(x => x !== k) : [...kept(), k] }; store.set(); renderHome(); return $('moves').querySelector(`[data-keep="${k}"]`)?.focus(); }
  const b = e.target.closest('[data-e]'); if (b) { const id = b.dataset.e; flip(id); renderHome(); $('moves').querySelector(`[data-e="${id}"]`).focus(); } };
$('go').onclick = start;
$('pause').onclick = () => pause(state === 'run');
$('skip').onclick = () => jump(1);
$('back').onclick = () => jump(-1);
$('end').onclick = home; $('again').onclick = home;
$('feel').onclick = e => { const b = e.target.closest('button'); if (b) feel(b.dataset.f); };
$('level').onclick = () => { flip(offer); $('level').hidden = true; $('advice').textContent = `Done. Next time: ${show({ move: offer }).name}.`; };
$('undo').onclick = () => { Log.drop(last); last = null; home(); };
$('mute').onclick = () => { S.sound = !S.sound; if (!S.sound) hush(); else { wakeAudio(); cue.tick(); } store.set(); paint(); };
$('easy').onclick = () => { const s = steps[i].move ? steps[i] : upNext(); if (s) { flip(s.move); paint(); } };
// ---------- the libraries ----------
// trail holds the open library screens, the last one showing. at is how far it was scrolled when left.
let trail = [], focusOn = '';
const tab = name => { for (const b of $('tabs').children) b.dataset.t === name ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); };
const fig = (p, more = '') => `<svg class="fig" viewBox="0 0 200 130" data-p="${p}" aria-hidden="true"${more}></svg>`;
const item = (go, id, p, name, text, end = '') => `<button class="item" data-go="${go}" data-id="${id}">${p ? fig(p) : end}<span><b>${esc(name)}</b><small>${esc(text)}</small></span></button>`;
const minutes = w => `<i class="num">${minutesOf(w)}<small>min</small></i>`;
const works = e => e.muscles.map((m, k) => k ? m[0].toLowerCase() + m.slice(1) : m).join(', ');
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const about = w => w.about || count(w.blocks.reduce((a, b) => a + b.exercises.length, 0), 'exercise') + ', ' + count(Math.max(...w.blocks.map(b => b.rounds || 1)), 'round');
const listed = w => item('workout', w.id, '', w.name, about(w), minutes(w));
const chips = () => `<div class="chips" role="group" aria-label="Show">${['All', ...FOCUS].map(f => `<button data-f="${f}" aria-pressed="${f === (focusOn || 'All')}">${f}</button>`).join('')}</div>`;
const byFocus = row => FOCUS.filter(f => !focusOn || f === focusOn).map(f => `<h2>${f}</h2>` + Object.entries(EXERCISES).filter(([, e]) => e.focus === f).map(row).join('')).join('');
const isMine = id => Mine.all.some(w => w.id === id);

// ---------- the workout builder ----------
// S.draft is the workout being built. It is kept until saved or discarded, so leaving the screen loses nothing.
const part = kind => S.draft.blocks.find(b => b.kind === kind);
const newDraft = from => ({ id: 'my-' + Date.now(), name: from ? `My ${from.name.toLowerCase()}`.slice(0, 40) : '',
  blocks: Object.keys(KINDS).map(kind => ({ kind, rounds: 1, work: 30, rest: kind === 'work' ? 10 : 0, exercises: [], ...structuredClone(from?.blocks.find(b => b.kind === kind)) })) });
const editDraft = w => ({ ...newDraft(w), id: w.id, name: w.name });
const drafted = () => ({ ...S.draft, blocks: S.draft.blocks.filter(b => b.exercises.length) });
const ICON = { up: 'M4 12l6-6 6 6', down: 'M4 8l6 6 6-6', out: 'M5 5l10 10M15 5L5 15' };
const partBtn = (act, kind, n, label, off) => `<button id="b-${act}-${kind}-${n}" data-act="${act}" data-kind="${kind}" data-n="${n}" aria-label="${esc(label)}"${off ? ' disabled' : ''}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="${ICON[act]}"/></svg></button>`;
const stepper = (kind, k, label, text) => {
  const v = part(kind)[k], [lo, hi] = LIMITS[k], btn = (act, sign, off) => `<button id="b-${act}-${kind}-${k}" data-act="${act}" data-kind="${kind}" data-n="${k}" aria-label="${label}: ${act}"${off ? ' disabled' : ''}>${sign}</button>`;
  return `<div class="step"><span>${label}</span>${btn('less', '−', v <= lo)}<output>${text(v)}</output>${btn('more', '+', v >= hi)}</div>`;
};
const secs = v => v ? `${v} sec` : 'None';
function change(b) {                                 // a tap on one of the builder's buttons
  const { act, kind, n } = b.dataset, p = part(kind), list = p?.exercises;
  if (act === 'less' || act === 'more') { const [lo, hi, by] = LIMITS[n]; p[n] = Math.min(hi, Math.max(lo, p[n] + (act === 'more' ? by : -by))); }
  if (act === 'out') list.splice(+n, 1);
  if (act === 'up' || act === 'down') { const to = +n + (act === 'up' ? -1 : 1); [list[n], list[to]] = [list[to], list[n]]; }
  if ((act === 'put' || act === 'again') && list.length < 20) list.push(n);
  if (act === 'drop') list.splice(list.lastIndexOf(n), 1);
  store.set(); renderLib();
  // keep the focus on the same exercise when it moves
  const at = act === 'up' ? +n - 1 : act === 'down' ? +n + 1 : n, back = [$(`b-${act}-${kind}-${at}`), $(b.id), $(`b-put-${kind}-${n}`), $(`b-${act === 'up' ? 'down' : 'up'}-${kind}-${at}`), $('ltop').querySelector('h1')].find(x => x && !x.disabled);
  back.focus({ preventScroll: true });
}
const screens = {
  workouts: () => [`<h1>Workouts</h1><p>Pick one to start, or put together your own.</p>${S.draft ? '' : '<div class="acts"><button class="solid" data-act="new">Build a workout</button></div>'}`,
    (S.draft ? `<h2>Not saved yet</h2><div class="acts"><button data-go="edit" data-id="">Continue ${esc(S.draft.name || 'your workout')}</button><button data-act="discard">Discard it</button></div>` : '') +
    (Mine.all.length ? `<h2>Yours</h2>${Mine.all.map(listed).join('')}` : '') + [['Daily', true], ['Anytime', false]].map(([title, on]) => `<h2>${title}</h2>` + WORKOUTS.filter(w => !!w.daily === on).map(plan).map(listed).join('')).join('')],
  workout(id) {
    const w = plan(workoutById(id));
    return [`<h1>${esc(w.name)}</h1><p>${esc(about(w))}</p><button class="solid" id="lgo" data-id="${id}">Start ${count(minutesOf(w), 'minute')}</button>
      <div class="acts">${isMine(id) ? '<button data-act="edit">Change it</button><button data-act="delete">Delete it</button>' : '<button data-act="copy">Copy and change it</button>'}</div>`,
      w.blocks.map(b => `<h2>${KINDS[b.kind]}</h2><p class="how">${[b.rounds > 1 && count(b.rounds, 'round'), `${b.work} seconds each`, b.rest && `${b.rest} seconds rest`].filter(Boolean).join(', ')}</p>` +
        b.exercises.map(e => { const m = show({ move: e }); return item('exercise', e, m.pose, m.name, works(EXERCISES[e])); }).join('')).join('')];
  },
  exercises: () => [`<h1>Exercises</h1>${chips()}`, byFocus(([id, e]) => item('exercise', id, e.pose, e.name, works(e)))],
  edit() {
    const w = drafted(), sec = stepsOf(w).reduce((a, s) => a + s.sec, 0), long = sec > 180 * 60;
    return [`<h1>${isMine(w.id) ? 'Change your workout' : 'Build a workout'}</h1><label class="field">Name<input id="wname" maxlength="40" autocomplete="off" placeholder="My workout" value="${esc(S.draft.name)}"></label>
      <div class="save"><p>${long ? 'Keep it under 3 hours' : 'Total time'}<b class="num">${clock(sec)}</b></p><button class="solid" id="save" data-act="save"${sec && !long ? '' : ' disabled'}>Save</button></div>`,
      Object.entries(KINDS).map(([kind, title]) => {
        const list = part(kind).exercises;
        return `<h2>${title}</h2>` + list.map((e, n) => { const m = show({ move: e }); return `<div class="part">${fig(m.pose)}<b>${esc(m.name)}</b><div>${partBtn('up', kind, n, `Move ${m.name} up`, !n)}${partBtn('down', kind, n, `Move ${m.name} down`, n === list.length - 1)}${partBtn('out', kind, n, `Remove ${m.name}`)}</div></div>`; }).join('') +
          `<button class="add" id="add-${kind}" data-go="choose" data-id="${kind}">Add exercises</button>` +
          (list.length ? stepper(kind, 'work', 'Each exercise', secs) + stepper(kind, 'rest', 'Rest after each', secs) + stepper(kind, 'rounds', 'Rounds', v => v) : '');
      }).join('')];
  },
  choose(kind) {
    const list = part(kind).exercises;
    return [`<h1>Add to ${KINDS[kind].toLowerCase()}</h1><p>${list.length >= 20 ? 'That is the most one part can hold.' : 'Tap an exercise to add it. Use − to take it out again, or + to do it more than once.'}</p>${chips()}`,
      byFocus(([id, e]) => {
        const n = list.filter(x => x === id).length, btn = (act, sign, label, off) => `<button id="b-${act}-${kind}-${id}" data-act="${act}" data-kind="${kind}" data-n="${id}" aria-label="${esc(label)}"${off ? ' disabled' : ''}>${sign}</button>`;
        return `<div class="pickable"><button class="item" id="b-put-${kind}-${id}" data-act="put" data-kind="${kind}" data-n="${id}">${fig(e.pose)}<span><b>${esc(e.name)}</b><small>${esc(works(e))}</small></span>${n ? '' : '<i aria-hidden="true">+</i>'}</button>` +
          (n ? `<div>${btn('drop', '−', `Take out one: ${e.name}`)}<output aria-label="Times added">${n}</output>${btn('again', '+', `Add one more: ${e.name}`, list.length >= 20)}</div>` : '') + '</div>';
      })];
  },
  exercise(id) {
    const e = EXERCISES[id], m = show({ move: id }), used = [...WORKOUTS, ...Mine.all].map(plan).filter(w => w.blocks.some(b => b.exercises.includes(id)));
    return [`<h1>${esc(m.name)}</h1>${fig(m.pose, ' id="lfig"')}` + (e.easy ? `<div class="two level" role="group" aria-label="Version used in your workouts"><button data-std="" aria-pressed="${isEasy(id)}">Easier</button><button data-std="1" aria-pressed="${!isEasy(id)}">Standard</button></div><p>${isEasy(id) ? `This is the easier version of: ${esc(e.name)}. ` : ''}Your workouts use the version you pick here.</p>` : ''),
      `<h2>How to do it</h2><ol>${m.how.map(t => `<li>${esc(t)}</li>`).join('')}</ol><h2>Works</h2><p>${esc(works(e))}</p>` +
      (used.length ? `<h2>In these workouts</h2>` + used.map(listed).join('') : '')];
  }
};
// ---------- profile, and what Pro will add ----------
const feet = () => { const n = Math.round(Profile.me.cm / 2.54); return Profile.me.cm ? [Math.floor(n / 12), n % 12] : ['', '']; };
const field = (id, label, value, more = '', unit = '') => `<label class="field">${label}<span class="unit"><input class="inp" id="${id}" value="${esc(String(value ?? ''))}" autocomplete="off" ${more}>${unit && `<i>${unit}</i>`}</span></label>`;
const digits = 'inputmode="decimal" maxlength="6"', wrong = id => `<p class="bad" id="bad-${id}" role="status"></p>`;
const options = (k, label, from) => `<h2 id="l-${k}">${label}</h2><div class="chips" role="group" aria-labelledby="l-${k}">${Object.entries(from).map(([v, t]) => `<button id="me-${k}-${v}" data-me="${k}" data-v="${v}" aria-pressed="${[Profile.me[k]].flat().includes(v)}">${t}</button>`).join('')}</div>`;
const setting = (id, label, on, off) => `<label><input type="checkbox" id="${id}"${on ? ' checked' : ''}${off ? ' disabled' : ''}>${label}</label>`;
const says = t => t ? `<p>${t}</p>` : '', effect = t => says(t && (S.nofit ? 'Changes nothing while fitting is off in Settings.' : t));
const outs = () => {                                 // what was understood from the text about injuries
  if (S.nofit) return 'Changes nothing while fitting is off in Settings.';
  if (!Profile.me.avoid) return 'Name a move or a body part, such as push-ups or left knee.';
  const names = Object.keys(Fit.out(Profile.me.avoid)).filter(id => !kept().includes(id)).map(id => EXERCISES[id].name.toLowerCase());
  return names.length || kept().length ? `Kept out of the daily workouts: ${names.join(', ') || 'none, because you put them back'}. This is a best guess from your words, not medical advice, so check what is left.` : 'No move or body part recognized, so this changes nothing. Try words such as push-ups or knee.';
};
Object.assign(screens, {
  profile() {
    const me = Profile.me, m = Profile.metric, [ft, inch] = feet(), unit = (v, t) => `<button id="me-units-${v}" data-me="units" data-v="${v}" aria-pressed="${m === (v === 'metric')}">${t}</button>`;
    return ['<h1>Profile</h1><p>Fill in what you like. It all stays on this phone.</p>' + (PRO.link ? `<div class="acts"><a class="btn solid" href="${PRO.link}" target="_blank" rel="noopener">Upgrade to Pro</a></div>` : ''),
      `<h2>About you</h2>${field('who', 'Name', me.name, 'maxlength="40"')}${field('born', 'Birth year', me.born, 'inputmode="numeric" maxlength="4"')}${wrong('born')}
      <h2>Height and weight</h2><div class="two level" role="group" aria-label="Units">${unit('us', 'Feet, pounds')}${unit('metric', 'Metric')}</div>
      ${m ? field('cm', 'Height', me.cm && Math.round(me.cm), digits, 'cm') : `<div class="pair">${field('ft', 'Height', ft, 'inputmode="numeric" maxlength="1" aria-label="Height, feet"', 'ft')}${field('inch', '&nbsp;', inch, 'inputmode="numeric" maxlength="2" aria-label="Height, inches"', 'in')}</div>`}${wrong('cm')}
      ${field('kg', 'Weight', me.kg && (m ? me.kg : Math.round(me.kg / .45359237)), digits, m ? 'kg' : 'lb')}${wrong('kg')}` +
      options('goal', 'Main goal', Profile.GOALS) + effect(Fit.GOAL[me.goal]) + options('level', 'Where you are now', Profile.LEVELS) + effect(Fit.LEVEL[me.level]) + options('gear', 'Equipment you have', Profile.GEAR) + says(me.gear && (me.gear.includes('none') ? 'Every move works without equipment.' : 'No moves use equipment yet, so this changes nothing for now.')) +
      `<h2 id="l-avoid">Injuries or moves to avoid</h2><textarea id="avoid" aria-labelledby="l-avoid" maxlength="300">${esc(me.avoid || '')}</textarea><p id="outs" role="status">${esc(outs())}</p>
      <p class="note">Changes save as you type. To take everything to another phone, use the backup below.</p>
      <div class="acts"><button data-me="clear">Clear my profile</button></div><div id="here"></div>
      <div id="meend"><p id="mesaved"></p><button class="solid" data-go="home">Back to today</button></div>`];
  },
  settings: () => ['<h1>Settings</h1>', `<div class="opts">${setting('fitted', 'Fit workouts to my profile', !S.nofit)}${setting('snd', 'Sound', S.sound)}${setting('voice', 'Say the exercise names', S.voice, !S.sound)}</div>
    <p class="note">Fitting uses the level, goal and injuries in your profile. If you hear nothing, turn up your phone's media volume.</p>
    <div class="acts"><button data-go="profile">Edit my profile</button></div>`],
  about: () => ['<h1>About</h1><p>Daily Calisthenics. Stick with it.</p>', `<h2>Health and safety</h2>${$('caretext').innerHTML}<p>Fitting workouts to your profile uses simple rules. It can't tell whether an exercise is safe for you.</p>
    <h2>Version</h2><p id="version">${esc(document.querySelector('meta[name=version]').content)}</p>
    <h2>Free and open source</h2><p>Anyone can read the code, suggest a change or build on it. <a href="https://github.com/micahmount/daily-calisthenics-for-longevity">See the code</a></p>
    <h2>Your data</h2><p>Your workouts and profile stay on this phone.${FEEDBACK.url ? ' The only thing the app sends is feedback you write yourself.' : ''}</p>`],
  feedback: () => ['<h1>Feedback</h1><p>Say what you like, what gets in your way or what is missing. We make our best effort to read every message, and to respond when you ask for a reply.</p>', note.sent
    ? '<h2 class="sent" id="fbdone" tabindex="-1">Thank you</h2><p>Your feedback was sent.</p><div class="acts"><button id="fbmore">Write more</button><button class="solid" data-go="home">Back to today</button></div>'
    : `<label class="field">Your feedback<textarea id="fbtext" maxlength="1000"${note.busy ? ' readonly' : ''}>${esc(note.text)}</textarea></label>
      <label class="field">Your email, if you want a reply<input class="inp" id="fbemail" type="email" inputmode="email" autocomplete="email" maxlength="254" value="${esc(note.email)}"${note.busy ? ' readonly' : ''}></label>
      <button class="solid" id="fbsend"${note.busy ? ' disabled' : ''}>Send</button><p id="fbmsg" role="status">${note.busy ? 'One moment.' : ''}</p>
      <p class="note">Your email is optional and used only to reply. Without it your feedback is anonymous: only your words and the app's version are sent.</p>`]
});
// What is being written on the Feedback screen. It is kept while the app is open, so a look at another screen or a failed try loses nothing.
const note = { text: '', email: '', busy: false, sent: false };
async function sendNote() {
  const text = note.text.trim(), email = note.email.trim();
  if (!text) { $('fbmsg').textContent = 'Write something first.'; return $('fbtext').focus(); }
  if (!$('fbemail').checkValidity()) { $('fbmsg').textContent = BAD_EMAIL; return $('fbemail').focus(); }
  note.busy = true; $('fbsend').disabled = $('fbtext').readOnly = $('fbemail').readOnly = true; $('fbmsg').textContent = 'One moment.';
  const error = await FEEDBACK.send(text, email), here = state === 'lib' && trail[trail.length - 1].go === 'feedback';
  note.busy = false; if (!error) note.text = note.email = '';
  if (!here) return;
  note.sent = !error; renderLib(); note.sent = false;      // the thank-you shows once, the next visit starts fresh
  if (error) $('fbmsg').textContent = error; else $('fbdone').focus();
}
$('feedback').hidden = !FEEDBACK.url;
const fromHome = go => { trail = [{ go: 'home' }]; openLib(go); };
$('menu').addEventListener('beforetoggle', e => {   // right under its button
  if (e.newState !== 'open') return;
  const r = $('more').getBoundingClientRect(); $('menu').style.top = `${r.bottom + scrollY + 4}px`; $('menu').style.left = `${r.right - 210}px`;
});
$('menu').onclick = e => { const go = e.target.closest('button')?.dataset.m; if (go) { $('menu').hidePopover(); fromHome(go); } };
$('fitset').onclick = () => fromHome('settings');
// Turns what is in a box into what is saved. Undefined clears it.
const typed = id => {
  const v = $(id).value.trim().replace(',', '.'), n = v === '' ? undefined : /^\d+(\.\d+)?$/.test(v) ? +v : NaN;
  if (id === 'born') return { born: n };
  if (id === 'cm') return { cm: n };
  if (id === 'kg') return { kg: Profile.metric || n === undefined ? n : n * .45359237 };
  const [f, i] = ['ft', 'inch'].map(x => $(x).value.trim());                  // inches may be left out, feet may not
  return { cm: f === '' && i === '' ? undefined : /^\d$/.test(f) && /^\d*$/.test(i) && +i < 12 ? (f * 12 + +i) * 2.54 : NaN };
};
// The last line of the profile. It only says saved about what really was.
const LOOK = { born: 'birth year', cm: 'height', kg: 'weight' };
function saySaved() {
  if (!$('mesaved')) return;
  const off = [['born', 'born'], [Profile.metric ? 'cm' : 'ft', 'cm'], ['kg', 'kg']].filter(([id, k]) => typed(id)[k] !== undefined && !(k in Profile.me)).map(([, k]) => LOOK[k]);
  $('mesaved').textContent = Profile.failed ? "This phone didn't let the app save your profile." : off.length ? `Not saved yet: your ${off.join(' and ')}. Check what you typed above.`
    : Profile.filled ? 'Your profile has been saved.' : 'Nothing filled in yet. What you add is saved right away.';
}
$('lib').addEventListener('input', e => {
  const { id, value } = e.target;
  if (id === 'fbtext') note.text = value;
  else if (id === 'fbemail') note.email = value;
  else if (id === 'who') Profile.save({ name: value });
  else if (id === 'avoid') { Profile.save({ avoid: value }); $('outs').textContent = outs(); }
  else if (['born', 'cm', 'kg', 'ft', 'inch'].includes(id)) { Profile.save(typed(id)); $(`bad-${id === 'ft' || id === 'inch' ? 'cm' : id}`).textContent = ''; }
  saySaved();
});
$('lib').addEventListener('change', e => {
  const { id, checked } = e.target;
  if (id === 'fitted') { if (checked) { delete S.nofit; delete S.kept; } else S.nofit = true; }
  if (id === 'snd') S.sound = checked;
  if (id === 'voice') S.voice = checked;
  if (['fitted', 'snd', 'voice'].includes(id)) { store.set(); renderLib(); return $(id).focus({ preventScroll: true }); }
  if (!['born', 'cm', 'kg', 'ft', 'inch'].includes(id)) return;
  const [[k, v]] = Object.entries(typed(id)), half = id === 'ft' || id === 'inch' && e.relatedTarget?.id === 'ft';
  if (v !== undefined && !(k in Profile.me) && !(half && $('inch').value === '')) $(`bad-${k}`).textContent = { born: 'Enter a year, such as 1985.', cm: 'Check your height.', kg: 'Check your weight.' }[k];
});
function choose(b) {                                 // a tap on one of the profile's buttons
  const { me: k, v } = b.dataset, now = Profile.me[k];
  if (k === 'clear') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to clear it'; return; } Profile.clear(); renderLib(); scrollTo(0, 0); return $('ltop').querySelector('h1').focus({ preventScroll: true }); }
  if (k === 'gear') Profile.save({ gear: now?.includes(v) ? now.filter(x => x !== v) : v === 'none' ? [v] : [...now || [], v] });
  else Profile.save({ [k]: k !== 'units' && now === v ? undefined : v });
  // Someone who says they are active means every move, also the ones once switched back to easier.
  if (k === 'level' && Profile.me.level === 'active') { for (const id in S.std) if (!S.std[id]) delete S.std[id]; store.set(); }
  renderLib(); $(b.id).focus({ preventScroll: true });
}

const backup = $('backup');                          // one element that moves in and out, so it keeps its text and its buttons
function renderLib() {
  const here = trail[trail.length - 1], { go, id } = here, [top, list] = screens[go](id), from = trail[trail.length - 2];
  $('ltop').innerHTML = (from ? `<button id="up">${here.go === 'choose' ? 'Done' : `Back to ${from.go === 'home' ? 'today' : from.go}`}</button>` : '') + top;
  backup.remove(); $('llist').innerHTML = list; $('here')?.replaceWith(backup); saySaved();
  for (const v of $('lib').querySelectorAll('svg[data-p]')) draw(v, v.dataset.p, 1);
}
function openLib(go, id) {
  if (trail.length) trail[trail.length - 1].at = scrollY;
  trail.push({ go, id }); renderLib(); view('lib');
  const h = $('ltop').querySelector('h1'); h.tabIndex = -1; h.focus({ preventScroll: true });
}
$('tabs').onclick = e => {
  const t = e.target.closest('button')?.dataset.t; if (!t) return;
  trail = []; focusOn = ''; if (t === 'home') return home();
  tab(t); openLib(t);
};
function act(b, here) {
  const w = workoutById(here.id), a = b.dataset.act;
  if ((a === 'copy' || a === 'edit') && S.draft && S.draft.id !== w.id && !b.dataset.sure) {
    b.dataset.sure = 1; b.textContent = 'Tap again to replace your unsaved workout'; return;
  }
  if (a === 'new') { S.draft = newDraft(); store.set(); openLib('edit'); }
  else if (a === 'copy') { S.draft = newDraft(plan(w)); store.set(); openLib('edit'); }
  else if (a === 'edit') { if (S.draft?.id !== w.id) S.draft = editDraft(w); store.set(); openLib('edit'); }
  else if (a === 'discard' || a === 'delete') {      // both ask for a second tap
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = a === 'delete' ? 'Tap again to delete' : 'Tap again to discard'; return; }
    if (a === 'discard') { delete S.draft; store.set(); renderLib(); return; }
    Mine.drop(w.id); if (S.draft?.id === w.id) delete S.draft; if (W === w) { pick(daily[0]); picked = false; } store.set();
    trail = []; openLib('workouts');
  }
  else if (a === 'save') {
    const saved = Mine.save(drafted()); delete S.draft; if (W.id === saved.id) W = saved; store.set();
    trail = [{ go: 'workouts' }]; openLib('workout', saved.id);
  }
  else change(b);
}
$('lib').oninput = e => { if (e.target.id === 'wname') { S.draft.name = e.target.value; store.set(); } };
$('lib').onclick = e => {
  const b = e.target.closest('button'), here = trail[trail.length - 1]; if (!b) return;
  if (b.id === 'up') { trail.pop(); if (trail[trail.length - 1].go === 'home') { trail = []; return home(); } renderLib(); scrollTo(0, trail[trail.length - 1].at || 0); }
  else if (b.id === 'fbsend') sendNote();
  else if (b.id === 'fbmore') { renderLib(); $('fbtext').focus(); }
  else if (b.id === 'lgo') { pick(workoutById(b.dataset.id)); picked = true; store.set(); start(); }
  else if (b.dataset.go === 'home') { trail = []; home(); }
  else if (b.dataset.go) { if (b.dataset.go === 'choose') focusOn = b.dataset.id === 'work' ? '' : 'Warm-up and stretch'; openLib(b.dataset.go, b.dataset.id); }
  else if (b.dataset.me) choose(b);
  else if (b.dataset.act) act(b, here);
  else if ('f' in b.dataset) { focusOn = b.dataset.f === 'All' ? '' : b.dataset.f; renderLib(); $('ltop').querySelector(`[data-f="${b.dataset.f}"]`).focus(); }
  else if ('std' in b.dataset) { S.std[here.id] = !!b.dataset.std; store.set(); renderLib(); $('ltop').querySelector(`[data-std="${b.dataset.std}"]`).focus(); }
};
addEventListener('keydown', e => {
  if (!['run', 'paused'].includes(state) || e.target.closest?.('button') && e.key === ' ') return;
  if (e.key === ' ') { e.preventDefault(); pause(state === 'run'); }
  if (e.key === 'ArrowRight') jump(1);
  if (e.key === 'ArrowLeft') jump(-1);
  if (e.key === 'm') $('mute').click();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && state === 'run') { stayAwake(true); wakeAudio(); tick(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && state === 'home') renderHome(); });
setInterval(tick, 100);
requestAnimationFrame(function frame(now) {
  const t = swing(now);
  if (state === 'home') draw($('hero'), HERO, t);
  else if (state === 'run') { const s = steps[i].move ? steps[i] : upNext(); draw($('fig'), s ? pose(s) : 'stand', t); }
  else if (state === 'lib' && $('lfig')) draw($('lfig'), $('lfig').dataset.p, t);
  else if (state === 'done') draw($('dfig'), 'cheer', t);
  requestAnimationFrame(frame);
});

Log.load(); renderHome();
Log.on = () => {
  if (state === 'home') renderHome();
  else if (state === 'lib' && backup.isConnected) { const id = document.activeElement?.id; renderLib(); if (id) $(id)?.focus({ preventScroll: true }); }   // a backup can fill in the profile
  else if (state === 'done') week($('dweek'));
};
}

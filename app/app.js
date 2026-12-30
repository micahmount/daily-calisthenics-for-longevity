// The timer and the screens. The content lives in exercises.js, workouts.js and poses.js.
{
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const store = {
  get() { try { return JSON.parse(localStorage.getItem('workout-timer')) || {}; } catch { return {}; } },
  set() { try { localStorage.setItem('workout-timer', JSON.stringify(S)); } catch {} }
};
// std lists the moves switched to the standard version; everything else runs the easier one.
const S = Object.assign({ sound: true, voice: true, std: {} }, store.get());
const isEasy = id => !!EXERCISES[id].easy && !S.std[id];
const daily = WORKOUTS.filter(w => w.daily);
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
  const toe = (f, c) => A.toe ? `<line class="${c}" stroke-width="7" x1="${f[0]}" y1="${f[1]}" x2="${f[0] + 10}" y2="120"/>` : '';
  const limb = (from, to, l, s, w, c) => {
    const [j, e] = joint(from, to, l, s);
    return `<polyline class="${c}" stroke-width="${w}" points="${from} ${j} ${e}"/>`;
  };
  svg.innerHTML =
    (A.top ? '' : `<line x1="8" x2="192" y1="124" y2="124" stroke-width="2"/>`) + (A.wall ? `<line x1="${A.wall}" x2="${A.wall}" y1="10" y2="124" stroke-width="3"/>` : '') +
    limb(sh, h2, ARM, E[1], 7, A.top ? '' : 'far') + limb(hip, f2, LEG, K[1], 9, A.top ? '' : 'far') + toe(f2, 'far') +
    `<path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="13" d="M${sh} Q${(sh[0] + hip[0]) / 2} ${(sh[1] + hip[1]) / 2 + bow} ${hip}"/>` +
    `<circle cx="${head[0]}" cy="${head[1]}" r="8.5" fill="currentColor"/>` +
    limb(hip, f1, LEG, K[0], 9, '') + toe(f1, '') + limb(sh, h1, ARM, E[0], 7, '');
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
function start() {
  wakeAudio(); steps = build(W); track(); skipped.clear(); view('run'); enter(0); stayAwake(true);
}
let last = null;                                     // id of the workout just logged
function finish() {
  cue.done(); stayAwake(false);
  const of = steps.filter(s => s.move).length, done = of - skipped.size, counts = done * 2 >= of;
  last = counts ? 'w' + Date.now() : null;
  if (counts) Log.save(last, { day: Log.key(new Date(Date.now())), workout: W.id, len: minutesOf(W), done, of });
  const n = Log.stats().streak;
  say(counts ? `Workout done. ${n > 1 ? `That makes ${n} days in a row.` : 'Day one is in the bag.'}` : 'Workout ended.');
  $('dsum').textContent = `${W.name}, ${minutesOf(W)} minutes. ${done} of ${of} moves done.` + (counts ? '' : ' Finish at least half the moves for it to count toward your streak.');
  $('dtitle').textContent = !counts ? 'Workout ended' : n > 1 ? `${n} days in a row` : 'Workout done';
  $('feel').hidden = $('undo').hidden = !counts; $('advice').textContent = ''; $('level').hidden = true;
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
  const ids = [...new Set(stepsOf(W).filter(s => s.move && EXERCISES[s.move].easy).map(s => s.move))];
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
const allStd = () => stepsOf(W).every(s => !s.move || !isEasy(s.move));
let picked = false;                                  // until a workout is picked, take turns through the daily ones
function renderHome() {
  const past = Log.list().filter(e => daily.includes(workoutOf(e))), prev = past[past.length - 1];
  const next = daily[prev ? (daily.indexOf(workoutOf(prev)) + 1) % daily.length : 0], len = minutesOf(W);
  if (!picked && W !== next) { pick(next); return renderHome(); }
  week($('week'));
  $('all').textContent = allStd() ? 'Make every move easier' : 'Make every move standard';
  $('pick').innerHTML = daily.map(w => `<button id="pick-${w.id}" data-w="${w.id}" aria-pressed="${w === W}"><span class="num">${minutesOf(w)}</span>${w === next && past.length ? 'up next' : 'minutes'}</button>`).join('');
  $('go').textContent = `Start ${len} minutes`;
  $('snd').checked = S.sound; $('voice').checked = S.voice; $('voice').disabled = !S.sound;
  $('ltitle').textContent = W.name;
  const groups = [];
  for (const s of stepsOf(W).filter(s => s.move)) {
    const label = { warm: 'Warm-up', cool: 'Cool-down' }[s.kind] || 'Workout';
    let g = groups.find(g => g.label === label); if (!g) groups.push(g = { label, rows: [] });
    const r = g.rows.find(r => r.move === s.move && r.sec === s.sec); r ? r.n++ : g.rows.push({ ...s, n: 1 });
  }
  $('moves').innerHTML = groups.map(g => `<h3>${g.label}</h3>` + g.rows.map(r => {
    const m = show(r), e = EXERCISES[r.move].easy;
    return `<div class="row"><svg class="fig" viewBox="0 0 200 130" data-p="${pose(r)}" aria-hidden="true"></svg><div><b>${esc(m.name)}</b><small>${r.sec} seconds${r.n > 1 ? `, ${r.n} times` : ''}. ${esc(m.cue)}</small></div>${e ? `<button data-e="${r.move}" aria-label="${esc(m.name)}: switch to the ${isEasy(r.move) ? 'standard' : 'easier'} version">${isEasy(r.move) ? 'Make standard' : 'Make easier'}</button>` : '<span></span>'}</div>`;
  }).join('')).join('');
  for (const v of $('moves').querySelectorAll('svg')) draw(v, v.dataset.p, 1);
}
const flip = id => { S.std[id] = !S.std[id]; store.set(); };
$('all').onclick = () => { const on = !allStd(); for (const s of stepsOf(W)) if (s.move) S.std[s.move] = on; store.set(); renderHome(); };

$('pick').onclick = e => { const b = e.target.closest('button'); if (b) { pick(workoutById(b.dataset.w)); picked = true; store.set(); renderHome(); $('pick-' + W.id).focus(); } };
$('moves').onclick = e => { const b = e.target.closest('[data-e]'); if (b) { const id = b.dataset.e; flip(id); renderHome(); $('moves').querySelector(`[data-e="${id}"]`).focus(); } };
$('snd').onchange = e => { S.sound = e.target.checked; store.set(); renderHome(); };
$('voice').onchange = e => { S.voice = e.target.checked; store.set(); };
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
const screens = {
  workouts: () => [`<h1>Workouts</h1><p>Each workout is a set of exercises in a set order.</p>`,
    WORKOUTS.map(w => item('workout', w.id, '', w.name, w.about, minutes(w))).join('')],
  workout(id) {
    const w = workoutById(id), kinds = { warm: 'Warm-up', work: 'Workout', cool: 'Cool-down' };
    return [`<h1>${esc(w.name)}</h1><p>${esc(w.about)}</p><button class="solid" id="lgo" data-id="${id}">Start ${minutesOf(w)} minutes</button>`,
      w.blocks.map(b => `<h2>${kinds[b.kind]}</h2><p class="how">${[b.rounds > 1 && count(b.rounds, 'round'), `${b.work} seconds each`, b.rest && `${b.rest} seconds rest`].filter(Boolean).join(', ')}</p>` +
        b.exercises.map(e => { const m = show({ move: e }); return item('exercise', e, m.pose, m.name, works(EXERCISES[e])); }).join('')).join('')];
  },
  exercises: () => [`<h1>Exercises</h1><div class="chips" role="group" aria-label="Show">${['All', ...FOCUS].map(f => `<button data-f="${f}" aria-pressed="${f === (focusOn || 'All')}">${f}</button>`).join('')}</div>`,
    FOCUS.filter(f => !focusOn || f === focusOn).map(f => `<h2>${f}</h2>` + Object.entries(EXERCISES).filter(([, e]) => e.focus === f).map(([id, e]) => item('exercise', id, e.pose, e.name, works(e))).join('')).join('')],
  exercise(id) {
    const e = EXERCISES[id], m = show({ move: id }), used = WORKOUTS.filter(w => w.blocks.some(b => b.exercises.includes(id)));
    return [`<h1>${esc(m.name)}</h1>${fig(m.pose, ' id="lfig"')}` + (e.easy ? `<div class="two level" role="group" aria-label="Version used in your workouts"><button data-std="" aria-pressed="${isEasy(id)}">Easier</button><button data-std="1" aria-pressed="${!isEasy(id)}">Standard</button></div><p>${isEasy(id) ? `This is the easier version of: ${esc(e.name)}. ` : ''}Your workouts use the version you pick here.</p>` : ''),
      `<h2>How to do it</h2><ol>${m.how.map(t => `<li>${esc(t)}</li>`).join('')}</ol><h2>Works</h2><p>${esc(works(e))}</p>` +
      (used.length ? `<h2>In these workouts</h2>` + used.map(w => item('workout', w.id, '', w.name, w.about, minutes(w))).join('') : '')];
  }
};
function renderLib() {
  const { go, id } = trail[trail.length - 1], [top, list] = screens[go](id), from = trail[trail.length - 2];
  $('ltop').innerHTML = (from ? `<button id="up">Back to ${from.go}</button>` : '') + top;
  $('llist').innerHTML = list;
  for (const v of $('lib').querySelectorAll('svg')) draw(v, v.dataset.p, 1);
}
function openLib(go, id) {
  if (trail.length) trail[trail.length - 1].at = scrollY;
  trail.push({ go, id }); renderLib(); view('lib');
  const h = $('ltop').querySelector('h1'); h.tabIndex = -1; h.focus({ preventScroll: true });
}
$('tabs').onclick = e => {
  const t = e.target.closest('button')?.dataset.t; if (!t) return;
  trail = []; if (t === 'home') return home();
  tab(t); openLib(t);
};
$('lib').onclick = e => {
  const b = e.target.closest('button'), here = trail[trail.length - 1]; if (!b) return;
  if (b.id === 'up') { trail.pop(); renderLib(); scrollTo(0, trail[trail.length - 1].at || 0); }
  else if (b.id === 'lgo') { pick(workoutById(b.dataset.id)); picked = true; store.set(); start(); }
  else if (b.dataset.go) openLib(b.dataset.go, b.dataset.id);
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
Log.on = () => { if (state === 'home') renderHome(); else if (state === 'done') week($('dweek')); };
}

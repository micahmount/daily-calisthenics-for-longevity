// Offline copy, asking to install, back button, and moving the streak between phones.
{
const $ = id => document.getElementById(id);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
navigator.storage?.persist?.().catch(() => {});

// The first address, which stays up so that workouts saved there can be moved to the new one.
const moved = location.hostname === 'micahmount.github.io';

// ---------- install ----------
// The app asks by itself when opened in a browser, and again 7 and 30 days after a no. Chrome can open the phone's own install
// window, but only offers that (beforeinstallprompt) once someone has tapped the page and looked at it for 30 seconds, and
// iPhones never do. So the app doesn't wait for it: until it comes, people see the steps.
const KEY = 'workout-install', WAIT = [7, 30], sheet = $('ask'), ua = navigator.userAgent;
const apple = /iPhone|iPad|iPod/.test(ua) || /Mac/.test(ua) && navigator.maxTouchPoints > 0;      // iPads say they are Macs, but Macs have no touch screen
const android = /Android/.test(ua);
const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
let ask, no = {};
try { no = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
const due = () => !no.times || Date.now() > no.at + WAIT[no.times - 1] * 864e5;      // past the end of WAIT this is never true
const fill = () => {
  $('askgo').hidden = !ask; $('askapple').hidden = !apple; $('askandroid').hidden = apple || !!ask;
  $('askcode').hidden = !apple || !Log.list().length && !Mine.all.length && !Profile.filled;
};
const offer = () => { if (sheet.open) return; fill(); $('askwhy').hidden = apple; if (apple) $('asksteps').innerHTML = Install.show(); $('askcode').open = false; $('askmsg').hidden = true; sheet.showModal(); };
const ready = () => { $('install').hidden = false; if (due() && !$('home').hidden && !$('care').open) offer(); };
const install = async () => { const e = ask; ask = null; $('install').hidden = !android; await e?.prompt(); };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); if (moved) return; ask = e; if (sheet.open) fill(); ready(); });
addEventListener('appinstalled', () => { $('install').hidden = true; sheet.close(); });
$('install').onclick = () => ask ? install() : offer();
$('askgo').onclick = () => { sheet.close(); install(); };
$('asklater').onclick = () => sheet.close();
sheet.addEventListener('close', () => { no = { times: (no.times || 0) + 1, at: Date.now() }; try { localStorage.setItem(KEY, JSON.stringify(no)); } catch {} });
$('asksteps').onclick = async e => {
  if (e.target.id !== 'asklink') return;
  const link = location.origin + location.pathname;
  try { await navigator.clipboard.writeText(link); e.target.textContent = 'Link copied'; } catch { e.target.textContent = link; }
};
$('askcopy').onclick = async () => {
  $('askmsg').hidden = false;
  try { await navigator.clipboard.writeText(pack()); $('askmsg').textContent = 'Code copied. Keep it private: it includes your profile.'; }
  catch { $('askmsg').textContent = "Copying didn't work. Use Copy my code at the bottom of More, Profile."; }
};
// Chrome on Android can tell whether the app is on the phone already, through related_applications in the manifest.
const present = async () => { try { return (await navigator.getInstalledRelatedApps?.())?.length > 0; } catch { return false; } };

// ---------- Android back button: go back a library screen; in a workout, pause first, then leave ----------
const away = () => $('home').hidden;
new MutationObserver(() => { if (away() && !history.state?.workout) history.pushState({ workout: 1 }, ''); }).observe($('home'), { attributes: true, attributeFilter: ['hidden'] });
addEventListener('popstate', () => {
  if (!$('done').hidden) $('again').click();
  else if (!$('lib').hidden) {
    if ($('up')) { $('up').click(); if (away()) history.pushState({ workout: 1 }, ''); } else $('tabs').querySelector('[data-t=home]').click();
  }
  else if (!$('run').hidden) {
    if ($('pause').textContent === 'Pause') { $('pause').click(); history.pushState({ workout: 1 }, ''); } else $('end').click();
  }
});

// ---------- backup code: every finished workout, the ones people built, and their profile, as text ----------
// Names can hold any character, but btoa only takes plain ones, so the rest are written as \\u codes.
const pack = () => btoa(JSON.stringify({ ...Log.all, ...(Mine.all.length && { mine: Mine.all }), ...(Profile.filled && { profile: Profile.me }) }).replace(/[^\x20-\x7e]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')));
function unpack(code) {                               // returns how many finished workouts and own workouts were new, or nothing if the code is no good
  try {
    const x = JSON.parse(atob(code.trim())); let n = 0, own = 0;
    for (const w of Array.isArray(x.mine) ? x.mine.map(w => Mine.clean(w)) : []) if (w && !workoutById(w.id)) { Mine.save(w); own++; }
    for (const [id, e] of Object.entries(x)) {
      if (!/^w\d{10,16}$/.test(id) || !/^\d{4}-\d\d-\d\d$/.test(e.day) || !(Number.isInteger(e.len) && e.len > 0 && e.len <= 180) || Log.all[id]) continue;
      Log.all[id] = { day: e.day, ...(/^[\w-]{1,40}$/.test(e.workout) && { workout: e.workout }), len: e.len, done: +e.done || 0, of: +e.of || 0, ...(['easy', 'right', 'hard'].includes(e.feel) && { feel: e.feel }) }; n++;
    }
    const me = !!x.profile && Profile.fill(x.profile);
    Log.keep(); Log.on(); return { n, own, me };
  } catch {}
}
const added = ({ n, own, me }) => [n && `${n} workout${n > 1 ? 's' : ''} to your streak`, own && `${own} you built`, me && 'your profile'].filter(Boolean).join(' and ');
const tell = r => { $('bmsg').textContent = !r ? "That code didn't work. Copy the whole code and try again." : added(r) ? `Added ${added(r)}.` : 'Everything in that code is already here.'; };
$('bcopy').onclick = async () => {
  if (!Log.list().length && !Mine.all.length && !Profile.filled) return void ($('bmsg').textContent = 'Finish a workout, build one or fill in your profile first, then there is something to back up.');
  $('bcode').value = pack();
  try { await navigator.clipboard.writeText($('bcode').value); $('bmsg').textContent = 'Code copied. Keep it somewhere safe, such as a note.'; }
  catch { $('bcode').select(); $('bmsg').textContent = 'Copy the code above and keep it somewhere safe.'; }
};
$('badd').onclick = () => tell(unpack($('bcode').value));
const fromLink = () => {
  if (!location.hash.startsWith('#streak=')) return;
  const r = unpack(decodeURIComponent(location.hash.slice(8))); history.replaceState(null, '', location.pathname);
  $('hello').hidden = !r || !added(r); $('hello').textContent = r && added(r) ? `Added ${added(r)}.` : '';
};
fromLink(); addEventListener('hashchange', fromLink);
// The landing page links to the health notice, which is at the top of About.
if (location.hash === '#safety') { history.replaceState(null, '', location.pathname); $('about').click(); }

// ---------- the move: the part after # stays in the browser and is never sent to a server ----------
if ((apple || android) && !standalone && !moved) present().then(yes => yes || ready());      // down here, so that workouts from a link count as saved
$('moved').hidden = !moved; $('movecode').hidden = !('standalone' in navigator);      // only iPhones and iPads have it
$('movego').onclick = () => window.open('https://dailycalisthenics.app/app/' + (Log.list().length || Mine.all.length ? '#streak=' + encodeURIComponent(pack()) : ''), '_blank', 'noopener');
}

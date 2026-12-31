// What people choose to say about themselves on the Profile screen. All of it is optional and stays on the phone.
// The backup code carries it to a new phone. To add a choice, add it here. The ids are saved, so never change them.
const Profile = {
  GOALS: { health: 'Stay healthy', strong: 'Get stronger', mobile: 'Move more easily', weight: 'Lose weight' },
  LEVELS: { fresh: 'New to exercise', back: 'Getting back into it', active: 'Already active' },
  GEAR: { none: 'No equipment', bar: 'Pull-up bar', bands: 'Resistance bands', weights: 'Dumbbells', bench: 'Bench or sturdy chair' },
  me: {},
  failed: false,                                     // true when the phone refused the last save
  // Keeps only what makes sense. Height is in centimeters and weight in kilograms, whatever units are shown.
  clean(x) {
    const y = {}, num = (k, lo, hi) => { if (typeof x[k] === 'number' && x[k] >= lo && x[k] <= hi) y[k] = Math.round(x[k] * 10) / 10; };
    const text = (k, max) => { const t = typeof x[k] === 'string' && x[k].trim().slice(0, max); if (t) y[k] = t; };
    const one = (k, from) => { if (Object.hasOwn(from, x[k])) y[k] = x[k]; };
    if (!x || typeof x !== 'object') return y;
    text('name', 40); if (Number.isInteger(x.born)) num('born', 1900, new Date(Date.now()).getFullYear());
    num('cm', 90, 250); num('kg', 20, 350); one('goal', Profile.GOALS); one('level', Profile.LEVELS); text('avoid', 300);
    if (Array.isArray(x.gear)) { const g = Object.keys(Profile.GEAR).filter(k => x.gear.includes(k)), some = g.filter(k => k !== 'none'); if (g.length) y.gear = some.length ? some : g; }   // none can't go with the others
    if (['us', 'metric'].includes(x.units)) y.units = x.units;
    return y;
  },
  load() { try { Profile.me = Profile.clean(JSON.parse(localStorage.getItem('workout-profile'))); } catch { Profile.me = {}; } },
  save(changes) {
    Profile.me = Profile.clean({ ...Profile.me, ...changes });
    try { localStorage.setItem('workout-profile', JSON.stringify(Profile.me)); Profile.failed = false; } catch { Profile.failed = true; }
  },
  clear() { Profile.me = {}; Profile.failed = false; try { localStorage.removeItem('workout-profile'); } catch {} },
  // Whether anything is filled in. The units alone don't count.
  get filled() { return Object.keys(Profile.me).some(k => k !== 'units'); },
  get metric() { return Profile.me.units ? Profile.me.units === 'metric' : !/-(US|LR|MM)$/i.test(navigator.language || 'en-US') && navigator.language !== 'en'; },
  // Adds what a backup knows and this phone doesn't. Says whether anything was new.
  fill(x) {
    const y = Profile.clean(x), fresh = Object.keys(y).filter(k => k !== 'units' && !(k in Profile.me));
    if (fresh.length) Profile.save({ ...y, ...Profile.me });
    return fresh.length > 0;
  }
};

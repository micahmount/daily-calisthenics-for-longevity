// Finished workouts, kept on this device only.
// Each entry: { day: '2026-12-26', workout: 'core-5', len: 5, done: 8, of: 8, feel: 'easy' | 'right' | 'hard' }, keyed by its finish time.
// len is in minutes. Entries from before the workout library have no workout; workoutOf in workouts.js handles them.
// People's saved workouts depend on the key 'workout-log' and this shape, so keep old entries readable.
const Log = {
  all: {}, on: () => {},
  key: d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
  day: n => { const d = new Date(Date.now()); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; },
  keep() { try { localStorage.setItem('workout-log', JSON.stringify({ all: this.all })); } catch {} },
  load() { try { this.all = JSON.parse(localStorage.getItem('workout-log')).all || {}; } catch {} },
  list() { return Object.keys(this.all).sort().map(id => ({ id, ...this.all[id] })); },
  stats() {
    const days = new Set(this.list().map(e => e.day));
    let n = days.has(this.key(this.day(0))) ? 0 : -1, streak = 0;
    while (days.has(this.key(this.day(n)))) { streak++; n--; }
    return { days, streak, today: days.has(this.key(this.day(0))), count: this.list().length, minutes: this.list().reduce((a, e) => a + e.len, 0) };
  },
  save(id, entry) { this.all[id] = entry; this.keep(); },
  drop(id) { delete this.all[id]; this.keep(); }
};

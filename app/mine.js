// Workouts people build themselves, kept on this device only, in the same shape as the ones in workouts.js.
// People's own workouts depend on the key 'workout-mine' and this shape, so keep old ones readable.
const KINDS = { warm: 'Warm-up', work: 'Workout', cool: 'Cool-down' };
const LIMITS = { work: [10, 180, 5], rest: [0, 120, 5], rounds: [1, 10, 1] };      // lowest, highest, step
const Mine = {
  all: [],
  // Returns a safe copy of a workout from storage or a backup code, or nothing if it can't be used.
  clean(w) {
    const num = (k, v, or) => Number.isInteger(v) ? Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], v)) : or;
    if (!/^my-[\w-]{1,36}$/.test(w?.id) || !Array.isArray(w.blocks)) return;
    const blocks = Object.keys(KINDS).flatMap(kind => {
      const b = w.blocks.find(b => b?.kind === kind), exercises = (Array.isArray(b?.exercises) ? b.exercises : []).filter(e => Object.hasOwn(EXERCISES, e)).slice(0, 20);
      return exercises.length ? [{ kind, rounds: num('rounds', b.rounds, 1), work: num('work', b.work, 30), rest: num('rest', b.rest, 0), exercises }] : [];
    });
    return blocks.length ? { id: w.id, name: String(w.name ?? '').trim().slice(0, 40) || 'My workout', blocks } : undefined;
  },
  keep() { try { localStorage.setItem('workout-mine', JSON.stringify(this.all)); } catch {} },
  load() { try { this.all = JSON.parse(localStorage.getItem('workout-mine')).map(w => this.clean(w)).filter(Boolean); } catch {} },
  save(w) { const c = this.clean(w), i = this.all.findIndex(x => x.id === w.id); if (i < 0) this.all.push(c); else this.all[i] = c; this.keep(); return c; },
  drop(id) { this.all = this.all.filter(w => w.id !== id); this.keep(); }
};

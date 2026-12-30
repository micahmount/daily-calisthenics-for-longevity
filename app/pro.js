// What the Pro screen says about the paid Pro version, and the interest list people can join until Pro exists.
// To change the features or the price, edit PRO. The screens follow. The price is saved with each answer.
const PRO = {
  offered: location.hostname !== 'micahmount.github.io',   // GitHub Pages is not for selling, and has no interest list
  about: 'A training plan that adapts to you, every week.',
  year: '$29.99 a year', month: '$4.99 a month',
  features: [
    ['A plan made for you', 'Each week is set to your level, goal, days and equipment. It gets easier or harder based on how your workouts felt.'],
    ['Monthly longevity check', 'A short test of your balance, leg strength, push-ups and stamina, so you can see how they change.'],
    ['Skill paths', 'Step-by-step routes to a goal, such as longevity or a one-leg squat.'],
    ['Your workouts on every phone', 'Your history and streak are backed up and follow you, even if you lose your phone.'],
    ['Progress over time', 'See how far each exercise has moved up over the months.'],
    ['Integrated exercise requests', 'Ask for a new exercise right in the app. You don\'t need a GitHub account.']
  ]
};
// Nothing is sent until someone joins, and then only their email address, their answer and the price they saw.
// server/worker.js keeps the list. The phone keeps { email, key }, because leaving the list takes the same key.
const Interest = {
  get mine() { try { return JSON.parse(localStorage.getItem('workout-pro')); } catch { return null; } },
  keep(x) { try { x ? localStorage.setItem('workout-pro', JSON.stringify(x)) : localStorage.removeItem('workout-pro'); } catch {} },
  replaced: 'This email was signed up again on another phone. Take it off there, or join here again first.',
  // Returns nothing when it worked, or else what to tell the person.
  async send(method, body) {
    try {
      const r = await fetch('/api/interest', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      return r.ok ? '' : r.status === 429 ? 'Too many tries. Wait a minute, then try again.' : r.status === 404 ? Interest.replaced : r.status === 400 ? 'Check your email address and try again.' : "That didn't work. Try again later.";
    } catch { return 'No connection. Try again when you are online.'; }
  },
  async join(email, answer) {
    const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
    const error = await Interest.send('POST', { email, answer, price: PRO.year, key });
    if (!error) Interest.keep({ email, key });
    return error;
  },
  async leave() {
    const error = await Interest.send('DELETE', Interest.mine);
    if (!error || error === Interest.replaced) Interest.keep(null);   // so that joining here again is possible
    return error;
  }
};

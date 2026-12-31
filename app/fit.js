// Fits the daily workouts to the profile. Everything here comes from what people chose to say, never from how workouts went.
//   level   the version moves start on, and a little more rest for people new to exercise
//   goal    may swap a move, see SWAPS
//   avoid   the text about injuries and moves to avoid. Moves it names, and moves that use a body part it names, are swapped
// A swap is a guess and not medical advice, so the wording must never suggest that a workout is safe for an injury.
const Fit = {
  // What each choice does, as shown on the Profile screen.
  LEVEL: { fresh: 'Moves start on the easier version, with 5 seconds more rest and 5 seconds less work.', back: 'Moves start on the easier version.', active: 'Moves start on the standard version.' },
  GOAL: { health: 'The daily workouts stay as they are.', strong: 'Push-ups take the place of high knees.', mobile: 'Knee lifts take the place of calf raises, and cat-cow the place of pike push-ups.', weight: 'High knees take the place of calf raises and bird dogs, to get your heart rate up.' },
  SWAPS: { strong: { highKnees: 'pushUp' }, mobile: { calf: 'kneeLifts', pike: 'catCow' }, weight: { calf: 'highKnees', birdDog: 'highKnees' } },
  // Moves people may name. The longer names come first, because each match is taken out of the text.
  MOVES: [
    ['side planks?', 'sidePlank'], ['planks?', 'plank sidePlank'], ['pikes?( (push|press) ?ups?)?', 'pike'], ['wall (push|press) ?ups?', 'wallPush pushUp'], ['(push|press) ?ups?', 'pushUp pike wallPush'],
    ['squat(s|ting)?', 'squat halfSquats'], ['lung(e|es|ing)', 'lunge'], ['cal(f|ves) raises?', 'calf'], ['bridges?', 'bridge'], ['dead ?bugs?', 'deadBug'], ['bird ?dogs?', 'birdDog'], ['snow angels?', 'snowAngel'],
    ['high knees?|run(s|ning)?|jump(s|ing)?|hop(s|ping)?|impact', 'highKnees'], ['knee lifts?', 'kneeLifts'], ['kneel(ing)?', 'plank sidePlank birdDog catCow child hipFlexor'], ['march(es|ing)?', 'march marchCircles marchPunch highKnees'],
    ['punch(es|ing)?', 'marchPunch'], ['hip circles?', 'hipCircles'], ['arm circles?', 'armCircles marchCircles'], ['cat ?cows?', 'catCow'], ['child ?s? pose', 'child'], ['(thigh|quads?) stretch(es)?', 'thigh'],
    ['cal(f|ves) stretch(es)?', 'calfStretch'], ['hamstrings? stretch(es)?', 'hamstring'], ['(kneeling )?hip( flexors?)? stretch(es)?', 'hipFlexor'], ['figure (four|4)s?( stretch(es)?)?', 'figureFour'],
    ['butterfl(y|ies)( stretch(es)?)?', 'butterfly'], ['((lying|spinal) )?twist(s|ing)?', 'spinalTwist'], ['cobras?( stretch(es)?)?', 'cobra'], ['side bend(s|ing)?', 'sideBend'],
    ['shoulders? stretch(es)?', 'shoulderStretch'], ['chest stretch(es)?', 'chestStretch'],
    ['down(ward)?( facing)? dogs?', 'downDog'], ['forward (fold|bend)(s|ing)?', 'forwardFold'], ['warriors?( (pose|two|2|ii))?', 'warrior'], ['tree( pose)?', 'tree'], ['final rest|corpse pose|savasana', 'finalRest']
  ],
  // Body parts people may name, and what exercises.js calls them.
  PARTS: [
    ['knees?|kneecaps?|acl|mcl|meniscus|patellar?|hamstrings?|thighs?|quads?', 'knees'], ['wrists?|hands?|thumbs?|fingers?|carpal tunnel', 'wrists'], ['shoulders?|rotator cuffs?|collarbones?', 'shoulders'],
    ['elbows?|forearms?', 'elbows'], ['necks?', 'neck'], ['backs?|spine|spinal|sciatica|dis[ck]s?|lumbar', 'back'], ['hips?|groin', 'hips'],
    ['ankles?|foot|feet|toes?|heels?|achilles|cal(f|ves)|shins?|plantar fasciitis', 'ankles']
  ],
  // Reads the text about what to avoid. Returns the moves that are out, each with the reason, and whether anything was recognized.
  out(text = '') {
    // "No knee problems" and "getting back into it" are not things to avoid. This looks at one word only, so "no squats, knee pain" still counts.
    let t = text.toLowerCase().replace(/(?<!\p{L})no( \p{L}+)? (problems?|pains?|injur(y|ies)|issues?|trouble)(?!\p{L})/gu, ' ').replace(/(?<!\p{L})(get|got|getting|come|came|coming|go|going) back(?!\p{L})/gu, ' ');
    t = ' ' + t.replace(/[^\p{L}\p{N}]+/gu, ' ') + ' '; const why = {};
    const take = (rows, hit) => { for (const [words, x] of rows) t = t.replace(new RegExp(`(?<= )(${words})(?= )`, 'g'), () => { hit(x); return ''; }); };
    take(Fit.MOVES, ids => { for (const id of ids.split(' ')) why[id] ??= 'it is on your list to avoid'; });
    take(Fit.PARTS, part => { for (const [id, e] of Object.entries(EXERCISES)) if (e.uses.includes(part)) why[id] ??= `it uses your ${part}`; });
    return why;
  },
  // The best move that isn't out, and if possible isn't in this part of the workout yet.
  instead(id, kind, out, there) {
    const e = EXERCISES[id], stretch = x => EXERCISES[x].focus === 'Warm-up and stretch', all = Object.keys(EXERCISES);
    const from = [...e.swap, ...all.filter(x => EXERCISES[x].focus === e.focus), ...all.filter(x => !stretch(x)), ...all].filter(x => !out[x] && x !== id && (kind === 'work' || stretch(x)));
    return from.find(x => !there.includes(x)) ?? from[0];
  },
  // Returns the workout as this person should do it, in the same shape. A block's was says what each swapped move replaced, and why.
  // kept lists the moves someone put back. stuck means every main move is out, so nothing was swapped for that reason.
  workout(w, me = Profile.me, kept = []) {
    const out = Fit.out(me.avoid), goal = Fit.SWAPS[me.goal] || {};
    for (const id of kept) delete out[id];
    const fitted = out => w.blocks.flatMap(b => {
      const there = b.exercises.filter(id => !out[id]), exercises = [], was = [];
      for (const id of b.exercises) {
        const wish = b.kind === 'work' && !kept.includes(id) && !out[id] && !out[goal[id]] && goal[id], to = wish || (out[id] ? Fit.instead(id, b.kind, out, there) : id);
        if (!to) continue;                           // nothing fits here, so the move is left out
        if (to !== id) { was[exercises.length] = { id, why: wish ? 'this suits your goal' : out[id] }; there.push(to); }
        exercises.push(to);
      }
      const ease = me.level === 'fresh' && b.kind === 'work' && b.rest ? 5 : 0;
      return exercises.length ? [{ ...b, work: b.work - ease, ...(b.rest && { rest: b.rest + ease }), exercises, was }] : [];
    });
    const blocks = fitted(out), stuck = !blocks.some(b => b.kind === 'work');
    return { ...w, blocks: stuck ? fitted({}) : blocks, stuck };
  }
};

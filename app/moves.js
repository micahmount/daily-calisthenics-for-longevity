// The workouts. Change moves, cues, timings and figure poses here.
const MOVES = {
  marchCircles: { name: 'March with arm circles', cue: 'Stay tall and make the circles big and slow.', pose: 'marchCircles' },
  kneeLifts: { name: 'Slow knee lifts', cue: 'Lift one knee at a time, with control.', pose: 'knees' },
  march: { name: 'March in place', cue: 'Easy pace, swing your arms.', pose: 'march' },
  hipCircles: { name: 'Hip circles', cue: 'Hands on hips, slow circles, change direction halfway.', pose: 'hipCircles' },
  halfSquats: { name: 'Slow half squats', cue: 'Go halfway down, heels on the floor.', pose: 'halfSquat' },
  armCircles: { name: 'Arm circles', cue: 'Start small and make them bigger.', pose: 'armCircles' },
  marchPunch: { name: 'March with light punches', cue: 'Punch forward gently as you march.', pose: 'punch' },
  catCow: { name: 'Cat-cow', cue: 'On hands and knees, round your back, then arch it.', pose: 'catCow' },
  wallPush: { name: 'Slow wall push-ups', cue: 'Hands on a wall, body straight.', pose: 'wallPush' },

  highKnees: { name: 'High knees', cue: 'Stay tall and land softly.', pose: 'knees',
    easy: { name: 'Brisk march', cue: 'March briskly and stay tall.', pose: 'march' } },
  deadBug: { name: 'Dead bug', cue: 'Lower opposite arm and leg. Press your lower back into the floor.', pose: 'deadBug',
    easy: { name: 'Dead bug heel taps', cue: 'Tap one heel at a time, arms still. Press your lower back into the floor.', pose: 'heelTap' } },
  plank: { name: 'Forearm plank', cue: 'Squeeze your glutes and keep breathing.', pose: 'plank',
    easy: { name: 'Knee plank', cue: 'Drop to your knees. Squeeze your glutes and keep breathing.', pose: 'kneePlank' } },
  squat: { name: 'Squat', cue: 'Knees point the same way as your toes.', pose: 'squat',
    easy: { name: 'Half squat', cue: 'Go halfway down. Knees point the same way as your toes.', pose: 'halfSquat' } },
  lunge: { name: 'Reverse lunge', cue: 'Alternate legs. Push up through your front heel.', pose: 'lunge',
    easy: { name: 'Short reverse lunge', cue: 'Shorter step, one hand on a wall. Alternate legs.', pose: 'wallLunge' } },
  calf: { name: 'Calf raise', cue: 'Rise straight up and lower slowly.', pose: 'calf',
    easy: { name: 'Calf raise at a wall', cue: 'Rest your hands on a wall. Rise straight up and lower slowly.', pose: 'wallCalf' } },
  bridge: { name: 'Glute bridge', cue: 'Lift by squeezing your glutes, not arching your back.', pose: 'bridge',
    easy: { name: 'Low glute bridge', cue: 'Lift only partway, by squeezing your glutes.', pose: 'lowBridge' } },
  pushUp: { name: 'Push-up', cue: 'Keep a straight line from head to heels.', pose: 'pushUp',
    easy: { name: 'Wall push-up', cue: 'Hands on a wall or kitchen counter. Straight line from head to heels.', pose: 'wallPush' } },
  snowAngel: { name: 'Reverse snow angel', cue: 'Face down, sweep your arms from hips to overhead. Look at the floor.', pose: 'angel',
    easy: { name: 'Short snow angel', cue: 'Face down, sweep your arms only to shoulder height. Look at the floor.', pose: 'halfAngel' } },
  pike: { name: 'Pike push-up', cue: 'Hips high. Lower the top of your head just in front of your hands.', pose: 'pike',
    easy: { name: 'Pike hold', cue: 'Hold the hips-high position and keep breathing.', pose: 'pikeHold' } },
  birdDog: { name: 'Bird dog', cue: 'On hands and knees, extend opposite arm and leg. Keep your hips level.', pose: 'birdDog',
    easy: { name: 'Bird dog, legs only', cue: 'On hands and knees, extend one leg at a time. Keep your hips level.', pose: 'legDog' } },
  sidePlank: { name: 'Side plank', cue: 'Stack your shoulder over your elbow.', pose: 'sidePlank',
    easy: { name: 'Knee side plank', cue: 'Bend your knees and rest on the lower one. Shoulder over elbow.', pose: 'kneeSide' } },

  thigh: { name: 'Thigh stretch', cue: 'Hold one foot behind you, other hand on a wall.', pose: 'thigh' },
  child: { name: "Child's pose", cue: 'Sit back on your heels, arms stretched forward.', pose: 'child' }
};

const warm = (...m) => m.map(move => ({ kind: 'warm', move, sec: 30 }));
const rounds = (n, work, rest, ...m) => Array.from({ length: n }, (_, r) => m.flatMap(move => [
  { kind: 'work', round: `${r + 1} of ${n}`, move, sec: work, half: move === 'sidePlank' }, { kind: 'rest', sec: rest }])).flat();
const ROUTINES = {
  5: { steps: [...warm('marchCircles', 'kneeLifts'), ...rounds(2, 30, 10, 'highKnees', 'deadBug', 'plank')] },
  10: { steps: [...warm('march', 'hipCircles', 'halfSquats'), ...rounds(3, 30, 10, 'squat', 'lunge', 'calf', 'bridge'), { kind: 'cool', move: 'thigh', sec: 30, half: true }] },
  15: { steps: [...warm('armCircles', 'marchPunch', 'catCow', 'wallPush'), ...rounds(3, 35, 15, 'pushUp', 'snowAngel', 'pike', 'birdDog', 'sidePlank'), { kind: 'cool', move: 'child', sec: 30 }] }
};
const GUESS = 'This first version guesses that you have no equipment. It starts on the easier moves, which suits the first two weeks back. After that, switch one or two moves at a time to standard.';
const HERO = 'knees';

// Each pose is one or two key positions in a 200 by 130 box: hip point, torso angle, hands (h1 near, h2 far), feet (f1, f2).
const P = (hip, lean, h1, h2, f1, f2, more) => ({ hip, lean, h1, h2, f1, f2, ...more });
const up = [100, 70], L = [104, 119], R = [98, 119], hh = [105, 66];
const POSES = {
  stand: [P(up, 0, [106, 70], [96, 70], L, R)],
  cheer: [P([100, 74], 0, [122, 6], [78, 6], L, R, { elbow: [-1, 1] }), P([100, 69], 0, [116, 0], [84, 0], L, R)],
  march: [P(up, 2, [84, 58], [120, 52], [112, 101], R), P(up, 2, [120, 52], [84, 58], L, [108, 101])],
  marchCircles: [P(up, 0, up, up, [112, 101], R, { circle: 1 }), P(up, 0, up, up, L, [108, 101])],
  knees: [P(up, 0, [86, 56], [122, 44], [116, 90], R), P(up, 0, [122, 44], [86, 56], L, [114, 90])],
  hipCircles: [P([92, 71], 8, hh, hh, L, R), P([109, 71], -8, hh, hh, L, R)],
  squat: [P(up, 0, [122, 62], [120, 62], L, R), P([82, 97], 36, [140, 66], [138, 68], L, R)],
  halfSquat: [P(up, 0, [122, 62], [120, 62], L, R), P([89, 84], 24, [138, 58], [136, 60], L, R)],
  armCircles: [P(up, 0, up, up, L, R, { circle: 1 }), P(up, 0, up, up, L, R)],
  punch: [P(up, 3, [138, 36], [114, 46], [112, 101], R), P(up, 3, [114, 46], [138, 36], L, [108, 101])],
  catCow: [P([95, 95], 73, [130, 119], [134, 119], [72, 119], [76, 119], { arch: -16, nod: 55 }), P([95, 95], 73, [130, 119], [134, 119], [72, 119], [76, 119], { arch: 13, nod: -35 })],
  wallPush: [P([101, 72], 18, [147, 46], [147, 43], [86, 119], [83, 119], { wall: 153 }), P([111, 77], 30, [147, 46], [147, 43], [86, 119], [83, 119])],
  deadBug: [P([100, 114], -90, [64, 77], [68, 77], [126, 92], [122, 92]), P([100, 114], -90, [64, 77], [28, 106], [149, 112], [122, 92])],
  heelTap: [P([100, 114], -90, [64, 77], [68, 77], [126, 92], [122, 92]), P([100, 114], -90, [64, 77], [68, 77], [130, 119], [122, 92])],
  plank: [P([105, 108], 77, [159, 119], [162, 119], [56, 119], [60, 119]), P([105, 106], 79, [159, 119], [162, 119], [56, 119], [60, 119])],
  kneePlank: [P([112, 107], 78, [165, 119], [168, 119], [70, 107], [74, 107]), P([112, 105], 80, [165, 119], [168, 119], [70, 106], [74, 106])],
  lunge: [P(up, 0, hh, hh, L, R), P([92, 93], 3, [97, 89], [97, 89], [118, 119], [52, 117])],
  wallLunge: [P(up, 0, [131, 52], hh, L, R, { wall: 138 }), P([94, 85], 3, [131, 56], [99, 81], [112, 119], [62, 117])],
  calf: [P([100, 69], 0, hh, hh, [100, 118], [96, 118], { toe: 1 }), P([102, 58], 0, [107, 54], [107, 54], [102, 107], [98, 107], { toe: 1 })],
  wallCalf: [P([100, 69], 0, [131, 44], [131, 40], [100, 118], [96, 118], { toe: 1, wall: 138 }), P([102, 58], 0, [131, 40], [131, 36], [102, 107], [98, 107], { toe: 1 })],
  bridge: [P([96, 114], -90, [96, 119], [92, 119], [126, 119], [130, 119]), P([93, 97], -118, [96, 119], [92, 119], [126, 119], [130, 119])],
  lowBridge: [P([96, 114], -90, [96, 119], [92, 119], [126, 119], [130, 119]), P([95, 106], -103, [96, 119], [92, 119], [126, 119], [130, 119])],
  pushUp: [P([97.5, 97.5], 64.5, [131, 119], [135, 119], [52, 119], [56, 119]), P([101.6, 111], 81, [131, 119], [135, 119], [52, 119], [56, 119])],
  angel: [P([100, 74], 0, up, up, [90, 122], [110, 122], { sweep: 18, top: 1 }), P([100, 74], 0, up, up, [90, 122], [110, 122], { sweep: 160 })],
  halfAngel: [P([100, 74], 0, up, up, [90, 122], [110, 122], { sweep: 18, top: 1 }), P([100, 74], 0, up, up, [90, 122], [110, 122], { sweep: 88 })],
  pike: [P([104, 72], 130, [160, 119], [164, 119], [85, 119], [81, 119]), P([110, 76], 141, [160, 119], [164, 119], [85, 119], [81, 119])],
  pikeHold: [P([104, 72], 130, [160, 119], [164, 119], [85, 119], [81, 119]), P([105, 73], 131, [160, 119], [164, 119], [85, 119], [81, 119])],
  birdDog: [P([95, 95], 75, [130, 119], [134, 119], [72, 119], [76, 119]), P([95, 95], 75, [130, 119], [167, 78], [46, 90], [76, 119])],
  legDog: [P([95, 95], 75, [130, 119], [134, 119], [72, 119], [76, 119]), P([95, 95], 75, [130, 119], [134, 119], [46, 90], [76, 119])],
  sidePlank: [P([97, 109], -77, [78, 119], [60, 62], [146, 119], [146, 114]), P([97, 106], -80, [78, 119], [60, 62], [146, 119], [146, 114])],
  kneeSide: [P([97, 109], -77, [78, 119], [60, 62], [136, 108], [138, 104], { knee: [1, 1] }), P([97, 106], -80, [78, 119], [60, 62], [136, 107], [138, 103])],
  thigh: [P(up, 0, [87, 71], [129, 48], [85, 71], R, { wall: 138 }), P([101, 70], 0, [87, 71], [129, 48], [85, 71], R)],
  child: [P([78, 104], 100, [150, 119], [153, 119], [73, 119], [77, 119], { arch: -5 }), P([78, 105], 102, [151, 119], [154, 119], [73, 119], [77, 119], { arch: -7 })]
};

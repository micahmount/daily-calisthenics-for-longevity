// The workout library. A workout is a list of blocks, done in order. Each block has:
//   kind       'warm', 'work' or 'cool'
//   exercises  ids from exercises.js, in order
//   work       seconds for each exercise
//   rest       seconds of rest after each exercise (optional)
//   rounds     how many times to go through the block (optional)
// Workouts marked daily take turns on the start screen, in this order. The others are under Anytime on the Workouts screen.
// Finished workouts are saved with the workout's id, so never change or reuse an id.
const WORKOUTS = [
  { id: 'core-5', name: 'Core and heart rate', about: 'A quick one that wakes you up and works your middle.', daily: true, blocks: [
    { kind: 'warm', work: 30, exercises: ['marchCircles', 'kneeLifts'] },
    { kind: 'work', rounds: 2, work: 30, rest: 10, exercises: ['highKnees', 'deadBug', 'plank'] }] },
  { id: 'legs-10', name: 'Legs and glutes', about: 'Strength for standing, climbing and balance.', daily: true, blocks: [
    { kind: 'warm', work: 20, exercises: ['march', 'hipCircles', 'halfSquats'] },
    { kind: 'work', rounds: 3, work: 30, rest: 10, exercises: ['squat', 'lunge', 'calf', 'bridge'] },
    { kind: 'cool', work: 30, exercises: ['thigh', 'hamstring'] }] },
  { id: 'upper-15', name: 'Upper body and core', about: 'Pushing, posture and a steady middle.', daily: true, blocks: [
    { kind: 'warm', work: 30, exercises: ['armCircles', 'marchPunch', 'catCow', 'wallPush'] },
    { kind: 'work', rounds: 3, work: 35, rest: 10, exercises: ['pushUp', 'snowAngel', 'pike', 'birdDog', 'sidePlank'] },
    { kind: 'cool', work: 35, exercises: ['chestStretch', 'shoulderStretch', 'child'] }] },
  { id: 'yoga-10', name: 'Yoga', about: 'Slow poses for flexibility and balance.', blocks: [
    { kind: 'warm', work: 40, exercises: ['child', 'catCow'] },
    { kind: 'work', rounds: 2, work: 35, rest: 10, exercises: ['downDog', 'forwardFold', 'warrior', 'tree', 'cobra'] },
    { kind: 'cool', work: 35, exercises: ['spinalTwist', 'finalRest'] }] }
];

// The steps the timer runs, one after the other.
const stepsOf = workout => workout.blocks.flatMap(b => Array.from({ length: b.rounds || 1 }, (_, r) => b.exercises.flatMap((move, k) => [
  { kind: b.kind, move, sec: b.work, half: !!EXERCISES[move].sides, ...(b.rounds > 1 && { round: `${r + 1} of ${b.rounds}` }), ...(b.was?.[k] && { was: b.was[k] }) },
  ...(b.rest ? [{ kind: 'rest', sec: b.rest }] : [])])).flat());
const minutesOf = workout => Math.max(1, Math.round(stepsOf(workout).reduce((a, s) => a + s.sec, 0) / 60));
const workoutById = id => [...WORKOUTS, ...Mine.all].find(w => w.id === id);
// Before the library, finished workouts were saved with only their length.
const workoutOf = entry => workoutById(entry.workout || { 5: 'core-5', 10: 'legs-10', 15: 'upper-15' }[entry.len]);

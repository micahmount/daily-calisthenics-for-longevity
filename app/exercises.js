// The exercise library. Each exercise has:
//   name, cue    shown during a workout; keep the cue to one or two short sentences
//   focus        one of FOCUS, used to filter the library
//   muscles      what it works, most important first
//   uses         body parts it puts to work or puts weight on, in either version, as named in PARTS in fit.js. When in doubt, add
//                the part: people who say they want to spare it are given another move
//   swap         moves to use in its place, best first
//   how          steps for the library
//   pose         a figure in poses.js
//   sides        true if you switch sides halfway through
//   easy         an easier version, with its own name, cue, how and pose
// People's settings refer to exercises by id (highKnees and so on), so never change or reuse an id.
const FOCUS = ['Heart rate', 'Core', 'Legs', 'Upper body', 'Warm-up and stretch'];
const EXERCISES = {
  // ---------- heart rate ----------
  highKnees: { name: 'High knees', cue: 'Stay tall and land softly.', pose: 'knees', focus: 'Heart rate',
    muscles: ['Heart and lungs', 'Hip flexors', 'Calves'], uses: ['knees', 'hips', 'ankles', 'back'], swap: ['marchPunch', 'pushUp', 'deadBug'],
    how: ['Stand tall with your feet under your hips.', 'Run on the spot, bringing each knee up toward hip height.', 'Land softly on the balls of your feet and pump your arms.'],
    easy: { name: 'Brisk march', cue: 'March briskly and stay tall.', pose: 'march',
      how: ['Stand tall with your feet under your hips.', 'March on the spot, quickly enough to breathe harder.', 'Swing your arms and keep one foot on the floor at all times.'] } },

  // ---------- core ----------
  deadBug: { name: 'Dead bug', cue: 'Lower opposite arm and leg. Press your lower back into the floor.', pose: 'deadBug', focus: 'Core',
    muscles: ['Deep abdominals', 'Hip flexors'], uses: ['hips', 'back'], swap: ['plank', 'birdDog', 'bridge'],
    how: ['Lie on your back with your arms straight up and your knees above your hips.', 'Press your lower back into the floor.', 'Slowly lower one arm behind you and the opposite leg toward the floor.', 'Bring them back and switch sides.'],
    easy: { name: 'Dead bug heel taps', cue: 'Tap one heel at a time, arms still. Press your lower back into the floor.', pose: 'heelTap',
      how: ['Lie on your back with your arms straight up and your knees above your hips.', 'Press your lower back into the floor.', 'Lower one foot to tap the floor with your heel, keeping the knee bent.', 'Bring it back and switch legs.'] } },
  plank: { name: 'Forearm plank', cue: 'Squeeze your glutes and keep breathing.', pose: 'plank', focus: 'Core',
    muscles: ['Abdominals', 'Shoulders', 'Glutes'], uses: ['back', 'shoulders', 'elbows', 'knees'], swap: ['deadBug', 'birdDog', 'bridge'],
    how: ['Rest on your forearms with your elbows under your shoulders.', 'Step your feet back until your body is a straight line.', 'Squeeze your glutes, hold, and keep breathing.'],
    easy: { name: 'Knee plank', cue: 'Drop to your knees. Squeeze your glutes and keep breathing.', pose: 'kneePlank',
      how: ['Rest on your forearms with your elbows under your shoulders.', 'Keep your knees on the floor, with a straight line from head to knees.', 'Squeeze your glutes, hold, and keep breathing.'] } },
  birdDog: { name: 'Bird dog', cue: 'On hands and knees, extend opposite arm and leg. Keep your hips level.', pose: 'birdDog', focus: 'Core',
    muscles: ['Lower back', 'Glutes', 'Deep abdominals'], uses: ['wrists', 'knees', 'back', 'shoulders'], swap: ['deadBug', 'bridge', 'snowAngel'],
    how: ['Start on your hands and knees, with a flat back.', 'Reach one arm forward and the opposite leg back.', 'Pause without letting your hips tip.', 'Come back and switch sides.'],
    easy: { name: 'Bird dog, legs only', cue: 'On hands and knees, extend one leg at a time. Keep your hips level.', pose: 'legDog',
      how: ['Start on your hands and knees, with a flat back.', 'Keep both hands down and reach one leg back.', 'Pause without letting your hips tip.', 'Come back and switch legs.'] } },
  sidePlank: { name: 'Side plank', cue: 'Stack your shoulder over your elbow.', pose: 'sidePlank', focus: 'Core', sides: true,
    muscles: ['Sides of the waist', 'Shoulders', 'Outer hips'], uses: ['back', 'shoulders', 'elbows', 'hips', 'knees', 'neck'], swap: ['deadBug', 'plank', 'bridge'],
    how: ['Lie on your side with your elbow under your shoulder and your legs straight.', 'Lift your hips until your body is a straight line.', 'Hold and keep breathing. Switch sides halfway.'],
    easy: { name: 'Knee side plank', cue: 'Bend your knees and rest on the lower one. Shoulder over elbow.', pose: 'kneeSide',
      how: ['Lie on your side with your elbow under your shoulder and your knees bent.', 'Lift your hips, keeping your lower knee on the floor.', 'Hold and keep breathing. Switch sides halfway.'] } },

  // ---------- legs ----------
  squat: { name: 'Squat', cue: 'Knees point the same way as your toes.', pose: 'squat', focus: 'Legs',
    muscles: ['Front of the thighs', 'Glutes'], uses: ['knees', 'hips', 'ankles', 'back'], swap: ['bridge', 'calf', 'deadBug'],
    how: ['Stand with your feet a little wider than your hips.', 'Sit back and down as if onto a chair, reaching your arms forward.', 'Keep your heels down and your knees in line with your toes.', 'Push through your feet to stand.'],
    easy: { name: 'Half squat', cue: 'Go halfway down. Knees point the same way as your toes.', pose: 'halfSquat',
      how: ['Stand with your feet a little wider than your hips.', 'Sit back and go only halfway down, reaching your arms forward.', 'Keep your heels down and your knees in line with your toes.', 'Push through your feet to stand.'] } },
  lunge: { name: 'Reverse lunge', cue: 'Alternate legs. Push up through your front heel.', pose: 'lunge', focus: 'Legs',
    muscles: ['Front of the thighs', 'Glutes', 'Hamstrings'], uses: ['knees', 'hips', 'ankles'], swap: ['bridge', 'calf', 'plank', 'snowAngel'],
    how: ['Stand tall with your feet under your hips.', 'Take a long step back and lower your back knee toward the floor.', 'Push through your front heel to stand.', 'Switch legs each time.'],
    easy: { name: 'Short reverse lunge', cue: 'Shorter step, one hand on a wall. Alternate legs.', pose: 'wallLunge',
      how: ['Stand beside a wall with one hand on it.', 'Take a short step back and lower only partway.', 'Push through your front heel to stand.', 'Switch legs each time.'] } },
  calf: { name: 'Calf raise', cue: 'Rise straight up and lower slowly.', pose: 'calf', focus: 'Legs',
    muscles: ['Calves', 'Ankles'], uses: ['ankles'], swap: ['bridge', 'squat', 'deadBug'],
    how: ['Stand tall with your feet under your hips.', 'Rise onto the balls of your feet as high as you can.', 'Pause, then lower your heels slowly.'],
    easy: { name: 'Calf raise at a wall', cue: 'Rest your hands on a wall. Rise straight up and lower slowly.', pose: 'wallCalf',
      how: ['Stand facing a wall with your hands resting on it.', 'Rise onto the balls of your feet.', 'Pause, then lower your heels slowly.'] } },
  bridge: { name: 'Glute bridge', cue: 'Lift by squeezing your glutes, not arching your back.', pose: 'bridge', focus: 'Legs',
    muscles: ['Glutes', 'Hamstrings'], uses: ['hips', 'back', 'neck'], swap: ['squat', 'calf', 'deadBug'],
    how: ['Lie on your back with your knees bent and your feet flat.', 'Squeeze your glutes and lift your hips until your body is straight from shoulders to knees.', 'Pause, then lower slowly.'],
    easy: { name: 'Low glute bridge', cue: 'Lift only partway, by squeezing your glutes.', pose: 'lowBridge',
      how: ['Lie on your back with your knees bent and your feet flat.', 'Squeeze your glutes and lift your hips only partway.', 'Pause, then lower slowly.'] } },

  // ---------- upper body ----------
  pushUp: { name: 'Push-up', cue: 'Keep a straight line from head to heels.', pose: 'pushUp', focus: 'Upper body',
    muscles: ['Chest', 'Back of the arms', 'Shoulders'], uses: ['wrists', 'shoulders', 'elbows'], swap: ['snowAngel', 'plank', 'deadBug'],
    how: ['Put your hands a little wider than your shoulders, with your legs straight behind you.', 'Keep your body in a straight line from head to heels.', 'Lower your chest toward the floor, then push back up.'],
    easy: { name: 'Wall push-up', cue: 'Hands on a wall or kitchen counter. Straight line from head to heels.', pose: 'wallPush',
      how: ['Put your hands on a wall or a kitchen counter at chest height, and step your feet back.', 'Keep your body in a straight line from head to heels.', 'Bend your elbows to bring your chest in, then push away.'] } },
  snowAngel: { name: 'Reverse snow angel', cue: 'Face down, sweep your arms from hips to overhead. Look at the floor.', pose: 'angel', focus: 'Upper body',
    muscles: ['Upper back', 'Back of the shoulders'], uses: ['shoulders', 'neck', 'back'], swap: ['birdDog', 'pushUp', 'bridge'],
    how: ['Lie face down with your arms by your sides.', 'Lift your arms and chest slightly, looking at the floor.', 'Sweep your arms out and overhead, then back to your hips.'],
    easy: { name: 'Short snow angel', cue: 'Face down, sweep your arms only to shoulder height. Look at the floor.', pose: 'halfAngel',
      how: ['Lie face down with your arms by your sides.', 'Lift your arms slightly, looking at the floor.', 'Sweep your arms out to shoulder height, then back to your hips.'] } },
  pike: { name: 'Pike push-up', cue: 'Hips high. Lower the top of your head just in front of your hands.', pose: 'pike', focus: 'Upper body',
    muscles: ['Shoulders', 'Back of the arms'], uses: ['wrists', 'shoulders', 'elbows', 'neck', 'back'], swap: ['pushUp', 'deadBug', 'bridge'],
    how: ['Start with your hands and feet on the floor and your hips high, like an upside-down V.', 'Bend your elbows to lower the top of your head just in front of your hands.', 'Push back up, keeping your hips high.'],
    easy: { name: 'Pike hold', cue: 'Hold the hips-high position and keep breathing.', pose: 'pikeHold',
      how: ['Start with your hands and feet on the floor and your hips high, like an upside-down V.', 'Push the floor away and hold.', 'Bend your knees a little if your legs feel tight.'] } },

  // ---------- warm-up and stretch ----------
  marchCircles: { name: 'March with arm circles', cue: 'Stay tall and make the circles big and slow.', pose: 'marchCircles', focus: 'Warm-up and stretch',
    muscles: ['Shoulders', 'Hips'], uses: ['shoulders', 'hips', 'ankles'], swap: ['kneeLifts', 'march', 'armCircles'], how: ['March on the spot at an easy pace.', 'Circle both arms at the same time, big and slow.', 'Change direction halfway.'] },
  kneeLifts: { name: 'Slow knee lifts', cue: 'Lift one knee at a time, with control.', pose: 'knees', focus: 'Warm-up and stretch',
    muscles: ['Hip flexors', 'Balance'], uses: ['hips', 'knees'], swap: ['march', 'marchCircles', 'armCircles'], how: ['Stand tall with your feet under your hips.', 'Lift one knee toward hip height, then lower it with control.', 'Switch legs each time.'] },
  march: { name: 'March in place', cue: 'Easy pace, swing your arms.', pose: 'march', focus: 'Warm-up and stretch',
    muscles: ['Hips', 'Calves'], uses: ['hips', 'ankles'], swap: ['kneeLifts', 'armCircles', 'hipCircles'], how: ['Stand tall.', 'March on the spot at an easy pace.', 'Swing your arms as you go.'] },
  hipCircles: { name: 'Hip circles', cue: 'Hands on hips, slow circles, change direction halfway.', pose: 'hipCircles', focus: 'Warm-up and stretch',
    muscles: ['Hips', 'Lower back'], uses: ['hips', 'back'], swap: ['kneeLifts', 'march', 'armCircles'], how: ['Stand with your feet wider than your hips and your hands on your hips.', 'Move your hips in slow, wide circles.', 'Change direction halfway.'] },
  halfSquats: { name: 'Slow half squats', cue: 'Go halfway down, heels on the floor.', pose: 'halfSquat', focus: 'Warm-up and stretch',
    muscles: ['Thighs', 'Glutes'], uses: ['knees', 'hips', 'ankles', 'back'], swap: ['marchCircles', 'march', 'armCircles'], how: ['Stand with your feet a little wider than your hips.', 'Sit back slowly and go halfway down, heels on the floor.', 'Stand up just as slowly.'] },
  armCircles: { name: 'Arm circles', cue: 'Start small and make them bigger.', pose: 'armCircles', focus: 'Warm-up and stretch',
    muscles: ['Shoulders'], uses: ['shoulders'], swap: ['march', 'hipCircles', 'kneeLifts'], how: ['Stand tall with your arms loose.', 'Circle your arms, small at first.', 'Make the circles bigger, and change direction halfway.'] },
  marchPunch: { name: 'March with light punches', cue: 'Punch forward gently as you march.', pose: 'punch', focus: 'Warm-up and stretch',
    muscles: ['Shoulders', 'Hips'], uses: ['shoulders', 'elbows', 'hips', 'ankles'], swap: ['march', 'kneeLifts', 'hipCircles'], how: ['March on the spot at an easy pace.', 'Punch forward gently, one arm at a time.', 'Keep your shoulders relaxed.'] },
  catCow: { name: 'Cat-cow', cue: 'On hands and knees, round your back, then arch it.', pose: 'catCow', focus: 'Warm-up and stretch',
    muscles: ['Spine', 'Neck'], uses: ['wrists', 'knees', 'back', 'neck', 'shoulders'], swap: ['hipCircles', 'armCircles', 'kneeLifts'], how: ['Start on your hands and knees.', 'Breathe out, round your back and tuck your chin.', 'Breathe in, arch your back gently and look up.'] },
  wallPush: { name: 'Slow wall push-ups', cue: 'Hands on a wall, body straight.', pose: 'wallPush', focus: 'Warm-up and stretch',
    muscles: ['Chest', 'Shoulders'], uses: ['wrists', 'shoulders', 'elbows'], swap: ['armCircles', 'hipCircles', 'march'], how: ['Put your hands on a wall at chest height and step your feet back.', 'Bend your elbows slowly to bring your chest in.', 'Push away just as slowly.'] },
  thigh: { name: 'Thigh stretch', cue: 'Hold one foot behind you, other hand on a wall.', pose: 'thigh', focus: 'Warm-up and stretch', sides: true,
    muscles: ['Front of the thighs'], uses: ['knees', 'hips', 'ankles'], swap: ['hipCircles', 'child', 'armCircles'], how: ['Stand beside a wall with one hand on it.', 'Hold one foot behind you and bring your heel toward your seat.', 'Keep your knees together. Switch sides halfway.'] },
  child: { name: "Child's pose", cue: 'Sit back on your heels, arms stretched forward.', pose: 'child', focus: 'Warm-up and stretch',
    muscles: ['Back', 'Shoulders', 'Hips'], uses: ['knees', 'back', 'shoulders', 'hips', 'ankles'], swap: ['thigh', 'hipCircles', 'armCircles'], how: ['Kneel and sit back on your heels.', 'Fold forward and stretch your arms out in front of you.', 'Rest your forehead down and breathe slowly.'] },
  calfStretch: { name: 'Calf stretch', cue: 'Back leg straight, heel on the floor. Lean toward the wall.', pose: 'calfStretch', focus: 'Warm-up and stretch', sides: true,
    muscles: ['Calves', 'Ankles'], uses: ['ankles', 'knees'], swap: ['hamstring', 'thigh', 'hipCircles'], how: ['Stand facing a wall with your hands on it, and step one foot back.', 'Keep your back leg straight and its heel on the floor.', 'Bend your front knee and lean in until you feel your calf stretch. Switch sides halfway.'] },
  hamstring: { name: 'Hamstring stretch', cue: 'On your back, draw one raised leg toward you.', pose: 'hamstring', focus: 'Warm-up and stretch', sides: true,
    muscles: ['Back of the thighs'], uses: ['hips', 'knees', 'back'], swap: ['calfStretch', 'butterfly', 'hipCircles'], how: ['Lie on your back with your knees bent and your feet flat.', 'Raise one leg and hold it behind the thigh with both hands.', 'Straighten it as far as is comfortable and gently draw it toward you. Switch sides halfway.'] },
  hipFlexor: { name: 'Kneeling hip stretch', cue: 'One knee down, back tall. Shift your weight forward.', pose: 'hipFlexor', focus: 'Warm-up and stretch', sides: true,
    muscles: ['Front of the hips', 'Front of the thighs'], uses: ['knees', 'hips', 'ankles', 'back'], swap: ['thigh', 'butterfly', 'hipCircles'], how: ['Kneel on one knee, on something soft, with your other foot flat in front of you.', 'Rest your hands on your front thigh and keep your back tall.', 'Shift forward until you feel a stretch at the front of the hip on your kneeling side. Switch sides halfway.'] },
  figureFour: { name: 'Figure four stretch', cue: 'On your back, one ankle over the other thigh. Draw your legs in.', pose: 'figureFour', focus: 'Warm-up and stretch', sides: true,
    muscles: ['Glutes', 'Outer hips'], uses: ['hips', 'knees', 'back'], swap: ['butterfly', 'hamstring', 'hipCircles'], how: ['Lie on your back with your knees bent, and rest one ankle on the other thigh.', 'Hold behind the lower thigh with both hands.', 'Gently draw your legs toward you until you feel your glute stretch. Switch sides halfway.'] },
  butterfly: { name: 'Butterfly stretch', cue: 'Sit tall, soles together. Let your knees sink.', pose: 'butterfly', focus: 'Warm-up and stretch',
    muscles: ['Inner thighs', 'Hips'], uses: ['hips', 'knees', 'ankles', 'back'], swap: ['figureFour', 'hipCircles', 'sideBend'], how: ['Sit tall on the floor with your knees bent and the soles of your feet together.', 'Hold your feet.', 'Let your knees sink toward the floor without pushing or bouncing them.'] },
  spinalTwist: { name: 'Lying twist', cue: 'On your back, let your knees drop to one side. Shoulders down.', pose: 'twist', focus: 'Warm-up and stretch', sides: true,
    muscles: ['Back', 'Sides of the waist'], uses: ['back', 'hips', 'shoulders'], swap: ['sideBend', 'catCow', 'hipCircles'], how: ['Lie on your back with your knees bent and your arms out to the sides.', 'Slowly let both knees drop to one side.', 'Keep both shoulders on the floor and breathe slowly. Switch sides halfway.'] },
  cobra: { name: 'Cobra stretch', cue: 'Face down, lift your chest with your hips on the floor.', pose: 'cobra', focus: 'Warm-up and stretch',
    muscles: ['Abdominals', 'Chest', 'Back'], uses: ['back', 'wrists', 'elbows', 'shoulders', 'neck'], swap: ['sideBend', 'catCow', 'chestStretch'], how: ['Lie face down with your hands under your shoulders.', 'Press gently to lift your chest, keeping your hips on the floor and your elbows a little bent.', 'Lift only as far as your lower back feels comfortable, and keep breathing.'] },
  sideBend: { name: 'Standing side bend', cue: "One arm overhead, lean to the other side. Don't tip forward.", pose: 'sideBend', focus: 'Warm-up and stretch', sides: true,
    muscles: ['Sides of the waist', 'Upper back'], uses: ['back', 'shoulders', 'hips'], swap: ['shoulderStretch', 'hipCircles', 'armCircles'], how: ['Stand with your feet wider than your hips and one hand on your hip.', 'Reach your other arm overhead.', 'Lean toward the hand on your hip, without tipping forward or back. Switch sides halfway.'] },
  shoulderStretch: { name: 'Shoulder stretch', cue: 'Bring one arm across your chest and hold it with the other.', pose: 'acrossChest', focus: 'Warm-up and stretch', sides: true,
    muscles: ['Back of the shoulders'], uses: ['shoulders', 'elbows'], swap: ['chestStretch', 'sideBend', 'armCircles'], how: ['Stand tall and bring one arm straight across your chest.', 'Hold it above or below the elbow with your other arm, and gently draw it in.', 'Keep your shoulder down, away from your ear. Switch sides halfway.'] },
  chestStretch: { name: 'Chest stretch at a wall', cue: 'One hand on the wall behind you. Turn your chest away.', pose: 'chestStretch', focus: 'Warm-up and stretch', sides: true,
    muscles: ['Chest', 'Front of the shoulders'], uses: ['shoulders', 'wrists', 'elbows'], swap: ['shoulderStretch', 'armCircles', 'sideBend'], how: ['Stand beside a wall and put one hand on it behind you, at shoulder height or a little lower.', 'Keep your elbow a little bent.', 'Slowly turn your chest away from the wall until you feel it stretch. Switch sides halfway.'] }
};

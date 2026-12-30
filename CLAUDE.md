# Working on this app

- `trunk` is the default branch. Merging to it publishes the app to everyone, so merge only when the owner says to.
- Run `npm test` before every pull request. Without WebKit installed, run `npm run build && npx playwright test --project 'android*'` and let GitHub's checks cover the iPhones. Add a test when fixing a bug.
- This repository is public. Never commit anyone's workout history, backup codes or `#streak=` links.
- Keep these stable, or people lose saved workouts or end up with a second app: the storage keys `workout-log`, `workout-timer` and `workout-mine`, the workout shape in `app/mine.js`, the entry shape in `app/log.js`, the ids in `app/exercises.js` and `app/workouts.js`, and the manifest `id`.
- `app/index.html` and `app/sw.js` contain `__PLACEHOLDERS__` that `scripts/build.mjs` fills in. New files in `app/` are picked up on their own and kept offline.
- To add an exercise or workout, follow the comments at the top of `app/exercises.js` and `app/workouts.js`. A new figure goes in `app/poses.js`. The screens and tests pick them up on their own.
- No frameworks or runtime dependencies. Playwright is for tests only.
- After changing the start or workout screen, run `npm run images` to refresh the install screenshots.
- The short name is `Workout` and the icon is the figure, chosen by the owner over a `DCL` lettering icon. Avoid changing it: Chrome on Android can keep the old icon on phones that already have the app until it is reinstalled.
- The version number people see is the number of commits on `trunk` plus 6, so merge each release as one squashed commit.

# Working on this app

- `trunk` is the default branch. Merging to it publishes the app to everyone, so merge only when the owner says to.
- The app lives at https://dailycalisthenics.app/app, on Cloudflare. The rest of that address, with the landing page, the price of Pro and its waitlist, is the private repository micahmount/daily-calisthenics-site. Keep prices, sign-ups and emails out of this one: it is for people to fork. The old address, micahmount.github.io/daily-calisthenics-for-longevity, must stay up without a custom domain in the GitHub Pages settings: a redirect would strand the workouts saved there.
- Run `npm test` before every pull request. Without WebKit installed, run `npm run build && npx playwright test --project 'android*'` and let GitHub's checks cover the iPhones. Add a test when fixing a bug.
- This repository is public. Never commit anyone's workout history, backup codes or `#streak=` links.
- Keep these stable, or people lose saved workouts or end up with a second app: the storage keys `workout-log`, `workout-timer`, `workout-mine`, `workout-profile` and `workout-pro`, the workout shape in `app/mine.js`, the ids and profile shape in `app/profile.js`, the entry shape in `app/log.js`, the ids in `app/exercises.js` and `app/workouts.js`, and the manifest `id`.
- `app/index.html` and `app/sw.js` contain `__PLACEHOLDERS__` that `scripts/build.mjs` fills in. New files in `app/` are picked up on their own and kept offline.
- To add an exercise or workout, follow the comments at the top of `app/exercises.js` and `app/workouts.js`. A new figure goes in `app/poses.js`. The screens and tests pick them up on their own.
- `app/pro.js` holds the link to Pro, which shows only at the owner's address.
- Never publish from here under the Cloudflare name `daily-calisthenics`: that is the landing page's project now, and it holds the Pro waitlist.
- No frameworks or runtime dependencies. Playwright is for tests only.
- After changing the start or workout screen, run `npm run images` to refresh the install screenshots.
- The short name is `Workout` and the icon is the figure, chosen by the owner over a `DCL` lettering icon. Phones that already have the app only take a new icon by themselves if it is a small change; see `scripts/images.cjs`.
- The version people see is the one in `package.json`. Raise it in every pull request that changes `app/`: the last number for fixes, the middle one for new features and visible changes, the first one for a rework people must adapt to. Run `npm install` after, so the lock file matches.

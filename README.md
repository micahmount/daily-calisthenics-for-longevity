# Daily Calisthenics

**Stick with it.**

A free workout app for your phone: follow along with 5, 10 or 15 minutes of bodyweight exercise a day. No equipment, account, ads or tracking.

**Open the app: https://dailycalisthenics.app/app**

<img src="app/shot-1.png" width="260" alt="Start screen with a choice of 5, 10 or 15 minutes"> <img src="app/shot-2.png" width="260" alt="Workout screen with a moving figure and a large countdown">

- A moving figure, a big countdown, beeps and spoken names lead you through each move.
- Most of the main moves have an easier and a standard version, and the app suggests when to step up.
- A library of exercises with instructions, and a library of workouts built from them.
- Build your own workouts: pick the exercises, times, rests and rounds.
- Tell it your level, goal and injuries if you like, and the daily workouts change to fit. You can undo any of it.
- A daily streak keeps count of finished workouts.
- It works with no connection once you have opened it.

## Install it

- **Android:** open the link in Chrome and tap **Install** when the app asks, or choose **Add to Home screen** in Chrome's menu.
- **iPhone:** open the link in Safari. The app shows the steps for your version: on iOS 27, tap the **Page Menu** button (three lines, left of the web address), **Share**, **View More**, **Add to Home Screen**, then **Add**.

The app sends nothing by itself. The one thing it can send is feedback you write under **More**, **Feedback**: your words and the app's version, and your email address only if you add it to get a reply.

Your workouts and profile are saved only on your device. To move them to another phone, use **Back up or move your workouts** in your Profile.

Not medical advice. Check with a doctor first if you have a health condition, are pregnant or haven't exercised in a while. Stop if something hurts or you feel dizzy. The full notice is under **More**, **About**.

## Change it

Ideas and fixes are welcome as [issues](https://github.com/micahmount/daily-calisthenics-for-longevity/issues) or pull requests. The app is plain HTML, CSS and JavaScript in `app/`:

| File | What it does |
| --- | --- |
| `exercises.js` | The exercise library: names, instructions, muscles and easier versions |
| `workouts.js` | The workout library: which exercises, in what order, with what timings |
| `poses.js` | The figures |
| `mine.js` | Workouts people build themselves |
| `app.js` | The timer and screens |
| `log.js` | Finished workouts and the streak |
| `profile.js` | What people choose to say about themselves, kept on their phone |
| `fit.js` | Fits the daily workouts to the profile |
| `pro.js` | The link to the planned Pro version, shown only at the address above |
| `feedback.js` | Sends what people write on the Feedback screen, shown only at the address above |
| `pwa.js`, `sw.js` | Installing, working offline and backup codes |
| `install.js` | The steps for installing on an iPhone, for each browser and version |

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npx playwright install chromium webkit
npm test
```

`npm test` builds the app into `dist/`, runs whole workouts, and checks that every screen fits on six phone setups: Android and iPhone, small and regular, upright and sideways. `npx playwright show-report` then shows the screenshots. The phones are simulated with the Chrome and Safari (WebKit) engines. The tests also open the app with data saved by older versions, from `test/saved/`. `npm run images` redraws the icons and screenshots.

Every pull request is checked the same way. When a change is merged into `trunk`, GitHub Actions publishes it to Cloudflare, as set in `wrangler.jsonc`, using the repository secret `CLOUDFLARE_API_TOKEN`. A pull request with the label `staging` goes to a separate copy for trying it out first. To publish your own copy, change the names and routes there, or put `dist/` on any web host. The app's first address, on GitHub Pages, gets the same files and offers to move people's saved workouts to the new one. Each version then gets a tag and an entry in the [releases](https://github.com/micahmount/daily-calisthenics-for-longevity/releases), which list what changed. [CLAUDE.md](CLAUDE.md) says how to undo one. Installed apps update themselves, usually by the second time they are opened.

## License

[MIT](LICENSE). The Barlow fonts are under the [SIL Open Font License](app/barlow-license.txt).

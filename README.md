# Daily calisthenics for longevity

A free workout app for your phone: follow along with 5, 10 or 15 minutes of bodyweight exercise a day. No equipment, account, ads or tracking.

**Open the app: https://micahmount.github.io/daily-calisthenics-for-longevity/**

<img src="app/shot-1.png" width="260" alt="Start screen with a choice of 5, 10 or 15 minutes"> <img src="app/shot-2.png" width="260" alt="Workout screen with a moving figure and a large countdown">

- A moving figure, a big countdown, beeps and spoken names lead you through each move.
- Most of the main moves have an easier and a standard version, and the app suggests when to step up.
- A library of exercises with instructions, and a library of workouts built from them.
- Build your own workouts: pick the exercises, times, rests and rounds.
- Request an exercise that is missing.
- A daily streak keeps count of finished workouts.
- It works with no connection once you have opened it.

## Install it

- **Android:** open the link in Chrome and tap **Install on this phone**, or choose **Add to Home screen** in Chrome's menu.
- **iPhone:** open the link in Safari, tap **Share**, then **Add to Home Screen**.

Your workouts are saved only on your device. To move them to another phone, use **Back up or move your workouts** at the bottom of the start screen.

Stop if something hurts or you feel dizzy. This app is not medical advice.

## Change it

Ideas and fixes are welcome as [issues](https://github.com/micahmount/daily-calisthenics-for-longevity/issues) or pull requests. The app is plain HTML, CSS and JavaScript in `app/`:

| File | What it does |
| --- | --- |
| `exercises.js` | The exercise library: names, instructions, muscles and easier versions |
| `workouts.js` | The workout library: which exercises, in what order, with what timings |
| `poses.js` | The figures |
| `mine.js` | Workouts people build themselves |
| `request.js` | Checks the text of a request for a new exercise |
| `app.js` | The timer and screens |
| `log.js` | Finished workouts and the streak |
| `pwa.js`, `sw.js` | Installing, working offline and backup codes |

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npx playwright install chromium webkit
npm test
```

`npm test` builds the app into `dist/`, runs whole workouts, and checks that every screen fits on six phone setups: Android and iPhone, small and regular, upright and sideways. `npx playwright show-report` then shows the screenshots. The phones are simulated with the Chrome and Safari (WebKit) engines. `npm run images` redraws the icons and screenshots.

Exercise requests from the app become issues. `scripts/check-request.mjs` checks each one on GitHub and gives those that pass the label `exercise request`.

Every pull request is checked the same way. When a change is merged into `trunk`, GitHub publishes it. Installed apps update themselves, usually by the second time they are opened.

## License

[MIT](LICENSE). The Barlow fonts are under the [SIL Open Font License](app/barlow-license.txt).

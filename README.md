# Smash Speed

Measure a badminton smash from a phone video, with an honest error range.

You upload a clip, mark the shuttle, and tap the court lines. The app works out the speed as the shuttle left the racket, and tells you how sure it is. The video never leaves your device: there is no server, no account and no analytics. Saved results stay in your browser.

![The app following the shuttle in the simulated practice clip](docs/screenshot.jpg)

## What to know first

- **It gives an estimate.** It has not been checked against a radar gun. So far it has only been tested on simulated smashes.
- **It depends on your marks.** A wrong recording speed or a wrong height gives a wrong answer.
- **It needs the original file.** MP4 or MOV, straight from the phone. Files without exact frame times are refused, because the speed would be a guess.

## How it works

1. **Frame times** come from the video file's own index, not from playback. If an Android phone noted its slow-motion rate, that is read too.
2. **The shuttle** is marked by you in the first frames, then followed by comparing each frame with its neighbours.
3. **The scale** comes from court markings of known size. They also show where the camera stood, so the shot can be placed in 3D. Without a court, you can use the player's height and a side-on view.
4. **The flight** is fitted with gravity and air drag through every mark at once, then followed back to the racket.
5. **The range** comes from reworking the answer 400 times, each time nudging every input by as much as it could be wrong. It shows the middle 90% of the answers.

Drag figures come from E. Collet, [Shuttlecock velocity decay after smash and slice shots in badminton](https://arxiv.org/abs/2601.01412). Court sizes come from the BWF Laws of Badminton.

## Test results

300 simulated smashes per row, 130 to 400 km/h, with taps, distances, camera angle and drag made wrong on purpose. The range aims to hold the true speed 90% of the time. The simulation uses the same kind of drag law as the app, so real clips will do somewhat worse. Court lines meet the target. The player's height falls a little short.

| Camera | True speed was in the range | Typical error | Typical range |
| --- | --- | --- | --- |
| Court lines, 240 fps | 94% | 2.8% | ±8% |
| Court lines, 120 fps | 93% | 3.3% | ±9% |
| Court lines, 60 fps | 95% | 4.0% | ±11% |
| Court lines, 30 fps | 98% | 4.5% | ±14% |
| Player's height, 240 fps | 84% | 8.6% | ±17% |
| Player's height, 120 fps | 83% | 8.6% | ±17% |
| Player's height, 60 fps | 83% | 10.0% | ±19% |
| Player's height, 30 fps | 89% | 9.1% | ±23% |

## Run it

You need Node 22 or newer.

```
npm install
npm run dev          # http://localhost:3000
npm run build        # plain files in out/, for any static host
```

```
npm test             # unit tests
npm run typecheck
npm run test:engine  # the table above
npx playwright install chromium webkit
npm run test:e2e     # drives the built site in both browsers, start to finish
```

A push to `main` tests, builds and publishes the site through `.github/workflows/pages.yml`.

## Files

| Path | What it does |
| --- | --- |
| `engine/` | The measuring: video frames, shuttle following, camera, flight and range. No dependencies |
| `lib/` | Saved results, statistics, badges and result cards |
| `components/test/` | The five-step Smash Test |
| `app/` | The pages |
| `public/sample/` | A computer-drawn practice clip with a known speed of 300 km/h |
| `tools/` | Redraws the practice clip (needs Playwright and ffmpeg) |
| `docs/` | The audit of version 1, and what changed in version 2 |

## Licence

Code: MIT. Fonts: Lexend and Barlow Condensed, SIL Open Font License.

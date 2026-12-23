# Smash Speed

Measure a badminton smash from a phone video, with an honest error range.

You upload a clip, mark the shuttle, and tap the court lines. The app works out the speed as the shuttle left the racket, and tells you how sure it is. The video never leaves your device: there is no server, no analytics and no library.

![The app following the shuttle in the simulated practice clip](sample/screenshot.jpg)

## What to know first

- **It gives an estimate.** It has not been checked against a radar gun. So far it has only been tested on simulated smashes.
- **It depends on your marks.** A wrong recording speed or a wrong length gives a wrong answer.
- **It needs the original file.** MP4 or MOV, straight from the phone. Files without exact frame times are refused, because the speed would be a guess.

## How it works

1. **Frame times** come from the video file's own index, not from playback. If an Android phone noted its slow-motion rate, that is read too.
2. **The shuttle** is marked by you in the first frames, then followed by comparing each frame with its neighbours.
3. **The scale** comes from court markings of known size. They also show where the camera stood, so the shot can be placed in 3D. Without a court, you can use one known length and a side-on view.
4. **The flight** is fitted with gravity and air drag through every mark at once, then followed back to the racket.
5. **The range** comes from reworking the answer 400 times, each time nudging every input by as much as it could be wrong. It shows the middle 90% of the answers.

Drag figures come from E. Collet, [Shuttlecock velocity decay after smash and slice shots in badminton](https://arxiv.org/abs/2601.01412). Court sizes come from the BWF Laws of Badminton.

## Test results

300 simulated smashes per row, 130 to 400 km/h, with taps, distances, camera angle and drag made wrong on purpose. The range aims to hold the true speed 90% of the time. The simulation uses the same kind of drag law as the app, so real clips will do somewhat worse.

| Camera | True speed was in the range | Typical error | Typical range |
| --- | --- | --- | --- |
| Court lines, 240 fps | 94% | 2.8% | ±8% |
| Court lines, 120 fps | 93% | 3.3% | ±9% |
| Court lines, 60 fps | 95% | 4.0% | ±11% |
| Court lines, 30 fps | 98% | 4.5% | ±14% |
| Known length, 240 fps | 89% | 3.8% | ±9% |
| Known length, 120 fps | 87% | 3.7% | ±9% |
| Known length, 60 fps | 91% | 4.3% | ±11% |
| Known length, 30 fps | 96% | 5.3% | ±15% |

## Run it

```
python3 -m http.server 8000
```

Open http://localhost:8000. There is no build step. Opening `index.html` directly won't work, because browsers block modules from local files.

```
npm test                      # unit tests (Node 22 or newer)
node tests/coverage.mjs 300   # the table above
```

## Files

| Path | What it does |
| --- | --- |
| `index.html` | The guide |
| `measure/index.html` | The app, one page from clip to result |
| `js/estimate.js` | The speed and its range |
| `js/physics.js`, `js/court.js` | Shuttle flight, and finding the camera from court lines |
| `js/mp4.js`, `js/video.js` | Frame times and single frames |
| `js/track.js` | Following the shuttle |
| `sample/` | A computer-drawn practice clip with a known speed of 300 km/h |
| `tools/` | Redraws the practice clip (needs Playwright and ffmpeg) |

## Licence

Code: MIT. Fonts: Bricolage Grotesque and Newsreader, SIL Open Font License (see `fonts/`).

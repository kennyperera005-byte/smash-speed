# Stage 1: audit of the first version

Audited at commit `7e9e78c`, before any redesign work.

## Architecture

A static site with no dependencies: two HTML pages, one stylesheet, twelve JavaScript modules.

```
video file ─ mp4.js (frame times) ─ video.js (single frames) ─ stage.js (marking)
                                              │
                                   track.js (follows the shuttle)
                                              │
court.js (camera from court taps) ─ estimate.js (fit, rewind, 400 reruns) ─ result.js
physics.js (drag flight), solve.js (maths) ───┘        audio.js (jump to loud sounds)
```

Nothing is uploaded. There is no server, account, storage or analytics.

## What works and must survive

| Feature | Where |
| --- | --- |
| Exact frame times from the MP4/MOV index; other files refused | `mp4.js`, `video.js` |
| Android slow-motion tag; asks when the rate is unknown | `mp4.js`, `app.js` |
| Shuttle type (feather, plastic, not sure) | `physics.js` |
| Hit + two taps, snap to shuttle, automatic following, correct or remove marks | `track.js`, `app.js` |
| Magnifier, zoom, pinch, full keyboard marking | `stage.js` |
| Jump to loud sounds | `audio.js` |
| Scale from court lines (any side view) or from one known length (side-on) | `court.js`, `estimate.js` |
| Court redrawn over the picture as a check | `app.js` |
| Speed, 90% range, warnings, speed chart, table, "what makes the range wide" | `estimate.js`, `result.js` |
| Result picture; practice clip with a known true speed | `result.js`, `sample/` |
| Guide: interactive court, filming steps, method, limits, test table | `index.html`, `hero.js` |

## Measurement engine

Baseline: 14 of 14 tests pass. 300 simulated smashes per setup:

| Setup | Truth in range | Typical error | Typical range |
| --- | --- | --- | --- |
| Court lines, 240 / 120 / 60 / 30 fps | 94 / 93 / 95 / 98% | 2.8 / 3.3 / 4.0 / 4.5% | ±8 / 9 / 11 / 14% |
| Known length, 240 / 120 / 60 / 30 fps | 89 / 87 / 91 / 96% | 3.8 / 3.7 / 4.3 / 5.3% | ±9 / 9 / 11 / 15% |

All of this is simulated. **No real clip or radar-gun comparison has been done.**

Beginner mistakes, tested on 60 smashes each:

| Mistake | Effect | Caught? |
| --- | --- | --- |
| One court point 60 px off | Little | Yes, 86% of the time |
| Only four valid court points (287 random sets) | Truth still in range 94% | Not needed |
| Floor under the hit marked about 1 m out | **Speed about 17% off** | **No.** |

A check on the height of the hit was tried and caught under 10% of these, because the phone is at a similar height. The new flow asks whether the feet were clearly on the floor, widens the range if not, and shows the spot on a court map.

Changing how focal length is sampled was tried and gave no benefit, so there is no technical reason to change the engine. It moves to `engine/` unchanged.

## Usability problems

1. All five steps show at once, so a first-time user faces a long page of locked controls.
2. Court calibration asks people to match 16 unlabelled dots on a map. It never says which to tap next.
3. "The last frame before the hit" is explained in words only.
4. Results vanish when the page closes: no history, best or progress.
5. The result shows a range but no plain verdict on how far to trust it.
6. No feedback on clip quality until the end.
7. Nothing invites a second visit.

## Dependencies and browsers

- No runtime dependencies. Tests use Node's own runner; the practice clip tool needs Playwright and ffmpeg.
- Works in Chromium and WebKit. HEVC clips (many iPhones) need Safari or a browser with HEVC support.
- Files without a frame index (WebM, fragmented MP4) are refused on purpose.

## Hosting

GitHub Pages, which serves plain files. Version 2 still builds to plain files, so it can stay there.

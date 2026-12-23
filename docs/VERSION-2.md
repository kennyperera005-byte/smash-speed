# Version 2: what changed

Accounts and payments were planned, then left out by choice. The app is free and keeps everything on the device.

| Area | Change |
| --- | --- |
| Engine | Moved from `js/` to `engine/`. No lines changed. Runs in a background worker, so the page never freezes |
| Smash Test | Five guided steps. Names the next court point to tap, shows the hit in pictures, checks clip quality, gives a confidence level |
| My Progress | New: personal best, chart with ranges, session comparison, consistency, km/h or mph, spreadsheet download, delete |
| Challenges | New: six beginner challenges and eleven badges. Speed badges need the whole range to clear the mark |
| Result cards | Four designs, shared from the phone or saved as a picture |
| Measuring without a court | Version 1 offered the net post or a floor line as a ruler. Those are rarely as far from the camera as the shuttle: in simulation the range held the true speed only 15 to 49% of the time with the usual answers. Its published 89% assumed a perfect ruler beside the shuttle. Now it uses the player's height, tapped near the hit: 83 to 89% |
| Guide and Privacy | Guide rewritten from the old home page. Privacy page added |
| Address | `/measure/` now sends people to `/test/` |

## Still open

1. **No radar-gun check, and no test on a real smash clip.** Everything so far is simulated.
2. **A floor spot marked about a metre out gives a speed about 17% off.** With a tap 45 pixels out, the range held the true speed 22 times in 79 if the person said they were sure, and 43 in 79 if they said it was a guess. That's better, not solved.
3. Results live in one browser. Clearing browsing data removes them. The spreadsheet can't be loaded back in.
4. HEVC clips (many iPhones) need Safari, or a browser that can play HEVC.

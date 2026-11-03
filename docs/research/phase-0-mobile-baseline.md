# Phase 0 — the race on real phones: protocol and baseline

Phase 0 of the [visual prototype](cyberpunk-racing-visual-direction.md#8-the-experiment-cyberpunk-ring-racing--visual-prototype),
approved on 3 November 2026. Its job is to put numbers on the phone budget before any effect is
built: at least one mid-range Android and one iPhone, with p50 and p95 frame times.

## The instrument (plan 23)

The frame cost line now opens without a keyboard and times the frame:

```
Frame 16.7 ms (p95 17.1) · GPU n/a · CPU 0.4 ms (p95 0.9) · 17 calls · 67k tris · 1170×2208
```

- **`?meter=1`** in the address shows it, **`?meter=0`** hides it, and the browser remembers the
  choice, as it does for `P`.
- **Frame** is the time from one frame's start to the next, the median and the 95th percentile of
  the last 120 frames. While the phone keeps up, the median equals the display's interval: 16.7 ms
  at 60 Hz, 11.1 at 90, 8.3 at 120. A median above that, or a p95 well above it, means frames are
  being dropped.
- **GPU** comes from `EXT_disjoint_timer_query_webgl2`. iOS Safari does not expose it, so on an
  iPhone it reads `n/a` and Frame is the figure that decides. Some Android GPUs expose it, and then
  it is the GPU's own work, independent of vsync.
- **CPU** is the JavaScript work of the frame: the race's update, the scene and the draw calls'
  submission.
- **The last figure** is the canvas's drawing buffer in pixels. The canvases cap the pixel ratio at
  2, so phones with a 3× screen draw fewer pixels than their resolution. Readings from different
  phones are comparable only with this figure beside them.

## Protocol

Two ways to reach the game from a phone:

- **The Mac's dev server over Wi-Fi.** No deploy is needed. Run
  `pnpm --filter @clicker/app exec vite dev --host` and open the "Network" address it prints, for
  example `http://192.168.0.197:5173/?meter=1`. The room runs on the Mac, so the phone's network
  plays no part. This is `vite dev`: unminified, with React's StrictMode, so CPU figures are an
  upper bound, exactly as for `pnpm measure` on the desktop. GPU and frame times are the real
  ones.
- **Production after a push** (the owner's call). Open `https://<the game>/?meter=1`. Minified
  code, so the CPU is lower; the room is on Cloudflare.

On each phone:

1. Battery above 50 %, Low Power Mode or battery saver **off**, brightness as usual, nothing else
   running. Portrait, as the game is played.
2. Open the address with `?meter=1`. Create a room, add **19 bots**, choose **Race**, start.
3. Hold gas and drive the lap. Take a screenshot of the line at three moments:
   - **Start:** 2–3 s after the countdown, the pack ahead.
   - **First bend:** in the pack.
   - **Mid-lap:** the pack spread out.
4. Play a **second race** straight after and take the same three screenshots: a phone that heats
   up throttles, and the second race shows it.
5. Note the phone's model, the OS and browser versions, and the display's refresh rate. On iPhones
   with ProMotion, Safari may run at 60 or 120 Hz.

## Results

The desktop reference row comes from the same build. Phone rows are filled in from the owner's
screenshots.

| Device | Browser | Refresh | Canvas px | Frame p50 / p95 ms | GPU p50 / p95 ms | CPU p50 / p95 ms | Calls | Moment | Notes |
|---|---|---|---|---|---|---|---|---|---|
| MacBook M2 Pro (reference) | Chromium 1280 × 760, Metal, `vite dev` | 120 Hz | 2560×1178 | 33.4 / 34.3 | 1.68 / 2.64 | 0.3 / 0.5 | 17 | start | first run; see below |
| MacBook M2 Pro (reference) | 〃 | 120 Hz | 2560×1178 | 33.4 / 34.2 | 1.68 / 2.65 | 0.3 / 0.4 | 17 | first bend | first run |
| MacBook M2 Pro (reference) | 〃 | 120 Hz | 2560×1178 | 8.3 / 9.3 | 2.70 / 3.71 | 0.2 / 0.3 | 17 | mid-lap | first run |
| MacBook M2 Pro (reference) | 〃 | 120 Hz | 2560×1178 | 8.3 at every second, t = 1…16 s | — | — | 17 | the whole lap | second run, read each second |
| Mid-range Android | | | | | | | | | |
| iPhone | | | | | | | | | |

**What the reference already showed (3 November 2026).**

- In the first run the race's first five seconds ran at **exactly 30 Hz**: 33.4 ms a frame, while
  the GPU spent 1.7 ms on each. Then it went to 120 Hz.
- The second run, read every second, held 8.3 ms throughout. In it the meter's median matched an
  independent `requestAnimationFrame` timing every second.
- So the 30 Hz was the browser or the system pacing the page, not the race's cost. It did not
  come back, and the cause is not known: the window's first moments on screen, with a desktop
  power state, are the likely suspects.
- **This is the case Frame alone cannot tell apart from a slow phone.** A frame time at exactly
  twice or four times the display's interval, with a low GPU or CPU, means the page is being
  paced from outside.
- On iPhones, **Low Power Mode caps Safari at 30 fps**. The protocol's power settings, its three
  moments and its second race are there for this.

## What the numbers will decide

- **Frame p50 at the display's interval, and p95 under 1.5× of it:** the phone has room. Phase 2's
  gate is that it still holds after phase 2.
- **Frame p50 already above the interval:** the phone needs the low tier from the start: dpr capped
  at 1.5 or 1, no bloom, no reflections, fewer particles. That tier gets built before phase 2's
  effects.
- **GPU available:** its median against the interval is the phone's headroom in milliseconds, the
  same figure the desktop gives.

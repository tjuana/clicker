# Phase 0 — the race on real phones: protocol and baseline

Phase 0 of the [visual prototype](cyberpunk-racing-visual-direction.md#8-the-experiment-cyberpunk-ring-racing--visual-prototype),
approved on 3 November 2026. Its job is to put numbers on the phone budget before any effect is
built: at least one mid-range Android and one iPhone, with p50 and p95 frame times.

## The instrument (plan 23)

The frame cost line now opens without a keyboard and times the frame:

```
Frame 16.7 ms (p95 17.1, 0 slow) · GPU n/a · CPU 0.4 ms (p95 0.9) · 17 calls · 67k tris · 1170×2208
```

- **`?meter=1`** in the address shows it, **`?meter=0`** hides it, and the browser remembers the
  choice, as it does for `P`.
- **Frame** is the time from one frame's start to the next, taken from the browser's own frame
  timestamps. It shows the median and the 95th percentile of the last 120 frames, and **how many
  of those 120 were slow**: longer than 1.5× the median.
  - While the phone keeps up, the median equals the display's interval: 16.7 ms at 60 Hz, 11.1 at
    90, 8.3 at 120.
  - The slow count is what shows a stutter. Up to six long frames in 120 never move the p95: the
    review of plan 23 found a phone dropping three frames a second reading "p95 16.7".
- **GPU** comes from `EXT_disjoint_timer_query_webgl2`. iOS Safari does not expose it, so on an
  iPhone it reads `n/a` and Frame is the figure that decides. Some Android GPUs expose it, and then
  it is the GPU's own work, independent of vsync.
- **CPU** is the JavaScript work of the frame: the race's update, the scene and the draw calls'
  submission. Safari's clock may be coarser than Chromium's 0.1 ms. If an iPhone's CPU figures
  are only whole numbers, a sub-millisecond CPU time is below the clock's grain and reads 0 or
  1.
- **The last figure** is the canvas's drawing buffer in pixels. The canvases cap the pixel ratio at
  2, so phones with a 3× screen draw fewer pixels than their resolution. Readings from different
  phones are comparable only with this figure beside them.

## Protocol

Two ways to reach the game from a phone:

- **The Mac's dev server over Wi-Fi.** No deploy is needed. Run
  `pnpm --filter @clicker/app dev --host` and open the "Network" address it prints, for example
  `http://192.168.0.197:5173/?meter=1`.
  - Use a `192.168.*`, `10.*` or `172.16–31.*` address. A VPN's address (Tailscale's `100.*`, for
    example) will not work: partysocket opens a plain `ws://` socket only for local addresses, and
    the room never connects.
  - The room runs on the Mac, so the phone's network plays no part.
  - This is `vite dev`: unminified, with React's StrictMode, so CPU figures are an upper bound,
    exactly as for `pnpm measure` on the desktop.
  - The GPU figure is real. The frame time is real **unless the phone is CPU-bound**: if its CPU
    median is a large share of the frame, measure the production build as well before
    concluding.
- **Production after a push** (the owner's call). Open `https://<the game>/?meter=1`. Minified
  code, so the CPU is lower; the room is on Cloudflare.

On each phone:

1. Battery above 50 %, Low Power Mode or battery saver **off**, brightness as usual, nothing else
   running. Portrait, as the game is played.
   - **iPhone with a 120 Hz screen (ProMotion):** Safari paces pages at 60 Hz by default. A
     reading of 16.7 then says only that the frame fits 60 Hz. For the headroom probe, turn off
     *Settings → Safari → Advanced → Feature Flags → "Prefer Page Rendering Updates near 60fps"*;
     whether the race then holds 8.3 ms is a 2× test.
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
| MacBook M2 Pro (reference) | Chromium 1280 × 760, Metal, `vite dev` | 120 Hz | 2560×1178 | 8.2–8.4 / 10.2–10.3, 0 slow | 2.01–2.70 / 3.63–3.78 | 0.2 / 0.3 | 17 | start, first bend, mid-lap | two races, the final meter |
| Mid-range Android | | | | | | | | | |
| iPhone | | | | | | | | | |

**What the reference already showed (3–4 November 2026).**

- With the final meter, two races read the same at all three moments: 8.3 ms a frame at 120 Hz,
  no slow frames. The p95 of 10.3 ms is the browser's own timestamp jitter, not dropped frames:
  under 1.5× the median.
- An earlier build of the meter took the interval from the clock instead of the frame timestamps.
  In its first run the race's first five seconds ran at **exactly 30 Hz**: 33.4 ms a frame, while
  the GPU spent 1.7 ms on each. Then it went to 120 Hz.
- A second run, read every second for 16 s, held 8.3 ms throughout. In it the meter's median
  matched an independent `requestAnimationFrame` timing every second.
- So the 30 Hz was the browser or the system pacing the page, not the race's cost. It did not
  come back, and the cause is not known: the window's first moments on screen, with a desktop
  power state, are the likely suspects.
- **This is the case Frame alone cannot tell apart from a slow phone.** A frame time at exactly
  twice or four times the display's interval, with a low GPU or CPU, means the page is being
  paced from outside.
- On iPhones, **Low Power Mode caps Safari at 30 fps**. The protocol's power settings, its three
  moments and its second race are there for this.

## What the numbers will decide

- **Frame p50 at the display's interval and almost no slow frames** (a few in 120 at most): the
  frame fits. Phase 2's gate is that it still holds after phase 2. "Fits" is not "has room":
  headroom needs the GPU figure, or a 120 Hz run on a 60 Hz-paced phone.
- **Frame p50 already above the interval:** the phone needs the low tier from the start: dpr capped
  at 1.5 or 1, no bloom, no reflections, fewer particles. That tier gets built before phase 2's
  effects.
- **GPU available:** its median against the interval is the phone's headroom in milliseconds, the
  same figure the desktop gives.

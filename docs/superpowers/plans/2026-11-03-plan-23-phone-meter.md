# Plan 23 — the frame meter on a phone (the visual prototype's phase 0)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a phone can show the frame cost line without a keyboard, and the line reports the frame
time's median and 95th percentile beside GPU and CPU, so the race can be measured on a mid-range
Android and an iPhone before any new effect is built
([research](../../research/cyberpunk-racing-visual-direction.md), section 8, phase 0, approved by
the owner on 2026-11-03).

**Architecture:** two small changes to the instrument, none to the game.

- **`?meter=1` in the address shows the line, `?meter=0` hides it,** and the choice is remembered
  under the same storage key as `P`. Read once, when the store is made.
  - A URL works on every device and cannot be set off by accident mid-race.
  - The touch controls own the bottom of a phone's screen, so a hidden gesture would compete
    with them.
  - The room link (`/r/<id>`, `#host=`) uses the path and the hash, never the query, so nothing
    collides.
- **Frame time:** the interval between consecutive frames' starts (`begin`, i.e. R3F's
  `addEffect`), in the same 120-frame window as GPU and CPU.
  - On a phone without a GPU timer (iOS Safari has none) this is the one number that says whether
    the frame fits.
  - The median is the display's interval while frames keep up. The 95th percentile shows the
    hitches.
  - With the drawing buffer's size beside it, readings from different phones can be compared.
    Their pixel counts differ by up to 3×: the canvases cap dpr at 2.

**Tech stack:** zustand, R3F `addEffect`, Vitest, Playwright.

**Prototype (2026-11-03, main session):**
- `pnpm exec vite dev --host --port 5174` served the game at `http://192.168.0.197:5174/`.
- A Playwright Pixel 7 profile opened that address, hosted a room, added a bot and reached the
  race's HUD. The socket connects to `window.location.host` (`net.ts:29`), so a phone on the same
  Wi-Fi plays against the Mac's local room without a deploy.

---

### Task 1 (`qa`): red tests

**Files:** modify `apps/game/test/frame-view.test.ts`, `apps/game/test/scene-frame-stats.test.ts`,
`apps/game/e2e/frame.spec.ts`.

- [ ] **The switch in the address** (`createFrameView(storage, search)`, `search` being
  `location.search`):
  - `?meter=1` shows the line and remembers it;
  - `?meter=0` hides it and remembers that;
  - with neither, the stored choice decides, as today;
  - other parameters are ignored: `?room=x&meter=1` shows it, `?meterx=1` and `?meter=yes` do not.
- [ ] **Frame time** (`createFrameMeter` with a fake clock):
  - begins at 0, 16, 33 and 50 ms give a frame spread with median 17 and p95 17;
  - a single frame has no interval yet: `frame` is null;
  - the interval is begin-to-begin, independent of how long the frame's own work took.
- [ ] `e2e/frame.spec.ts`: opening `/?meter=1` on the phone project shows `frame-meter` in a race
  without any key pressed; its `data-frame-median` is a positive number, and `data-width` and
  `data-height` equal the canvas's drawing buffer (`canvas.width`, `canvas.height`).
- [ ] Run the new tests red against stubs (the new parameters accepted and ignored), the rest
  green. Commit: `test(app): the frame meter from the address, and the frame time — red tests`.

### Task 2 (`graphics`): the frame time in the meter

**Files:** `apps/game/src/client/scene/frame-stats.ts`, `scene/frame-meter.tsx`,
`apps/game/src/client/frame-store.ts` (the `FrameReadout` type only).

- [ ] `begin()` pushes `now() - lastBegin` into a `frame` window from the second frame on. The
  readout gains `frame: Spread | null`, and `width`, `height` from the canvas's drawing buffer.
  Nothing is allocated per frame.

### Task 3 (`ui`): the switch and the line

**Files:** `apps/game/src/client/frame-store.ts`, `frame-readout.tsx`, `strings.ts`, `README.md`.

- [ ] `createFrameView(storage, search)` reads `meter` from the query with `URLSearchParams`. The
  exported store passes `window.location.search`.
- [ ] The line starts with the frame:
  `Frame 16.7 ms (p95 17.1) · GPU n/a · CPU 0.4 ms (p95 0.9) · 17 calls · 67k tris · 1170×2208`.
  New data attributes: `data-frame-median`, `data-frame-p95`, `data-width`, `data-height`.
  Texts go in `strings.ts`.
- [ ] README: how to measure on a phone (`--host`, the address, `?meter=1`).

### Task 4 (main session)

- [ ] `pnpm check`, `pnpm typecheck`, `pnpm test`, the e2e suite; `verify-visually` at 390 px: the
  line on a phone-sized race does not cover the controls.
- [ ] Opus review, reproduce findings, merge `--no-ff`. Not pushed: the owner measures over the
  LAN, or after his push.
- [ ] Measurement protocol and the results table in
  `docs/research/phase-0-mobile-baseline.md`; the owner reads the phones.

---

## Where reality changed the plan

- **The line gained a slow-frame count** (from the review, below):
  `Frame 16.7 ms (p95 17.1, 0 slow) · GPU n/a · CPU 0.4 ms (p95 0.9) · 17 calls · 67k tris · 1170×2208`.
- **The interval comes from the frames' own timestamps** (R3F's `addEffect` passes them), not
  from the clock read inside `begin`.
  - The review expected the timestamps to fall on exact multiples of the display's interval.
  - On the M2 at 120 Hz they did not: two races read median 8.3 and p95 10.2–10.3 ms, with no
    slow frames. The clock-based build had read p95 9.3.
  - The comment says what was measured. A slow frame is 1.5× the median, so this jitter never
    counts as one.
- **The first reference run paced the page at exactly 30 Hz for its first five seconds**: 33.4 ms
  a frame against a GPU time of 1.7 ms. It never came back in three later runs. It is recorded in
  `docs/research/phase-0-mobile-baseline.md` as the case a frame time alone cannot tell from a slow
  phone.
- **The README's phone command** is `pnpm --filter @clicker/app dev --host`, consistent with its
  Commands table, with the caveat that only a local "Network" address connects. Partysocket
  chooses `ws://` only for `192.168.*`, `10.*` and `172.16–31.*`.
- **`cycles.test.ts` › "answers resync with the whole round" failed in two full-suite runs** on
  this branch. Run alone it passed 26 of 26 three times, and the branch touches no server code.
  This is the alarm-under-load flake recorded in plan 21. The owner's branch
  `claude/magical-rosalind-0a3412` removes the race, and it is not merged yet.
  - On the merged `main` one full run lost three of these alarm-bound tests. `main` before plan 23
    (`44ffc53`) lost one in one of two full runs. Alone, the file passed 26 of 26.

## What the review found

An Opus review of `main...plan-23-phone-meter` found no defect that breaks the feature. Each
finding was reproduced before it was fixed:

1. **The p95 of 120 frames cannot see up to six hitches.** Reproduced: 114 frames of 16.7 ms plus
   6 of 50 read p95 16.7. Fixed: the readout counts the frames slower than 1.5× the median. Its
   tests cover the blind spot, a steady window, no frame time, and a window whose p95 is itself
   slow (that test caught a mutant counting against the p95).
2. **The "independent of the work" test passed for an end-to-end interval:** its work was constant
   per frame. Fixed: the work varies within the run, and the clock disagrees with the timestamps.
3. **The address tests did not catch a substring parser.** Fixed: `?xmeter=1`, `?parameter=1`,
   `?meter=10` and `?xmeter=0` were added. A substring mutant now fails them.
4. **The interval picked up the GPU timer's `collect()` and the main thread's jitter.** Fixed by
   taking the frame timestamps, measured as above.
5. **What an iPhone reading means** (ProMotion pacing Safari at 60 Hz, a coarser clock, dev-mode
   CPU). These went into the protocol; no code change.
6. **`read()` returned a 0×0 size for the caller to overwrite.** Fixed: `read(width, height)`.
7. **A possible e2e flake** (the canvas size read once against an attribute republished every
   250 ms). Fixed with one `expect.poll` comparing both in the same evaluate.
8. **The README's form of the command, and the VPN-address trap.** Fixed, as above.

Verified: unit 440 + 123 + 376 (the one failure is the flake above), e2e 29 passed and 1 skipped
(the phone-only test on the desktop project), Biome, types. At 390 px the line wraps to two rows
under the controls without covering them. Every new test was shown red against its defect or a
mutant.

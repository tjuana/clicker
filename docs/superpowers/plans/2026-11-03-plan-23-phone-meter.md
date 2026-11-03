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

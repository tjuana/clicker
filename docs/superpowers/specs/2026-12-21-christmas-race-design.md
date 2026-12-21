# Christmas retro race — design

**Date:** 2026-12-21. **Status:** approved by the owner in chat, 2026-12-21. **Branch:** `xmas-race`.

## Why

A team Christmas retro in one to three days: 18 people on laptops with keyboards, all in one race
room (the limit is 20 cars), races back to back. The owner asked for more fun and more pickups. The
evening needs three things: chaos and pickups, a Christmas look, and nothing that breaks with 18 cars.

## What

### 1. Codex's arcade race is the base

Branch `codex/host-menu` (607a715, four commits, never reviewed) is merged unchanged into this branch
and then reviewed independently. Every finding is reproduced by a failing test before it is fixed,
following `review-and-merge`. What it brings:

- Pickups on the straights, which rotate on a schedule drawn from the round's `goAt` and the tick:
  - boost (green);
  - flight (blue) — flies over the other cars;
  - oil (orange) — the keys are ignored for a moment and speed halves;
  - rocket (red) — stops the nearest rival ahead within three tiles for one second.
- A shuffled grid for every race, with a launch boost for the back rows.
- Arcade tuning for both handlings.
- Winter scenery on the Temple, driver labels, lap records and the host's round menu.

**Decision:** arcade tuning (`ARCADE`, `ARCADE_GRIP`) replaces the plan 25 tuning in every race. Classic
and Grip still differ from each other. `RACE` and `GRIP_RACE` stay as presets for the handling tests
and benchmarks.

### Rules the review added

- **No pickup before the start line.** A car collects a pickup only once it has crossed the line
  (`lap > 0`). On the Ring the back rows of a full grid stand inside a pad's area, and without this
  they took a pickup before moving.
- **A late joiner takes the lowest free grid place.** A car that joins during the countdown goes
  to the lowest place no car holds. After the shuffle, "the place after the top slot" may be
  somebody's.
- **Protocol 8.** The wire format is unchanged, but pickups changed meaning, so version-7 tabs
  are sent to reload.

### 2. The Christmas look — client only

The rules and the wire format are not touched.

- **Gifts.** Above every live pickup pad hangs a gift box in the pad's colour with a gold ribbon,
  slowly turning and bobbing. Gifts are placed from the same `padLayout` the pads are drawn from, so a
  gift is always over its pad and disappears with it. The pad's lettering stays on the road, because
  it says what the pickup does. One `InstancedMesh` holds the boxes (colour per instance) and one the
  ribbons. That is two draw calls, whatever the number of gifts.
- **Snow.** One `Points` cloud of about 3 000 flakes in a box that follows the camera. Fall and drift
  are computed in the vertex shader from a time uniform and a per-flake seed, and flakes wrap round
  inside the box. No work on the CPU per frame, one draw call. It falls on both tracks.
- **Sound, for the player's own car only.** Eighteen cars ringing at once would be noise.
  - A bell (a few sine partials, about 0.6 s decay) when the car's boost or flight flag goes from
    off to on.
  - A comic bonk (a falling low tone) when its recovering flag goes on, which means a rocket hit it.

  The loop that drives the engine already reads the own car's flags every frame; it watches for the
  rising edge. Like the other answers to the server, the sound is put back by the render delay, so
  that it lands with the picture.
- **Frame budget.** A race frame goes from 21 to 24 draw calls, and `frame.spec.ts` asserts the new
  number. GPU time is measured with the frame meter at dpr 1 and dpr 2 with 18–20 cars, before and
  after.

### 3. Rehearsal with 18 players

On the production build (`vite build` + `vite preview`): 17 scripted WebSocket players (the
December audit's `bench/load.mjs`, adapted) plus one real browser on the Temple.

## Out of scope

Santa hats, an item inventory with a fire button, pickup odds by race position, client prediction
and the adaptive jitter buffer, and the CI end-to-end fix. Joke awards after a race ("Sniper",
"Oil magnet") are a stretch goal: only if the rest is done early, and then as an addendum to this spec.

## Acceptance

- `pnpm check`, `pnpm typecheck` and `pnpm test` are green. `frame.spec.ts` is green at 24 calls. The
  race end-to-end test passes locally.
- Screenshots on the Temple and the Ring, at dpr 1 and 2, show gifts in their pads' colours above the
  pads, and falling snow.
- The 18-player rehearsal:
  - the lobby lists 18 players;
  - a race starts with 18 shuffled cars;
  - every pickup kind triggers at least once, and a rocket hits;
  - the results show 18 rows;
  - no freeze longer than one second, no console errors.
- GPU time at dpr 2 with 18 cars is no more than 0.5 ms above the time before the Christmas look.
- The owner drives it himself for about ten minutes and says go.

## Deploy

A `--no-ff` merge into `main` and a push: that deploys to production. Only on the owner's go, and
never during the retro, because a deploy restarts every room.

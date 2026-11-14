# Plan 24 — free track geometry and a Monza-inspired track

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the race runs on tracks made of straights and arcs at any angle, the Ring among them
unchanged in behaviour, plus a Monza-inspired track at two widths that the owner drives and
chooses between, picked by the host in the lobby and drawn as a road built from the rules' own
geometry ([spec](../specs/2026-11-14-monza-track-design.md), sections 2, 3, 5 to 9a; earned speed is
plan 25).

**Architecture:**
- `packages/game` owns the geometry: `buildTrack`, `project`, `point`, `walk`, the validator and the
  track data. `point` and `buildTrack` are exported so the client builds the road from them; the
  client keeps no copy of the maths.
- The track is a room setting changed by a `setTrack` command, host only, in the lobby only, exactly
  like the light cycles' `setSpeed` and `setWalls`.
- The road is a ribbon of strips sampled along `point`: asphalt, kerb, verge. Barriers are instanced
  blocks on the wall line. The Kenney road tiles leave the race; the cars stay.
- `laps` and `speed` from spec §2 stay out of `TrackData` for now: every track races three laps at
  the shared speed, and the prototype's Monza needed neither. Plan 25 adds `speed` if earned speed
  falls short, and `pads` and `boxes` with it.

**Tech stack:** TypeScript, Vitest (rules unit tests, room tests in workerd), three.js/R3F, Playwright.

**Prototype (2026-11-14, `engine` agent in a scratch copy of `packages/game`, checked by the main
session):** 447 tests green, the failure only `source-text` (needs git), types clean, purity green.
Its files are the starting point of Task 1, at
`/private/tmp/claude-501/-Users-tjuana-clicker/0de433a0-a10e-4926-88da-3c7f5326fff0/scratchpad/proto-monza/packages/game/`
(session scratch: if it is gone, Task 1 rebuilds from spec §2 and §9a, which describe every
decision it made).

---

### Task 0 (main session): the branch

- [ ] `git checkout -b plan-24-monza-track` from `main`.

### Task 1 (`engine`): port the prototype

**Files** (copy each from the prototype's same path over the repo's `packages/game/`):
`src/modes/race/{fixed,track,tracks,car,mode,race,bot}.ts`,
`test/{exports,race-bot,race-track}.test.ts`, new `test/race-atan2.test.ts`, new
`test/race-monza.test.ts`.

- [ ] Copy the files. Read the diff (`git diff --stat`, then each file) before committing: it must
  contain only the prototype's changes listed in spec §9a. `fixed.ts` gains `atan2Fine`, `atan2`,
  `sinFine`, `cosFine`, `FINE = 64`; `track.ts` has the new `Piece`, `TrackData` with `width` and
  `gridColumns`, `Track` with `width`, `wall`, `road`, `gridColumns`, `closeMiss`, `bounds`;
  `tracks.ts` has `ring`, `monza15`, `monza20`.
- [ ] `pnpm --filter @clicker/game test` → all green, including `source-text`, which needs the git
  checkout the scratch lacked. `pnpm --filter @clicker/game typecheck` → clean. `pnpm check` →
  clean; run `pnpm format` first if the prototype's files are not formatted.
- [ ] Prove the two new test files can fail: in `fixed.ts` shift the interpolation in `atan2Fine`
  by three steps → `race-atan2` red; in `tracks.ts` lengthen Monza's back straight by 0.05 tile →
  the closure check red. Restore both.
- [ ] Commit: `feat(game): straights and arcs at any angle, the Ring as arcs, two Monza widths (from the prototype)`.

### Task 2 (`qa` red, then `engine` green): what the prototype skipped

**Files:** `packages/game/test/race-track.test.ts`, `test/race-monza.test.ts`,
`test/race-complexity.test.ts`, `src/modes/race/track.ts`, `src/modes/race/index.ts`,
`src/index.ts`.

Red tests first (`qa`), then the code (`engine`):

- [ ] **Self-overlap.** A track whose corridors cross is rejected with a `TrackError` naming the two
  pieces. Data for the test: a loop of 4 straights of 6 tiles and 4 right arcs of 90° at radius 1,
  with a fifth piece pair (a left arc of 180° at radius 1, then a right arc of 180° at radius 1)
  inserted after the first straight, which folds the corridor back across the first straight.
  The Ring, `monza15` and `monza20` still load.
  - Implementation: sample each piece's centreline every half tile with `point`, put the samples
    in the spatial hash of `bins.ts` keyed by tile, and for each sample look in its own and the 8
    neighbouring bins. Fail when two samples more than 3 tiles apart along the track are closer
    than `2 × half width + 0.1 tile`. No pairwise scan of pieces.
- [ ] **Closure tolerance:** a miss of 0.02 tile is rejected and its message gives the miss in
  units; the tuned Monza (miss −7 units) loads.
- [ ] **Too narrow an arc:** an arc whose radius is under half the corridor's width (radius 0.6 at
  width 1.5) is rejected and the message names the piece.
- [ ] **Monza margin:** every arc of `monza15` and `monza20` has `radius ≥ half width + 0.2 tile`.
  The validator itself requires only `radius ≥ half width` (the Ring's radius-0.5 corners sit
  exactly on it, spec §9a).
- [ ] **Growth:** with `complexity.ts`, `walk` over a track of 10 pieces and one of 100 pieces
  (built from repeated arcs and straights) touches the same number of pieces per call: the portal
  walk is O(1) in the track's length. And the overlap check over a tenfold longer track grows
  tenfold, not a hundredfold.
- [ ] **Simulation as a test:** in `race-monza.test.ts`, twenty bots on each Monza width finish
  three laps; the median lap is between 28 and 38 s; no car makes no progress for over 1 s after
  the start; the same seed gives the same result twice.
- [ ] **Exports:** `@clicker/game` exports `buildTrack`, `point`, `type Track`, `TRACK_IDS`
  (`['monza15', 'monza20', 'ring'] as const`, in the order the lobby lists them) and
  `type TrackId = (typeof TRACK_IDS)[number]`. A test holds that `TRACK_IDS` and the keys of
  `TRACKS` are the same set.
- [ ] Each new test shown red against its defect (the overlap check removed; the tolerance doubled;
  one Monza radius set to half width; `walk` replaced by a scan from piece 0) before it goes green.
- [ ] Commit: `test(game): …` for the red tests, then `feat(game): …` for the code.

### Task 3 (`engine`): the track as a room setting

**Files:** `packages/game/src/room/commands.ts`, `src/room/apply.ts`, the room state and settings
type (where `speed` and `walls` live), `src/modes/race/mode.ts`, `packages/protocol/src/client.ts`,
`packages/protocol/src/server.ts`, `packages/protocol/src/index.ts`, `apps/game/src/worker/room.ts`,
their tests.

- [ ] Red tests (`qa`):
  - rules: `setTrack` from the host in the lobby changes `settings.track`; from a guest, during a
    round, or with an id not in `TRACK_IDS`, it changes nothing;
  - the next round is raced on the chosen track (the race state's `track`);
  - the default track is `monza15`;
  - protocol: `setTrack` with an unknown id fails to parse;
  - room (workerd): a host's `setTrack` reaches the rules, and the race's lobby snapshot carries the
    chosen track, so every player sees it.
- [ ] Code: `{ type: 'setTrack'; playerId: string; track: TrackId }` beside `setSpeed`;
  `setTrack` in `apply.ts` with the same guards as `setSpeed`; `settings.track` defaulting to
  `monza15`; the race mode takes the track from the settings in `startRound`, and the constant
  `TRACK_ID` goes; the race snapshot's `track` reads the setting while no round runs.
- [ ] `pnpm test` green (all packages). Commit: `feat: the host picks the race's track in the lobby`.

### Task 4 (`graphics`): the road from the rules

**Files:** create `apps/game/src/client/scene/road.ts` (pure builders, no React);
modify `apps/game/src/client/scene/ring.tsx`; delete `apps/game/src/client/scene/ring-track.ts` and
`apps/game/test/scene-ring-track.test.ts`; create `apps/game/test/scene-road.test.ts`; adapt
`apps/game/test/scene-depth.test.ts`; update the race draw-call budget in `apps/game/e2e/race.spec.ts`
if it changes.

- [ ] Red tests (`qa`) in `scene-road.test.ts`, on `ring`, `monza15` and `monza20`:
  - every vertex of the asphalt strip lies at a lateral offset of at most `0.345 × width` tile from
    the rules' centreline (`project` on the vertex's piece), the kerb between `0.345 × width` and
    `road`, the verge between `road` and `wall`;
  - the strips are sampled densely enough that the chord error on any arc is under 0.01 tile;
  - barrier blocks lie on both wall lines and never overlap (the property the old tiles' test held);
  - the ground and the shadow camera cover the track's `bounds`;
  - the geometry is built once per track: building it twice for one id returns the same objects.
- [ ] Code: `road.ts` builds, from `buildTrack(TRACKS[id])` and `point`, three `BufferGeometry`
  strips (asphalt, kerb, verge) with UVs running along the track so today's textures repeat as
  before, and the barrier blocks. `ring.tsx` draws them with today's materials and textures, the
  Kenney road tiles are no longer loaded, and the cars, sky, sun and particles stay. The track id
  comes from the race snapshot.
- [ ] Draw calls stay bounded and independent of the number of cars: the e2e gate in
  `race.spec.ts` (4 and 20 bots) stays green with its budget at or below today's 17.
- [ ] `verify-visually`: chase-camera screenshots of the Ring and both Monza widths at 1280 × 760,
  dpr 2. The Ring must look as it does today apart from the tiles' grass texture at the edges.
- [ ] Commit: `feat(app): the race's road built from the rules' geometry`.

### Task 5 (`ui`): the track in the lobby

**Files:** `apps/game/src/client/screens/host-settings.tsx`, `apps/game/src/client/net.ts` and the
store's settings actions (where `setSpeed` is sent), `apps/game/src/client/strings.ts`, create
`apps/game/src/client/screens/track-outline.tsx`, `apps/game/e2e/race.spec.ts`.

- [ ] Red tests (`qa`):
  - unit: `track-outline` turns a track into one SVG path whose points follow `point` on the
    centreline, scaled into the given box;
  - e2e: with the race mode chosen, the host sees the tracks (`data-testid="track"` choices,
    one per id, each with its outline, name and lap length in tiles); a guest sees the chosen
    track and cannot change it; after the host picks `ring` and starts, the race is on the Ring
    (the scene's `data-track` attribute).
- [ ] Code: a `Setting` "Track" in the race branch of `HostSettings`, beside the bots row, built
  from `TRACK_IDS` with the existing `Choice` component; `setTrack` sent like `setSpeed`; names
  from `TRACKS`; texts in `strings.ts`. The two Monza entries read "Temple of Speed 1.5×" and
  "Temple of Speed 2×" until the owner chooses one.
- [ ] `verify-visually` at 1280 and 390 px wide: the picker fits, the outlines read.
- [ ] Commit: `feat(app): the host chooses the race's track, with its outline`.

### Task 6 (main session): verify, review, merge, the owner drives

- [ ] `pnpm check`, `pnpm typecheck`, `pnpm test`, the e2e suite; counts recorded.
- [ ] `pnpm --filter @clicker/app run measure` for the race on `monza20` and the Ring, dpr 1 and 2:
  GPU and CPU ms and draw calls against plan 23's figures.
- [ ] Opus review of `main...plan-24-monza-track` (`review-and-merge`), every finding reproduced
  before it is fixed; merge `--no-ff` with the description. Not pushed: the owner's call.
- [ ] The owner drives both widths over the LAN (`pnpm --filter @clicker/app dev --host`) with bots,
  and chooses one.

### Task 7 (`engine`, after the owner's choice)

- [ ] Keep the chosen width as one id, `temple` (or the owner's name for it); drop the other from
  `TRACKS` and `TRACK_IDS`; make it the default. Tests follow. Commit:
  `feat: the Temple of Speed at the width the owner chose`.

---

## Where reality changed the plan

(Filled in while the plan runs.)

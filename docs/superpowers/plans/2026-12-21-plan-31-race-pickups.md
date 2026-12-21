# Plan 31 — ramp, visible rocket and cracker

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use
> checkbox (`- [ ]`) syntax. Every behaviour is written test first and every new test is shown red
> against the defect it guards before it goes green.

**Goal:** the planned build of the [race pickups spec](../specs/2026-12-21-race-pickups-design.md):
the 18-card deck, immunity, protocol 9, the ramp, the visible rocket and the cracker, deployed on
2026-12-22 for the retro on 2026-12-23. Snowball and icicle are not in this plan.

**Architecture:** the rules own every effect (`packages/game/src/modes/race`); the protocol turns
the step's `RaceChanges` into delta events and adds flags and shots to `full`
(`packages/protocol/src/server.ts`); the worker is unchanged; the client draws flags and plays
events at the render tick.

**Two lanes after Task 1.** Task 1 fixes the contract — constants, types, the deck, the wire —
so the engine lane (Tasks 2–4, worktree `.worktrees/plan-31`, branch `plan-31-pickups`) and the
client lane (Tasks 5–8, worktree `.worktrees/plan-31-client`, branch `plan-31-client` from Task 1's
commit) run at the same time without sharing an index. The client lane merges into
`plan-31-pickups` before Task 9.

**Commits:** Conventional Commits, English, one logical change each, no attribution lines. Commit
with explicit paths only (`git commit -- <paths>`).

**Read first:** the spec (all of it), `CLAUDE.md`, and for the engine lane
`packages/game/src/modes/race/{race.ts,flight.ts,car.ts,grip.ts,bump.ts,mode.ts,state.ts}`.

---

## Task 1 — the contract (agent: `engine`)

**Files:** `packages/game/src/modes/race/{flight.ts,state.ts,car.ts,mode.ts,race.ts,index.ts}`,
`packages/game/src/index.ts`, `packages/protocol/src/{client.ts,server.ts}`, tests beside them.

Behaviour is unchanged except the deal and the version. New fields are declared, written by
nobody yet, and new change arrays stay empty.

- [ ] **Constants** in `flight.ts`:

```ts
export const JUMPING = 256;
// added to BONUS:
  jumpTicks: 27,
  spinTicks: 20,
  immuneTicks: 60,
  rocketTicks: 12,
  blastRadius: 6144,
  blastVictims: 2,
  shove: 2458,
  shoveTicks: 9,
export const PAD_KINDS = ['flight', 'boost', 'oil', 'rocket', 'ramp', 'cracker'] as const;
```

  `BONUS.range` (3 tiles, 12 288) stays the rocket's range. Export `JUMPING` from the package
  index beside `FLYING`.

- [ ] **The deck** replaces `rewards`. The spec's order, with the snowball and icicle cards dealt
  as boost until they ship:

```ts
export const DECK: readonly PadKind[] = [
  'boost', 'rocket', 'ramp', 'boost', 'flight', 'cracker',
  'boost', 'oil', 'ramp', 'boost', 'boost', 'flight',
  'boost', 'cracker', 'boost', 'ramp', 'oil', 'flight',
];
```

  In `pickup`, keep `clock`, the hidden window, `epoch`, `wave` and the lane exactly as today, and
  replace only the kind:

```ts
  const count = choices.length;
  const rotation = randomBelow(seed, DECK.length).value;
  // Straight i's boundaries fall in the order 0, N-1, ..., 1, so card e*N - i makes consecutive
  // spawns take consecutive cards (spec, "The deal").
  const card = (((rotation + epoch * count - i) % DECK.length) + DECK.length) % DECK.length;
  return { kind: DECK[card] as PadKind, lateral: lane * (id === 'temple' ? 1550 : 720) };
```

  `padLayout` builds its record from `PAD_KINDS`, so a new kind needs no edit there.

- [ ] **Deal tests** (`packages/game/test/race-flight.test.ts` or beside the existing pickup tests):
  on both tracks, for three seeds, list spawns in chronological order over six periods (a spawn is
  a tick where `(tick + floor(i * period / N)) % period === 0` for straight `i`); every window of 18
  consecutive spawns has exactly the deck's counts (boost 7, ramp 3, flight 3, oil 2, cracker 2,
  rocket 1); a hidden tick (local phase 234..269) gives `null`; ticks 233 and 234 of local phase
  differ in liveness; `padLayout(...)[kind][piece]` equals `pickup(...)` for every live straight.
  Red first: run them against today's `rewards` deal — the Ring window test must fail.

- [ ] **State** — `Car` (`car.ts`) gains, all optional so stored rooms still load:

```ts
  /** Moves left in the air after a ramp. */
  jumpTicks?: number;
  /** The last tick of immunity after a loss of control (spec, "Immunity"). */
  immuneUntil?: number;
  /** A cracker's shove: the whole vector, and how many of its moves are done. */
  shoveX?: number;
  shoveY?: number;
  shoveStep?: number;
```

  `state.ts` gains `export interface Shot { kind: 'rocket'; from: number; to: number; at: number;
  due: number; x: number; y: number; tx: number; ty: number }` (`x, y` the launch centre, `tx, ty`
  the target's last known centre), `RaceState.shots?: Shot[]`, and in `RaceChanges`:

```ts
  bursts: { kind: 'cracker'; slot: number; x: number; y: number; victims: number[] }[];
  shots: { kind: 'rocket'; from: number; to: number; x: number; y: number; at: number; due: number }[];
  arrivals: { kind: 'rocket'; to: number; at: number; hit: boolean; x: number; y: number }[];
```

  Every literal `{ laps: [], finished: [], bumped: [] }` gains the three empty arrays. `startRace`
  clears `jumpTicks`, `immuneUntil`, `shoveX/Y/Step` on every car and sets `shots: []`.

- [ ] **Flags** — `carFlags` adds `(car.jumpTicks ? JUMPING : 0)`.

- [ ] **Protocol 9** — `PROTOCOL_VERSION = 9` with a comment in the style of v8's (pickups gained
  kinds, flag bit 8, three events, flags and shots in `full`). `raceEventSchema` gains:

```ts
  v.strictObject({ type: v.literal('burst'), kind: v.literal('cracker'), slot: v.number(),
    x: v.number(), y: v.number(), victims: v.array(v.number()) }),
  v.strictObject({ type: v.literal('shot'), kind: v.literal('rocket'), from: v.number(),
    to: v.number(), x: v.number(), y: v.number(), at: v.number(), due: v.number() }),
  v.strictObject({ type: v.literal('arrival'), kind: v.literal('rocket'), to: v.number(),
    at: v.number(), hit: v.boolean(), x: v.number(), y: v.number() }),
```

  `raceFullSchema` cars gain `flags: v.number()`; the message gains
  `shots: v.array(v.strictObject({ kind: v.literal('rocket'), from, to, x, y, at, due }))` (numbers).
  `raceFullOf` fills `flags: carFlags(race, car)` and `shots` from `race.shots ?? []` (launch `x, y`,
  not `tx, ty`); `raceDeltaOf` appends `bursts`, `shots` and `arrivals` as events of those types.
  The delta's flags comment adds bit 8, jumping.

- [ ] **Protocol tests:** each new event parses and a wrong `kind` does not; a `full` with flags
  and a shot round-trips; `PROTOCOL_VERSION` is 9 (update the existing test's title and number).

- [ ] `pnpm check && pnpm typecheck && pnpm test` green; commit as two or three logical commits
  (deal; state and protocol 9). The client fails to typecheck only where it builds a `full` or
  reads events; fix those spots minimally (accept `flags` from `full` in `race/model.ts` instead of
  `car.finish !== null ? FINISHED : 0`).

## Task 2 — immunity and the ramp (agent: `engine`, lane E)

**Files:** `race.ts`, `car.ts`, `grip.ts` if needed, `bump.ts`, tests.

- [ ] **Protected / vulnerable.** One helper in `race.ts`: a car is protected while
  `tick <= (car.immuneUntil ?? -1)`, or `jumpTicks`, `flightTicks` or (later) rolling; it is a valid
  target only if also on the field, unfinished, `lap > 0` and not in `resetTicks`.
- [ ] **Immunity.** Oil taken at tick T: `immuneUntil = T + spinTicks + immuneTicks` (T+80); the
  rocket's hit (still immediate until Task 3): `T + 30 + immuneTicks` (T+90). An immune car's oil
  pad does nothing; the rocket skips protected cars. Tests: the boundary ticks T+80/T+81 and
  T+90/T+91; oil then a rocket inside the window misses; ordinary bumps still push an immune car.
- [ ] **Collect gate.** A car that began the move in `resetTicks`, `oilTicks`, `flightTicks` or
  `jumpTicks` collects nothing that move, but `onPad` (the occupancy latch) still updates; landing
  or regaining control on a pad gives nothing until it leaves and re-enters.
- [ ] **Ramp.** On entry: `jumpTicks = 27`, `steer = turn = 0`; under Grip the velocity is set
  along the nose at the current along-speed (sideways slide dropped). While `jumpTicks > 0` the
  move ignores keys, acceleration, drag and grass: the car moves `speed` along `heading` (fixed
  point as in `driveClassic`), then the usual walk and wall response — export one airborne move
  from `car.ts` that reuses `wall()` rather than copying it. Boost keeps counting down. Jumping cars
  are left out of `bump` like flying ones, cannot be targeted, and cannot start a flight; a flying
  car cannot start a jump. `jumpTicks` is decremented after the tick's resolution, never on the
  tick it was granted, so the 27th airborne move still dodges.
- [ ] **Tests (both handlings):** distance over the jump at top speed (6 642 units on an axis, to
  rounding); keys pressed in the air change nothing; a wall in the air corrects heading and speed;
  boost expiring in the air; landing back to normal driving; a pad under the airborne car is not
  collected, and is collected after leaving and re-entering; a jumping car passes through a
  stationary car without a push; `carFlags` has bit 256 for exactly 27 steps.

## Task 3 — the visible rocket (agent: `engine`, lane E)

- [ ] **Lock** on rocket-pad entry (the lock stage, after oil, crackers and arrivals): the nearest
  valid, unprotected rival strictly ahead by race progress, at most `BONUS.range` ahead, lower slot
  on a tie, and with no shot already pending on it. Push a `Shot` with `at = tick`,
  `due = tick + 12`, launch `x, y` = shooter's centre, `tx, ty` = target's centre, and the same to
  `changes.shots`. No valid target, no shot. Progress is computed once per car, only on a tick that
  needs it.
- [ ] **Flight.** Each tick every pending shot updates `tx, ty` from its target if the target is
  still in `cars` and on the field.
- [ ] **Arrival** at `tick === due`, after that move's pads: hit if the target is still a valid,
  unprotected target — a jump or flight taken on this very tick dodges. A hit is today's reset
  (`resetTicks = 30`, speed, `vx`, `vy`, `turn`, `steer`, `boostTicks`, `oilTicks` zeroed) plus
  `immuneUntil = tick + 90`. Hit or miss, push `{ kind, to, at, hit, x: tx, y: ty }` to
  `changes.arrivals` and drop the shot. Shots never retarget. When `over()` becomes true, pending
  shots are dropped without arrivals. Within a stage, ascending shooter slot, then target slot.
- [ ] **Tests:** gaps 0, 1, 12 288 and 12 289 progress units; two shooters at one target — the
  second locks the next rival; a lead change in flight keeps the target; the shooter finishing
  keeps the shot; a jump taken on the due tick dodges; an oil spin on the due tick is a miss
  through immunity; the race ending mid-flight leaves no shot; a room state with a shot in flight,
  stepped on from a JSON round trip, matches the uninterrupted run; `full` carries the shot.

## Task 4 — the cracker and the shove (agent: `engine`, lane E)

- [ ] **Blast** on cracker-pad entry, in the cracker stage (after entries, before oil): centre =
  the taker's post-bump `x, y`. Candidates: other valid, unprotected cars with
  `dx*dx + dy*dy <= 6144 * 6144`. Take the nearest two by squared distance, then lower slot. Each
  victim: `oilTicks = 20` (the spin: keys suppressed as on oil), `boostTicks = 0`, speed, `vx`,
  `vy` halved with `Math.trunc(...) + 0`, `immuneUntil = tick + 80`, and a shove: with
  `d = Math.floor(Math.sqrt(d2))`, `shoveX = Math.trunc(dx * 2458 / d)`, likewise `shoveY`; for
  `d < 64` the vector is `(+2458, 0)` for the higher slot of the pair and `(-2458, 0)` for the
  lower. `shoveStep = 0`. Push `{ kind: 'cracker', slot, x, y, victims }` to `changes.bursts`,
  victims in the order chosen. A blast that hits nobody still bursts. Re-check vulnerability after
  each blast: a second cracker on the same tick chooses from those left.
- [ ] **Shove.** Before the drive of move k (1..9): add `trunc(S*k/9) - trunc(S*(k-1)/9)` of each
  component to `x, y`; at k = 9 clear the fields. The drive's walk and wall then see the shoved
  position, so walls absorb a blocked shove and crossings are counted once. Nothing is banked.
- [ ] **Tests (both handlings):** radius 6 144 in, 6 145 out; three tied rivals — the two lower
  slots; coincident centres; the nine moves sum to the vector exactly, for a negative component
  too; a shove into a wall stops at the wall; a shove across the start line counts one crossing; an
  immune or airborne car is not chosen; a growth test: one blast scans each rival once.

## Task 5 — events at the render tick, pads and gifts for the new kinds (agent: `graphics`, lane C)

- [ ] `race/store.ts`: listeners receive the delta's tick — `listener(events, tick)`; update
  `use-race-sound.ts` to the new signature (it ignores the tick). A small `race/playback.ts`
  queues events with their tick and hands back, each frame, those whose tick is at or before
  `floor(timeline.renderTick(now))`; cleared on a new race or a `full` from another race. Unit
  tests: order kept; nothing early; a `full` of another race clears it.
- [ ] Pad atlas cells and gift colours for `ramp` (yellow `#ffd84a`; a striped wedge in
  perspective with a double chevron) and `cracker` (magenta `#ff4fd8`; a star, text `POP`).
  `GIFT_COLOURS` and `PAD_COLOR`/`PAD_TEXT` gain both kinds.

## Task 6 — the jump (agent: `graphics`, lane C)

- [ ] In `createLandingGear` (`scene/flight.tsx`): per slot, the arc starts on the first frame the
  sampled car carries `JUMPING` and runs for 27 ticks of render time: lift `4p(1-p)` scaled so the
  peak is 1 536 units above the road; pitch nose up to +0.25 rad then down through 0 to -0.2 rad
  at landing; wheels stay down (it is not flight). A car first seen mid-jump arcs from there. On
  the frame the flag clears, spawn 6 ticks of landing dust from the existing particle pool.
- [ ] `verify-visually`: screenshots of a jump at dpr 1 and 2.

## Task 7 — the rocket you can see (agent: `graphics`, lane C)

- [ ] One `InstancedMesh` for rockets (a nose cone and fins merged, emissive red), capacity 20,
  always at least one instance (a hidden dummy when none fly), `frustumCulled = false`. Played
  `shot` events fly a rocket from the launch `x, y` to the target's sampled position, arriving at
  render tick `due`; a smoke trail from the particle pool; a shrinking reticle of particles under
  the target. `arrival` with `hit`: a 6-tick flash and sparks; a miss fades over 3 ticks.
- [ ] `verify-visually`: a rocket mid-flight and a hit, dpr 1 and 2.

## Task 8 — the cracker you can see (agent: `graphics`, lane C)

- [ ] A played `burst`: confetti in five colours from the particle pool, an expanding ring from
  the centre to 6 144 units over 9 ticks. Victims already skid on the oil flag.
- [ ] `verify-visually`: a burst among cars, dpr 1 and 2.

## Task 9 — sound and the target symbol (agent: `ui`, after the lanes merge)

- [ ] Own car only, put back by the render delay as today: a thud when its `JUMPING` clears; a pop
  when it is a `burst`'s slot, a skid when it is among the victims; a zip when it is a `shot`'s
  `from`; a whistle from its `shot` (`to` = own) until that shot's `arrival`, which takes priority
  over pickup sounds; at most one impact sound per tick. The bell for boost and flight stays.
  Tests in the style of `audio-pickup-cues.test.ts`, red first.
- [ ] HUD: while a shot is pending on the own car, a red rocket symbol in the race bar beside the
  place (the HUD has no speed display; the spec's "beside the speed display" lands here). Outside
  WebGL. A test that it shows between `shot` and `arrival` and not after.

## Task 10 — frame, balance, rehearsal (main session, `qa` for the e2e)

- [ ] `apps/game/e2e/frame.spec.ts`: `RACE_CALLS` 24 → 25 (the rocket mesh), comment updated.
- [ ] Balance: a script over the rules alone — 18 bots on the Ring, seeds 1..20 as both the race
  and pad seed, Classic and Grip: mean resets per race ≤ 25, no loss of control inside an immunity
  window, finishers not fewer than on `100bc87`.
- [ ] GPU: `pnpm --filter @clicker/app run measure` alternating `100bc87` and this build, two runs
  each, mean of run medians within +0.3 ms (dpr 1) and +0.5 ms (dpr 2).
- [ ] Rehearsal on `vite preview`: the scratch `rehearsal.mjs` with `V = 9` and the jumping bit;
  every shipped gift seen, a rocket hit and a dodge, no gap over 1 s, no console errors; the owner
  drives.
- [ ] Review (`review-and-merge`), README (pickups, protocol 9), spec status, merge `--no-ff` into
  `main` and push on the owner's go, on 2026-12-22.

---

## Progress — where reality changed the plan (2026-12-21)

All of Tasks 1–9 landed through the two lanes; Task 10's checks ran in the main session.

- **Task 1.** Adding `ramp` and `cracker` to `PadKind` broke the client's typecheck in three
  places; Task 1 put placeholder colours there, replaced in Task 5. The deck test needed twelve
  periods, not six, to hold enough 18-spawn windows on the Ring.
- **Task 2.** The 6 642-unit jump holds on an axis only; on a diagonal straight the per-axis
  truncation shortens it by about 26 units, and the test asserts the truncated vector. Only Temple
  piece 12 holds a whole jump at top speed; a probe of every pad, lane and three speeds found no
  wall contact in the air on the Temple and 3 of 54 take-offs on the Ring touching a wall on their
  last one or two airborne ticks, every one landing on the road.
- **Task 3.** Laps and finishes are now settled before the rocket's arrivals and locks, as the
  spec orders: before, a car crossing the line was ranked a lap behind on that tick, and a car
  finishing that tick could still be targeted. Flight's countdown moved after the resolution, like
  the jump's, so a flyer's last airborne move dodges.
- **Task 4.** Oil now resolves after the crackers, in its own stage, so an oil taker is not immune
  before a cracker on the same tick looks at it. The coincident-centre branch of the shove is
  unreachable through `stepRace` (the bump separates such cars first) and is kept for determinism.
- **Tasks 5–6.** `createLandingGear` moved to `scene/landing-gear.ts` so a test can import it;
  `gear.update` takes the render tick. `PAD_COLOR` is gone: pads and gifts share `GIFT_COLOURS`.
- **Tasks 7–8.** One commit for both. Confetti needed a pool of its own (five colours), so a race
  frame is 26 calls on the Ring (24 + rocket mesh + confetti pool) and 28 in `measure` on the Temple.
  Rocket smoke comes from the dust pool and is tan.
- **Task 9.** The HUD does have a speed display ("SPEED nn%"); the incoming symbol sits beside it, as
  the spec says. The plan's "no speed display" was wrong.
- **Review (Opus, read-only).** No rules defect. Fixed, each with a test that failed first:
  R1 a backlog of effects and sounds after a hidden tab (stale events dropped, cues not gathered
  while hidden); R2 the incoming symbol ran four ticks ahead of the picture; R3 a jump seen before
  the clock started gave a NaN pitch and no arc; R4 `-0` from a head-on wall hit; R5 a race ended by
  its deadline kept its rockets. Two spec divergences (finishers keep a running effect; a reset's last
  move rejoins the bumps) were settled in the spec as the behaviour they describe.
- **Found on screen.** The spec's 1 536-unit jump peak rose above the chase camera (0.29) into the
  sky; the peak is 0.2 tile and the camera rises half as much with a jumper it follows.
- **Balance** (18 bots, seeds 1–20, Classic / Grip): Ring resets per race 38 / 37 on `100bc87` →
  9.6 / 8.3; Temple 12 / 9.6 → 4.2 / 3.8; every car finished in every race; no loss of control
  inside an immunity window; about 31 jumps and 16 crackers a race on the Ring.
- **GPU** (`measure`, race of twenty on the Temple, alternated, mean of two run medians): dpr 1
  1.56 → 1.58 ms, dpr 2 2.72 → 2.82 ms; within +0.3 / +0.5.
- **Checks.** Rules 700, protocol 146, app 484; e2e frame and race 9 passed, 1 skipped. Rehearsal on
  `vite preview` with 17 socket players, 2 bots and a browser: 20 listed, 20 result rows, every flag
  seen including the jump, 3 rockets all hits, 5 crackers, longest delta gap 254 ms, no errors.

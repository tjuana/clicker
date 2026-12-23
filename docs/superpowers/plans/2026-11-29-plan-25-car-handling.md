# Plan 25 — car handling: a bicycle on tyres, beside the old one

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a second race-car physics, `grip` — velocity apart from the nose, a wheel that sets a
radius, tyres with a grip limit, walls that keep the speed along them — beside today's `classic`,
picked by the host in the lobby, so the owner drives both and chooses
([spec](../specs/2026-11-29-car-handling-design.md), sections 2 to 8 and 10a).

**Architecture:**
- `packages/game` owns both models. `RaceConfig.handling` selects one; `GRIP_RACE` is `RACE` with
  `handling: 'grip'`, the `grip` numbers and the grip bot's numbers. `drive` dispatches to
  `driveGrip` in a new `grip.ts`; `bump` and `decide` branch on the same switch. `classic` does not
  change by a single number: every existing test passes untouched.
- The race state carries `handling`, set from the room's settings when a race starts, so a race keeps
  the physics it began with and `step` picks the config from the state, as it picks the track.
- The handling is a room setting changed by `setHandling`, host only, lobby only, like `setTrack`.
  The race's lobby data carries it: protocol version 6.
- The wire's car tuple does not change: `speed` stays the signed speed along the nose, and the new
  state (`vx`, `vy`, `steer`, `turn`) stays on the server.
- Nothing in the client's scene changes. Codex is replacing the car model in the main working tree;
  this plan does not touch `apps/game/src/client/scene/**`, `race-preload.ts` or `e2e/race.spec.ts`.

**Tech stack:** TypeScript, Vitest (rules, and room tests in workerd), React, Playwright.

**Prototype (2026-11-29, `engine` agent, checked by the main session):** a scratch copy of
`packages/game` with the grip model behind the switch, 497 tests green with `classic` as the
default. Its patch is the starting point of Task 1:
`/private/tmp/claude-501/-Users-tjuana-clicker/0de433a0-a10e-4926-88da-3c7f5326fff0/scratchpad/proto-handling/handling.patch`
(session scratch: if it is gone, Task 1 rebuilds from spec §3, §4 and §10a, which describe every
decision it made, numbers included).

---

### Task 0 (main session): the branch

- [x] Worktree `.claude/worktrees/car-handling` on branch `plan-25-car-handling` from `main`.

### Task 1 (`engine`): port the prototype

**Files:** `packages/game/src/modes/race/{grip.ts (new), car.ts, config.ts, state.ts, race.ts,
bump.ts, bot.ts, mode.ts}`, `packages/game/test/race-grip-complexity.test.ts` (new), the tests that
build a `Car` literal by hand.

- [ ] Apply the prototype's source changes: `grip.ts` (`driveGrip`, the grip wall, `setSpeed`,
  `setAlong`, `alongNose`); `RaceConfig.handling` and `grip` numbers; `GRIP_BOT` and `GRIP_RACE`;
  `Car` gains `vx`, `vy`, `steer`, `turn`, reset by `newCar` and `startRace`; `bump` applies the
  speed cap through `setAlong` under grip; the grip bot's wheel set-point and reversing out of a
  wall. The probe harness (`handling-probe*.ts`) and its `GRIP` environment override do NOT come
  over: they were instruments.
- [ ] `car.ts` and `grip.ts` must not import each other: what both need (`contact`, `alongAfter`)
  moves to where neither depends on the other.
- [ ] `RaceState` gains `handling: 'classic' | 'grip'`, `emptyRace` takes it, and `mode.ts` picks
  `RACE` or `GRIP_RACE` from the state wherever it passes `RACE` today (grid, start, step, results,
  over). For now the race mode starts every race `classic`; Task 3 reads the setting.
- [ ] Every number in `GRIP_RACE` carries a one-line comment saying what it buys, from spec §10a.
- [ ] The tests that build a `Car` literal get the four new fields; nothing else in the existing
  tests changes.
- [ ] The prototype's growth test comes over, and is shown red once against a planted scan over
  `track.pieces` in `driveGrip`.
- [ ] `pnpm --filter @clicker/game test` and `pnpm typecheck` green. Commit:
  `feat(game): a second car physics, a bicycle on tyres, behind a switch`.

### Task 2 (`qa` red, then `engine` green): what the grip model promises

**Files:** `packages/game/test/race-grip.test.ts` (new).

Each test is written against `GRIP_RACE`, run, and then shown red by a planted defect named in the
test's comment (or, where it is the point, by running it against `RACE` and watching it fail):

- [ ] At full lock and 0.2 tiles/s the circle's radius is at least 0.38 tile (the prototype: 0.40;
  classic: 0.21).
- [ ] At 0.5 tiles/s and full lock the car follows its nose: the velocity's part across the nose
  stays under one unit a tick.
- [ ] At top speed and full lock it slides: the part across the nose exceeds 5 units a tick within
  two seconds.
- [ ] A car that touches a straight wall at 15° at top speed keeps at least 80% of its speed through
  the contact, and is off the wall within half a second with no keys pressed.
- [ ] A head-on hit turns the nose by no more than a few steps, and the car comes off the wall
  backwards (restitution), not stuck to it.
- [ ] A car stopped against a wall with the gas and the wheel held into it is not on the wall for
  ever: the bot gets it off within five seconds (the reversing rule).
- [ ] Twenty grip bots finish three laps of the Temple and of the Ring with no car stalled for a
  second, laps within 10% of the classic bots' median, and no more car-ticks at a wall than the
  classic bots.
- [ ] Two grip races from the same seed are identical tick for tick.
- [ ] The purity test covers `grip.ts` (it reads every file under `src`; confirm it is not skipped).
- [ ] Anything red that is a defect in the port goes back to `engine`. Commit (`qa`):
  `test(game): what the grip physics promises`.

### Task 3 (`engine`): the handling as a room setting

**Files:** `packages/game/src/room/{commands.ts, apply.ts, recovery.ts}`, the settings type in
`src/modes/cycles/config.ts`, `src/modes/race/mode.ts`, `packages/protocol/src/{client.ts,
server.ts}`, `apps/game/src/worker/room.ts`, their tests.

- [ ] Red tests (`qa`):
  - rules: `setHandling` from the host in the lobby or results changes `settings.handling`; from a
    guest, mid-round, or with a value not in `HANDLINGS`, nothing; the next race runs with the
    chosen handling (the race state's `handling`); the default is `classic`; a stored room without
    the field races `classic` (`upgradeStored`).
  - protocol: `setHandling` with an unknown value fails to parse; the race's lobby data carries
    `handling`; `PROTOCOL_VERSION` is 6.
  - room (workerd): a host's `setHandling` is stored and every player's lobby snapshot shows it.
- [ ] Code, exactly as `setTrack` did: `HANDLINGS = ['classic', 'grip']`; the command and its guards;
  `settings.handling` defaulting to `classic`; `startRound` puts it on the race state; the lobby
  data's `handling`; the worker's `case 'setHandling'`; `PROTOCOL_VERSION` 6 with its line in the
  version comment.
- [ ] `pnpm test` green. Commit: `feat: the host picks the race's handling in the lobby`.

### Task 4 (`ui`): the handling in the lobby

**Files:** `apps/game/src/client/screens/{host-settings.tsx, lobby.tsx}`, `net.ts`, `app.tsx`,
`strings.ts`, `apps/game/e2e/handling.spec.ts` (new; not `race.spec.ts`, which Codex is editing).

- [ ] A "Handling" setting under the track for the race: two choices, "Classic" and "Grip", each
  with one line saying what it is ("as before", "momentum, slides, a wheel that turns"). A guest
  reads the chosen one in the mode summary.
- [ ] e2e: the host sees both choices with `classic` pressed, presses `grip`, a guest reads it, and
  the race starts.
- [ ] Screenshot of the lobby at desktop and phone width, looked at (`verify-visually`).
- [ ] Commit: `feat(ui): the host picks the race's handling`.

### Task 5 (main session): verify, review, the owner drives

- [ ] `pnpm check`, `pnpm typecheck`, `pnpm test`, the e2e suite on a free port; counts recorded.
- [ ] Opus review of `main...plan-25-car-handling` (`review-and-merge`), every finding reproduced
  before it is fixed.
- [x] The owner chose before driving: both handlings stay (2026-12-02).
- [x] Merged into `main` from a worktree of its own: `main`'s working tree is Codex's.

### Task 6 — dropped

Both handlings stay as a lasting lobby choice, `classic` by default (the owner, 2026-12-02:
"keep both handling models").

---

## Where reality changed the plan

- **`drive` moved.** Breaking the prototype's import cycle between `car.ts` and `grip.ts`, the
  classic step became `driveClassic` and the dispatch a small `drive.ts` above both.
- **`HANDLINGS` lives in the race's `config.ts`,** not beside `TRACK_IDS`: the race config, the race
  state and the room settings all need the type, and `mode.ts` already imports the cycles config.
- **The wire's `handling` is a picklist,** where `track` is a string.
- **The runtime purity test had no race at all;** it now runs a sealed race under each handling.
- **The grip bot's reversing rule changed in review** (below): it reverses only with its nose into
  the wall, in a band from over 73° off to within 45°.
- **Rebased onto Codex's flight pads** (PR #2, merged first): four conflict hunks, both sides kept;
  the flight rule moved into one `onRoad(track, car)` in `track.ts`, used by both physics, with a
  test that a flying car keeps the road's speed on the verge in each (red with the rule removed).
- **Both handlings stay;** Task 6 was dropped.

## What the review found

An Opus review found `classic` identical to `main` bit for bit (six races, every car field hashed
every tick), no speed creep in the grip step at any heading, every value on every car an integer,
and the per-car cost constant. Each finding was reproduced by a test before it was fixed:

1. **A grip bot could stay at a wall for ever.** At rest against a wall with its nose far off, it
   alternated gas and brake each tick: the brake stops the car at exactly 0, so neither "at the
   wall" nor "rolling backwards" held on the next tick. Behind that, it reversed even with its
   nose turned away from the wall, back into the wall behind it. A sweep of every piece, both
   sides, three spots and 24 nose angles left 232 cars on the Temple and 156 on the Ring not
   racing again within 10 s. Fixed: a stop under the brake counts as reversing, the bot reverses
   only with its nose into the wall, and the band runs the right way. The sweep is a test: none
   left, the worst 9.2 s on the Ring.
2. **Nothing tested that a grip room races grip:** stepping every race with `RACE` left the suite
   green. A room set to grip now drives a car with a velocity, and a classic one without.
3. **The wall could turn a reversing car's nose right round,** towards the way it slid. Six crashes
   on the Temple showed it. The nose now turns only towards the side it already points along.
4. **`-0` reached the state** (2468 times in one race), which JSON turns into `0`: a client's copy
   would differ from the server's. Every rounding in `grip.ts` now ends at `+ 0`.

The review's test-quality notes went into finding 1's test: "freed" means racing again, not
merely off the wall.

While verifying, one full app run hung for 17 minutes: the Workers test pool could not start
`workerd` with the laptop's swap at 14 of 15 GB. A clean run afterwards: 407 green in 13 s.

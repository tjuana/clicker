# Car handling: a bicycle on tyres

The owner drove the Temple of Speed on 2026-11-28 and said the handling is unrealistic, the car can
get stuck at the barrier, and the engine sounds bad. Asked what exactly feels wrong, he chose all
four of: the car reacts late, it spins on the spot, it drives as if on rails, and the wall kills
everything. This spec covers the physics. The late reaction and the sound are their own pieces of
work (section 9).

> **2026-12-21:** every race now runs the arcade tuning (`ARCADE`, `ARCADE_GRIP`): a higher top
> speed, a taller gear above half speed and a scrub in sustained full-throttle turns. Classic and
> Grip still differ as described here; `RACE` and `GRIP_RACE` remain for tests and benchmarks. See
> the [Christmas retro race](2026-12-21-christmas-race-design.md).


## 1. What was measured

A scratch probe on 2026-11-28 drove a car into the wall at 15° to 90° from the middle of every
piece of both tracks, at top speed, then let the bots' own driver take over:

| | Temple of Speed (2×) | The Ring |
|---|---|---|
| back to racing after a 15° touch (on asphalt, facing down the track, half speed, held 1 s) | median 1.0 s, max 3.0 s | median 0.2 s, max 1.0 s |
| after a head-on hit | median 2.0 s, max 3.4 s | median 1.4 s, max 4.0 s |
| head-on hits that leave the nose pointing backwards | 15 of 120 | 2 of 72 |
| hits a competent driver never recovers from | none | none |

For scale, the gas alone takes a car from rest to half speed in 1.23 s. Nothing truly sticks; the
car is slow to recover, and four rules of today's model are why:

- **The wall stands behind a strip of grass.** At width 2 the road ends 3424 units from the centre
  and a car's body reaches the wall at 3830, so every wall contact is also grass: top speed 0.6
  tiles/s instead of 1.6.
- **The wall takes speed by the cosine of the angle,** so a head-on hit stops the car dead, and the
  nose is turned a quarter of the way to the nearer direction along the wall, which can be
  backwards.
- **Below 0.5 tiles/s the wheel barely works,** so a car stopped at a wall cannot turn away from it
  until it has moved, and moving takes it along or into the wall.
- **The heading turns at a rate, not along a radius.** At 0.5 tiles/s the wheel turns the car 52
  steps a tick, a circle 0.2 tile across, less than the car is long: it spins on the spot. And the
  car always moves exactly where its nose points: rails.

## 2. Decisions

| Question | Decision |
|---|---|
| Model | **A kinematic bicycle on tyres with a grip limit** (the owner, 2026-11-29). Velocity is its own vector; the nose turns along a radius set by the wheel; the tyres pull the velocity towards the nose up to a limit, past which the car slides. |
| Walls | The wall takes only the part of the velocity going into it, with a small bounce; the car slides along it; its nose is never turned round. |
| Comparing | Old and new handling side by side in the lobby. **Both stay** (the owner, 2026-12-02: "keep both handling models"): the host picks one per race; `classic` is the default. |
| Prediction | The client will predict its own car with the same rules, **after** this spec, in its own plan (the owner, 2026-11-29). The physics is designed so that is possible: integer, deterministic, one car's step independent of anything but the track and the other cars' positions. |
| The car model | Codex is replacing the car model in the client. The capsule (`radius`, `reach`) is fitted to the new model when it lands on `main`, not before; nothing here touches the client's scene. |

## 3. The model

Units as today: positions in units (4096 a tile), headings in steps (4096 a turn), 30 ticks a
second, sines from the table in `fixed.ts`. Only `+ − × ÷` and `Math.sqrt` are used, as the purity
test requires.

**State.** A car gains a velocity `vx, vy` in units a tick, stored with sub-unit precision (fixed
point, scale fixed by the prototype), and a wheel angle `steer` in heading steps. `speed` stays,
now meaning the velocity's component along the nose, signed; it is what the wire, the HUD, the
sound and the bots read, so the protocol does not change for the physics.

**One tick:**

1. **Surface.** Road or grass, from the lateral place, as today: it picks the grip and the top
   speed.
2. **Along the nose.** Gas, brake and drag act on the forward component as they do on `speed`
   today: the same `accel`, `brake`, `drag`, the same grass limit.
3. **The wheel.** `steer` moves towards the held side's full lock at a fixed rate a tick, and back
   to zero when no side is held: the wheel is turned, not switched. Full lock shrinks with speed,
   so a fast car cannot be thrown sideways by one key press.
4. **The nose turns along a radius.** The bicycle: the heading changes by `forward × tan(steer) /
   wheelbase` radians a tick. At rest it does not turn at all; at any speed the tightest circle
   is `wheelbase / tan(full lock)`, about half a tile, never less than the car is long.
5. **The tyres.** The velocity is split into the part along the new nose and the part across it.
   The tyres take up to `grip` a tick off the part across: under the limit the car follows its
   nose; over it the rest is a slide. Grass grips less than asphalt. A slide also scrubs a little
   of the forward part, so a drift is not free.
6. **The move.** By the velocity.
7. **Walls,** below.

What that gives: no spinning on the spot (step 4), momentum and drift when the wheel asks for more
than the tyres hold (step 5), and understeer at speed without a table for it, because the slide
grows with speed.

## 4. Walls

The contact is found as today, at both ends of the capsule's axis, and the car is pushed out by the
overlap. Then, against the wall's own direction at the contact:

- the part of the velocity going into the wall is reversed and scaled by a small restitution
  (about 0.2), so the car comes off the wall instead of sticking to it;
- the part along the wall is kept, less a friction proportional to how hard the car hit, so a
  touch costs little and a head-on hit stops the car where it is;
- **the heading is left alone.** A car that hit head-on is still facing the wall with a small speed
  away from it; the player reverses or steers. A gentle turn of the nose towards the direction the
  car is moving along the wall is allowed if the prototype shows the slide feels wrong without
  it; it never turns towards a direction the car is not moving in.

The strip of grass before the wall stays as it is drawn. With the wall no longer taking the speed,
touching it costs the grass and a little friction; the prototype measures whether that is enough
or whether the verge should grip like the road.

## 5. Bumps between cars

Unchanged in this spec: positions are separated as today, and the car whose nose points at the
other is held to the other's speed, now applied to the forward part of its velocity. A real
exchange of momentum between cars waits until the prototype shows a need.

## 6. Bots

`decide` keeps its shape: it holds keys. Steering through `steer` changes how a bot's key press
turns the car, so the corner-speed table and the look-ahead are retuned by the prototype until
twenty bots finish three laps of both tracks without pile-ups, with laps in a stated band.

## 7. Comparing in the lobby

A room setting `handling`, `classic` or `grip`, set by the host in the lobby like the track, stored
with the room, read by the race when it starts. The lobby's race data carries it, so the protocol
goes to version 6. Both handlings stay as a lasting choice (the owner, 2026-12-02); `classic` is the
default, so a room nobody touches races as before.

A car flying off one of the flight pads (Codex's PR #2, merged before this plan) counts as on the
road in both physics: one `onRoad(track, car)` in `track.ts` decides it for `driveClassic` and
`driveGrip` alike.

## 8. Tests

- **Rules, behaviour:** at full lock and walking pace the car's circle is at least the stated
  radius; at moderate speed it follows its nose (no lateral velocity); at top speed and full lock
  it slides; a 15° touch keeps most of the speed; a head-on hit never turns the nose more than a
  few degrees; the bots' recovery after a hit, as measured in section 1, is a test with a bound.
- **Race:** twenty bots finish three laps on both tracks; lap times in a band; car-ticks at a wall
  bounded; deterministic replay; the purity test; the per-tick cost of a car stays constant
  (`complexity.ts`).
- **Room and wire:** `setHandling` for the host in the lobby only; a stored room without it races on
  the default; protocol version 6.
- **End to end:** a handling picked in the lobby is the handling raced.
- Every new test is first shown red against a planted defect.

## 9. Not in this spec

- **Prediction of the own car,** which removes the late reaction: after this, in its own spec. It
  changes the rule "the client knows no rules" into "the client predicts, the server decides" and
  takes the protocol to the next version.
- **The engine sound:** a recorded engine under a free licence, pitched by revs, with gear changes;
  client only, its own small plan.
- **The capsule's size** against Codex's new car model, once the model is on `main`.
- **Earned speed** (boost pads, slipstream, boxes) moves to plan 26: its figures are tuned on the
  physics this spec changes.

## 10. Prototype before the plan

Following `prototype-before-planning`, in a scratch copy of `packages/game`, rules only:

1. The model of sections 3 and 4 behind a switch, with the classic one untouched.
2. The section 1 probe on both models, both tracks; the turning circle at rest and at speed; when a
   car at full lock starts to slide.
3. Twenty bots, three laps, both tracks, retuned until they race cleanly.
4. The plan is written from the numbers that come out, recorded here as section 10a.

Then a branch with both handlings in the lobby, for the owner to drive over the LAN.

## 10a. What the prototype found (2026-11-29)

Built by the `engine` agent in a scratch copy of `packages/game` behind `RaceConfig.handling`, with
`classic` untouched (497 tests green; `source-text` needs a checkout). Where it differs from the
sections above, this wins.

**The numbers it settled on:** velocity ×16; wheelbase 640 units; full lock 260 steps (22.9°),
shrinking by 55% at top speed; the wheel moves 40 steps a tick; grip 8 on asphalt and 3 on grass
(×16 a tick); a slide scrubs 20% of what the tyres cannot take off the forward speed; wall
restitution 20%, wall friction 30% of the speed going in.

**What the spec got wrong or left open:**

- **A kinematic bicycle cannot turn a sliding car.** Its yaw comes from the forward speed alone, so a
  car sliding sideways along a wall cannot bring its nose round, even at full lock: stuck for
  seconds. Half of the sideways speed counts towards the yaw as well, standing in for what a front
  tyre does in a slide.
- **The wall has to turn the nose a little.** Left alone, a nose 15° into the wall keeps the tyres
  pulling the car back into it, and it scrapes along (Temple 15°: 2.5 s median, 6 never free). The
  nose turns half of the way a tick to the direction the car is sliding along the wall, only while
  it points into the wall and slides at 10 units a tick or more. A head-on hit, which slides
  nowhere, turns nothing.
- **`decide` keeps its interface, not its shape.** Bang-bang keys on a wheel that moves at a rate,
  with a velocity that lags the nose, overshoot by 50°. The grip bot aims the wheel at a set-point,
  leads the velocity's lag, and presses whichever key moves the wheel towards it.
- **The grip bot must reverse out of a wall,** because a bicycle at rest cannot turn: below 50 units
  a tick at a wall it backs off with the wheel reversed, until 40; one threshold made it flicker.
- **A heading in whole steps loses the small yaw at walking pace,** so a car carries the fraction,
  `turn`, in 1/64 of a step. Prediction will need it too.
- **Tests that set `speed` by hand move nothing under `grip`:** the velocity is the state. They use
  a helper that sets the velocity along the nose.

**Measured, classic against grip:**

| | Temple classic | Temple grip | Ring classic | Ring grip |
|---|---|---|---|---|
| tightest circle at 0.2 tiles/s | 0.21 tile | 0.40 tile | | |
| slide at full lock from | never | 1.04 tiles/s | | |
| back to racing after a 15° touch, median / max | 1.03 / 2.97 s | 1.13 / 3.27 s | 0.23 / 1.03 s | 0.00 / 2.57 s |
| after a head-on hit, median / max | 2.00 / 3.40 s | 3.63 / 5.13 s | 1.37 / 4.03 s | 2.60 / 4.40 s |
| never recovered in 10 s | 0 | 0 | 0 | 0 |
| twenty bots: lap median | 33.7 s | 34.3 s | 20.5 s | 20.6 s |
| car-ticks at a wall in a race | 0 | 0 | 10 | 0 |

**Targets that were not met, and why:**

- **A head-on hit takes longer, not shorter.** A car at rest cannot turn, so it reverses out, as a
  real one does; the old model turned the nose on the spot. Whether that reads as realism or as
  being stuck is for the owner to drive, not for the metric.
- **A touch on the Temple costs a second either way,** because every wall contact there is on the
  grass verge, at 0.6 tiles/s at most. A verge that grips like asphalt brings the median to 0.93 s.
  Changing it means the client's road too; it waits for the owner's drive.
- **"No nose turned backwards" cannot be counted by the probe:** on arcs, a car aimed 90° off the
  track starts with its nose already past 90° of the track's direction (14 of 120 on the Temple).

Per tick a grip car does about six sine lookups and one square root more than a classic one, and no
more reads of the track; a growth test holds it.

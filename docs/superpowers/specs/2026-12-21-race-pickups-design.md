# Race pickups — design

**Date:** 2026-12-21. **Status:** approved by the owner on 2026-12-21, with the review's edits
(immunity is a timer, effects may take a mesh each, no `jump` event). **Branch:**
`docs/race-pickups-spec`. **Retro:** 2026-12-23, so the deploy is on 2026-12-22 at the latest.
**Built:** the planned build — deck, immunity, protocol 9, ramp, visible rocket, cracker — in
[plan 31](../plans/2026-12-21-plan-31-race-pickups.md). Snowball and icicle are not built; their
cards are dealt as boost.

## Why

Eighteen colleagues on laptop keyboards, up to two bots, several Christmas races in a row.
On the Ring, 18 bots already suffer about 40 rocket resets in three laps. Give a driver a way
over the pack, a reason to watch the next lane and time to see a shot coming. Let them drive
most of the lap even if everyone behind them takes the same gift.

## What

Keep the [Christmas race](2026-12-21-christmas-race-design.md) at `100bc87` as the base.
Both arcade handlings get the same deal. One tile is 4,096 units. All times below are in
30 Hz race ticks. A pickup at tick T takes effect immediately in the picture and governs the
next N moves, T+1 through T+N inclusive.

### 1. Ramp

Drive onto the striped wedge to jump for **27 ticks**. Keep the signed speed and heading at
take-off. Travel along the nose, with the usual fixed-point rounding on each move. At 246 units
per tick that is 6,642 units on an axis, just over 1.62 tiles. A slow approach gives a short jump.
Grip drops its sideways slide at take-off and resumes with velocity along the landing heading.
Clear steer and turn. Ignore all keys, acceleration, drag and grass in the air. Keep the track
walk and wall response on every move, including any heading and speed correction from a wall.

Pass over every car without touching it. Neither shot can hit. A boost keeps counting down,
even if it expires in the air. Keep the take-off speed until a wall or landing, then resume
normal driving with the remaining boost. Flight stays steerable for 90 ticks. Neither form
of airtime can start during the other.

### 2. Cracker

Cross the pad to fire once at the taker's post-bump centre. The taker keeps driving. Of the
other vulnerable cars within **6,144 units** inclusive, hit the nearest **two** by squared
centre distance, then lower slot. The cap keeps a single gift from stopping a whole row.

Each victim spins for **20 ticks** as on oil. Clear boost, halve speed and both Grip velocity
components once, truncating towards zero, and suppress keys for all 20 moves. Shove the car
away from the blast by **2,458 units over the first 9 moves**. Record the displacement vector
once. Divide each centre difference times 2,458 by the integer square root of squared distance
and truncate towards zero. For coincident centres use the positive x axis for the higher slot,
negative x for the lower. For distances below 64 units use that same fallback to avoid large
rounding errors.

On move k apply the difference between the cumulative fractions k/9 and (k−1)/9 of each
component, truncating each cumulative value towards zero. Add it before drive, independently
of engine velocity. Count crossings from the original piece through drive, wall correction and
bump together. Walls absorb blocked displacement. Never bank the remainder for another push.

### 3. Snowball

Take a white gift to roll for **120 ticks** with normal keys, speed and walls. A second ball
refreshes to 120. Keep boost. While rolling, ignore oil and enemy attacks. A flight or ramp
pad trades the ball for airtime. The timer never pauses.

Use the existing two capsule passes. Record touch in both directions but suppress separation
and the rear speed cap for the whole pair whenever a ball is involved. Two balls pass through
one another intact. On the first move with a new vulnerable contact, hit **one** rival, lowest
slot among new contacts from either pass. Use the cracker spin and shove from the ball's
post-bump centre. Break the ball on that successful ram. A protected contact, a continued
overlap or an incoming shot does not break it. A ball collected after a bump cannot turn that
bump into a ram. On the following move ordinary collision rules resume for a broken ball.

### 4. Visible rockets and icicles

- **Rocket.** On entry launch at the nearest vulnerable rival strictly ahead by race progress,
  at most 12,288 units ahead, lower slot on a tie. Fly for **12 ticks**.
- **Icicle.** On entry mark the leader among unfinished on-field racers past the line, or
  second place if the taker leads. Use progress then lower slot. Drop after **18 ticks**,
  at any range. If that particular rival is protected or already has a shot pending, waste the
  gift. Never work down the field.

Both leave the shooter driving unchanged. No valid lock means no shot. Allow one pending shot
per target across both kinds. Rockets skip reserved targets. A reservation gives no protection
against a ram or blast. Lock the slot once. Passing, a change of leader, distance and the shooter
finishing do not change it. No interception by cars or walls.

At T+12 or T+18, after that move's pads, check the target again. A jump or flight taken even
on that tick dodges. A missing, finished, on the grid (lap zero or below), rolling or otherwise
protected target makes the shot miss. Never retarget. A hit stops and flips the victim for
**30 ticks**. Zero speed, both velocity components, turn, steer and boost. Use today's reset
and realign to the track at the end. Cancel outstanding shots at race end.

## Who can be hit, and in what order

**Immunity after a loss of control.** A spin at T protects the car through T+80 and a reset
through T+90: 60 further ticks after controls return, even across the line. A spin from the
car's own oil counts. The first possible next hit is T+81 or T+91. Immunity blocks oil, shoves,
spins and resets together. It leaves ordinary bumps and beneficial pads working. It is one
deadline tick per car and nothing is drawn for it: an attack on an immune car simply misses.
The deck already cuts rockets from one card in eight to one in eighteen; the immunity stops a car
being knocked down again before it has driven away. The rehearsal below sets the target for
resets. Below, a car is **protected** while it is immune, airborne (a jump or flight) or rolling,
and **vulnerable** otherwise.

1. Drive and bump from the same starting picture. Exclude jump and flight for their entire
   last move too. A recovering car rejoins the bumps on its last reset move, as before plan
   31: it is immune, and a bump is not a hit. Keep the existing touch mask from before bump to
   identify new pairs. Settle crossings and finishes for everyone before awarding anything.
   Finished cars cruise as today and cannot deal or receive new hits; an effect already running
   on a finisher simply runs out. A round that ends without a step (its deadline, or everyone
   gone) drops the shots in flight too. Cars outside the field
   and cars at lap zero or below cannot collect, ram, fire or be hit.
2. Sample the live pad under each centre after bump. Keep today's inclusive half-length 1,024
   and half-width 778. A pad is shared. Only entry counts. Update the occupancy latch even
   on the grid, during recovery, spin and in the air. A hidden pad clears it. Landing or
   regaining control on a pad gives nothing until the car leaves and enters a live pad again.
   A car that began the move in reset, spin, flight or jump cannot collect on that move.
3. Apply boost, flight, ramp and ball entries first. A taker who goes airborne escapes even a
   pending ram. Resolve new rams, then crackers, oil, arriving shots, then new locks. Within
   each stage use ascending source slot, then target slot for simultaneous arrivals. Check
   vulnerability again after each hit. Each blast chooses from the remaining vulnerable cars.
   Entries already earned still fire even if their owner gets hit that tick. A ball traded
   for air cannot ram. A refreshed existing ball can ram and break.
4. Retire expiring effects after resolution, without decrementing fresh grants. Thus the last
   airborne move dodges and the last rolling move can ram. Clear timers, immunity, latches,
   shoves and shots on a new grid. Freeze results and clear transient effects at race end.

Keep integer state on the stepped copies only, including zero without a negative sign.
Reuse the contact masks. Compute progress once per car when targeting needs it. Scan at most
19 rivals per actual blast or lock, with two nearest candidates kept for a blast. No second
collision search, per-car tuning copies, wall clock or unseeded draws.

## The deal

One shared deck per track. Counts are exact over **18 consecutive scheduled spawns** in
chronological order, including spawns hidden again before a driver arrives.

| Track | Straights | Boost | Ramp | Flight | Oil | Rocket | Cracker | Snowball | Icicle |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Temple | 8 | 4 | 3 | 3 | 2 | 1 | 2 | 2 | 1 |
| Ring | 6 | 4 | 3 | 3 | 2 | 1 | 2 | 2 | 1 |

Keep the straight lists, stagger, 270-tick period, 234 live ticks, 36 hidden ticks and existing
three-lane draw (Temple 0 or ±1,550, Ring 0 or ±720). Keep its random stream independent.
Give one of the proposed rocket places to boost so the two kinds of reset together occupy
only two places.

Read the deck in this order, wrapping after the last entry.

- Boost, rocket, ramp, snowball, flight, cracker.
- Boost, oil, ramp, boost, icicle, flight.
- Snowball, cracker, boost, ramp, oil, flight.

Draw one rotation with `randomBelow` from `padSeed` over the **deck length**. For straight
index i (zero based in today's list), count N and today's local epoch e, advance from that
rotation by e × N − i places, wrapping negative indices too. The minus sign follows the
stagger, since the highest index respawns first after index zero. This also deals the partial
wave at tick zero. Both tracks reach every card. A given straight need not see every kind: on
the Ring, where 18 is a multiple of 6, each straight cycles through the same three cards for the
whole race, two to three kinds; which straight gets which changes with the rotation. That is
intended.
Keep `pickup`, `padLayout` and `layoutTick` in agreement at the render tick.

## Protocol 9

Bump `PROTOCOL_VERSION` to 9 for the first cut. Version 8 tabs get the existing reload prompt.
Keep the seven numbers per car and the existing events. Add these bits to `carFlags` and
send the complete flags on each car in `full` too.

| Bit | Meaning | What needs it |
| ---: | --- | --- |
| 256 | Jumping | Draw a short arc distinct from steerable flight. |
| 512 | Rolling | Keep the shell visible until expiry, trade or impact. |

Reuse 64 for all spins and 128 for both resets. A shove is already in the positions.

A jump needs no event: it always lasts 27 ticks, so the client phases the arc from the first
tick it sees bit 256 on a car, as it already phases a reset's roll from bit 128, and plays the
landing cue when the bit clears. A car first seen mid-jump arcs from there; at worst a late
joiner sees 0.9 s of an arc out of phase.

Add three race events, timed by the enclosing delta tick.

- **burst** carries kind (cracker or ram), source slot, centre x and y and victim slots
  (zero to two for a cracker, one for a ram). A flag cannot locate a blast that hit nobody
  or distinguish a broken ball from expiry.
- **shot** carries kind, source and target slots, launch x and y, launch tick and due tick.
  The target slot and launch tick identify the shot. Start the trail and warning together.
- **arrival** carries that identity, outcome (hit or miss) and end x and y. Use the last known
  centre for a removed target. End the trail even on a miss. An arrival precedes any new
  shot for the same slot.

Persist active shots with their last target centres, jump timing, ball expiry, shove vector
and phase, and the immunity deadline in `RaceState`. Default absent additions in older stored
rooms to empty or zero. Include active shot records in `full`. A rolling shell needs only its
flag and the render clock. On resync replace transients, draw at the current phase and
suppress past sounds. Clear the queue on round
change. The rules produce outcomes, the Durable Object persists and forwards them, and
the client queues `onRaceEvents` against the same delayed tick as the cars. The four ticks
of render delay are part of playback, never extra travel time.

## Look and sound

Everyone sees the same silhouettes. Keep names and the own-car marker above effects.
Keep the gold ribbon and match each gift to its pad. Size the atlas and shader from the
actual number of kinds. Draw the wedge as a striped perspective graphic in its pad cell.

| Gift | Seen by everyone | Heard only by the player involved |
| --- | --- | --- |
| Yellow ramp, double chevron | Pitch up then down, parabolic lift peaking 0.2 tile above the road (below the chase camera at 0.29; 1,536 units rose above it into the sky), the camera rising half as much with a jumper it follows, ground shadow and dust on landing | Jumper hears a thud on landing |
| Magenta cracker, star | 9-tick expanding ring of confetti to the blast radius, victims skid | Taker hears a pop, victims a skid |
| White ball, spiral | Rolling open bands around the car, 6-tick spray on a ram | Owner hears a crunch on break, victim a skid |
| Red rocket, arrow | Bright nose with a short tail from launch to the moving target | Shooter hears a zip |
| Cyan icicle, diamond | Diamond over the target drops from 4,096 units above it | Shooter hears a chime |

Both shots put a shrinking reticle under the target. For the own target also flash the
corresponding symbol beside the speed display and whistle from launch through arrival.
Show a 6-tick flash and play the victim's existing bonk on hit. Fade misses over 3 ticks
in silence. Keep the existing boost and flight bell.
No crowd audio, countdown sounds, screen shake or full-screen flashes. Give a warning
priority over pickup sounds and play at most one impact sound per player per tick.

**A fixed number of draw calls, not a minimal one.** Each new kind of effect may have its own
instanced mesh with its own geometry, so the rocket, the icicle and the ball can be solid
shapes rather than flat quads; at most one new mesh per shipped gift. Every such mesh, the pad
mesh and both gift meshes keep at least one instance, a hidden dummy when nothing is live,
because a mesh with no instances issues no draw call and the count would follow the schedule.
Keep them in the draw list regardless of frustum. Dust, sparks and confetti come from the
existing particle pool. The ramp needs no mesh: its wedge is painted in its pad cell and the
lifted car casts its own shadow. The binding limit is GPU time, measured below; a few more
calls cost nothing measurable (the gifts and the snow added three). Use existing car transforms
for pitch and lift. Keep the HUD symbol outside WebGL.

## Cut order

One working day, 2026-12-22, including review and rehearsal; the deploy goes out that evening
with the owner's go. **Planned build: ramp, visible rocket and cracker.** Snowball, then icicle,
only if the first three have passed review and rehearsal with time to spare. Take the common
deal, immunity, protocol bump and frame checks with the first gift. Replace every omitted new
card in place with boost. Until visible rockets ship, resolve rockets immediately in the lock
stage with the same targeting and immunity.

1. **Ramp.** The first cut gives a clean escape with no extra attack.
2. **Visible rocket.** Spend the next slot making an existing reset readable.
3. **Cracker.** Add a capped bounce once both handlings pass the shove tests.
4. **Snowball.** Cut this before risking a regression in the two collision passes.
5. **Icicle.** Cut first if review or rehearsal time slips.

Each cut can ship alone with the common changes. Either projectile brings the shared shot
clock and events. Either bounce brings the shared shove and burst. Omit unused events
and bits. Select one build before deploying version 9. Rehearse exactly that build.

## Acceptance

Write each regression test first and show it failing against the missing behaviour or
the defect it guards. Run `pnpm check`, `pnpm typecheck`, `pnpm test`, the local race
end-to-end test and `apps/game/e2e/frame.spec.ts`.

- On both tracks verify all 18 counts across epoch boundaries, negative starting offsets,
  ticks 233/234 and 269/270 in local phase, lane agreement and late layout reconstruction.
  Check every single-gift cut. Replay frozen input twice and reverse car storage order.
  Compare results by slot. Both handlings keep integer state and leave inputs untouched.
- Test the full Ring grid, crossing backwards and forwards, a finish on impact, a pad under
  each airborne state, landing inside it, leaving and re-entering, and the last protected
  tick. Check jump distance, keys, walls, boost expiry, Grip landing and normal flight.
- Test radius 6,144 versus 6,145, three tied rivals, coincident centres, signed displacement
  totals after nine moves, walls and a shove across the line. Check both capsule passes,
  sustained contact, two balls, simultaneous rams and a refresh on expiry.
- Test gaps 0, 1, 12,288 and 12,289, leader firing, protected second place, duplicate locks,
  a lead change, shooter finishing, last-tick dodge, oil and blast on arrival, and exact
  reset and immunity boundaries. Restore the room mid-shove, jump, roll and shot. Match
  uninterrupted replay. Check full and delta round trips, version 8 reload and no duplicate
  whistle or landing on resync.
- Run 18 bots on the Ring for seeds 1 through 20, using each seed for both race and pad
  seed, separately for Classic and Grip. Record resets, spins and finishes against the base.
  Require at most **25 resets per race on average** per handling, no loss of control inside a
  car's immunity window and no decrease in total finishers. If a cut fails, remove it and rerun.
- Assert the shipped build's fixed draw-call count — today's 24 plus the rocket mesh and the
  confetti pool, 26 on the Ring — in
  empty, hidden-pad and overlapping-effect frames with 18 and 20 cars.
- GPU time with `pnpm --filter @clicker/app run measure` (a race of twenty, dpr 1 and 2) on the
  owner's M2, production builds of `100bc87` and the new build. On 2026-12-21 one build measured
  2.45 to 2.72 ms at dpr 2 across runs, and the same build without its snow 2.57 ms: run-to-run
  noise is the size of the budget. So alternate the builds, at least two runs each, and compare
  the mean of each build's run medians: within **+0.3 ms at dpr 1** and **+0.5 ms at dpr 2** of
  the baseline. Record the p95 alongside, and screenshots of
  both tracks at both densities. No fps proxy.

### Rehearsal with 18 players

- [ ] Use `vite build` and `vite preview` with a test room, 17 driving WebSocket clients
      adapted from `bench/load.mjs` and one keyboard browser. Check 18 names, no bots,
      shuffled grid, silent countdown and no grid pickup.
- [ ] Run Temple Classic, Ring Grip, then Temple Classic back to back in the same room.
      Exercise every shipped gift, a hit and a dodge for each delayed shot, a crowded
      landing and a reconnect during an effect. Check the warning belongs to the target.
- [ ] Check 18 result rows each time, fresh effects and grid on restart, no console errors
      or freezes longer than one second. Repeat one Ring start with two bots added.
- [ ] Have the owner drive for ten minutes and approve the cut. Deploy before retro day
      only with the owner's go. A push to `main` restarts all rooms. Never deploy during play.

## Out of scope

Inventory, fire buttons, bot routing to gifts, position-weighted deals, new tracks, changes
to non-arcade presets, prediction, jitter buffering, awards and deployment from this branch.
This spec reaches `main` together with its implementation, never alone: a merge into `main` is
a deploy.

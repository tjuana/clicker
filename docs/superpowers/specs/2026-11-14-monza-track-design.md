# A Monza-inspired track: free geometry, width, and speed you earn

Owner's brief, 14 November 2026: while the visual work waits for real models, turn to gameplay.
He listed a track after a legendary F1 circuit, a wider track, more tracks, bonuses and perks,
jumps, camera switching, and weapons such as oil slicks or Speed Racer's gadgets. They are five
independent sub-projects; this spec is the first. It was designed with him, section by section.

> **2026-12-21:** the pickups this spec leaves to later work are now the arcade race's rotating
> boost, flight, oil and rocket pads, with a shuffled grid and a launch boost for the back rows.
> They are described in the [Christmas retro race](2026-12-21-christmas-race-design.md).


## 1. What is decided

| Question | Answer |
|---|---|
| Order of sub-projects | **The track first** (owner's choice): pickups, jumps and later tracks all stand on it. Then, each with its own spec: items with a button (oil, gadgets, a held boost), jumps, camera switching, more tracks. |
| Circuit | **Monza** (owner): long straights, two chicanes, Curva Grande, the Lesmos, Ascari, Parabolica. A shape that survives a wide corridor and suits a pack of twenty. |
| Name | Working name **Temple of Speed**, inspired by Monza, so that a real venue's name is not used as the track's. The owner may rename it. |
| Geometry | **Straights and arcs at any angle and radius** (owner chose B of three). The 90° tile grid could not draw Monza's chicanes; a spline polyline is more than Monza needs. |
| Width | **A property of the track.** 1.5× and 2× of today's corridor are both built in a prototype and the owner chooses by driving them. |
| Race length | **About 1.5 minutes**: three laps of about 30 s (owner). |
| Long straights or a short lap | **Long straights** (owner). The lap time comes down to 30 s through speed the player earns (below), with a per-track top-speed factor kept in reserve. |
| Speed | **Boost pads, slipstream, and boost boxes lying on the track** (owner: "1 2 3"). Boxes fire on contact: no inventory, no button. A held item used at will belongs to the items sub-project. |
| The Ring | **Stays, chosen in the lobby** (owner). The default is the new track. |
| Look | Unchanged in quality: today's textures on a road built from the rules' geometry. Beauty is a separate track of work. |

## 2. The track in the rules

### Data

Lengths in tiles, angles in degrees; the build converts them to units (`TILE` = 4096) and heading
steps (`TURN` = 4096 a turn).

```ts
type Piece =
  | { kind: 'straight'; length: number }
  | { kind: 'arc'; radius: number; angle: number; turn: 'left' | 'right' } // radius of the centreline
  | { kind: 'close' }; // the last piece: a straight whose length the build works out

interface TrackData {
  id: string;
  name: string;
  laps: number;
  width: number;        // factor on today's corridor: the Ring 1, the new track 1.5 or 2
  speed: number;        // factor on top speed and acceleration: the Ring 1; 1 unless the prototype needs more
  gridColumns: number;  // cars a grid row: the Ring 2, the new track 3 or 4
  start: { x: number; y: number; heading: number };
  pieces: Piece[];
  pads: Pad[];          // boost pads, §4
  boxes: Box[];         // boost boxes, §4
}
```

The Ring is rewritten as arcs of exactly 90°; one code path serves both tracks.

### Geometry

- **A straight at any heading:** `along` and `lateral` are the dot and cross products with its
  direction, taken from the existing sine table (`fixed.ts`).
- **An arc:** `lateral` is the distance from its centre minus the centreline's radius; `along` is
  the angle swept from its start, from a new integer `atan2`: a binary search over the same table,
  about 12 steps, deterministic on every engine.
- `point` is the exact inverse inside a piece. Outside `[0, length]` both project along the
  tangent at the nearer end, as corners do today, so the portal walk from piece to piece is
  unchanged: by index, O(1) per car per tick, whatever the track's length.
- Walls, grass and laps keep working from `(along, lateral)`. The wall stands at half the
  corridor's width.

### Validator

A track that fails any check never loads, as today:

- the turns sum to exactly one turn;
- after the closing straight the car is back on its start pose, with a lateral miss under
  0.01 tile. A miss names its size, so the numbers can be corrected;
- every arc's radius exceeds half the corridor's width with a margin, so its inner edge cannot
  fold over;
- corridors of non-adjacent pieces do not overlap. Samples of each piece go into the spatial
  hash in `bins.ts`, so no pair of pieces is compared blindly;
- the straights before the start line hold the grid of `maxCars` in rows of `gridColumns`.

## 3. The layout

Clockwise as the original, in its order of corners. The owner saw the sketch on 14 November 2026;
it closed with a miss of about 0.02 tile:

| Part | Sketch |
|---|---|
| Main straight, start line in its middle | 4.5 tiles of grid before the line |
| Variante del Rettifilo | right then left, 55° each, radius 1.3 |
| Curva Grande | right 92°, radius 4.2 |
| Variante della Roggia | left then right, 45° each, radius 1.3 |
| Lesmo 1, Lesmo 2 | right 82°, radius 1.6; right 58°, radius 1.8 |
| Serraglio | about 5 tiles with a gentle left, 14° at radius 6 |
| Variante Ascari | left 52°, right 70°, left 40° |
| Back straight | into Parabolica |
| Parabolica | right about 164°, radius 2.1, onto the main straight |

The sketch is about 48 tiles round (the Ring is 29.3). A wide corridor and a short lap pull
against each other: no chicane can be tighter than radius 1.3 at 2× width, so shortening the
straights makes the shape fat. The owner chose to keep the straights long and reach the 30-second
lap through speed. The prototype sets the final lengths with real physics, bots and a stopwatch.

## 4. Speed the player earns

| | What it does | Where it lives | Cost per tick |
|---|---|---|---|
| **Boost pad** | Driving over it raises the top speed by about 30% for about 1 s; afterwards drag takes the excess away | Track data: piece, along, lateral, length and width in tiles | Pads are indexed by piece: a car checks only the pads of its own piece, in its `(along, lateral)` |
| **Slipstream** | After about 0.4 s in the tow of a car (0.3 to 1.5 tile behind it, nearly in line), the top speed rises by about 12%; out of the tow it fades over about 1 s | Nothing | Neighbours come from the spatial hash the bumps already use. Its growth with the number of cars is asserted by a `complexity.ts` test |
| **Boost box** | The first car to touch it gets about +40% for about 1.5 s; the box is gone for about 8 s | Track data: rows of 3 to 5 across a straight | Indexed by piece. Two cars touching one box in the same tick: the race leader takes it |

- **Car state** gains a boost timer and a tow timer.
- **Protocol:** two new car flags, BOOSTED and DRAFTING; one bitmask of the boxes that are
  there. The input stays four bits.
- **Bots** take pads on their lane and the tow as it comes. They move towards a box only when it
  is inside their look-ahead and within their usual swerve.
- **Numbers:** every figure in this section is a starting point that the prototype tunes,
  together with the width, to a lap of about 30 s.

## 5. Speed of a track and the bots

- `speed` in the track data multiplies the top speed and the acceleration (time to top speed
  stays about 2.4 s). Grass, reverse and steering stay shared, so cutting across grass costs as
  much on every track. It stays 1 unless the prototype shows the earned speed is not enough.
- **Corner speed from radius.** The bot's speed in a corner comes from a table of radius to speed,
  interpolated in integers. Today's three values are points on it (radius 0.5, 1.5, 2.5 → 0.95,
  1.35, 1.6 tiles/s), so on the Ring the bots drive as before.
- **Chicanes.** The bot takes the slowest arc within its braking horizon, so two short arcs read
  as one corner.
- **Lanes.** Their number grows with the width (about five at 2×), so the pack spreads out and
  overtaking on the outside appears by itself.
- **Avoidance** keeps its logic; its distances are already in tiles.

## 6. Lobby and protocol

- **`setTrack`**, host only, in the lobby only, with a picklist of track ids, exactly as
  `setSpeed` and `setWalls` work for the light cycles. An unknown id stops at the protocol's
  border.
- **Rules:** the track is a room setting, default the new track. The race builds its track from
  the setting at the start of a round; the constant `TRACK_ID` goes.
- **Lobby:** with the race mode chosen, the host picks a track: an outline drawn in SVG from the
  rules' geometry, the name, the lap length. Everyone else sees the choice.
- **Race snapshot:** `track` is already there; the box mask and the two flags are added.
- A player joining mid-race waits for the next round, as today.

## 7. The client

- **The road is built from the rules' functions,** exported from `@clicker/game`: a ribbon of
  asphalt along `point`, kerbs on the arcs, barriers on the wall line, pads, boxes shown by the
  mask, a tow trail and a boost flash from the existing particle pool. The Kenney tiles leave the
  race, and with them the duplicate `walk()` in `ring-track.ts`.
- The draw calls stay bounded and independent of the number of cars; the CI gate holds this.
- The look stays at today's textures.

## 8. Prototype before the plan

Following `prototype-before-planning`:

1. In a scratch project: the integer `atan2`, projection and inverse on arcs, the closure of the
   layout, and twenty bots through the chicanes, in the rules alone.
2. A branch with the new track twice in the lobby, at 1.5× and 2× width. The owner drives both
   over the LAN and chooses the width; pad, tow and box figures are tuned the same way.
3. The plan is written from the numbers that came out.

## 9. Tests

- **Rules:**
  - `point` inverts `project` on random straights and arcs;
  - the validator rejects an open loop, a self-overlap and a too-tight arc;
  - the Ring, rewritten as arcs, still passes its existing tests;
  - twenty bots finish three laps of the new track, with lap times in a band around 30 s;
  - pads, tow and boxes are deterministic; their per-tick cost is asserted with `complexity.ts`;
  - the purity test still passes.
- **Room:** `setTrack` works for the host in the lobby only.
- **End to end:** a track picked in the lobby is the track raced.
- Every new test is first shown red against a planted defect.

## 9a. What the prototype found (2026-11-14)

Built in a scratch copy of `packages/game` by the `engine` agent, checked by the main session
(447 tests green; the one failure is `source-text`, which needs a git checkout; types clean;
purity green). Where it differs from the sections above, this wins:

- **A fine angle.** `atan2` in whole steps left `point` and `project` 3 to 13 units apart on big
  arcs. A binary search over the sine table with interpolation inside the step, in 1/64 steps,
  and interpolated `sin`/`cos` in both functions bring the round trip within 3 units. Headings
  come from the cumulative angle rounded once, so the turns sum to exactly one turn.
- **The inner wall.** The Ring's radius-0.5 corners put the inner wall exactly on the centre, so
  "radius exceeds half the width with a margin" (§2) would reject it. The validator requires
  `radius ≥ half width`; a new track keeps a 0.2-tile margin in its own test.
- **The closing straight** absorbs the distance but not the sideways miss, so the seam at the start
  line can step by the tolerance. It is 41 units at 0.01 tile; the tuned layout misses by 7.
- **Lanes:** `round(1 + 2 × width)`: 3 on the Ring, 4 at 1.5×, 5 at 2×, 696 × width apart.
- **The layout:** Serraglio 5.20 tiles, back straight 2.95; 48.58 tiles round; the closing
  straight 4.55 tiles holds a grid of 7 rows of 3 (2.8 tiles) or 5 of 4 (2.0); 17 × 21 tiles;
  the nearest non-adjacent stretches are 2.68 tiles apart, 0.68 tile clear at 2×.
- **Twenty bots, three laps, no bonuses:**

  | | Ring | 1.5× | 2× |
  |---|---|---|---|
  | finishers | 20 | 20 | 20 |
  | lap, median (min–max) | 20.5 s (19.1–21.9) | 33.2 s (31.2–35.3) | 33.7 s (30.8–36.6) |
  | race | 67.5 s | 108 s | 112 s |
  | car-ticks at a wall | 10 | 0 | 0 |
  | stuck | none | none | none |

  The Ring's behavioural tests passed unchanged on arcs. The 33-second lap is what plan 25's
  earned speed brings to about 30.

## 9b. Decided while building plan 24 (2026-11-14)

- **Validator, in full:** the turns sum to one turn; the closing straight misses by under 0.01
  tile; every arc's radius ≥ half the width; no piece rounds to nothing (an arc of zero heading
  steps, a straight of zero units); `gridColumns` is an integer ≥ 1 whose columns stand at least a
  car apart, the outer one inside the road; non-adjacent stretches stay `2 × half width + 0.1 tile`
  apart; the grid fits on the straights before the line.
- **A stored room whose track no longer exists** races on the default, in its settings and in its
  race state.
- **The scene draws the track being raced** (the race model's), not the room's next choice.
- **Protocol version 5.** The race's lobby data carries `track`.
- **Names:** the track is "Temple of Speed"; the mode is called "Race".
- **The width is 2×** (the owner, 2026-11-28, after driving both): one track, `temple`, width 2 and
  four grid columns, the default. The 1.5× variant is gone; a stored room on its id races on the
  default. Wider still needs wider chicanes, not a bigger number: an arc's radius must reach half
  the width, and the chicanes are 1.3. The protocol stays at version 5, which never shipped with
  the old ids.

## 10. Plans

Two plans, each ending in a race the owner can drive:

- **Plan 24, the track:** free geometry and its validator, the Ring rewritten as arcs, the new
  track, bots on radii and lanes, `setTrack` and the lobby picker, the road built from the rules.
  It ends with the width chosen.
- **Plan 26, earned speed** (was 25): boost pads, slipstream and boost boxes, their flags and mask,
  the bots' use of them, the client's effects. It ends with the lap tuned to about 30 s. It moved
  behind the new handling ([car handling](2026-11-29-car-handling-design.md), plan 25), because
  its figures are tuned on the physics that plan changes.

## 11. Not in this spec

Camera switching, jumps, items held and used with a button (oil, gadgets), tracks other than this
one, and the look.

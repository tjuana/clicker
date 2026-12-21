# Plan 30 — the Christmas retro race

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Codex's arcade race (pickups, shuffled grid, winter scenery), reviewed and fixed, plus a
Christmas look — gifts over the pickups, falling snow, a bell — rehearsed with 18 players.

**Architecture:** The Christmas look is client only. Gifts are placed from the same
`padLayout` the pads are drawn from. Snow is one `Points` cloud animated in its vertex shader. The
sound cues are a pure edge detector over the own car's flags. The rules and the wire format are
changed only by the review fixes (Part A).

**Tech stack:** TypeScript, React Three Fiber, three r186, Web Audio, vitest (`@cloudflare/vitest-plugin`
for `apps/game`), Playwright.

**Spec:** [2026-12-21-christmas-race-design.md](../specs/2026-12-21-christmas-race-design.md).

**Worktree:** `/Users/tjuana/clicker/.worktrees/xmas-race`, branch `xmas-race`. Base: `origin/main`
b57311e plus the merge of `codex/host-menu` (0f3695d). Run every command from the worktree.

**Baseline (0f3695d):** `pnpm check`, `pnpm typecheck` and `pnpm test` are green — rules 567,
protocol 143, app 419.

---

## Part A — review fixes

The independent review of `b57311e...0f3695d` (Opus, 2026-12-21) reported eight findings. Task 1
of Part B found one more. Each confirmed finding gets a failing test first, then the fix, one
commit each (`review-and-merge` §3–4). A finding that no test can show red is said so, with the
reason.

| # | Finding | Status | Fix |
|---|---|---|---|
| A1 (R1) | Ring grid places 14–15 stand on piece 11's pad, so a back-row car takes a pickup at tick 1 in every race with ≥ 15 cars. Reviewer: 200 of 200 seeds | confirmed by reviewer, to reproduce | no pickup before a car has crossed the start line (`car.lap > 0`) |
| A2 (R2) | No test asserts a pickup on the production path (`padSeed` set). Forcing `drop` to `null` keeps all tests green. The static boost, oil and rocket tables are dead outside tests | confirmed by reviewer | tests on the `padSeed` path for all four kinds; delete the dead tables |
| A3 (R5) | A car joining in the countdown goes to `gridSpot(maxSlot + 1)`, which after the shuffle can be taken. Reviewer: 164 of 200 seeds | confirmed by reviewer | the first place no car on the field holds |
| A4 (R6) | `Math.ceil(4 * (s/t) ** 2)` uses `**`, which engines may approximate; oil's `Math.trunc(vx / 2)` gives `-0` | `-0` testable; `**` not on V8 | `Math.ceil((4 * s * s) / (t * t))`; `+ 0` after the halving |
| A5 (R7) | A whole config is copied per boosted or flying car per tick | hot-path rule | build the boosted and flying configs once per tick |
| A6 (R3) | Pickups changed meaning without a protocol bump: an old tab draws the old fixed pads | policy, not testable as behaviour | `PROTOCOL_VERSION` 8, README "now 8" |
| A7 (Part B Task 1) | `frame.spec.ts` red on the merge: 23 calls where it asserts 21. The pads are four meshes, and an empty one issues no draw, so the count moves with the schedule | confirmed (e2e) | all pads in one instanced mesh with one atlas texture |
| A8 (R4) | Pads are laid out at the newest tick, but cars are drawn about 4 ticks behind: a pad shows about 133 ms early | reasoned | lay out at `floor(timeline.renderTick(now))` |
| A9 (R8) | Behaviour changed with no spec updated | process | the race specs point to the Christmas spec, which describes the arcade race |

A1–A6 go to `engine` (`packages/**`, README line), and A7–A8 to `graphics` after them. A9 is done in
the main session.

---

## Part B — the Christmas look

### Task 1: Baseline frame cost and draw calls

Nothing changes in this task; it records what the Christmas look is measured against.

- [ ] **Step 1: Draw calls on the branch as it is**

Run: `pnpm --filter @clicker/app exec playwright test e2e/frame.spec.ts --project=desktop`
(if the project is named differently, `--list` shows the names). Expected: PASS at `RACE_CALLS = 21`.
If it fails, record the count it reads. Codex's pads are four `InstancedMesh`es, and a mesh with
zero live pads issues no draw, so the count may move with the pickup schedule. Report this before
changing anything.

- [ ] **Step 2: GPU and CPU at dpr 1 and 2**

Run: `pnpm --filter @clicker/app run measure`. Record the race rows: GPU and CPU ms at dpr 1 and dpr 2,
draw calls, cars. Save the output to
`/private/tmp/claude-501/-Users-tjuana-clicker/cd089187-f6a5-4a19-b161-2c0706aec159/scratchpad/measure-before.txt`.

---

### Task 2: Gifts over the pickups (agent: `graphics`)

**Files:**
- Create: `apps/game/src/client/scene/gifts.tsx`
- Modify: `apps/game/src/client/scene/flight.tsx` (`FlightPads` renders `<Gifts>`)
- Test: `apps/game/test/scene-gifts.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// apps/game/test/scene-gifts.test.ts
import { buildTrack, PAD_KINDS, padLayout, point, TILE, TRACKS } from '@clicker/game';
import { describe, expect, it } from 'vitest';
import { GIFT_COLOURS, giftSpots } from '../src/client/scene/gifts';

const data = TRACKS.temple;
if (data === undefined) throw new Error('the Temple of Speed is missing');
const track = buildTrack(data);

describe('the gifts', () => {
  it('hang one over the middle of every live pad, of that pad’s kind', () => {
    // Several moments of the schedule, so pads appear, move and hide between them.
    for (const tick of [0, 90, 250, 271, 1000, 5000]) {
      const layout = padLayout('temple', 12345, tick);
      const spots = giftSpots(track, layout);
      let pads = 0;
      for (const kind of PAD_KINDS) {
        for (const [piece, lateral] of Object.entries(layout[kind])) {
          pads += 1;
          const index = Number(piece);
          const at = point(track, index, (track.pieces[index]?.length ?? 0) / 2, lateral);
          const over = spots.some(
            (spot) =>
              spot.kind === kind &&
              Math.abs(spot.x - at.x / TILE) < 1e-9 &&
              Math.abs(spot.z - at.y / TILE) < 1e-9,
          );
          expect(over, `${kind} pad on piece ${piece} at tick ${tick}`).toBe(true);
        }
      }
      expect(spots).toHaveLength(pads);
    }
  });

  it('give every pickup a colour of its own', () => {
    expect(new Set(PAD_KINDS.map((kind) => GIFT_COLOURS[kind])).size).toBe(PAD_KINDS.length);
  });
});
```

- [ ] **Step 2: Run it and watch it fail**

Run: `pnpm --filter @clicker/app exec vitest run test/scene-gifts.test.ts`
Expected: FAIL. The module `../src/client/scene/gifts` does not exist.

- [ ] **Step 3: Write `gifts.tsx`**

```tsx
// apps/game/src/client/scene/gifts.tsx
import {
  buildTrack,
  PAD_KINDS,
  type PadKind,
  point,
  TILE,
  type Track,
  TRACKS,
  type TrackId,
} from '@clicker/game';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { BoxGeometry, Color, InstancedMesh, MeshStandardMaterial, Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { carYaw } from './race-cars';
import { ROAD_Y } from './race-look';

/** A gift's colour says which pickup is under it: the hue of the pad's own lettering. */
export const GIFT_COLOURS: Record<PadKind, string> = {
  boost: '#b2ff50',
  flight: '#62edff',
  oil: '#ffb039',
  rocket: '#ff6350',
};

/** In tiles and seconds. A car is 0.3 tiles long; a gift under half that reads at chase distance. */
const GIFT = { size: 0.13, hover: 0.16, bob: 0.025, spin: 1.2, ribbon: 0.024 };

export interface GiftSpot {
  x: number;
  z: number;
  yaw: number;
  kind: PadKind;
}

/** Where the gifts hang: one over the middle of every live pad, in scene tiles. */
export function giftSpots(track: Track, layout: Record<PadKind, Record<number, number>>): GiftSpot[] {
  const spots: GiftSpot[] = [];
  for (const kind of PAD_KINDS) {
    for (const [piece, lateral] of Object.entries(layout[kind])) {
      const index = Number(piece);
      const at = point(track, index, (track.pieces[index]?.length ?? 0) / 2, lateral);
      spots.push({ x: at.x / TILE, z: at.y / TILE, yaw: carYaw(at.heading), kind });
    }
  }
  return spots;
}

const built = new Map<TrackId, Track>();
/** Scratch for the frame loop; nothing is made per frame. */
const pose = new Object3D();
const colour = new Color();

/**
 * Wrapped boxes over the pickups, turning and bobbing. Two instanced meshes, the boxes tinted per
 * instance and one gold ribbon: two draws whatever the number of gifts. They cast no shadow, which
 * would cost two more draws in the sun's pass.
 */
export function Gifts({
  id,
  layout,
}: {
  id: TrackId;
  layout: Record<PadKind, Record<number, number>>;
}) {
  const track = useMemo(() => {
    const data = TRACKS[id];
    if (data === undefined) return null;
    const known = built.get(id) ?? buildTrack(data);
    built.set(id, known);
    return known;
  }, [id]);

  const meshes = useMemo(() => {
    if (track === null) return null;
    // At most one live pad a piece, so a piece's worth of gifts is room enough.
    const capacity = track.pieces.length;
    const box = new InstancedMesh(
      new BoxGeometry(GIFT.size, GIFT.size, GIFT.size),
      new MeshStandardMaterial({ roughness: 0.45 }),
      capacity,
    );
    const wrap = GIFT.size * 1.04;
    const ribbon = new InstancedMesh(
      mergeGeometries([
        new BoxGeometry(wrap, wrap, GIFT.ribbon),
        new BoxGeometry(GIFT.ribbon, wrap, wrap),
      ]),
      new MeshStandardMaterial({ color: '#ffd36b', roughness: 0.3, metalness: 0.6 }),
      capacity,
    );
    // Colours exist from the first frame, so the shader is compiled once, with instance colours.
    for (let i = 0; i < capacity; i++) box.setColorAt(i, colour.set('#ffffff'));
    for (const mesh of [box, ribbon]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
    }
    return { box, ribbon };
  }, [track]);

  const spots = useMemo(() => (track === null ? [] : giftSpots(track, layout)), [track, layout]);

  useEffect(() => {
    if (meshes === null) return;
    spots.forEach((spot, i) => meshes.box.setColorAt(i, colour.set(GIFT_COLOURS[spot.kind])));
    if (meshes.box.instanceColor) meshes.box.instanceColor.needsUpdate = true;
    meshes.box.count = meshes.ribbon.count = spots.length;
  }, [meshes, spots]);

  useEffect(
    () => () => {
      if (meshes === null) return;
      for (const mesh of [meshes.box, meshes.ribbon]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
      }
    },
    [meshes],
  );

  useFrame((state) => {
    if (meshes === null) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < spots.length; i++) {
      const spot = spots[i] as GiftSpot;
      pose.position.set(spot.x, ROAD_Y + GIFT.hover + GIFT.bob * Math.sin(2 * t + i), spot.z);
      pose.rotation.set(0, spot.yaw + GIFT.spin * t, 0);
      pose.updateMatrix();
      meshes.box.setMatrixAt(i, pose.matrix);
      meshes.ribbon.setMatrixAt(i, pose.matrix);
    }
    meshes.box.instanceMatrix.needsUpdate = meshes.ribbon.instanceMatrix.needsUpdate = true;
  });

  return (
    meshes && (
      <>
        <primitive object={meshes.box} />
        <primitive object={meshes.ribbon} />
      </>
    )
  );
}
```

- [ ] **Step 4: Run the test and watch it pass**

Run: `pnpm --filter @clicker/app exec vitest run test/scene-gifts.test.ts`. Expected: PASS, 2 tests.

- [ ] **Step 5: Break it and watch it go red**

In `giftSpots`, change `for (const kind of PAD_KINDS)` to
`for (const kind of PAD_KINDS.filter((k) => k !== 'oil'))`. Run the test again. Expected: FAIL on an oil
pad (if the seed puts none on the track, change the seed in the test until the failure shows).
Revert the change. Run again. Expected: PASS.

- [ ] **Step 6: Draw the gifts with the pads**

In `apps/game/src/client/scene/flight.tsx`, `FlightPads`:

```tsx
import { Gifts } from './gifts';
// …
  return (
    <>
      {PAD_KINDS.map((kind) => (
        <PadSet key={kind} id={id} kind={kind} layout={layout[kind]} />
      ))}
      <Gifts id={id} layout={layout} />
    </>
  );
```

- [ ] **Step 7: Checks and commit**

Run: `pnpm check && pnpm typecheck && pnpm --filter @clicker/app exec vitest run test/scene-gifts.test.ts`. Expected: green.

```bash
git add apps/game/src/client/scene/gifts.tsx apps/game/src/client/scene/flight.tsx apps/game/test/scene-gifts.test.ts
git commit -m "feat(scene): a gift in its pickup's colour hangs over every pad"
```

---

### Task 3: Falling snow (agent: `graphics`)

**Files:**
- Create: `apps/game/src/client/scene/snow.tsx`
- Modify: `apps/game/src/client/scene/ring.tsx` (render `<Snow />` after `<RaceEffects />`)

A shader has no unit test here. Its tests are the draw-call count (Task 5), the frame meter
(Task 5) and screenshots (Part C).

- [ ] **Step 1: Write `snow.tsx`**

```tsx
// apps/game/src/client/scene/snow.tsx
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, Vector3 } from 'three';

/** In tiles and seconds. The box is centred on the camera; a flake that leaves it comes back. */
const SNOW = { count: 3000, box: [8, 4, 8] as const, fall: 0.35, drift: 0.12, size: 0.01 };

const vertexShader = /* glsl */ `
  uniform float time;
  uniform vec3 centre;
  uniform vec3 box;
  uniform float fall;
  uniform float drift;
  uniform float size;
  uniform float scale;
  attribute float phase;
  varying float fade;
  void main() {
    vec3 p = position * box;
    p.y -= time * fall * (0.6 + 0.8 * phase);
    float swirl = time * 0.8 + phase * 6.2832;
    p.x += sin(swirl) * drift;
    p.z += cos(swirl * 0.7) * drift;
    // A flake keeps its place in the world and wraps round inside the box about the camera.
    p = mod(p - centre + 0.5 * box, box) - 0.5 * box + centre;
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp(size * scale / -view.z, 1.0, 10.0);
    // Thinner towards the box's edge, so the wrap never shows as a wall of flakes.
    fade = 1.0 - smoothstep(0.35, 0.5, length((p - centre) / box));
  }
`;

const fragmentShader = /* glsl */ `
  varying float fade;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    gl_FragColor = vec4(vec3(0.97), fade * smoothstep(0.5, 0.15, d) * 0.85);
  }
`;

/**
 * Snow: one point cloud, moved by its vertex shader from a clock and a per-flake phase. The CPU
 * only sets four uniforms a frame. One draw.
 */
export function Snow() {
  const { cloud, uniforms } = useMemo(() => {
    const seeds = new Float32Array(SNOW.count * 3);
    const phase = new Float32Array(SNOW.count);
    // Decoration seen by one player only: no rule depends on it, so the browser's random is fine.
    for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
    for (let i = 0; i < phase.length; i++) phase[i] = Math.random();
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(seeds, 3));
    geometry.setAttribute('phase', new Float32BufferAttribute(phase, 1));
    const uniforms = {
      time: { value: 0 },
      centre: { value: new Vector3() },
      box: { value: new Vector3(...SNOW.box) },
      fall: { value: SNOW.fall },
      drift: { value: SNOW.drift },
      size: { value: SNOW.size },
      scale: { value: 1 },
    };
    const material = new ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
    });
    const cloud = new Points(geometry, material);
    // Every flake's place is made in the shader; the geometry's own bounds mean nothing.
    cloud.frustumCulled = false;
    return { cloud, uniforms };
  }, []);

  useEffect(
    () => () => {
      cloud.geometry.dispose();
      cloud.material.dispose();
    },
    [cloud],
  );

  useFrame((state) => {
    uniforms.time.value = state.clock.elapsedTime;
    uniforms.centre.value.copy(state.camera.position);
    // Pixels per tile at a distance of one tile: the canvas height over the view's height there.
    uniforms.scale.value =
      (state.size.height * state.viewport.dpr * (state.camera.projectionMatrix.elements[5] ?? 1)) / 2;
  });

  return <primitive object={cloud} />;
}
```

- [ ] **Step 2: Put it in the race**

In `apps/game/src/client/scene/ring.tsx`, import `Snow` from `./snow` and add `<Snow />` right after
`<RaceEffects />`, inside the same `<Suspense>`.

- [ ] **Step 3: Look at it**

Run `pnpm --filter @clicker/app dev`, start a race with three bots on the Temple, and take a
screenshot with Playwright at dpr 2 (`verify-visually`). Expected: white flakes are visible against
the asphalt and the buildings, there is no wall of flakes at the box's edge, and the road still
reads. If the flakes are too small or too big, change `SNOW.size` only, and note the value in the
commit body.

- [ ] **Step 4: Checks and commit**

Run: `pnpm check && pnpm typecheck`. Expected: green.

```bash
git add apps/game/src/client/scene/snow.tsx apps/game/src/client/scene/ring.tsx
git commit -m "feat(scene): snow falls on the race, moved by its own vertex shader"
```

---

### Task 4: A bell for a pickup, a bonk for a rocket (agent: `ui`)

**Files:**
- Create: `apps/game/src/client/audio/pickup-cues.ts`
- Test: `apps/game/test/audio-pickup-cues.test.ts`
- Modify: `apps/game/src/client/audio/synth.ts` (interface `Synth`, `LEVEL`, two sounds)
- Modify: `apps/game/src/client/audio/use-race-sound.ts` (the engine loop watches the flags)

- [ ] **Step 1: Write the failing test**

```ts
// apps/game/test/audio-pickup-cues.test.ts
import { BOOST, FINISHED, FLYING, RESETTING, SLIP } from '@clicker/game';
import { describe, expect, it } from 'vitest';
import { BELL, BONK, pickupCues } from '../src/client/audio/pickup-cues';

describe('the pickup cues', () => {
  it('ring once when a boost is taken, not on every frame it lasts', () => {
    expect(pickupCues(0, BOOST)).toBe(BELL);
    expect(pickupCues(BOOST, BOOST)).toBe(0);
    expect(pickupCues(BOOST, 0)).toBe(0);
    expect(pickupCues(0, BOOST)).toBe(BELL);
  });

  it('ring for a flight, even one taken while boosting', () => {
    expect(pickupCues(0, FLYING)).toBe(BELL);
    expect(pickupCues(BOOST, BOOST | FLYING)).toBe(BELL);
  });

  it('bonk when a rocket stops the car', () => {
    expect(pickupCues(0, RESETTING)).toBe(BONK);
    expect(pickupCues(RESETTING, RESETTING)).toBe(0);
  });

  it('stay quiet for oil and for the finish', () => {
    expect(pickupCues(0, SLIP | FINISHED)).toBe(0);
  });
});
```

- [ ] **Step 2: Run it and watch it fail**

Run: `pnpm --filter @clicker/app exec vitest run test/audio-pickup-cues.test.ts`
Expected: FAIL. The module does not exist. (If `FINISHED` or `SLIP` is not exported from `@clicker/game`,
export it from `packages/game/src/index.ts` next to `BOOST`. That is the only change allowed there.)

- [ ] **Step 3: Write `pickup-cues.ts`**

```ts
// apps/game/src/client/audio/pickup-cues.ts
import { BOOST, FLYING, RESETTING } from '@clicker/game';

export const BELL = 1;
export const BONK = 2;

/**
 * What the own car's flags say has just happened to it: a boost or a flight taken (a bell), or a
 * rocket that stopped it (a bonk). Only a flag going on counts, so a cue sounds once and not on every
 * frame the state lasts. A mask, not a list: this runs every frame and makes nothing.
 */
export function pickupCues(previous: number, flags: number): number {
  const risen = flags & ~previous;
  return (risen & (BOOST | FLYING) ? BELL : 0) | (risen & RESETTING ? BONK : 0);
}
```

- [ ] **Step 4: Run the test and watch it pass, then break it**

Run the test: PASS, 4 tests. Then change `flags & ~previous` to `flags` and run again. Expected: FAIL in
"not on every frame it lasts". Revert, run again: PASS.

- [ ] **Step 5: Two sounds in the synth**

In `apps/game/src/client/audio/synth.ts`:

Add to `LEVEL`, after `thud: 0.3,`:

```ts
  bell: 0.06,
  bonk: 0.05,
```

Add to the `Synth` interface, after `thud`:

```ts
  /** A sleigh bell for a pickup taken and a comic bonk for a rocket's hit, put back by `delay`. */
  bell: (delay: number) => void;
  bonk: (delay: number) => void;
```

Add to the object returned by `createSynth`, after `thud`:

```ts
    bell: (delay) => {
      if (engine === null || muted || engine.ctx.state !== 'running') return;
      const { ctx, master } = engine;
      const at = ctx.currentTime + delay;
      // A bell's partials are not harmonic; struck twice, a little apart, it reads as a sleigh bell.
      for (const [strike, dur] of [
        [0, 0.6],
        [0.11, 0.4],
      ] as const) {
        for (const [ratio, share] of [
          [1, 1],
          [2.76, 0.5],
          [5.4, 0.25],
        ] as const) {
          const pitch = 1568 * ratio;
          tone(ctx, master, 'sine', pitch, pitch, 0.01, at + strike, dur, LEVEL.bell * share, 0.002);
        }
      }
    },

    bonk: (delay) => {
      if (engine === null || muted || engine.ctx.state !== 'running') return;
      const { ctx, master } = engine;
      const at = ctx.currentTime + delay;
      tone(ctx, master, 'square', 330, 80, 0.25, at, 0.3, LEVEL.bonk);
      tone(ctx, master, 'sine', 160, 60, 0.2, at, 0.25, LEVEL.thud);
    },
```

- [ ] **Step 6: The engine loop watches the flags**

In `apps/game/src/client/audio/use-race-sound.ts`:
- import `{ BELL, BONK, pickupCues } from './pickup-cues'`;
- inside the effect that runs the loop, next to `let pitch = 0;`, add `let seen = 0;`;
- right after the line that computes `const car = …`, add:

```ts
      // A pickup taken or a rocket's hit, heard once when the flag goes on. Like the server's other
      // answers it is put back by the render delay, so it lands with the picture.
      const flags = car?.flags ?? 0;
      const cues = pickupCues(seen, flags);
      seen = flags;
      if (cues !== 0) {
        const model = useRace.getState().model;
        const delay = model === null ? 0 : renderDelay(model.tickMs) / 1000;
        if (cues & BELL) synth.bell(delay);
        if (cues & BONK) synth.bonk(delay);
      }
```

This must stay before the early `return` for a missing or finished car, so that `seen` resets to 0
between races.

- [ ] **Step 7: Checks and commit**

Run: `pnpm check && pnpm typecheck && pnpm --filter @clicker/app exec vitest run test/audio-pickup-cues.test.ts test/audio-engine-voice.test.ts`. Expected: green.

```bash
git add apps/game/src/client/audio apps/game/test/audio-pickup-cues.test.ts packages/game/src/index.ts
git commit -m "feat(audio): a sleigh bell for a pickup, a bonk for a rocket's hit"
```

---

### Task 5: Frame budget (main session)

**Files:**
- Modify: `apps/game/e2e/frame.spec.ts` (`RACE_CALLS` and its comment)

- [ ] **Step 1: Count again**

Run: `pnpm --filter @clicker/app exec playwright test e2e/frame.spec.ts`. Expected: FAIL, reading 24
where it asserts 21: gifts +2 (box, ribbon), snow +1. If the number differs, find out why before
changing it.

- [ ] **Step 2: Assert the new count**

Change the comment above `RACE_CALLS` to read: "Wheels and their shadows, turbine plumes and the
flight pads add four draws; the gifts over the pads two and the snow one." Set `const RACE_CALLS = 24;`.
Run again. Expected: PASS.

- [ ] **Step 3: Measure**

Run `pnpm --filter @clicker/app run measure` and save the output next to `measure-before.txt` as
`measure-after.txt`. Expected: race GPU at dpr 2 within +0.5 ms of before (spec acceptance). If it is
over, measure snow and gifts separately by commenting one out, and report. Do not tune blind.

- [ ] **Step 4: Commit**

```bash
git add apps/game/e2e/frame.spec.ts
git commit -m "test(e2e): a race frame now draws gifts and snow, 24 calls"
```

---

### Task 6: README

- [ ] **Step 1:** In `README.md`, in the **Race** paragraph, after the sentence about pickups (Codex's
  text), add: "In December the pickups are wrapped as gifts, snow falls, and a sleigh bell rings
  when you take one." Run `pnpm check`.
- [ ] **Step 2:** `git commit -am "docs: the README's race is dressed for Christmas"`

---

## Part C — rehearsal with 18 players (main session)

Not code for the repository: a one-off script in the scratchpad.

- [ ] **Step 1: Production build and preview**

```bash
pnpm --filter @clicker/app build
pnpm --filter @clicker/app preview --port 4179 --strictPort   # in the background
```

- [ ] **Step 2: The script**

`/private/tmp/claude-501/-Users-tjuana-clicker/cd089187-f6a5-4a19-b161-2c0706aec159/scratchpad/rehearsal.mjs`.
A Playwright browser creates the room as host, picks the race and the Temple, and then:

- `players` run: 17 WebSocket players join through the room link, press gas and steer at random
  five times a second;
- `bots` run: the host adds 19 bots.

It starts the race and takes screenshots of the lobby, of the race at 10, 30 and 60 s, and of the
results. From every delta it counts each flag bit at least once (16 flight, 32 boost, 64 oil,
128 recovering = a rocket hit) and gaps between deltas over one second. It prints the counts, the
number of rows in `[data-testid=results]` and the browser console errors.

- [ ] **Step 3: Run both, read the numbers, look at every screenshot**

Acceptance (spec):
- the lobby lists 18;
- results 18 rows in the `players` run, 20 in the `bots` run;
- every flag bit seen in the `bots` run;
- no delta gap over 1 s;
- zero console errors;
- gifts and snow visible in the screenshots.

- [ ] **Step 4: The owner drives**

Serve the production preview on the LAN (`--host`) and send the owner the address. He drives for
about ten minutes, by ear and by eye.

---

## Part D — merge and deploy (owner's go)

- [ ] `pnpm check && pnpm typecheck && pnpm test` green on the branch; `frame.spec.ts` green.
- [ ] `git checkout main` in a clean checkout of `origin/main`, then
  `git merge --no-ff xmas-race` with a description of the whole branch (`review-and-merge` §5),
  then `pnpm test` on the merge.
- [ ] Push to `main` only on the owner's go, never on the day of the retro or during play: a deploy
  restarts every room. After the deploy, open production and race once with bots.

---

## Progress — where reality changed the plan (2026-12-21)

- **Task 1.** The baseline was red: `frame.spec.ts` read 23 calls against 21, because Codex's pads were four
  meshes. That became finding A7. Baseline frame cost, race with 20 players: GPU median 1.57 ms at
  dpr 1 and 2.12 ms at dpr 2, CPU 0.3–0.4 ms.
- **Task 2.** The pure placement went into its own `scene/gift-spots.ts`: the tests' tsconfig has no JSX,
  so a test cannot import `gifts.tsx`. Biome rejected a `forEach` that returned a value, so it is a `for` loop.
- **Task 3.** Rehearsal screenshots lost the flakes against the Temple's pale sky, so `SNOW.size` went
  from 0.01 to 0.02.
- **Task 4.** The bell and bonk landed in their own commit only after a history split: a parallel
  `engine` agent's broad `git add` had swept them into its A2 commit. The rebuilt tree was checked
  byte for byte against the original. Lesson: two implementers in one worktree share one index.
- **Task 5.** 24 calls exactly, at 4 and at 20 cars, green in two runs after a Mac sleep broke the
  first one. GPU at dpr 2 read 2.72 and 2.45 ms after, and 2.57 ms with the snow switched off. So the
  snow costs nothing measurable, and the gap to 2.12 ms is within run-to-run spread on this
  machine. Recorded as is, not tuned blind.
- **Part C.** The room link is the lobby's invite field; the address bar stays `/`. Results:
  - `bots` run (host + 19 bots): 20 rows; flight, boost, oil and hit all seen; delta gap p99
    38 ms, max 248 ms; no gap over 1 s; no console errors.
  - `players` run (host + 17 WebSocket players + 2 bots): 18 online, 20 rows; every pickup seen;
    p99 41 ms, max 257 ms; no errors.
  - The results table needs a scroll for rows 19–20 at 760 px high, and it scrolls.
  - `race.spec.ts` passes locally, 3 of 3, in 33 s.
- **Known, not fixed here:**
  - A 21st player gets `room_full` but sees a one-player lobby above the error. This is older than
    this plan.
  - A player who joined mid-race once read 0:03.6 on the race clock while the host read 0:08.2.

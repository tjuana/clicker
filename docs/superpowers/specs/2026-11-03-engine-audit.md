# Engine audit

The state on 3 November 2026 (`main` at `44ffc53`, deployed). Written for an outside art and
rendering advisor designing an art and rendering pipeline. It describes only what is in the code
and proposes no rewrite; the last section lists where graphics plug in without one.

## 1. In short

A realtime multiplayer browser game with three modes in one room:

- **Clicker**: ten seconds, one button. The 3D scene is a race of cars that move forward on clicks.
- **Light cycles** (the Tron genre): a neon grid arena where bikes leave walls behind them, up to
  20 players and bots.
- **Ring race**: Kenney arcade cars on a track built from tiles, up to 20 racers.

Stack: TypeScript, React 19.2, React Three Fiber 9.7, drei 10.7.8, three.js 0.186, zustand 5,
Vite 8. Server: Cloudflare Workers + Durable Objects (partyserver 0.5.10), free tier. A pnpm
monorepo.

## 2. Architecture

**Four layers, dependencies point downwards only:**

| Layer | Where | Knows about |
|---|---|---|
| Client | `apps/game/src/client` | DOM, React, three.js: screens, HUD, 3D scenes |
| Room server | `apps/game/src/worker` | Cloudflare, WebSockets; one room = one Durable Object |
| Protocol | `packages/protocol` | the wire format (snapshots, deltas, input) |
| Rules | `packages/game` | nothing: pure deterministic functions, no ambient time or randomness |

- **An engine on top of three.js?** No. Three.js is used directly through React Three Fiber
  (declarative components plus `useFrame`). There is no engine layer. The modules the scenes share
  are small: the frame meter (`frame-meter.tsx`, `frame-stats.ts`), MSAA chosen by screen density
  (`composer-samples.ts`), the particle pool (`particles.ts`), and "look" files of constants
  (`look.ts` for the arena, `race-look.ts` for the race).
- **Rendering.** One `WebGLRenderer` (WebGL2) per `<Canvas>`, one canvas per screen. Each mode has
  its own scene component (`clicker.tsx`, `cycles.tsx`, `ring.tsx` + `race.tsx`) with its own
  camera. No material system of our own: three's materials (`MeshStandardMaterial`,
  `MeshBasicMaterial`) and a few custom shaders (section 3).
- **ECS?** No. Game objects are state data from the rules (arrays of cars, bikes, wall cells). On
  the client they live in zustand stores; every frame the scene reads the store and writes matrices
  into `InstancedMesh`es. The scheme is data-oriented, "state array → instances", not an object
  graph.
- **Authority.** The server is fully authoritative: the race's physics (integer, 30 Hz), collisions
  (cars as capsules), the cycles' grid steps (8–20 Hz), deaths, scores, round phases, bots. The
  client sends only intents (throttle, steering, turn, boost) and draws what the server sent,
  interpolating between ticks (it draws `tick + 60 ms` in the past). There is no client-side
  prediction.
- **Assets.** No asset system. Static files from `apps/game/public` are served by Vite and
  Cloudflare, loaded through `useLoader(GLTFLoader | TextureLoader)` and drei (`useGLTF`,
  `<Environment>`) under React Suspense. No compression (no Draco, meshopt or KTX2), no manager,
  no streaming. 3.3 MB in all.

## 3. Rendering, per scene

| | Clicker | Arena (light cycles) | Race |
|---|---|---|---|
| Materials | `MeshStandardMaterial` from GLB | `MeshBasicMaterial` (unlit neon) + custom shaders | `MeshStandardMaterial` (PBR) from GLB + track textures |
| Custom shaders | — | bike surface (`onBeforeCompile`: seams, stripe, Fresnel rim, `fwidth` antialiasing), floor grid, floor mirror with a Gaussian blur | particles (motion in the vertex shader) |
| Normal maps | none | none | asphalt and grass (Poly Haven 1K) |
| Lights | ambient + hemisphere + directional | none (everything unlit) | one sun + IBL from an HDRI sky |
| Shadows | shadow map from the directional | none | PCF shadow map 2048; cars and barriers cast |
| AO | none | none | none (a GTAO prototype was measured and rejected, section 9) |
| Fog | none | linear black, 30–110 | none |
| Post-processing | none | composer: RenderPass → UnrealBloom → OutputPass | none (renders straight into the canvas) |
| Tone mapping | R3F's default (ACES Filmic) | Neutral (Khronos PBR Neutral) in OutputPass | Neutral in the renderer |
| Antialiasing | canvas MSAA | 4× MSAA in the composer's target below dpr 2, none at dpr ≥ 2 | canvas MSAA |
| Reflections | none | planar: three's `Reflector` at ¼ resolution + our own blur | the HDRI environment |
| Colour grading | none | none | none |

Also in the race: anisotropic filtering on every track texture, and particle pools (dust on the
grass, sparks from contact). In the arena: the bikes' walls are an `InstancedMesh` of cells with an
unlit material; the glow is bloom by brightness.

## 4. Camera and world

- **Cameras** are perspective (`PerspectiveCamera`). The race has a chase camera, 1.1 tiles behind
  and 0.45 up, smoothed; before the start, an overview from above. In the arena the camera follows
  the own bike. The clicker has a fixed frame computed from the number of players (`layout.ts`).
- **The camera cannot be rotated:** no OrbitControls, no free camera.
- **Levels.**
  - Race: the track is data, a list of pieces (straights and bends of sizes 1–3) in
    `packages/game/src/modes/race/tracks.ts`. The client builds it from Kenney tiles
    (`ring-track.ts`) and merges it into one geometry per material. There is one track, "ring",
    10 × 9 tiles.
  - Arena: a procedural square grid whose side grows as √players (57 cells for four).
  - Clicker: one scene.
- **World size and objects:**
  - Race: 10 × 9 track tiles and a 200-tile ground plane, up to 20 cars, 64–67 k triangles,
    17 draw calls.
  - Arena: up to 20 bikes and thousands of wall cells, about 80 k triangles, 30 draw calls.
  - Clicker: up to 50 cars, 9 draw calls.
- **No animated characters.**

## 5. Assets and 3D

- **Formats:** GLB (6), HDR (1), JPG (4), a PNG atlas (1).
- **Sources** (credits in `apps/game/public/race/CREDITS.md`):
  - models: Kenney, CC0 — Racing Kit (the race's car and the track tiles), Car Kit (the clicker's
    car, with the `colormap.png` atlas);
  - textures and sky: Poly Haven, CC0;
  - the arena's bike is not a file but primitives in code (`cycle-model.ts`).
- **No Blender pipeline.** Models are taken as they come, and their geometry is baked in code at
  load: centred by measured bounds, parts merged by material (`bakeCar` in `race-cars.ts`,
  `bakeRally` in `clicker-cars.ts`).
- **No LOD. Instancing everywhere** there are many objects: cars, bikes, wall cells, particles, the
  clicker's cars. One atlas: the Kenney car's `colormap.png`. The track's static pieces are merged
  into one geometry per material.
- No characters. Whether to make them by hand or with AI is the owner's decision; nothing in the
  code decides it.

## 6. Animation

No keyframe or skeletal animation (`AnimationMixer` is not used). All motion is procedural:

- positions and headings are interpolated between server ticks on a client timeline;
- the camera eases after its target;
- particles fly by a formula in the vertex shader;
- a bike's turn is a smooth swing between cells.

## 7. Performance

- **Frame meter** (the `P` key in any scene): GPU milliseconds through
  `EXT_disjoint_timer_query_webgl2`, CPU milliseconds, draw calls, triangles.
- **The `measure` command**: a real GPU, headed Chromium on Metal, at dpr 1 and dpr 2,
  20 players.
- **In CI**, gates on draw calls: the count is bounded and does not grow with the number of
  players. Milliseconds are not measured in CI.

Frame budget 16.7 ms (60 fps). GPU median on an M2 Pro, 1280 × 760, 20 players:

| Scene | dpr 1 | dpr 2 | Draw calls |
|---|---|---|---|
| Race | 0.9 ms | 2.6 ms | 17 |
| Arena | 2.3 ms | 2.8 ms | 30 |
| Clicker | 0.2 ms | — | 9 |

CPU 0.1–0.3 ms. More than 80% of the budget is free.

**Target fps and devices:** 60 fps; desktop and phone browsers. The e2e suite has a phone profile
(Pixel 7) and the controls work by touch, but **performance has never been measured on a real
phone**. That is the main unknown.

## 8. Platform and style

- **Browser only** (WebGL2), launched from a link; there is no separate client and none was planned.
- **Cross-platform** comes from the browser: desktop and phone, nothing to install.
- **There is no single style;** the three modes look three different ways:
  - clicker: warm cartoon low-poly;
  - arena: unlit neon with glow;
  - race: Kenney's flat-coloured low-poly models on photoreal PBR asphalt and grass under an HDRI
    sky, so the style is mixed.

  A single style or distinct zones is the owner's decision.

## 9. Current limitations

- **No shared rendering pipeline.** Each mode sets up its renderer itself: the arena has a
  composer, the race and the clicker do not. A shared module was not built because it would have
  had one user.
- **No asset pipeline:** no compression (Draco, meshopt, KTX2), no LOD, no loading manager. At
  3.3 MB that does not hurt; with real content it will.
- **The content is free kits,** and the bike is built from primitives in code (new models are
  recorded as technical debt). Today the visual ceiling is set by the models, not by the renderer.
- **The race's mixed style:** Kenney's flat colours next to photoreal ground.
- **No characters, no skeletal animation.**
- **Gameplay: no client-side prediction.** A bike's turn lands 1–1.4 cells after the place the key
  was pressed. Measured over the real network; not fixed yet.
- **Phones not measured.**
- **WebGL2 only:** no WebGPU path, although three supports one.
- **Tried and rejected by measurement:**
  - SSAO/GTAO in the race: +1–2.5 ms for almost no visible difference, because the shadows already
    ground the scene (plan 22);
  - reversed float depth: there is no z-fighting today for it to cure (plan 20).
- **Traps in three 0.186's examples modules**, recorded in the plans: `GTAOPass` given a depth
  texture in its constructor throws; `EffectComposer` draws the scene into a clone of its target,
  with a depth texture of its own; `Reflector` renders inside the composer's scene pass.

## 10. Where graphics extend without a rewrite

- **The race cars' materials:** `race-cars.ts` (the model is baked → one `InstancedMesh` per
  material). The material is replaced here (for example `MeshPhysicalMaterial` with clearcoat), or
  the whole model; the instancing and the slot colours stay.
- **New models for any mode** follow the same pattern: load the GLB, bake it by material, hand it
  to instances (`bakeCar`, `bakeRally`).
- **The race's environment and light:** `<Environment>` and the sun in `ring.tsx`, the figures in
  `race-look.ts`. The HDRI is swapped by one file.
- **Post-processing:** the arena's composer (`cycles.tsx`) is a ready template: RenderPass →
  effects → OutputPass, MSAA by screen density. The race can get one the same way; the traps are
  documented.
- **Tracks:** a new track is data in `tracks.ts` and needs no code. A new tile set needs its
  mapping in `ring-track.ts`.
- **Particles:** `particles.ts` is a shared pool for any mode, one draw call per pool, no
  allocation in the frame.
- **The look as data:** brightness, colours, sizes, fog and tone mapping are in `look.ts` and
  `race-look.ts`. The style is tuned there.
- **Regression guards:** the frame meter, `measure` and the CI draw-call gates. Any new visual
  decision gets a price in milliseconds at once, and a check that its draw calls do not grow with
  players.
- **Assets:** loading goes through `useLoader` and drei, so plugging in `DRACOLoader` or
  `KTX2Loader` is an addition, not a rebuild.

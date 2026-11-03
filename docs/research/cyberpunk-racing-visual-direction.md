# Cyberpunk Ring Racing — visual direction research

A research document, 3 November 2026. Nothing in the game's code was changed for it. It answers
one question: how do we turn the existing browser ring race into a visually striking game while
keeping the architecture, the server's authority and the multiplayer exactly as they are?

It builds on the [engine audit](../superpowers/specs/2026-11-03-engine-audit.md) and does not
repeat it. Every figure for today's race comes from code at `44ffc53` or from the measurements
recorded in plans 14–22.

**The short answer.** The stack is not the limit; the content is. Today the race spends 2.6 ms of
a 16.7 ms frame at dpr 2, and the arena already runs bloom, fog and a planar mirror in 2.8 ms. What
the player sees, though, is a track lying on an empty field: in the chase view below, more than
half of the pixels are sky and bare grass. The upgrade is to fill that space with a world, and to
replace the four-material Kenney car with a car that has character. Every visual can be derived
from the seven integers per car the server already sends. No rule, wire-format or server change is
needed until the arcade mechanics in section 6.

---

## 1. Where we are

### What the race looks like today

Screenshots taken on 3 November 2026 from `vite dev` on the owner's M2 Pro (headed Chromium on
Metal, dpr 2, 20 cars: the owner and 19 bots). The two chase views are what a player sees. The
four others come from a free camera, set from outside through R3F's store by a throwaway script;
no game code was touched.

| | |
|---|---|
| ![Chase camera in the first bend](images/current-bend-chase.jpg) | ![Chase camera on the verge](images/current-verge-chase.jpg) |
| **Chase camera, first bend, 4.8 s in.** The pack, dust behind the own car on the verge, sparks in the pack. The upper half is sky, the left half bare grass up to the horizon. | **Chase camera, own car scraping the wall.** The camera trails 1.1 tiles behind. The world beyond the barriers is an untextured plane meeting a daytime HDRI. |
| ![Aerial view](images/current-aerial.jpg) | ![Horizon view](images/current-horizon.jpg) |
| **Aerial.** The whole "world": a 10 × 9 tile ring on a 200-tile grass plane. | **From the field.** No architecture, no landmarks, no depth cues. |
| ![Trackside](images/current-trackside.jpg) | ![Close-up of the cars](images/current-car.jpg) |
| **At car height.** Barriers are 0.12 tile tall red and white boxes; kerbs flat grey. | **Close-up.** The Kenney Racing Kit car: 1,430 triangles, four flat-coloured materials (`carTire`, `red`, `glass`, `grey`). The body is white-multiplied by the slot colour. |

### The numbers

| | Today |
|---|---|
| GPU frame, 20 cars, M2 Pro, 1280 × 760 | 0.9 ms at dpr 1, 2.6 ms at dpr 2 (median); CPU 0.1 ms |
| Draw calls | 17: three track layers, ground, barriers, four car parts, two particle pools, the shadow pass (cars and barriers), the sky |
| Triangles | 64–67 k; the cars are about 29 k of them (20 × 1,430), drawn twice with the shadow pass |
| Race assets | 3.1 MB: HDRI sky 1.4 MB, four Poly Haven 1K textures 1.65 MB, five Kenney GLBs 150 KB |
| For comparison, the arena | bloom + linear fog + planar mirror at ¼ resolution + composer: 2.3 / 2.8 ms, 30 calls |
| Phones | never measured; `P` (the frame meter) is keyboard-only, so a phone cannot open it today |

---

## 2. Integration points in the existing code

### A. How Ring Racing is built (the parts that matter for graphics)

| Topic | Where | How it works today |
|---|---|---|
| **Track data** | `packages/game/src/modes/race/tracks.ts` | The Ring is a list of 13 pieces: straights of 1–2 tiles and right/left quarter turns of size 1–3. The rules build their geometry from it: the road ends at 1712/4096 ≈ 0.42 tile from the centreline (`RACE.road`), the walls stand at 0.5 (`RACE.wall`). |
| **Track drawing** | `apps/game/src/client/scene/ring-track.ts` (`walk` :46, `placements` :107, `bake` :156, `blocks` :252, `bounds` :294) | Walks the same piece list on the client, places one Kenney tile model per tile, and merges everything into three geometries by material: road, grass, kerb. Barriers are laid as blocks along the centreline. The scene never calls the rules' geometry: it is a drawing of the pieces. |
| **Track component** | `scene/ring.tsx` `Track` :71 | Loads four tile GLBs and four Poly Haven textures with `useLoader`, builds the three merged meshes, a 200-tile ground plane (`GROUND_SIZE`) at `GROUND_Y`, and one `InstancedMesh` of barrier boxes with per-instance colour. |
| **Cars** | `scene/race.tsx` `Racers` :32; `scene/race-cars.ts` `bakeCar` :31, `carYaw` :74, `paintBodies` :89, `poseCars` :96 | One GLB (`raceCarRed.glb`) is baked per material into an `InstancedMesh` with 20 slots, one draw call per material. `CAR.bodyMaterial = 'red'` is made white and tinted per slot by instance colour. Each frame `poseCars` writes `x, 0, z` and a yaw from the timeline sample. The car is scaled to `CAR.length = 0.3` tile and slimmed by `widthScale` to match the collision capsule. |
| **Camera** | `race.tsx` `useFrame` :72, `race-cars.ts` `chasePlace` :111, `race-look.ts` `CHASE` :118; `ring.tsx` `Overview` :240 | A chase camera 1.1 tiles behind and 0.45 tile up, looking 0.8 ahead, eased exponentially (`ease: 6`). The overview stands above the track until the first car appears. Perspective, fov 60, near 0.02, far 400. |
| **Lighting** | `ring.tsx` `Lights` :202 and `<Environment>` :265; `race-look.ts` `SUN` :74, `ENVIRONMENT_INTENSITY` :73, `TONE_MAPPING` :22 | One directional sun with a 2048 PCF shadow map fitted to the track's bounds plus 1 tile, and IBL from a daytime HDRI that is also the background. Neutral tone mapping in the renderer. Canvas MSAA, `dpr` 1–2. |
| **Particles** | `scene/particles.ts` `createPool` :59; `scene/race-effects.ts` :27; `race.tsx` `RaceEffects` :123; `race-look.ts` `DUST`, `SPARKS` | Instanced billboards whose motion is computed in the vertex shader from birth time and velocity. One draw call per pool, no allocation in the frame, one colour per pool. The emitters read the per-car flags `ON_GRASS`, `AT_WALL`, `TOUCHING` and the speed. |
| **Post-processing** | none in the race | The race renders straight into the canvas. The template is the arena: `cycles.tsx` (`EffectComposer` → `UnrealBloomPass` → `OutputPass`, a half-float target, MSAA chosen by `composerSamples(dpr)` in `composer-samples.ts`), and `floor.tsx` (three's `Reflector` at ¼ resolution plus a Gaussian blur). |
| **What the server sends** | `packages/protocol/src/server.ts` `raceDeltaSchema` | Per car and per tick (30 Hz): `slot, x, y, heading, speed, lap, flags` — seven integers. Flags: finished, on grass, at a wall, touching a car. Every visual effect has to be derived from these, or from time. |
| **Measurement** | `scene/frame-meter.tsx`, `frame-readout.tsx` (`KeyP`), `measure/frame.measure.ts`, `e2e/frame.spec.ts` (`RACE_CALLS = 17`) | GPU and CPU ms at dpr 1 and 2 on a real GPU; CI holds the race's draw calls at exactly 17 and checks they do not grow with players. |

### B. Where new things plug in

| New thing | Plugs in at | Change to the rules, protocol or server |
|---|---|---|
| A new player car | `bakeCar` + `Racers` (swap `CAR_URL`, keep the bake-per-material → `InstancedMesh` pattern) | none |
| Hover, banking, pitch | `poseCars`: `y = hover + bob(t, slot)`, roll from the heading's rate of change, pitch from the speed's rate of change, all from the sample | none |
| Track surface and rails | `ring-track.ts` (see the critique below) + `Track` | none |
| City, skyline, flying traffic | a new decorative component beside `Track` in `ring.tsx`, with its own `Suspense` | none |
| Night sky, fog, height fog | `<Environment>` / `scene.background`, `scene.fog`, figures in `race-look.ts` | none |
| Bloom, grading, vignette | a race composer built like the arena's in `cycles.tsx` | none |
| Wet-road reflections | `floor.tsx`'s `Reflector` and blur pattern on the track's plane (the track is flat at y = 0) | none |
| Thruster trails, rain, new sparks | `createPool` (add a per-particle colour attribute for slot-coloured trails) + `race-effects.ts` | none |
| Boost look (FOV kick, speed lines) | the chase camera's `useFrame`, driven by `speed` | none |
| Real boost, pickups, weapons, damage | `packages/game/src/modes/race/*`, protocol, then client | yes, see section 6 |

### C. Limits that will get in the way — and where I disagree with the current structure

1. **The track is a drawing of Kenney tiles, and that is the wrong structure for a new look.**
   - *Problem.* The road, verge and kerb layout is baked into the Kit's tile models. A new style
     needs new tile models of exactly the same footprint for every corner size.
   - *Solution.* Generate the track as a ribbon mesh from the centreline `walk()` already computes:
     straights and quarter circles with known radii. Lay strips at the rules' own offsets (road
     and kerb to 0.42, verge to 0.5, rail at 0.5) with UVs along the track, so lane lights,
     chevrons and panel seams can be drawn in a shader.
   - *ROI.* Very high. The drawn edges match the collision edges exactly, any new track gets a
     surface without new assets, and four GLBs and their bake go away.
   - *Risk.* Low. A unit test samples points on the ribbon and compares them with the rules'
     `walk` lateral offsets.
   - *Example.* For each piece and each step `s` along it: `p = centre(s) + normal(s) * offset`,
     emitted for offsets `[-0.5, -0.42, -0.36, 0.36, 0.42, 0.5]` (the kerb's inner edge at 0.36
     is a style choice; 0.42 and 0.5 are the rules'), with `uv = (offsetIndex,
     distanceAlongTrack)`. One merged geometry and one material with a lane-light shader.
   - **Verified on 3 November 2026, at the owner's request: the client can use the rules' own
     geometry, and should.**
     - `packages/game/src/modes/race/track.ts` already has the function the ribbon needs:
       `point(track, piece, distance, lateral)` returns the exact position and heading at a
       distance along any piece and any offset across it. It is the inverse of `project`, which
       the collisions use. `buildTrack(data)` makes the `Track` it takes.
     - Both are pure: integers in rules units, no time, no randomness. The purity test already
       guards them.
     - Neither is exported from `@clicker/game` today. The package exports only `TRACKS`, `TILE`,
       `TURN`, `RACE` and the flags.
     - The client duplicates their pose walk instead: `ring-track.ts` `walk()` re-derives every
       piece's entry, corner centre and radius in floating-point tiles. That is exactly the
       duplication to avoid.
     - The change is to export `buildTrack` and `point` from the package's index. Then build the
       ribbon, and later the barrier blocks, by sampling `point`, and delete the client's `walk()`
       once nothing uses it.
     - This reverses a choice recorded in `ring-track.ts` ("the scene never calls the rules'
       geometry"). It does not break "the client knows no rules": drawing the track decides
       nothing about the race. The client already imports `TRACKS` and the constants from the
       same package.
     - One property to know: a corner's `point` spaces samples by the "diamond angle", not by arc
       length. Evenly spaced distances give unevenly spaced vertices, though every vertex lies
       exactly on the circle. That is harmless for a mesh. A shader that needs even UVs along a
       corner takes its `v` from the arc angle instead.
2. **The decor would block the race's start.**
   - *Problem.* `Ring` wraps everything in one `Suspense`. A 5–10 MB city would hold the race's
     first frame until all of it loads.
   - *Solution.* A separate decorative tree with its own `Suspense` that streams in, plus a quality
     tier that can leave it out.
   - *Risk.* Pop-in during the countdown, which is acceptable for a background.
3. **Near geometry and the camera.**
   - The chase camera eases towards its spot, so in tight corners it swings inside the bend.
   - Anything tall within roughly one tile of the centreline will clip the camera. That figure is
     an estimate: measure the camera's largest distance from the centreline in the prototype.
   - A tunnel or gate over the track needs a ceiling well above the camera's 0.45 tile; aim for
     0.8 or more.
4. **Depth precision with a far skyline.**
   - Near 0.02, far 400 (1 : 20,000). By the formula plan 20 used, a 24-bit buffer steps about
     0.03 tile at 100 tiles away and 0.27 tile at 300.
   - Far buildings must have no coplanar faces closer than that, and no decals on far facades.
   - If that bites, plan 20 measured that reversed float depth works on the owner's Metal GPU.
5. **Lights are expensive in three's forward renderer.**
   - Twenty real point lights, one per car's underglow, would add their cost to every lit pixel
     and recompile shaders whenever the count changes.
   - Car glows on the road should be fake: one instanced additive decal per car in its slot colour.
     That is one draw call, and it doubles as a car-identity cue.
6. **One colour per particle pool.**
   - Slot-coloured trails need a per-instance colour attribute in `particles.ts`. This is a small
     change, and the pool's tests already cover its upload ranges.
7. **The CI draw-call gate is exact** (`RACE_CALLS = 17`). Every phase changes it on purpose. The
   gate stays valuable as "bounded, and not growing with players".
8. **No quality tiers, and phones unmeasured.**
   - Everything in `race-look.ts` is a single set of figures.
   - Before any effect ships to phones, the look needs a tier: low and high figures for dpr cap,
     bloom, reflections, particle rates and decor density.
   - Phones need a way to open the meter, since today it is `P` only.
9. **Shader compile hitches.** New materials compile the first time they are seen, which can drop
   frames as the race starts. Warm them up during the countdown with `renderer.compileAsync`.

None of this calls for another engine. HexGL, a Wipeout and F-Zero tribute built on three.js in
the WebGL 1 era, shipped Mobile, Mainstream and Ultra presets in a browser
([hexgl.bkcore.com](https://hexgl.bkcore.com/)). Our own arena already pays for bloom, fog and a
mirror in under 3 ms. WebGPU is not needed for anything in this document.

---

## 3. Art direction

### What the references are for

The owner asked for an authored style, not "neon on the existing cars". Each reference gives one
thing, and none is copied.

| Reference | Take | Leave |
|---|---|---|
| **Blade Runner 2049** | Monumental, brutal architecture in haze; a limited, purposeful palette (orange dust, cold grey, sparse neon); scale contrast between a small vehicle and huge structures; the redesigned spinner as part of a "pattern language" (ASC interview with Dennis Gassner) | Rain-soaked neon-sign clutter everywhere; photoreal ambition |
| **Cyberpunk (the genre and 2077)** | Layered city infrastructure: overpasses, gantries, signage as architecture; the vehicle as character | Generic magenta and cyan neon as the only idea |
| **Wipeout** | A graphic identity: The Designers Republic made team brands, iconography and typography part of the game's world; livery as identity; anti-gravity readability at speed | Knife-edge ships, which AI generators do worst (section 4) |
| **Syberia** | Unusual architecture with mechanisms, automatons, clockwork, brass and ornament; machines with a story | Slow-paced, painterly detail that does not read at racing speed |
| **Fallout 2** | Objects with character: retro-futurist, chunky, worn, a 1950s idea of the future | Wasteland brown as the palette |

### Three possible directions

| | A. Sodium Noir | B. Graphic Anti-Grav | C. Brass and Concrete *(recommended)* |
|---|---|---|---|
| Idea | BR2049 at night: brutalist megastructures in orange haze, cold rain, sparse teal | Wipeout-like: high-key, clean surfaces, bold team graphics, daylight | A racing ring on the roof of a retro-futurist city at dusk: brutalist concrete megastructures, brass and enamel machines, giant visible mechanisms; neon only as functional light |
| Cars | Spinner-like sedans that hover | Long, thin anti-grav sleds | Chunky, characterful hover sleds: enamel livery in slot colours, brass trim, exposed turbines and fins |
| Distinctiveness | Medium: a recognisable film look | Medium: a recognisable game look | High: a blend nobody else ships |
| Fit for AI-generated assets | Good | **Poor**: razor edges come out soft | **Good**: rounded, chunky forms are what the generators make best |
| Cost | Fog + bloom + rain + reflections | Mostly materials | Fog + bloom + a few hero mechanisms |
| Readability risk | Dark, low contrast | Low | Medium; held by functional neon on rails and cars |

**Recommendation: C.**
- It is the only one that answers "authored style" rather than "a known look".
- Haze, which is cheap, hides the world's edges, so we never have to build a full city.
- Its chunky shapes play to what AI generators do well.

A and B stay useful as palettes for other tracks later.

### Direction C in detail

- **Palette.** Concrete greys and warm umber for the world. A sodium-orange haze at the horizon
  fading to a deep teal-black overhead. Slot colours appear only on the cars, as enamel livery and
  emissive strips. Functional light gets two colours: cyan for rails and boost, magenta for hazards.
  Everything else is desaturated, so the cars and the rails are the most saturated things on
  screen. That is the readability rule.
- **Shape language.**
  - *Far away:* monoliths, stepped ziggurats, arcologies.
  - *Near the track:* trusses, gantries, pipes, cable bundles, and invented signage with bold
    geometric type. All teams and brands are our own, never real trademarks.
  - *One landmark per stretch:* a mechanism the size of a building, such as gears, a clock or an
    orrery, turning slowly.
- **The track** becomes an elevated deck, "the Ring", strung between megastructures.
  - The main straight runs **through a gate building**, as the Osaka expressway does (reference
    below).
  - The first big right-hander wraps around **a giant turning clock mechanism** at its apex. This
    is the Syberia landmark, and the authored signature of the place.
  - The S-bend runs **under a monorail line** with flying traffic.
  - The off-road verge, which is slow in the rules, becomes **maintenance grating** with hazard
    stripes: a different surface, visibly slower.
  - The barriers become **lit rails**, at the same `blocks()` positions and height.
  - Below the deck, haze and city lights replace the grass plane.
- **Game objects vs. decor.** This line must never blur.

  | Game objects (from the server; readability first) | Decor (client only, deterministic from time) |
  |---|---|
  | Cars and their slot colours | Buildings, skyline, megastructures |
  | Road surface and its edges (0.42 tile) | Flying traffic and its light trails |
  | Walls and rails (0.5 tile) | Holographic billboards, signage |
  | The slow off-road verge | Searchlight cones, haze layers, rain |
  | Start and finish line | Turning landmarks (gears, clock) |
  | Later: pickups, projectiles, damage | Crowds or drones on gantries, if ever |

### Scene ingredients and their cost

| Ingredient | How, on our stack | Expected cost | Notes |
|---|---|---|---|
| Night sky | Gradient sky dome mesh (fog applies) or a night HDRI | ≈ 0 | `scene.background` is not fogged; a dome is, so the horizon blends |
| Fog | `FogExp2`, colour matched to the horizon | ≈ 0 | Hides the city's edge; tunable per tier |
| Height fog / haze layers | A fog chunk override (`onBeforeCompile`, the pattern `cycle-model.ts` and `walls.ts` already use), density by height | small, per pixel | The BR2049 look in one shader line |
| City near (≤ 40 tiles) | 4–6 modular tower types, one `InstancedMesh` each, emissive windows offset per instance | 4–6 draws | Instancing is per mesh; split by sector or try `BatchedMesh` if culling matters |
| Skyline (40–300 tiles) | Layered silhouette cards or extruded boxes, emissive window texture, faded by fog | 1–3 draws | Mind the depth limits in 2.C.4 |
| Landmarks | 2–3 hero GLBs, turning parts animated in code | 2–6 draws | The only expensive models |
| Flying traffic | 30–60 instances on looping Catmull-Rom splines, matrices from time, additive trail ribbons | 2–3 draws | Decor only; seeded, so every player sees the same sky |
| Lights | No sun shadows at night: a moon or sky light, IBL from a night environment, emissive everything else | removes the shadow pass | Cars grounded by underglow decals instead of shadow maps |
| Underglow | One instanced additive quad per car on the road, in slot colour | 1 draw | Identity cue and "light on wet road" at once |
| Materials | `MeshStandardMaterial`; `MeshPhysicalMaterial` with clearcoat for enamel livery if the meter allows | per pixel | Physical costs more; measure |
| Wet road | Low roughness + normal map + night IBL first; then `Reflector` at ¼ resolution, the arena's pattern, high tier only | reflector ≈ one more scene pass at ¼ resolution | Reflect only emissive layers to keep it cheap |
| Particles | Thruster trails (slot colour), rain streaks around the camera, cyan sparks | 2–3 draws | The existing pool; add a colour attribute |
| Post | Composer: RenderPass → UnrealBloom → LUT grade (three's `LUTPass`) → OutputPass; vignette and grain | plan 22 measured the composer itself at +0.54 ms at dpr 1 with MSAA | MSAA rule and traps already documented (plans 16, 22) |
| Not recommended | SSAO/GTAO (measured, rejected in plan 22), SSR, volumetric raymarching, real-time point lights per car | — | Cost without a visible result |

### Reference images

Freely licensed photographs, used here with attribution. Film and game stills are copyrighted, so
they are linked, not copied. Collect them in a private moodboard outside the repository.

| | |
|---|---|
| ![Gate Tower Building, Osaka](images/ref-gate-tower-osaka.jpg) | ![Multi-level bridge, Shanghai](images/ref-shanghai-interchange.jpg) |
| **An expressway through a building.** Gate Tower Building, Osaka: the main straight's landmark. Photo: Kimon Berlin, [CC BY-SA 2.0](https://commons.wikimedia.org/wiki/File:Gate_Tower_Building_(8982737358).jpg). | **An elevated deck at night,** its edge drawn by light, with structures stacked above and below. Shanghai. Photo: public domain, [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Multi-level_Bridge_in_Shanghai.jpg). |
| ![Barbican Estate, London](images/ref-barbican.jpg) | ![Prague astronomical clock](images/ref-prague-orloj.jpg) |
| **Brutalism at human scale:** concrete, repetition, walkways. Barbican Estate, London. Photo: Julian Herzog, [CC BY 4.0](https://commons.wikimedia.org/wiki/File:Barbican_Estate_City_of_London_2026_08.jpg). | **A mechanism as architecture,** the Syberia idea in the real world: the first corner's landmark. Prague Orloj. Photo: Jorge Láscar, [CC BY 2.0](https://commons.wikimedia.org/wiki/File:Lascar_Old_Town_Hall_(Staromestsk%C3%A1_radnice)_and_Astronomical_Clock_(Orloj)_(4501597341).jpg). |

Linked references:

- Blade Runner 2049: the production designer on the "brutal" world, its architecture and the
  spinner, in [American Cinematographer, "Designing the Future"](https://theasc.com/articles/blade-runner-2049-designing-the-future);
  [the film's concept artists](https://www.motionpictures.org/2017/11/meet-blade-runner-2049-concept-artists-who-helped-create-years-most-visually-stunning-film/);
  [Framestore on the spinner and the city](https://lbbonline.com/news/electric-dreams-framestores-creative-journey-to-blade-runner-2049).
- Wipeout: [BFI, "30 years of Wipeout"](https://www.bfi.org.uk/features/30-years-wipeout-futuristic-racing-game-that-caught-rave-musics-slipstream);
  [Creative Review, an oral history](https://www.creativereview.co.uk/an-oral-history-of-wipeout/);
  the art book *WipEout Futurism* ([Creative Boom review](https://www.creativeboom.com/resources/wipeout-futurism-is-the-definitive-illustrated-history-of-the-cult-videogame/)).
- Syberia (Benoît Sokal): [Wikipedia](https://en.wikipedia.org/wiki/Syberia_(video_game)): the
  automatons and the architecture.
- Fallout 2: [Wikipedia](https://en.wikipedia.org/wiki/Fallout_2): retro-futurist object design.
- Cyberpunk 2077: [Wikipedia](https://en.wikipedia.org/wiki/Cyberpunk_2077): layered city
  infrastructure and vehicles.
- Syd Mead, the visual futurist behind the original spinner:
  [Wikipedia](https://en.wikipedia.org/wiki/Syd_Mead).
- HexGL, the proof that three.js carries an anti-grav racer in a browser:
  [hexgl.bkcore.com](https://hexgl.bkcore.com/).

---

## 4. AI 3D generation: what exists in November 2026

Sources are listed at the end. Licences change; read the current text before anything ships.

| Tool | Kind | Licence for our use | Runs on the owner's M2? | Output | Topology control | Fit |
|---|---|---|---|---|---|---|
| **TRELLIS.2** (Microsoft) | Open, 4B parameters, image → 3D | Code and weights MIT. Its texture path uses **nvdiffrast, licensed for non-commercial (research or evaluation) use only** | Officially no: Linux, NVIDIA, 24 GB or more. A community Mac port runs on Apple Silicon (24 GB+ unified memory recommended), slowly, and without texture baking | GLB with PBR (base colour, roughness, metallic, opacity), up to 4K textures | Remesh and decimation targets in the export | Best open quality to try. Use a rented GPU or a hosted demo. Fine while the game is non-commercial; recheck if it ever earns |
| **Hunyuan3D 2.1** (Tencent) | Open weights, shape + PBR texture | Community licence: **does not apply in the EU, UK or South Korea, and forbids displaying its Output outside that territory.** Separate licence above 1 M MAU | No (CUDA; 29 GB VRAM for shape + texture) | Mesh + PBR | — | **Risky for us:** a browser game is displayed worldwide, EU included. Avoid for shipped assets |
| **Hunyuan3D 2.5 / 3.x** | Hosted only | Separate terms; unclear for the EU/UK/KR | Web | Mesh + PBR | — | Same territorial doubt; not recommended until clarified |
| **Meshy** | Hosted | Free plan: CC BY 4.0, commercial use with attribution. Paid: no attribution | Web | GLB/FBX, PBR, UVs | Remesh to a target count, optional quads | Strong all-rounder for props and buildings |
| **Tripo** | Hosted | Sources conflict on the free tier; Tripo's own help says paid plans carry commercial rights | Web | GLB, PBR | not verified | Fast; take a paid month if used |
| **Rodin Gen-2.5** (Hyper3D) | Hosted | Commercial rights on paid tiers (verify the tier); downloads cost credits | Web | One GLB with PBR | **Quad presets: about 4 k, 8 k, 18 k, 50 k faces** | Best fit for hard-surface vehicles at a game budget |
| **Step1X-3D** | Open | Apache 2.0 | No (≈ 27–29 GB) | Watertight mesh + texture | — | Permissive alternative to Hunyuan |
| **TripoSG** | Open | MIT | Possible (≈ 8 GB), geometry only | Mesh, no texture | — | Shape only; texture elsewhere |
| **SAM 3D Objects** (Meta) | Open | SAM licence; read the end-use terms | — | Reconstructs objects from photos; secondary sources describe splat-first output | — | Not for clean game meshes without conversion |

What these tools do to hard-surface models, in practice:

- **Geometry.** Silhouettes and big forms are good. Edges come out soft and panel lines melt.
  Symmetry is approximate. Text and logos become garbage, so they are added afterwards as decals.
  Hence the recommendation of chunky shapes.
- **UV.** Usually an automatic atlas: correct, but fragmented and wasteful. Fine for distant
  props. A hero car wants a re-unwrap so the livery region is clean.
- **PBR.** Metallic-roughness maps are now standard. Lighting is often baked into the base colour
  (fake highlights and shadows) and needs a cleanup pass.
- **Optimisation.** Raw outputs run from hundreds of thousands to a million triangles. A target
  preset (Rodin's 4 k or 8 k, Meshy's remesh) or Blender decimation brings them to budget. A
  normal bake from the dense mesh keeps the detail.
- **Animation.** Not needed for vehicles: hover, banking and turning parts are procedural. The
  auto-rigging these tools offer is for characters. Skeletal animation does not combine with our
  instancing anyway.
- **Commercial use.** The project is personal and free today. If that changes: TRELLIS.2's
  nvdiffrast dependency, Hunyuan's territory clause and every free tier need a second look.
  Record each generated asset's tool, plan and licence in `CREDITS.md`, as the Kenney and Poly
  Haven assets are now.

---

## 5. Asset production pipeline

```
Concept art ──► 3D generation ──► Blender ──► glTF ──► gltf-transform ──► three.js
(AI image,       (2 tools on the   (budget,   (named    (meshopt, KTX2,     (useLoader + Meshopt/KTX2
 paint-over of    same concept,     UV, bake,  parts)    resize, validate)   decoders → bake →
 our own shots)   keep the best)    orient)                                  InstancedMesh)
```

1. **Concept.**
   - Generate or paint the target frames by **painting over our own screenshots**, image-to-image
     from `images/current-bend-chase.jpg`. The style is then judged at the real camera and framing,
     not in a poster.
   - For each vehicle, make a clean three-quarter view on a neutral background. Add front, side and
     back views where the tool accepts several images. No text, no logos, even lighting.
2. **Generation.**
   - Feed the same concept to two tools (for example Rodin at the 8 k quad preset and TRELLIS.2 on
     a rented GPU) and keep the better one.
   - Buildings and flying traffic take the cheapest route: Meshy or Rodin at 4 k or less.
3. **Blender.**
   - Scale and orient: +z forward, origin at the centre of the footprint on the ground.
   - Bring the mesh to budget by decimating, or keep the preset.
   - Split it into the material contract below.
   - Re-unwrap the livery region and bake the dense mesh's normals and AO into the low one.
   - Strip baked lighting from the albedo.
   - Paint an emissive mask for thrusters and strips.
4. **Export** to glTF binary with named materials.
5. **gltf-transform**: dedup, weld, meshopt geometry compression, KTX2 textures (ETC1S for colour,
   UASTC for normal and ORM; it shells out to KTX-Software), textures resized to 1024. Then the
   Khronos glTF validator.
6. **three.js.**
   - Add `MeshoptDecoder` and `KTX2Loader` to the `useLoader` call, an addition and not a
     restructure.
   - Bake as `bakeCar` does: per material → `InstancedMesh`.
   - A unit test loads the GLB and asserts the contract.

**The car's asset contract,** checked by a test so it is a gate and not a guideline:

| Rule | Value | Why |
|---|---|---|
| Footprint | length ≈ 0.3 tile, width ≈ 0.13 tile after scaling (about 2.3 : 1) | The collision capsule is 0.13 tile wide and 0.3 long; a car drawn wider sinks into barriers (`CAR.widthScale`) |
| Orientation | +z forward, origin at the footprint's centre on the ground | `carYaw` and `bakeCar` assume it |
| Materials | `livery` (white base, tinted per slot), `body` (untinted), at most one more | Each material is one draw call per frame for all 20 cars |
| Triangles | 3–6 k (the Kit's car is 1.4 k) | 20 cars × 6 k = 120 k, without shadows at night |
| Textures | one 1024² set: base colour, ORM, normal, emissive; KTX2 | ≈ 1 MB of GPU memory per map with ETC1S/UASTC instead of 4 MB raw |
| File | ≤ 600 KB GLB | Today the whole race downloads 3.1 MB |

Budgets for the rest: flying traffic 300–1,000 triangles, one material, a shared 512² atlas; tower
modules 200–2,000 triangles each over one shared atlas with emissive windows; two or three
landmarks at 10–30 k triangles and 2048² each. The total race download target is **≤ 10 MB**.
Cloudflare's free plan serves static assets without a request charge, with a 25 MiB per-file and
20,000-file limit, so this is not a hosting problem.

---

## 6. Arcade mechanics: what exists and what would be new

Not a design: an inventory, so that the visual prototype does not paint us into a corner.

| Mechanic | Already there | New work | Server or protocol? |
|---|---|---|---|
| **Boost** | The light cycles' boost (`boostTicks: 20`, `boostCooldownTicks: 80` in `cycles/config.ts`) as a pattern for rules, input and HUD; the race's speed model (`accel`, `topSpeed`) | A boost state and a cooldown per car; an input bit; a flag bit for "boosting" so every client draws it | Yes. The input mask allows four bits today and the protocol refuses the rest |
| **Pickups** | The track's piece list and the rules' track walk (positions along the track); `state.seed` for deterministic placement | Pickup entities and respawn; a "picked up" event | Yes |
| **Shooting, rockets** | Capsule collision, Ericson's closest points between segments (`capsule.ts`), usable as a swept projectile test; spatial bins (`bins.ts`) | Projectile state, or an analytic projectile (spawn tick, origin, velocity) that clients draw the way particles are drawn: in the shader, from the spawn | Yes. The analytic form costs one event per shot on the wire |
| **EMP** | Distance checks in the rules; the `TOUCHING` burst pattern in `race-effects.ts` for the one-shot visual | An area effect and a stun state | Yes |
| **Damage** | Per-instance colour (`setColorAt`) for a damage tint; the particle pool for smoke | Health per car; a slow-down or respawn rule | Yes. A flag bit or a small field |
| **Collision VFX** | Already wired: `AT_WALL` and `TOUCHING` flags drive sparks; sound exists | Better sparks, an impact flash, camera shake | **No.** Client only, available now |
| **Events** | The race delta's `events` array (lap events today) | `hit`, `pickup`, `boost` events for one-shot effects and sound | Yes, additive |

Two cautions:

- **Feel.** The client renders about one tick plus 60 ms in the past and has no prediction. Weapons
  and boosts will feel late in the same way the light cycles' turns do: measured over the real
  network on 30 October 2026, a turn landed 1.0–1.4 cells after the place it was pressed. The same
  fix applies when it is designed: own-car extrapolation.
- **Discipline.** Bots need to use any new item. Purity and complexity tests keep the rules
  honest.

---

## 7. Technical risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Phones cannot hold the new look | Unknown, which is the problem | High | Phase 0 measures a real phone first; quality tiers; dpr capped at 1.5 on phones; half-resolution bloom |
| Fill rate: bloom, fog, transparent rain and trails at dpr 2 | Medium | Medium | Count overdraw; rain only near the camera; the meter at dpr 1 and 2 every phase |
| AI car quality (soft edges, baked lighting, messy UV) | High for sharp designs | Medium | Direction C's chunky forms; quad presets; Blender cleanup; fallback: a car built from primitives in code like `cycle-model.ts`, or a CC0 kit |
| Licences (Hunyuan territory, nvdiffrast, free tiers) | Medium | High if the game earns | Choose tools per section 4; record every asset in `CREDITS.md` |
| Gameplay readability lost to darkness, haze or bloom | Medium | High | Readability rule (section 3); a blind check of chase shots; the edges and rails stay the brightest lines |
| Camera clipping into near architecture and tunnels | Medium | Medium | A clearance corridor; measure the camera's off-centre distance first |
| Depth fighting on far geometry | Low–medium | Low | No coplanar far faces; reversed float depth as a fallback (plan 20) |
| Hitches as new shaders compile | Medium | Medium | `compileAsync` during the countdown |
| Download size and first load | Medium | Medium | meshopt + KTX2; decor in its own `Suspense`; ≤ 10 MB target |
| Composer traps | Known | Low | Plans 16 and 22 record them; reuse the arena's composer |
| Style drift into "neon on Kenney" | Medium | High (the owner's stated worry) | Phase 1 fixes the style frames before any asset work; every phase is compared with them |
| Scope creep: a city is infinite | High | High | One stretch only (the main straight and the first corner); haze hides the rest |

---

## 8. The experiment: "Cyberpunk Ring Racing — Visual Prototype"

The goal is one convincing stretch of the Ring, not the whole game. Each phase ends with:

- shots from the same six viewpoints as section 1 (the script exists);
- the frame meter at dpr 1 and dpr 2;
- a keep-or-drop decision.

Nothing in `packages/**` or `src/worker` changes in any phase.

| Phase | What | Visible result | Gate | Complexity |
|---|---|---|---|---|
| **0. Baseline** | Measure today's race on a real mid-range Android and an iPhone. Phones need a touch or URL toggle for the meter, which is a small UI change; the GPU timer may be missing on iOS, so fall back to frame time. Add `compileAsync` warm-up | Numbers | A known phone budget exists | **S** (≤ 1 day) |
| **1. Style frames** | Moodboard; 3 paint-overs of the bend and verge shots in direction C; palette; the car's concept views | 3 target frames | The owner picks one; it becomes the yardstick | **S–M** (1–3 days, mostly the owner's eye) |
| **2. Night and atmosphere on today's track** | Gradient sky dome; `FogExp2` + height haze; a race composer (bloom → LUT → output) on the arena's template; barriers → lit rails; road → wet-dark material; no sun shadows; car underglow decals | The biggest jump per hour: same geometry, new mood | M2 dpr 2 ≤ +2 ms; phone holds 60 fps or drops a tier | **M** (2–4 days) |
| **3. Hero car** | Concept → 2 generators → Blender → contract test → meshopt/KTX2 → `bakeCar`; hover bob, bank and pitch in `poseCars`; slot-coloured thruster trails (colour attribute in the pool) | Twenty characterful hover sleds | Contract test green; ≤ 6 k triangles; ≤ +0.5 ms | **M–L** (3–7 days) |
| **4. One dressed stretch** | Ribbon track generator (section 2.C.1) for the whole Ring; along the main straight and first corner: the gate building, the clock landmark with turning gears, gantries; instanced towers; skyline cards; megastructure silhouettes; 40 flying cars on splines | The place has an identity | ≤ 10 MB total; calls bounded; M2 dpr 2 ≤ 6 ms | **L** (1–2 weeks) |
| **5. Reflections and one or two effects** | `Reflector` at ¼ resolution on the deck (high tier only); boost look from speed alone (FOV kick, speed lines, trail intensity); a stronger contact flash and cyan sparks on `TOUCHING` | Wet neon road; speed you can feel | Each effect kept only if visible in the shots and ≤ +1 ms | **M** (2–4 days) |
| **6. Verdict** | Side-by-side with section 1; measurements on M2 and phones; an Opus review of the code; the decision on what becomes the real race | A document like this one, with after-shots | Section 9 | **S** |

**Order of value.** Phase 2 alone changes the picture more than any single asset, costs nothing in
downloads and needs no AI pipeline, so it goes first after the style is fixed. Phase 3 tests the
pipeline on one asset before phase 4 bets on many.

Each implementation phase follows the project's workflow: a plan, `prototype-before-planning` for
the risky seam, Sonnet implementers, `verify-visually`, an Opus review, a `--no-ff` merge. Pushing
stays the owner's call.

---

## 9. Success criteria

1. **It looks authored.** Shown the six after-shots next to section 1's, people who have not seen
   the project describe a place and a style ("a race on the roof of a clockwork city"), not
   "a racing game with neon". The phone screenshot holds the same style.
2. **It still reads as a race.** In the chase view the road edge, the rails, the slow verge and
   every car's slot colour can be named at a glance. The race's e2e tests and the bots' lap times
   are unchanged, because the rules are.
3. **It runs.**
   - M2 Pro, 20 cars: GPU median ≤ 6 ms at dpr 2, p95 ≤ 8 ms (today 2.6).
   - A mid-range phone holds 60 fps at its tier.
   - Draw calls stay bounded and do not grow with players; the CI gate gets a new number, set on
     purpose.
4. **It loads.** The race downloads ≤ 10 MB compressed (today 3.1 MB), and decor never delays the
   countdown.
5. **The pipeline works.** One car goes from concept to the game in two days or less of work, with
   its licence recorded and the contract test green.
6. **The architecture is untouched.** No diff in `packages/game`, `packages/protocol` or
   `apps/game/src/worker`.

---

## Sources

AI 3D tools and licences:
- [microsoft/TRELLIS.2](https://github.com/microsoft/TRELLIS.2): MIT; Linux and NVIDIA ≥ 24 GB; PBR GLB; generation times
- [NVlabs/nvdiffrast LICENSE](https://github.com/NVlabs/nvdiffrast/blob/main/LICENSE.txt): "non-commercially … research or evaluation purposes only"
- [trellis-mac](https://github.com/shivampkumar/trellis-mac/wiki) and [a hands-on test on an M1 Max](https://lilting.ch/en/articles/trellis2-m1-max-hands-on): the Apple Silicon port
- [Tencent-Hunyuan/Hunyuan3D-2.1](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1) and its [LICENSE](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1/blob/main/LICENSE): territory excludes the EU, UK and South Korea; 1 M MAU; VRAM figures
- [Hunyuan3D versions compared](https://triposr.org/blog/hunyuan3d-versions), [Hunyuan3D EU/UK caveat](https://respawnstack.com/tools/hunyuan3d)
- [Meshy pricing and licences](https://docs.meshy.ai/en/webapp/pricing), [Meshy commercial use](https://help.meshy.ai/en/articles/9992001-can-i-use-my-generated-assets-for-commercial-projects)
- [Tripo: commercial use](https://www.tripo3d.ai/help/privacy-policy/how-to-use-tripo-models-commercially), [Tripo free plan](https://www.costbench.com/software/ai-3d-generation/tripo-ai/free-plan/)
- [Hyper3D pricing](https://hyper3d.ai/pricing), [Rodin Gen-2 topology presets](https://runware.ai/docs/models/hyper3d-rodin-gen-2/guides/topology-and-polygon-budget), [Rodin model notes](https://help.scenario.com/en/articles/rodin-hyper3d-models-the-essentials/)
- [Step1X-3D paper](https://arxiv.org/pdf/2505.07747), [TripoSG paper](https://arxiv.org/pdf/2502.06608), [an open-model overview](https://app.cinevva.com/guides/ai-3d-model-generators)
- Tool roundups, treated as directional: [Meshy's blog](https://www.meshy.ai/blog/best-ai-tools-for-3d-game-assets), [inker.si](https://inker.si/blog/best-ai-3d-model-generators-2026), [3D AI Studio](https://www.3daistudio.com/blog/best-3d-model-generation-tools-2025-comparison)

Web delivery:
- [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [pricing](https://developers.cloudflare.com/workers/platform/pricing/), [static asset limits changelog](https://developers.cloudflare.com/changelog/2025-09-02-increased-static-asset-limits/)
- [glTF compression with Draco, meshopt and KTX2 in three.js](https://jvinhit.github.io/blog/threejs-16-gltf-compression-draco-meshopt-ktx2/)
- [HexGL](https://hexgl.bkcore.com/)

Art references: linked in section 3.

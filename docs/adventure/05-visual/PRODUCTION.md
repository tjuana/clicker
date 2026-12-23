# VIS-00 · Mac production capabilities

[Research](RESEARCH.md) · [Local studio](../workflow/MEDIA.md) · [Engine review](../04-engine/REVIEW.md)

**Current reading guide.** Sections 1–7 capture the initial inventory before Blender installation. Section 8 records successful validation after installation. These are historical observations from December 19, 2026. VIS-01 was not started.

The inventory used origin/main b57311e3bfcc5cfa7bb3c6f847ac8c07c2d17e57. Applications and commands were checked on the owner's Mac, installed dependencies in the primary worktree and project versions in the new worktree. No packages were installed there. The inventory itself involved no rendering, scene creation, model generation, MCP connection or performance tests.

**Initial conclusion.** Organization, manual editing, GLB inspection, existing game capture in a prepared environment and numerical frame comparisons were available. Blender was the only application needed for the initial pipeline test. Representative frame cost, manual refinement speed and production repeatability remained unknown.

## 1. Verified setup

| Resource | Observation | Implication |
|---|---|---|
| MacBook Pro Mac14,10 | macOS 15.7.4, Apple M2 Pro, 12 CPU cores (8+4), 19 GPU cores, Metal | Meets [Blender requirements](https://www.blender.org/download/requirements/). Verify Cycles Metal in the installed build |
| Memory | 16 GB unified CPU/GPU memory | DCC tools, local generation, browser and video editing compete for memory. Separate heavy stages and monitor memory pressure and swap |
| Disk | About 64 GiB available on a 460 GiB volume | Duplicated originals and sequences add up. 300 uncompressed 1920×1080 RGBA8 frames take about 2.32 GiB before additional layers |
| Environment | Python 3.12.5, Node 22.22.2, pnpm 12.4.1, Xcode, Chrome and Safari | System Python can handle inventories and orchestration. Blender determines its embedded Python version |

Checks used system_profiler, sw_vers, df, application and Homebrew directories, Spotlight, PATH, active Python modules, local packages and public project assets. A missing tool could still exist in another venv, external drive or cloud subscription. Presence alone establishes neither licensing nor macOS permissions or network model access.

## 2. Production options at inventory time

| Area | Available | Needs and limits | Automation | Human work |
|---|---|---|---|---|
| References and 2D | Figma, GIMP, Preview, sips | Basic sorting and processing need no installation. Review rights separately | Dimensions, previews, hashes and version names | Selection, composition, meaning and permitted use |
| Blender and Python | Blender.app, blender on PATH and bpy in active Python initially absent | [Apple Silicon Blender](https://www.blender.org/download/) includes CLI and embedded Python | Files, parameters, batch rendering and export after installation | Review scripts, output and acceptable complexity |
| Procedural geometry | Three BufferGeometry, merging and instancing | BMesh and Geometry Nodes need Blender. Check geometry growth from repetition and modifiers on export | Dimensions, module grids, placement rules and seeded variation | Silhouette, rhythm, scale, UVs and topology |
| GLB and glTF | GLTFLoader, GLTFExporter in installed Three. Standard Python reads GLB headers and JSON | Standalone gltf-transform, gltfpack, gltf-validator and assimp absent from PATH. Specialized validation optional | Inventory, texture references, sizes, clip detection and Blender export | Units, axes, pivot, import and visual checks |
| Textures and materials | GIMP, sips, JPEG, PNG, HDR, normals, PBR and packaged KTX2Loader | Baking requires Blender. No toktx or basisu found. Loading and encoding are separate | Size and reference checks, batch conversion and baking | Seams, readability, color spaces and material fidelity |
| Characters and animation | Programmatic transforms, Three clips and AnimationMixer | Rigging and clip preparation require DCC tools. Inspected GLBs lack skeletal examples | Timing, keys, naming, durations and loops | Weights, deformation, motion, foot contact and acting |
| AI production | Author can provide external results and prompts. Active Python lacks torch, diffusers, PIL, numpy, cv2, trimesh and pygltflib | Local generation unconfirmed. Text-to-Blender Python works without a local neural model | Parameterized script variants, settings logs and structural checks | Selection, rights, continuity and artifact removal |
| Cameras and staging | FOV, position, lookAt, smoothing, perspective and orthographic APIs | Blender storyboards require Blender. Interactive editing needs dedicated implementation | Pose, path, rotation and fixed shots | Focus, pacing, handoff and occlusion review |
| Prerender, video and audio | FFmpeg/ffprobe 8.0.1, iMovie, QuickTime Player, VLC, GarageBand. FFmpeg lists VideoToolbox H.264, HEVC and ProRes | Offline .blend rendering requires Blender. Codec listings cannot guarantee acceleration for every setting | Frame sequences, timed edits, metadata and previews | Direction, mixing, synchronization and compression quality |
| Capture and comparison | Playwright, screencapture, FFmpeg blend, SSIM and PSNR | New worktree lacks installed dependencies. Adventure has no capture script. ImageMagick absent from PATH and optional | Repeatable capture, paired differences and metrics | Baseline approval and interpretation |

The main dependency tree included meshoptimizer, draco3d and sharp. Their presence alone establishes neither a pipeline command nor decoder integration.

## 3. Existing Clicker resources at the baseline SHA

- [Public assets](../../../apps/game/public/) included 17 files totaling 3,734,685 bytes excluding CREDITS.md. Ten GLBs comprised rally, five Kenney models, the Monolith car and three architectural modules. Other files included a palette PNG, four JPEG maps, HDR sky and WAV. All ten GLB JSON chunks had absent or empty skins and animations arrays. Check [credits](../../../apps/game/public/race/CREDITS.md) and per-file provenance.
- [Road geometry](../../../apps/game/src/client/scene/road.ts), [environment assembly](../../../apps/game/src/client/scene/monolith.tsx) and [chassis](../../../apps/game/src/client/scene/flight.tsx) illustrate shape generation, modular placement and moving parts. Reuse principles while keeping the new design open.
- [Race](../../../apps/game/src/client/scene/race.tsx) updates its chase camera in useFrame. [Cycles](../../../apps/game/src/client/scene/cycles.tsx) controls orientation and position separately and updates the world matrix for reflection. Staged shots need a single camera owner to prevent tracking from overwriting the pose. No shared editor for shots, cuts or a controlled timeline appeared in reviewed scenes. Check framing, FOV and orientation against landmarks when exchanging cameras.
- The [direction archive and volume test](../../research/clicker-visual-reference-archive.md), [visual exploration](../../research/cyberpunk-racing-visual-direction.md), [Phase 0](../../research/phase-0-mobile-baseline.md) and [Phase 1](../../research/phase-1-style-frames.md) demonstrate same-view comparisons. [Plan 22](../../superpowers/plans/2026-10-30-plan-22-ao.md) documents a rejected effect. The [audit register](../../research/audits.md) lists measurement limits. These sources contain no Blender render measurements.

## 4. AI → Blender Python → Render → Visual Review → Correction → Export → Three.js

Proposed sequence at inventory time. See §8 for the subset exercised.

1. **AI.** Define material ID, constraints, dimensions, inputs and allowed output paths. Request readable scripts and parameters. Check imports, writes, network isolation and unintended external dependencies. Version approved text in Git.
2. **Blender Python.** Use a fresh process per version. The [CLI](https://docs.blender.org/manual/en/5.1/advanced/command_line/arguments.html) supports background operation, factory settings, disabled auto-run and a Python error exit code. Set options before script execution. Embedded bpy runs inside Blender. [BMesh](https://docs.blender.org/api/5.0/bmesh.html) gives explicit mesh control. [Geometry Nodes](https://docs.blender.org/manual/en/latest/modeling/geometry_nodes/instances.html) supports editable rules and instances. Keep editable originals separate from exports. Disabling auto-run does not isolate explicitly executed Python.
3. **Render.** Record Blender version, device, renderer, resolution, camera, exposure, color transform, seed and samples. Compare EEVEE and Cycles costs. [Cycles supports Metal](https://docs.blender.org/manual/en/5.1/render/cycles/gpu_rendering.html). Verify actual device, first and repeated frame times and peak memory. Write numbered frames for recovery, assemble with FFmpeg and separate preparation from playback time.
4. **Visual review.** Compare identical viewpoints numerically. The author assesses K1–K6. Check scale, missing materials, seams, flicker, deformation and lighting direction. AI can suggest causes and fixes from an authorized frame.
5. **Correction.** Test one cause per iteration. Write a new version. Time manual fixes and regeneration. Preserve hand edits separately in source or parameters to survive reruns.
6. **Export.** For [glTF 2.0](https://docs.blender.org/manual/en/5.1/addons/import_export/scene_gltf2.html) agree on meters, axes, transforms, object names, UVs, normals and frame range. Start with portable Principled BSDF parameters. Arbitrary nodes, procedural materials, constraints, compositing and Blender lights may differ in browsers. Bake maps or keys where needed. Check rest pose, bone hierarchy and clip format. Keep exports local.
7. **Three.js.** In isolation use [GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html), verify bounds, pivot, materials and clips, play required animation and reproduce camera pose. Compare a browser frame against the reference under fixed lighting and tone mapping. Check load delay, size, frame time and resource disposal. Decide integration separately.

**Reproducibility.** A clean run from agreed inputs should produce expected objects, dimensions and clips. Record discrepancies and manual steps. K7 and K8 prioritize a parameter change and cost of repeat production over one successful frame. GPU renders need not be bit-identical across systems.

## 5. Blender MCP and direct Python CLI

Comparison uses [community project ahujasid/mcp-for-blender](https://github.com/ahujasid/mcp-for-blender), formerly blender-mcp. Verify the third-party integration's client availability and permissions separately.

| Criterion | Blender Python CLI | Blender MCP |
|---|---|---|
| Installation | Blender and reviewed script | Blender, compatible add-on, MCP server and client setup. Recommended uvx launch also needs uv. Neither uv nor uvx found on PATH |
| Workflow | Fresh state, headless batches | Local socket and add-on control a running Blender session, convenient for an open scene |
| Replay and debugging | Version scripts, arguments, logs and exit codes | Prior actions and selection affect state. Script important steps and repeat from clean startup |
| Verification | Saved frames, metrics, export and stage checks | Interactive inspection and correction depend on client tools. Record reproduction parameters for accepted frames |
| Risks | Python has process permissions and can modify files. Review code and isolate output | Additional process connection, command execution, third-party dependencies and possible data transfer. Check telemetry, network permissions and image consent |
| Best use | Repetition, consistent parameters and batch export | Frequent open-scene adjustments where time saved justifies connection maintenance |

**Evaluation proposal.** Start with minimal installation. Consider MCP once interactive editing demand is clear. Compare correction time, manual steps and repeatability after restart on the same operation. Review add-on code and version, use a copy, restrict access to local connections and disconnect afterward. Keep unreviewed commands away from original work. Production technology remains open.

## 6. Capture and comparison

[Measurement configuration](../../../apps/game/playwright.measure.config.ts) sets Chromium Metal, 1280×760, DPR 1/2. [frame.measure.ts](../../../apps/game/measure/frame.measure.ts) measures Race and Cycles. [shots.measure.ts](../../../apps/game/measure/shots.measure.ts) captures Cycles chase and turn at DPR 2. Room seeds vary and bots move differently. Suitable for manual comparisons, these runs would introduce noise into strict full-frame pixel regression.

For future tests fix browser version, GPU, buffer dimensions, camera state, simulation time, seed and texture readiness. Match sizes and color spaces. [Playwright](https://playwright.dev/docs/test-snapshots) supports snapshots. Check baseline locations before use to keep research imagery out of Git. Alternatively compare two local PNGs externally with FFmpeg using a difference map and SSIM/PSNR. Derive thresholds from repeated runs of one build. Compare meaningful Blender and browser regions. Small pixel differences alone cannot establish artistic quality.

## 7. Original installation recommendations

1. **Initial test, since completed.** Install stable supported [Blender](https://www.blender.org/download/) for macOS Apple Silicon in /Applications and record version. No separate system Python, pip bpy or add-ons needed.
2. **As needed.** Consider glTF Validator for delivery checks, glTF Transform or Meshopt for complex exports and KTX-Software for textures. Check decode costs and quality first.
3. **Deferred.** MCP, local generative models and additional paid tools depend on demonstrated bottlenecks in repeat production.

CLI version, embedded Python, glTF exporter registration and Metal availability can be checked without building a scene. Q15, Q02, shot design and VIS-01 launch remain separate author decisions.

## 8. Technical validation after installation · December 19, 2026

Both trials used the Mac in §1, Blender 5.3.1 arm64, embedded Python 3.13.13 and existing primary-worktree dependencies. Browser checks used Chromium 153.0.8010.12, ANGLE Metal on Apple M2 Pro and Three.js r186. No extra software was installed. Temporary scripts and results are local.

### 8.1. Initial cube trial · docs/adventure-spec-foundation

Blender build 6dba84d904e6 ran through `/Applications/Blender.app/Contents/MacOS/Blender` in background mode with factory settings, auto-run disabled and Python error exit code 1. User preferences were not saved.

In `.studio/experiments/VIS-00-blender-531/verified/`, `bash check.sh` runs CPU → PNG → export the same object → import in clean Blender → Three.js. Separate series used `bash run.sh cpu eevee metal`. Archive previous results before repeating because runs overwrite matching files and append JSONL records. browser.cjs paths assume the physical directory in the main worktree.

#### Cube rendering

Two render calls writing RGBA PNG at 384×256, eight samples, one camera and a point light. Cycles denoising was disabled. Process measurements from `/usr/bin/time -l` report peak RSS and memory footprint separately in MiB. Neither measures VRAM.

| Mode | First / repeat frame, ms | Process, s | RSS / footprint, MiB |
|---|---|---|---|
| Cycles CPU | 143 / 68 | 1.09 | 296 / 141 |
| EEVEE | 4192 / 211 | 5.43 | 319 / 1286 |
| Cycles Metal | 85308 / 450 | 86.74 | 533 / 5211 |

Cycles successfully rendered on the 19-core Apple M2 Pro GPU with METAL enabled and CPU disabled in the device list. The first separate Metal run with the original material took 94.6 s to save a frame. Two series overlapped. Compilation and resource contention are possible contributors, without separate profiling. Two cube frames cannot establish a renderer choice.

#### Exchange and image checks

Initially `diffuse_color` left GLB Base Color gray at 0.8. Setting Principled BSDF → Base Color explicitly preserved TestBlue linear components 0.08 / 0.32 / 0.70. A separate series exported 1,944 bytes in 102 ms and imported in 64 ms. Dimensions 2×2×2, 12 triangles and one material survived. Vertices increased from 8 to 24, consistent with face attribute splitting. An isolated `--version` call reported a nonblocking USD Arch_ValidateAssumptions cache-line size warning.

Blender Python reread PNGs and verified a nonempty alpha > 0.5 mask. Cycles CPU and GPU each had 28,614 object pixels and EEVEE had 28,590. Mean CPU and Metal RGB differed by less than 0.00001 per channel. CPU, EEVEE and browser frames also received visual review.

In the sequential test GLTFLoader loaded the local GLB in 11.2 ms. The browser reported one draw call, 12 triangles, 28,576 predominantly blue pixels and WebGL error 0. Rendering with readback and counting took 22.3 ms including CPU work. Browser lighting and color differed. Pixel equality was outside scope.

This trial covered one static object without textures, rig or clips. Complex scenes, animation transfer, baking and mobile devices remained untested. No artistic decisions or VIS-01 work followed from it.

### 8.2. Asymmetric transfer test · [Issue #4](https://github.com/tjuana/clicker/issues/4)

Documentation baseline e1cdc7e, branch docs/vis-00-issue-4. Blender reported background=true. Playwright fulfilled page requests from local files without model transfer over the network. All test materials stayed in the shared .studio.

Two series used distinct output directories. Each started a fresh Blender process for EEVEE, another for Cycles and export, another for import, and fresh Chromium. Blender used factory settings and removed startup objects. OS and driver caches persisted after earlier trials. These results cover repeat startup on this Mac, excluding first launch after installation.

#### Checks

- Blender camera at (5, −8, 6) aimed at (0, 0, 1), 50 mm lens and 36 mm sensor width. Three.js used matching vertical field of view 2 × atan(0.24), position (5, 6, 8) and target (0, 1, 0). Transparent RGBA 384×256. Blender used eight samples, Cycles without denoising.
- Two boxes. Blender Base dimensions (4, 2, 0.5), center (0, 0, 0.25). Marker dimensions (0.5, 0.5, 1.5), center (1, −0.5, 1.25). The offset reveals axis sign. Verified Z-up to Y-up as (x, y, z) → (x, z, −y). Three.js centers (0, 0.25, 0) and (1, 1.25, 0.5), dimensions (4, 0.5, 2) and (0.5, 1.5, 0.5). Blender reimport restored original centers and dimensions.
- Verified Principled BSDF names Blue and Red with linear Base Color [0.04, 0.18, 0.76] and [0.85, 0.06, 0.02] within 0.00001 using the §8.1 fix.
- Both Cycles processes detected METAL, selected GPU and disabled CPU in the device list. **Path tracing on** identified Apple M2 Pro, GPU 19 cores, Metal. CPU kernel initialization alone cannot identify the tracing device. EEVEE wrote PNGs. GPU utilization percentages were outside scope.
- Cycles runs exported only the two meshes, excluding lights and camera. Each GLB was 3,524 bytes with SHA-256 `1685fb91ee40bda13d02b685620ac5462a713ed6cb2a153304685d6866991b4f`. GLTFLoader loaded both objects with 24 triangles, two draw calls and WebGL error 0. At alpha > 127 each browser frame had 12,711 pixels with blue above red and 3,060 with red above blue.
- All three views showed the marker on the right near edge of the blue base. EEVEE showed smooth faces and a shadow, Cycles visible noise, the browser stronger blue and no shadow. Lighting, shadows and color transforms were uncalibrated. Comparing runs within each renderer, FFmpeg found identical RGBA8 pixels for EEVEE and Three.js. Cycles differed in one of 393,216 channel values by 1/255. PNG hashes can differ even with identical pixels.

#### Time and memory

Pairs give run one / run two. Internal timings used time.perf_counter and performance.now. Rendering includes PNG writing, browser GLB loading includes local request handling, and draw includes synchronous readback and pixel counting.

| Operation | Time, ms |
|---|---|
| EEVEE | 299.4 / 286.7 |
| Cycles Metal | 991.2 / 590.1 |
| GLB export | 195.0 / 72.4 |
| Blender import | 44.7 / 46.3 |
| GLTFLoader | 10.7 / 6.1 |
| Three.js draw and readback | 68.4 / 15.6 |

External measurements used `/usr/bin/time -l`. RSS and footprint are distinct process peaks in MiB. Do not sum them or interpret either as VRAM. Node figures exclude aggregate Chromium memory.

| Process | Total time, s | Max RSS, MiB | Peak footprint, MiB |
|---|---|---|---|
| EEVEE | 1.07 / 1.01 | 366 / 367 | 1217 / 1213 |
| Cycles + export | 2.02 / 1.39 | 660 / 635 | 5194 / 5168 |
| Import | 1.00 / 0.79 | 237 / 234 | 113 / 110 |
| Node with Playwright | 0.84 / 0.52 | 151 / 160 | 94 / 108 |

#### Local reproduction

From the primary worktree with existing dependencies and scripts, choose two unused directory names. Git excludes these temporary scripts and images. A new clone needs local test.py, run.sh and check.cjs from the experiment folder.

```sh
cd .studio/experiments/VIS-00-issue-4
bash run.sh run3 run4
for d in run3 run4; do
  (cd "$d" && /usr/bin/time -l node ../check.cjs >three.json 2>three.log) || break
done
shasum -a 256 run3/test.glb run4/test.glb
grep 'Path tracing on' run3/metal.log run4/metal.log
```

For each new directory run.sh invokes the following with mode set to eevee, metal and import in turn.

```sh
/usr/bin/time -l /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --disable-autoexec --debug-cycles --python-exit-code 1 --python ../test.py -- "$mode"
```

**Conclusion at #4.** No blocker for static transfer. Two simple runs cannot predict scene or phone performance. UVs, textures, skeletons and motion were outside this test. The next suggested check was a small UV control texture and orientation on import. See [research](RESEARCH.md) for subsequent #7 and #8 work. VIS-01 remains deferred.

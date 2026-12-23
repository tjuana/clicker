# ENG-01 · Existing engine evidence

**Document review completed December 19, 2026.** [Roadmap](../ROADMAP.md) · [Q01 and Q02](../QUESTIONS.md) · [Audit sources](../../research/audits.md). The goal was to identify a minimal lighting test. This review involved no new measurements, engine changes or visual prototype.

## Scope

Reviewed local documents and worktrees, path history via `git log --all`, snapshots via `git show`, and two external December 5–6 reports covering three modes. Test counts provided no performance evidence. Other conversations and the public build were outside scope.

| Historical snapshot | Scope |
|---|---|
| Local main, efaeb166c94eb7376436ea8e84c335af7b34f3bc | At review time 38 commits behind the local origin/main ref, with unfinished race edits and new assets. HEAD alone could not reproduce it |
| origin/main and fix-jitter-buffer worktree, b57311e | December audit baseline. Protocol v7 versus local main v5. Fix b57311e handles late updates |
| codex/host-menu, 607a715 | Separate prototype including race changes e7bdcc1. Keep Codex proto rows separate from baseline |

## Evidence for the gallery

| Area | Source and environment | Evidence and status | Application to VIS-01 |
|---|---|---|---|
| Camera and loading | [November audit](../../superpowers/specs/2026-11-03-engine-audit.md), 44ffc53. [Scene](../../../apps/game/src/client/scene/ring.tsx) and [preload](../../../apps/game/src/client/race-preload.ts) | All three snapshots have Canvas, perspective settings and DPR. Road geometry 4365e46 and scenery a0044e7 followed the audit and appear in b57311e history. Race warmup uses a specific asset list | Reuse camera setup and loading patterns. Lock the pose without vehicle tracking. Start with primitives |
| Lighting and materials | [Volume study](../../research/clicker-visual-reference-archive.md), de3bd5d, M2 Pro, Chromium Metal, DPR 1/2. [Plan 22](../../superpowers/plans/2026-10-30-plan-22-ao.md), corrections 41cd4ef | Simple race volumes fell within measurement noise while the background also changed. AO was measured and dropped. [Arena floor](../../../apps/game/src/client/scene/floor.tsx) uses reflection and blur, a different optical effect | Simple geometry can test composition. Moving caustics have unknown cost and impact. Avoid importing all arena effects |
| Frame and browser | [Phase 0](../../research/phase-0-mobile-baseline.md), November 3–4, M2 Pro, Chromium dev. Codex §5, b57311e, Chromium 153 Metal production | Phase 0 at 120 Hz had p50 frame intervals of 8.2–8.4 ms. December Race with 20 connections used about 1.08/2.29 ms GPU at DPR 1/2. Metrics and conditions differ. History includes recovery e15d193 and timing 1edcaca. [FrameMeter](../../../apps/game/src/client/scene/frame-meter.tsx) matches across all three snapshots | Reuse measurement method. Record buffer size and cold and warm starts separately. No physical phone result. Mark missing GPU timers unavailable |
| Input | Claude §3, Codex §4, b57311e, RTT models and local Chromium | Extra local car latency confirmed. b57311e adjusts buffering without adding prediction | Fixed shots need no network controls. Test handoff to free movement separately |
| Rooms, privacy, recovery | Codex §9 items 03–08, local workerd and WebSocket, b57311e. [Room adapter](../../../apps/game/src/worker/room.ts) | A socket received updates before join. Recovery canceled an active round. Later fixes unconfirmed | Omit rooms for lighting. Define recipients before private character data and specify recovery and saves before co-op in Q10–Q11 |

[Phase 1](../../research/phase-1-style-frames.md) shows how to compare alternatives from one in-game viewpoint. Adventure has its own direction in [world §§5–6](../03-narrative/WORLD_AND_NARRATIVE.md). Gallery, transition and duration remain proposals.

## Q01 conclusion

**Recommendation pending Q02.** The cheapest test is an isolated local frame using existing Three.js, R3F and available meter. Proposed reproducible setup is a clean b57311e snapshot and Chromium on M2 Pro without changing the existing worktree. This supports comparisons on one machine. Mobile suitability requires a physical device if mobile is mandatory.

**Key unknown.** Can a simple imitation of water light convince viewers on the chosen device? Hold view, exposure, scale and resolution constant. Compare static light with one animated light mask. Record gaze, desire to enter and incremental cost. Isolate one reason for failure before adding complexity. This is a [VIS-01](../05-visual/ROOM.md) hypothesis. Offline comparison, a second era and a cut remain separate options.

**Boundary.** The author accepted ENG-01. [VIS-00](../05-visual/RESEARCH.md) follows. Setup and mask remain optional. Engine migration, platform integration and old audit fixes fall outside this review.

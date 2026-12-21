# Clicker technical audit register

[Project map](../README.md) · Summary of existing work. Recommendations remain proposals. Assess applicability to each new game separately.

| Source | Scope and revision | Reusable evidence |
|---|---|---|
| [Engine audit, November 3, 2026](../superpowers/specs/2026-11-03-engine-audit.md) | main 44ffc53, graphics across three modes | Scenes, cameras, assets and extension points before new track geometry |
| Claude, December 5–6, 2026, external REPORT.md in clicker-audit-2026-12-06 | origin/main b57311e, network, performance, CI and cost | RTT models, jitter profiles, rules verification, protocols and raw data in bench/ and raw/ |
| Codex, December 6, 2026, external Clicker-Audit-2026-12-06.md and Clicker-Evidence-2026-12-06.zip | Baseline b57311e. Separate proto rows for codex/host-menu 607a715 | Local production client measurements, WebSocket, inventory, findings in §9 and discrepancy checks in §8 |

The owner holds external evidence. On the original Mac, find Claude's directory under home and search for Codex filenames under `~/.codex/visualizations/`. Other machines need copies or persistent storage. If raw data is missing, attribute the summary. Never present it as a new measurement.

## December findings in agreement

- On b57311e the local car shared the opponents' interpolation buffer. Codex measured 103–139 ms locally from throttle to draw submission, excluding display time. Both authors propose testing local prediction and server correction.
- Pure rules and graphics had headroom on M2 Pro in tested scenarios. Evidence is insufficient to change engines or extrapolate to cloud servers and physical phones.
- Browser failures could be hidden by `continue-on-error`. Check individual step outcomes and trace retention.

## Qualifications

| Topic | Interpretation |
|---|---|
| Latency | Codex's stable model gave about 143–375 ms p50 to first effect at RTT 20–250 ms. Claude included an additional display frame. Neither measured a phone |
| CI | Claude reported a race.spec.ts hang. Codex reproduced two round-controls.spec.ts failures where guests saw Finished. Upload was skipped in 11 reviewed jobs and seven steps lasted 421 s. No single cause established |
| Cost | For 1,000 continuous players Claude modeled about $920 at five per room and Codex about $483 at ten. Input rates and month length also differ. Historical estimates only, no invoice |
| Access | Codex received state on a socket with a link before join. This did not demonstrate control of another car. Spectator policy remains open |
| Long sessions | Codex ran 18.71 continuous minutes. Check scene-switch heap growth after GC. Neither a leak nor hour-long stability is established |
| Phones | Physical phone rows in [Phase 0](phase-0-mobile-baseline.md) are empty. Attributing stutter solely to networking is premature |

## Open platform questions and verification scenarios

| ID | Owner and decision | Scenario for next specification |
|---|---|---|
| A1 | Owner · Does a link permit viewing before join? Blocks access policy | Connect before registration, after rejection and after entry. Specify allowed messages and roster visibility in each state |
| A2 | Owner and network engineer · Acceptable response and correction? Blocks control model | Repeat one race at different RTTs, then collide and reconnect. Compare response, position error and shared outcome |
| A3 | Team · Required release devices and duration? Blocks performance budget | Compare cold entry, repeats and mode changes on selected phones. Run an uninterrupted session without sleep separately |
| A4 | Owner · Baseline group size and activity profile? Blocks cost forecast | Hold total players and duration constant while varying room occupancy |

Record accepted rules in the relevant specification and link them here. Recheck each finding against the target SHA before planning a fix.

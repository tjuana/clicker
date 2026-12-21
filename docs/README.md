# Clicker documentation map

Shared entry point for the owner, Codex and Claude Code. Write shared documentation in English. Link to each requirement at its source.

## Starting a session

1. Check branch, SHA and other contributors' changes with `git status -sb`, `git rev-parse HEAD` and `git worktree list`. Rules can vary between worktrees.
2. Read [repository instructions](../CLAUDE.md), the [platform overview](../README.md) and, for technical questions, [prior audits](research/audits.md).
3. Find the design and plan below. Compare expected behavior with the target branch. Record discrepancies and ask the owner to resolve them.
4. Update requirements at their source, link plans to designs and state what you verified and what remains open.

**[Adventure guide](adventure/README.md)** covers a separate original project within Clicker with its own roadmap, decision log, scenarios and questions.

## Where decisions live

| Topic | Requirements | Implementation and history |
|---|---|---|
| Platform, rooms, Clicker | [Foundation](superpowers/specs/2026-09-11-clicker-foundation-design.md) | Plans 1–4 including [mode boundaries](superpowers/plans/2026-09-13-plan-4-platform-seams.md) |
| Real time | [Roadmap, plan 5](superpowers/plans/2026-10-10-plan-5-roadmap-realtime-modes.md) | From clicks to simulation |
| Light Cycles | [Rules](superpowers/specs/2026-10-10-light-cycles-design.md), [walls and controls](superpowers/specs/2026-10-25-light-cycles-polish-and-walls-design.md) | Plans 6–10 |
| Race | [Base race](superpowers/specs/2026-10-26-ring-race-design.md), [geometry and track](superpowers/specs/2026-11-14-monza-track-design.md) | Plans 11–13, 18, 24 and [Christmas race](superpowers/specs/2026-12-21-christmas-race-design.md) |
| Graphics | [Arena](superpowers/specs/2026-10-27-arena-by-the-book-design.md), [rendering study](superpowers/specs/2026-10-26-real-time-rendering-study.md) | Plans 14–23 including [owner decisions](superpowers/plans/2026-10-29-plan-17-owner-calls.md) |
| Visual experiments | [Archive](research/clicker-visual-reference-archive.md), [direction](research/cyberpunk-racing-visual-direction.md), [comparisons](research/phase-1-style-frames.md) | [Mobile measurement protocol](research/phase-0-mobile-baseline.md) |

Browse all [specs](superpowers/specs/) and [plans](superpowers/plans/). See [handling design](superpowers/specs/2026-11-29-car-handling-design.md), [plan 25](superpowers/plans/2026-11-29-plan-25-car-handling.md), [engine sound](superpowers/plans/2026-11-29-plan-27-engine-sound.md) and [round controls](superpowers/plans/2026-12-02-plan-28-host-round-control.md). Plan numbers alone cannot confirm shipment.

## Using Superpowers

- Label proposals in [specs](superpowers/specs/) with their status. Record conditions, observations, sources and limitations in [research](research/). The [race](superpowers/specs/2026-10-23-ring-race-proposal.md) and [arena](superpowers/specs/2026-10-23-light-cycles-visuals-proposal.md) proposals preserve alternatives.
- Record agreed scope, status, rationale and affected modes in one `YYYY-MM-DD-<topic>-design.md`. Link superseded sections to replacements. Confirm discussion outcomes first. Leave unresolved conflicts open.
- Keep platform cases alongside rules. Use Adventure's register and scenario files for that project. Give scenarios an ID, initial conditions, action, observable participant outcomes and verification. Record each question's ID, options, blocking impact and decision maker. Replace options with a decision link once resolved. Reference IDs across files.
- After approval and testing risky assumptions, follow [Superpowers](superpowers/plans/) and [local procedures](../.claude/skills/). List tasks, scenario links, checks and deviations. Feed requirement changes back into the design. See the [rejected experiment](superpowers/plans/2026-10-30-plan-22-ao.md).
- Identify and test affected layers individually. Rules live in `packages/game`, messages in `packages/protocol`, sessions in `apps/game/src/worker`, and input and display in `apps/game/src/client`. Keep one copy of each rule.
- Commit concise findings, relative links and snapshot IDs. Store large traces, ZIPs, videos and raw exports separately. Record version, conditions and storage location. Keep local secrets and room addresses private.

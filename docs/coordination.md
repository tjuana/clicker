# Clicker coordination

The session lead owns scope, integration and reporting. Claude and Codex
share CLAUDE.md, .claude/agents and .claude/skills. Codex adapters refer to
those files. Claude-specific tool lists and models apply only to Claude.

## Research

Read the target ref, Adventure roadmap, questions, decisions, topic document
and issue comments. Label proposals and unmerged PR evidence separately.
For a written comparison stay read-only outside the requested deliverable.
For example, #9 needs graphics for framing, UI for input and QA for solo order
and independent player views. Keep camera, rendering and controls separate.
Return a falsifiable hypothesis to the author. A research ticket cannot start
a deferred prototype. Check the current gate before moving to implementation.

## Implementation

1. Define observable acceptance, scope, exclusions and evidence. Run
   `python3 tools/coordinate.py route <paths...>` from the root with
   repo-relative planned files. With no paths it reads tracked changes
   against HEAD and untracked files. A review bucket requires manual assignment.
2. Agree on the shared command and snapshot contract first. Engine owns
   protocol changes. Hand off a fixed revision before concurrent client edits.
   Give each worker a file list and a stop condition. Split independent work
   only. Assign each test to one writer, defaulting to QA in a team.
3. Reproduce a failure before changing behavior. For an unfamiliar dependency
   follow prototype-before-planning. For visual work follow verify-visually.
   Inspect real screenshots and measure CPU/GPU ms and draw calls at DPR 1 and
   2 on target hardware. Ignore the stale FPS request in the graphics footer.
4. Integrate changes once. Recheck the file list against the task base, including
   committed changes via `git diff --name-only BASE...HEAD`. Run
   `python3 tools/coordinate.py checks` in a trusted checkout with Python 3.9+,
   Node 22+ and project pnpm. It runs the sequence in .claude/commands/checks.md,
   stopping at first failure. Retain raw errors, warnings and per-package counts.
   Output presence alone does not establish freshness or visual quality.
5. Apply review-and-merge for independent review. Reproduce findings before
   fixing. Report ref, actual results, skipped checks and remaining risks.
   Keep publishing, merging and production deployment separate from verification.
   Pushing main deploys. Require the owner's explicit go-ahead for production.

Run offline workflow tests with `python3 -B tools/test_coordinate.py`.

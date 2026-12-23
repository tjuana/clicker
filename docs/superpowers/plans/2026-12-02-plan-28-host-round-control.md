# Plan 28 — the host stops or restarts a round

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the host can end a round early — everyone back in the lobby — or start it again at once,
in every game, with a confirming second tap.

**Why:** the owner, 2026-12-02: "the host needs a way to leave or restart the race". A race runs
until every car finishes or five minutes pass; a light-cycle round is three minutes. Nothing lets
the host cut either short.

**Decisions (the owner, 2026-12-02):**
- **Stop** sends everyone to the lobby with no results, and the lobby says the host stopped the
  round. There the host may change the track, handling or bots and start again.
- **Restart** goes straight to a new countdown with the same settings and players, without the lobby.
- **Every game**, not only the race: it is one room command, not a mode's.
- **A second tap confirms:** the first turns the button into "Sure?" for three seconds.

**Architecture:**
- Rules: two room commands, `stopRound` and `restartRound`, host only, during `countdown` or
  `running`. `stopRound` is `abortRound` with its own notice, `round_stopped`; `restartRound` is
  that followed by the existing `start`, in one `apply`, so nobody sees the lobby in between.
  `abortRound` takes the notice as a parameter.
- Wire: the two client messages; the snapshot's `notice` gains `round_stopped`, which a strict
  older client rejects, so the protocol version goes up by one (6 if it lands before plan 25,
  which also claims 6; the second to land takes the next number).
- Server: two `case`s in the worker that hand the commands to the rules; the existing phase-change
  path persists, broadcasts and sends the countdown's `full`.
- Client: one component, `RoundControls`, rendered by the room for the host while a round is on,
  over whichever game screen is showing; it does not live in any game's HUD (Codex is reworking
  the race HUD on `codex/race-hud`). The lobby shows the new notice as a calm banner, not the red
  one a crashed round gets.

---

### Task 1 (`engine`): the rules, the wire, the worker

**Files:** `packages/game/src/room/{commands.ts, apply.ts, recovery.ts, state.ts}`,
`packages/protocol/src/{client.ts, server.ts}`, `apps/game/src/worker/room.ts`, their tests.

- [ ] Red tests first, each run red:
  - rules: the host's `stopRound` in `countdown` and in `running` leaves the room in `lobby`, round
    and mode state cleared, notice `round_stopped`, players and bots and settings unchanged; the
    host's `restartRound` in either phase leaves it in `countdown` with a fresh round (a new
    `goAt`), the same settings and players, no notice; a guest's either command is refused with
    `not_host` and changes nothing; either command in `lobby` or `results` changes nothing; a
    server-restart abort still says `round_aborted`.
  - protocol: both messages parse; anything else under those types does not; the snapshot accepts
    `notice: 'round_stopped'`; the version went up.
  - room (workerd): the host's stop reaches every player as a lobby snapshot with the notice and is
    stored; the host's restart reaches every player as a countdown snapshot and the round's `full`.
- [ ] Code as in the Architecture.
- [ ] `pnpm test` green. Commit: `feat: the host stops or restarts a round`.

### Task 2 (`ui`): the buttons

**Files:** `apps/game/src/client/screens/round-controls.tsx` (new), `app.tsx`, `net.ts`,
`strings.ts`, `apps/game/e2e/round-controls.spec.ts` (new).

- [ ] `RoundControls`: "Stop" and "Restart", host only, while the phase is `countdown` or `running`,
  in a corner that no game's controls use (top right, clear of the safe-area insets). The first tap
  turns the button into "Sure?" for three seconds; the second sends the command. Keyboard-reachable,
  with a visible focus.
- [ ] The lobby banner for `round_stopped`: "The host stopped the round.", in the gold of the
  connecting banner, not the danger red.
- [ ] e2e: a host and a guest in a race; the host's Stop needs two taps; after them both are in the
  lobby and the guest reads the banner; the host's Restart puts both into a new countdown; a guest
  never sees the buttons. Shown red once by breaking the confirm (one tap sends).
- [ ] Screenshots at desktop and phone width during a race and a light-cycle round, looked at.
- [ ] Commit: `feat(ui): the host's stop and restart`.

### Task 3 (main session): verify, review, merge

- [ ] Checks, e2e on a free port, Opus review, findings reproduced and fixed, merge `--no-ff`,
  README's How to play mentions the host's stop and restart.

---

## Where reality changed the plan

## What the review found

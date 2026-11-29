# Plan 27: a recorded engine

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or
> superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`)
> syntax for tracking.

**Goal:** the race car sounds like a car: a recorded engine, pitched by revs, through four gears,
brighter on the gas.

**Why:** the owner, 2026-11-28: "звук стремный у тачек". Today the engine is two sawtooths a few
cents apart, 48 → 158 Hz with speed through a low-pass: a vacuum cleaner, no gears, no firing.

**Architecture:** client only. A looping `AudioBufferSourceNode` on a CC0 recording replaces the
two oscillators in `synth.ts`; a pure function maps speed and throttle to playback rate, gain and
filter cutoff, so the sound's shape is tested and the WebAudio part stays a thin player. The rules,
the wire and the scene are untouched.

**Tech stack:** WebAudio, Vitest.

---

## How it was chosen

On 2026-11-29 the owner listened to nine CC0 engine recordings and the current synth on a bench
page that drove each one through the race's own acceleration (top speed in 2.4 s) and four gears
(https://claude.ai/artifact/HcVh98zJHLhto84fPnA6HC). He chose the Mini Cooper, "миникупр норм", at
the bench's default top pitch of 2.8×. The file in `apps/game/public/audio/engine-mini.wav` is the
exact loop he heard; its source and licence are in that directory's `CREDITS.md`.

The bench's mapping, which this plan ships:

- Gears change at 28%, 52% and 76% of top speed.
- Within a gear the revs go from 35% to 100% of that gear's range; each shift drops them back.
- Playback rate is `1 + (ceiling − 1) × revs`, where a gear's ceiling is
  `1 + (2.8 − 1) × (0.7 + 0.3 × gear / 4)`. At rest the rate is 1: the recording's own idle.
- Gain is 0.55 of full off the gas and 1.0 on it.
- A low-pass at 1.9 kHz off the gas and 5.2 kHz on it.

## Tasks

### Task 1 (`ui`): the engine's shape, as a pure function

- [ ] `apps/game/src/client/audio/engine-voice.ts`: `engineVoice(speed: number, gas: boolean)`,
  speed 0…1 of top, returns `{ rate, gain, cutoff }` by the mapping above. Its constants are named
  and commented with what each buys.
- [ ] `apps/game/test/audio-engine-voice.test.ts`, written first and shown red: rate 1 at rest;
  rising within each gear; dropping at each of the three shifts; never above 2.8; gain and cutoff
  higher on the gas than off at the same speed.

### Task 2 (`ui`): the player

- [ ] `synth.ts`: on `unlock`, fetch `/audio/engine-mini.wav` once and decode it; `engine(speed,
  gas)` drives one looping buffer source through a gain and a low-pass by `engineVoice`, with the
  same short time constants as today; until the buffer is decoded it stays silent. `engineOff`
  fades and stops it as today. The header comment no longer says "no files".
- [ ] `use-race-sound.ts` passes whether the player holds the gas (from the held keys the race
  already sends).
- [ ] The level sits where the old engine sat against the music and effects: `LEVEL.engine`
  retuned by ear, the number commented.
- [ ] Checked in a real browser: a race with sound on, no console errors, the file fetched once.

### Task 3 (main session): verify, review, merge

- [ ] `pnpm check`, `pnpm typecheck`, `pnpm test`, the e2e suite.
- [ ] Opus review (`review-and-merge`); merge `--no-ff`; the owner listens in a real race before
  it is pushed.

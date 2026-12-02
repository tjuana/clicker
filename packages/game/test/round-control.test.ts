import { describe, expect, it } from 'vitest';
import { apply } from '../src/room/apply';
import type { Command } from '../src/room/commands';
import { configFor } from '../src/room/config';
import { abortRound } from '../src/room/recovery';
import type { RoomState } from '../src/room/state';
import { lobbyWithHost, raceOf, run } from './support';

const RACE = configFor('race');
const STOP: Command = { type: 'stopRound', playerId: 'host' };
const RESTART: Command = { type: 'restartRound', playerId: 'host' };

function raceLobby(): RoomState {
  return run(
    lobbyWithHost(),
    [
      { type: 'join', playerId: 'guest', connectionId: 'c-guest', name: 'Guest' },
      { type: 'setMode', playerId: 'host', mode: 'race' },
      { type: 'setTrack', playerId: 'host', track: 'ring' },
    ],
    0,
    RACE,
  );
}

/** A round in `phase`, and the moment it is at. */
function roundIn(phase: 'countdown' | 'running'): { state: RoomState; now: number } {
  const started = run(raceLobby(), [{ type: 'start', playerId: 'host' }], 0, RACE);
  const now = phase === 'running' ? (started.round?.goAt ?? 0) : 0;
  const state = apply(started, { type: 'tick' }, now, RACE).state;
  expect(state.phase).toBe(phase);
  return { state, now };
}

describe.each(['countdown', 'running'] as const)('the host stops a round in %s', (phase) => {
  it('sends everyone to the lobby with the host-stopped notice and nothing else changed', () => {
    const { state, now } = roundIn(phase);

    const result = apply(state, STOP, now, RACE);

    expect(result.state.phase).toBe('lobby');
    expect(result.state.round).toBeNull();
    expect(result.state.notice).toBe('round_stopped');
    expect(result.state.players).toEqual(state.players);
    expect(result.state.settings).toEqual(state.settings);
    expect(result.state.hosts).toEqual(state.hosts);
    expect(result.events).toContainEqual({ type: 'phaseChanged', phase: 'lobby' });
  });

  it('clears the mode exactly as a server-restart abort does', () => {
    const { state, now } = roundIn(phase);

    const stopped = apply(state, STOP, now, RACE).state;

    expect(stopped.modeState).toEqual(abortRound(state).modeState);
  });
});

describe.each(['countdown', 'running'] as const)('the host restarts a round in %s', (phase) => {
  it('goes straight to a new countdown, same players and settings, no notice', () => {
    const { state, now } = roundIn(phase);

    const result = apply(state, RESTART, now + 500, RACE);

    expect(result.state.phase).toBe('countdown');
    expect(result.state.notice).toBeNull();
    expect(result.state.round?.goAt).toBe(now + 500 + RACE.countdownMs);
    expect(result.state.round?.goAt).not.toBe(state.round?.goAt);
    expect(result.state.players).toEqual(state.players);
    expect(result.state.settings).toEqual(state.settings);
    expect(raceOf(result.state).track).toBe('ring');
    expect(result.events).toContainEqual({ type: 'phaseChanged', phase: 'countdown' });
  });
});

describe.each([
  ['stopRound', 'guest'],
  ['restartRound', 'guest'],
] as const)('a guest sending %s', (type, playerId) => {
  it.each(['countdown', 'running'] as const)('is refused with not_host in %s', (phase) => {
    const { state, now } = roundIn(phase);

    const result = apply(state, { type, playerId }, now, RACE);

    expect(result.events).toEqual([{ type: 'rejected', playerId, code: 'not_host' }]);
    expect(result.state).toEqual(state);
  });
});

describe.each(['stopRound', 'restartRound'] as const)('%s outside a round', (type) => {
  it('changes nothing in the lobby', () => {
    const lobby = raceLobby();

    const result = apply(lobby, { type, playerId: 'host' }, 0, RACE);

    expect(result.state).toEqual(lobby);
    expect(result.events).toEqual([{ type: 'rejected', playerId: 'host', code: 'wrong_phase' }]);
  });

  it('changes nothing in the results', () => {
    const { state } = roundIn('running');
    const results = { ...state, phase: 'results' as const };

    const result = apply(results, { type, playerId: 'host' }, 0, RACE);

    expect(result.state).toEqual(results);
  });
});

describe('a server-restart abort', () => {
  it('still says round_aborted', () => {
    expect(abortRound(roundIn('running').state).notice).toBe('round_aborted');
  });
});

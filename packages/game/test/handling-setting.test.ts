import { describe, expect, it } from 'vitest';
import { GRIP_RACE, RACE as RACE_PACE } from '../src/modes/race/config';
import { HANDLINGS } from '../src/modes/race/mode';
import { apply } from '../src/room/apply';
import { configFor } from '../src/room/config';
import { upgradeStored } from '../src/room/recovery';
import { createRoomState, type RoomState } from '../src/room/state';
import { lobbyWithHost, raceOf, run } from './support';

const RACE = configFor('race');

function raceLobby(): RoomState {
  return run(
    lobbyWithHost(),
    [
      { type: 'join', playerId: 'guest', connectionId: 'c-guest', name: 'Guest' },
      { type: 'setMode', playerId: 'host', mode: 'race' },
    ],
    0,
    RACE,
  );
}

describe('the handling a host can choose', () => {
  it('lists the two handlings, the classic one first', () => {
    expect([...HANDLINGS]).toEqual(['classic', 'grip']);
  });

  it('starts as classic', () => {
    expect(createRoomState().settings.handling).toBe('classic');
    expect(raceLobby().settings.handling).toBe('classic');
  });

  it.each(HANDLINGS)('lets the host choose %s in the lobby', (handling) => {
    const lobby = run(raceLobby(), [{ type: 'setHandling', playerId: 'host', handling: 'grip' }]);
    const { state, events } = apply(
      lobby,
      { type: 'setHandling', playerId: 'host', handling },
      0,
      RACE,
    );

    expect(state.settings.handling).toBe(handling);
    expect(events).toEqual([]);
  });

  it('lets the host choose again in the results', () => {
    const first = apply(raceLobby(), { type: 'start', playerId: 'host' }, 0, RACE).state;
    const back = { ...first, phase: 'results' as const, round: null };

    const next = apply(back, { type: 'setHandling', playerId: 'host', handling: 'grip' }, 0, RACE);

    expect(next.state.settings.handling).toBe('grip');
  });

  it('refuses a guest', () => {
    const result = apply(
      raceLobby(),
      { type: 'setHandling', playerId: 'guest', handling: 'grip' },
      0,
      RACE,
    );

    expect(result.events).toEqual([{ type: 'rejected', playerId: 'guest', code: 'not_host' }]);
    expect(result.state.settings.handling).toBe('classic');
  });

  it.each(['countdown', 'running'] as const)('is refused during %s', (phase) => {
    const started = run(raceLobby(), [{ type: 'start', playerId: 'host' }], 0, RACE);
    const now = phase === 'running' ? (started.round?.goAt ?? 0) : 0;
    const live = apply(started, { type: 'tick' }, now, RACE).state;
    expect(live.phase).toBe(phase);

    const result = apply(
      live,
      { type: 'setHandling', playerId: 'host', handling: 'grip' },
      now,
      RACE,
    );

    expect(result.events).toEqual([{ type: 'rejected', playerId: 'host', code: 'wrong_phase' }]);
    expect(result.state.settings.handling).toBe('classic');
  });

  it('ignores a value that is not a handling', () => {
    const lobby = raceLobby();

    for (const handling of ['drift', '', '__proto__', 'Grip']) {
      const result = apply(
        lobby,
        { type: 'setHandling', playerId: 'host', handling: handling as never },
        0,
        RACE,
      );
      expect(result.state.settings).toEqual(lobby.settings);
    }
  });

  it('changes nothing when the host chooses what is already chosen', () => {
    const lobby = raceLobby();
    const again = apply(
      lobby,
      { type: 'setHandling', playerId: 'host', handling: 'classic' },
      0,
      RACE,
    );

    expect(again.state).toBe(lobby);
    expect(again.events).toEqual([]);
  });
});

describe('the round raced under the chosen handling', () => {
  it.each(HANDLINGS)('is raced %s', (handling) => {
    const lobby = run(raceLobby(), [
      { type: 'addBot', playerId: 'host' },
      { type: 'setHandling', playerId: 'host', handling },
    ]);

    const started = apply(lobby, { type: 'start', playerId: 'host' }, 0, RACE).state;

    expect(raceOf(started).handling).toBe(handling);
  });

  it('follows a change made after a previous round', () => {
    const first = apply(raceLobby(), { type: 'start', playerId: 'host' }, 0, RACE).state;
    expect(raceOf(first).handling).toBe('classic');
    const back = { ...first, phase: 'lobby' as const, round: null };

    const next = run(back, [
      { type: 'setHandling', playerId: 'host', handling: 'grip' },
      { type: 'start', playerId: 'host' },
    ]);

    expect(raceOf(next).handling).toBe('grip');
  });

  it('steps with the pace of the handling it was started with', () => {
    expect(RACE_PACE.handling).toBe('classic');
    expect(GRIP_RACE.handling).toBe('grip');
  });
});

describe('a stored room', () => {
  it('without the setting races classic', () => {
    const { handling: _h, ...old } = raceLobby().settings;
    const stored = { ...raceLobby(), settings: old } as unknown as RoomState;

    expect(upgradeStored(stored).settings.handling).toBe('classic');
  });

  it('with a handling the game no longer has races classic', () => {
    const lobby = raceLobby();
    const stored = { ...lobby, settings: { ...lobby.settings, handling: 'drift' } } as never;

    expect(upgradeStored(stored).settings.handling).toBe('classic');
  });

  it('keeps a grip race state that is stored, and gives one without a handling classic', () => {
    const grip = run(raceLobby(), [
      { type: 'setHandling', playerId: 'host', handling: 'grip' },
      { type: 'start', playerId: 'host' },
    ]);
    expect(raceOf(upgradeStored(grip)).handling).toBe('grip');

    const { handling: _h, ...oldRace } = raceOf(grip);
    const stored = { ...grip, modeState: oldRace } as unknown as RoomState;
    expect(raceOf(upgradeStored(stored)).handling).toBe('classic');
  });
});

describe('the handling picked is the handling raced', () => {
  /** A room with the host's car holding the gas for a second of steps, raced under `handling`. */
  function hostAfterGas(handling: 'classic' | 'grip') {
    let state = run(raceLobby(), [
      { type: 'setHandling', playerId: 'host', handling },
      { type: 'start', playerId: 'host' },
    ]);
    const goAt = state.round?.goAt ?? 0;
    state = apply(state, { type: 'tick' }, goAt, RACE).state;
    state = apply(
      state,
      { type: 'input', playerId: 'host', input: { type: 'keys', mask: 1 } },
      goAt,
      RACE,
    ).state;
    for (let i = 1; i <= 30; i += 1) state = apply(state, { type: 'step' }, goAt + i, RACE).state;
    return raceOf(state).cars.find((car) => car.publicId === '1');
  }

  it('lets a grip car carry a velocity of its own', () => {
    const car = hostAfterGas('grip');
    expect(car?.speed).toBeGreaterThan(0);
    expect(Math.abs(car?.vx ?? 0) + Math.abs(car?.vy ?? 0)).toBeGreaterThan(0);
  });

  it('keeps a classic car free of one', () => {
    const car = hostAfterGas('classic');
    expect(car?.speed).toBeGreaterThan(0);
    expect(car?.vx).toBe(0);
    expect(car?.vy).toBe(0);
  });
});

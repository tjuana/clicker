import { describe, expect, it } from 'vitest';
import { RACE as RACE_PACE } from '../src/modes/race/config';
import { gridSpot } from '../src/modes/race/race';
import { buildTrack } from '../src/modes/race/track';
import { TRACK_IDS, TRACKS } from '../src/modes/race/tracks';
import { apply } from '../src/room/apply';
import { configFor } from '../src/room/config';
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

describe('the track a host can choose', () => {
  it('starts as the short Monza', () => {
    expect(createRoomState().settings.track).toBe('temple');
    expect(raceLobby().settings.track).toBe('temple');
  });

  it.each(TRACK_IDS)('lets the host choose %s in the lobby', (track) => {
    const { state, events } = apply(
      raceLobby(),
      { type: 'setTrack', playerId: 'host', track },
      0,
      RACE,
    );

    expect(state.settings.track).toBe(track);
    expect(events).toEqual([]);
  });

  it('keeps the speed and the walls the host chose', () => {
    // Speed and walls belong to the light cycles (the race refuses them), so this lobby is theirs.
    const state = run(raceLobby(), [
      { type: 'setMode', playerId: 'host', mode: 'cycles' },
      { type: 'setSpeed', playerId: 'host', speed: 16 },
      { type: 'setWalls', playerId: 'host', walls: 'button' },
      { type: 'setTrack', playerId: 'host', track: 'ring' },
    ]);

    expect(state.settings).toEqual({
      speed: 16,
      walls: 'button',
      track: 'ring',
      handling: 'classic',
    });
  });

  it('refuses a guest', () => {
    const result = apply(
      raceLobby(),
      { type: 'setTrack', playerId: 'guest', track: 'ring' },
      0,
      RACE,
    );

    expect(result.events).toEqual([{ type: 'rejected', playerId: 'guest', code: 'not_host' }]);
    expect(result.state.settings.track).toBe('temple');
  });

  it.each(['countdown', 'running'] as const)('is refused during %s', (phase) => {
    const started = run(raceLobby(), [{ type: 'start', playerId: 'host' }], 0, RACE);
    const now = phase === 'running' ? (started.round?.goAt ?? 0) : 0;
    const live = apply(started, { type: 'tick' }, now, RACE).state;
    expect(live.phase).toBe(phase);

    const result = apply(live, { type: 'setTrack', playerId: 'host', track: 'ring' }, now, RACE);

    expect(result.events).toEqual([{ type: 'rejected', playerId: 'host', code: 'wrong_phase' }]);
    expect(result.state.settings.track).toBe('temple');
  });

  it('ignores an id that is not a track', () => {
    const lobby = raceLobby();

    for (const track of ['silverstone', '', '__proto__', 'Ring']) {
      const result = apply(
        lobby,
        { type: 'setTrack', playerId: 'host', track: track as never },
        0,
        RACE,
      );
      expect(result.state.settings).toEqual(lobby.settings);
    }
  });

  it('changes nothing when the host chooses what is already chosen', () => {
    const chosen = run(raceLobby(), [{ type: 'setTrack', playerId: 'host', track: 'ring' }]);

    const again = apply(chosen, { type: 'setTrack', playerId: 'host', track: 'ring' }, 0, RACE);

    expect(again.state).toBe(chosen);
  });
});

describe('the round raced on the chosen track', () => {
  it.each(TRACK_IDS)('is raced on %s, with the grid on its closing straight', (track) => {
    const lobby = run(raceLobby(), [
      { type: 'addBot', playerId: 'host' },
      { type: 'setTrack', playerId: 'host', track },
    ]);

    const started = apply(lobby, { type: 'start', playerId: 'host' }, 0, RACE).state;

    const race = raceOf(started);
    expect(race.track).toBe(track);
    const built = buildTrack(TRACKS[track] as never);
    const cars = [...race.cars].sort((a, b) => a.slot - b.slot);
    expect(cars.length).toBeGreaterThan(1);
    // The draw changes who occupies a spot, never the set of spots.
    const positions = cars.map(({ x, y, piece }) => ({ x, y, piece }));
    for (let place = 0; place < cars.length; place++) {
      const { x, y, piece } = gridSpot(built, RACE_PACE, place);
      expect(positions).toContainEqual({ x, y, piece });
    }
  });

  it('follows a change made after a previous round', () => {
    const first = apply(raceLobby(), { type: 'start', playerId: 'host' }, 0, RACE).state;
    expect(raceOf(first).track).toBe('temple');
    const back = { ...first, phase: 'lobby' as const, round: null };

    const next = run(back, [
      { type: 'setTrack', playerId: 'host', track: 'ring' },
      { type: 'start', playerId: 'host' },
    ]);

    expect(raceOf(next).track).toBe('ring');
  });
});

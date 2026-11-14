import { describe, expect, it } from 'vitest';
import { DEFAULT_ROOM_SETTINGS } from '../src/modes/cycles/config';
import { carFlags, ON_GRASS, raceMode } from '../src/modes/race';
import { RACE } from '../src/modes/race/config';
import { startRace, stepRace } from '../src/modes/race/race';
import { emptyRace, newCar } from '../src/modes/race/state';
import { buildTrack, point, project, type TrackData } from '../src/modes/race/track';
import { TRACKS } from '../src/modes/race/tracks';
import { config as gameConfig } from './support';

/**
 * What a wider corridor changes, seen from outside: where the bots drive, where the grid
 * stands and where the grass begins. Everything is read off the cars' places, never off the
 * helpers that put them there.
 */
const track = buildTrack(TRACKS.monza20 as TrackData);

describe('the bots on a corridor twice as wide', () => {
  /** Where a bot of this slot, alone on the track, is on the first straight once it has settled. */
  function lateralOf(slot: number): number {
    let state = startRace(emptyRace('monza20', 1, [newCar(slot, 'b', true)]), track, RACE);
    for (let tick = 0; tick < 300; tick += 1) {
      state = stepRace(state, track, RACE).state;
      const car = state.cars[0];
      if (car === undefined) throw new Error('the car is gone');
      const place = project(track, car.piece, car.x, car.y);
      // Piece 0 is the long straight after the line; its end is near enough to have settled.
      if (car.piece === 0 && place.along > 9500) return place.lateral;
    }
    throw new Error('the bot never got down the first straight');
  }

  // Alone, so that nobody blocks it: the lane is the bot's own.
  const lanes = Array.from({ length: 10 }, (_, slot) => lateralOf(slot));

  it('take five lanes, not three', () => {
    // Lanes are about 1400 units apart; two cars in one lane are a few hundred apart at most.
    const sorted = [...lanes].sort((a, b) => a - b);
    const distinct = sorted.filter((lateral, i) => i === 0 || lateral - (sorted[i - 1] ?? 0) > 700);
    expect(distinct).toHaveLength(5);
  });

  it('keep every lane on the asphalt with the car inside it', () => {
    for (const lateral of lanes) {
      expect(Math.abs(lateral) + RACE.radius).toBeLessThanOrEqual(track.road);
    }
  });
});

describe('the grid on a corridor twice as wide', () => {
  const cars = Array.from({ length: RACE.maxCars }, (_, slot) => newCar(slot, `b${slot}`, true));
  const state = startRace(emptyRace('monza20', 1, cars), track, RACE);
  const columns = track.gridColumns;

  it('has four columns', () => {
    expect(columns).toBe(4);
  });

  it('keeps neighbouring columns at least a car apart, in every row', () => {
    for (let row = 0; row * columns < state.cars.length; row += 1) {
      const lateral = state.cars
        .filter((car) => Math.floor(car.slot / columns) === row)
        .map((car) => project(track, car.piece, car.x, car.y).lateral)
        .sort((a, b) => a - b);
      expect(lateral).toHaveLength(columns);
      for (let i = 1; i < lateral.length; i += 1) {
        expect((lateral[i] ?? 0) - (lateral[i - 1] ?? 0)).toBeGreaterThanOrEqual(2 * RACE.radius);
      }
    }
  });

  it('puts the outermost column, car and all, inside the road', () => {
    for (const car of state.cars) {
      const lateral = project(track, car.piece, car.x, car.y).lateral;
      expect(Math.abs(lateral) + RACE.radius).toBeLessThanOrEqual(track.road);
    }
  });
});

describe('the grass on a corridor twice as wide', () => {
  const settings = { ...DEFAULT_ROOM_SETTINGS, track: 'monza20' } as const;
  const room = raceMode.startRound(
    raceMode.addPlayer(raceMode.create(1), '1', false, 0, gameConfig(), settings),
    0,
    gameConfig(),
    settings,
  );
  const start = room.cars[0];
  if (start === undefined) throw new Error('no car');

  const flagsAt = (lateral: number): number => {
    // The same place along the same piece, moved sideways.
    const along = project(track, start.piece, start.x, start.y).along;
    const where = point(track, start.piece, along, lateral);
    return carFlags(room, { ...start, x: where.x, y: where.y });
  };

  // Past the road of a one-wide corridor (a half of this one's), still on this one's asphalt.
  it.each([0.75, 0.9])('is not under a car at %s of the road', (share) => {
    expect(flagsAt(Math.round(share * track.road)) & ON_GRASS).toBe(0);
  });

  it('is under a car beyond the road', () => {
    expect(flagsAt(track.road + 100) & ON_GRASS).toBe(ON_GRASS);
    expect(flagsAt(-(track.road + 100)) & ON_GRASS).toBe(ON_GRASS);
  });
});

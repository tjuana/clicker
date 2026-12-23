import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_ROOM_SETTINGS } from '../src/modes/cycles/config';
import { AT_WALL, carFlags, FINISHED, ON_GRASS, raceMode, TOUCHING } from '../src/modes/race';
import { TILE } from '../src/modes/race/fixed';
import { JUMPING } from '../src/modes/race/flight';
import { TRACKS } from '../src/modes/race/tracks';
import { config as gameConfig } from './support';

const config = gameConfig();
// These tests were written against the Ring's geometry; the room's default track is another one.
const settings = { ...DEFAULT_ROOM_SETTINGS, track: 'ring' } as const;

function grid() {
  let state = raceMode.create(1);
  state = raceMode.addPlayer(state, '1', false, 0, config, settings);
  return raceMode.startRound(state, 0, config, settings);
}

describe('the flags of a car', () => {
  afterEach(() => {
    delete TRACKS.shifted;
  });

  it('are worked out on the track of the race, not on a track the module likes best', () => {
    const base = grid();
    const car = base.cars[0] as NonNullable<(typeof base.cars)[0]>;
    const ring = TRACKS[base.track] as NonNullable<(typeof TRACKS)[string]>;
    // The same road twenty tiles to the east, so the grid's place is no longer on it.
    TRACKS.shifted = {
      ...ring,
      id: 'shifted',
      start: { ...ring.start, x: ring.start.x + 20 * TILE },
    };

    expect(carFlags(base, car) & 2).toBe(0);
    expect(carFlags({ ...base, track: 'shifted' }, car) & 2).toBe(2);
  });

  it('are clear for a car sitting on the grid', () => {
    const car = grid().cars[0];
    expect(carFlags(grid(), { ...(car as NonNullable<typeof car>) })).toBe(0);
  });

  it('say the car has finished in bit 0', () => {
    const car = grid().cars[0] as NonNullable<ReturnType<typeof grid>['cars'][0]>;
    expect(carFlags(grid(), { ...car, finish: 900 }) & 1).toBe(1);
  });

  it('say the car is on grass in bit 1, and only when it is', () => {
    const car = grid().cars[0] as NonNullable<ReturnType<typeof grid>['cars'][0]>;
    // Half a tile to the side of the grid slot: past the kerb, before the wall.
    const off = { ...car, x: car.x, y: car.y - 4000 };
    expect(carFlags(grid(), car) & 2).toBe(0);
    expect(carFlags(grid(), off) & 2).toBe(2);
  });

  it('say the car touches a wall in bit 2', () => {
    const car = grid().cars[0] as NonNullable<ReturnType<typeof grid>['cars'][0]>;
    expect(carFlags(grid(), { ...car, wall: 3 }) & 4).toBe(4);
    expect(carFlags(grid(), { ...car, wall: 0 }) & 4).toBe(0);
  });

  it('say the car touches another car in bit 3', () => {
    const car = grid().cars[0] as NonNullable<ReturnType<typeof grid>['cars'][0]>;
    expect(carFlags(grid(), { ...car, touch: 2 }) & 8).toBe(8);
    expect(carFlags(grid(), { ...car, touch: 0 }) & 8).toBe(0);
  });
});

describe('the jumping flag', () => {
  it('is bit 8 and is set exactly while a ramp jump has moves left', () => {
    const base = grid();
    const car = base.cars[0] as NonNullable<(typeof base.cars)[0]>;
    expect(JUMPING).toBe(256);
    expect(carFlags(base, { ...car, jumpTicks: 5 }) & JUMPING).toBe(JUMPING);
    expect(carFlags(base, { ...car, jumpTicks: 0 }) & JUMPING).toBe(0);
    expect(carFlags(base, car) & JUMPING).toBe(0);
  });
});

describe('the flag constants', () => {
  it('are four distinct single bits', () => {
    const flags = [FINISHED, ON_GRASS, AT_WALL, TOUCHING];
    expect(new Set(flags).size).toBe(4);
    for (const flag of flags) expect(flag & (flag - 1)).toBe(0);
    expect(flags.reduce((all, flag) => all | flag, 0)).toBe(15);
  });

  it('are the bits carFlags sets, each for its own reason', () => {
    const car = grid().cars[0] as NonNullable<ReturnType<typeof grid>['cars'][0]>;
    expect(carFlags(grid(), { ...car, finish: 900 })).toBe(FINISHED);
    expect(carFlags(grid(), { ...car, wall: 3 })).toBe(AT_WALL);
    expect(carFlags(grid(), { ...car, touch: 2 })).toBe(TOUCHING);
    expect(carFlags(grid(), { ...car, y: car.y - 4000 }) & ON_GRASS).toBe(ON_GRASS);
  });
});

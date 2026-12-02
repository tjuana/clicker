import { describe, expect, it } from 'vitest';
import { type Car, GAS } from '../src/modes/race/car';
import { GRIP_RACE, RACE, type RaceConfig } from '../src/modes/race/config';
import { drive } from '../src/modes/race/drive';
import { newCar } from '../src/modes/race/state';
import { buildTrack, point, type TrackData } from '../src/modes/race/track';
import { TRACKS } from '../src/modes/race/tracks';

/** A flying car is on the road wherever it is, under either physics. */
const temple = buildTrack(TRACKS.temple as TrackData);
// Between the road's edge and the wall: grass, but nothing to hit.
const VERGE = (temple.road + temple.wall) / 2;

/** The best speed a car reaches in 90 ticks of full gas on the verge. */
function best(config: RaceConfig, flightTicks: number): number {
  const spot = point(temple, 0, 1000, VERGE);
  const car: Car = newCar(0, 'c', false);
  Object.assign(car, { x: spot.x, y: spot.y, heading: spot.heading, piece: 0, flightTicks });
  car.keys = GAS;
  let top = 0;
  for (let tick = 0; tick < 90; tick += 1) {
    drive(car, temple, config);
    top = Math.max(top, car.speed);
  }
  return top;
}

describe.each([
  ['classic', RACE],
  ['grip', GRIP_RACE],
])('a flying %s car on the verge', (_name, config) => {
  // Planted defect: ignore flightTicks in onRoad (track.ts): the flying car is held to the grass speed: red.
  it('goes faster than the grass allows', () => {
    expect(best(config, 1000)).toBeGreaterThan(config.grassSpeed * 1.2);
  });

  it('is held to the grass speed once it is not flying', () => {
    expect(best(config, 0)).toBeLessThanOrEqual(config.grassSpeed * 1.2);
  });
});

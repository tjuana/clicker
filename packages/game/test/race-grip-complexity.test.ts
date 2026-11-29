import { describe, expect, it } from 'vitest';
import { binCars } from '../src/modes/race/bins';
import { decide } from '../src/modes/race/bot';
import { GRIP_RACE } from '../src/modes/race/config';
import { drive } from '../src/modes/race/drive';
import { TILE } from '../src/modes/race/fixed';
import { setSpeed } from '../src/modes/race/grip';
import { newCar } from '../src/modes/race/state';
import { buildTrack, type TrackData } from '../src/modes/race/track';
import { TRACKS } from '../src/modes/race/tracks';
import { counted, growth, LINEAR } from './complexity';

const base = buildTrack(TRACKS.ring as TrackData);

/** A straight track of `size` pieces, every read of a piece counted. */
function strip(size: number, tally: { touches: number }) {
  const pieces = Array.from({ length: size }, (_, i) => ({
    kind: 'straight' as const,
    x: i * 2 * TILE,
    y: TILE / 2,
    heading: 0,
    start: i * 2 * TILE,
    length: 2 * TILE,
  }));
  return {
    ...base,
    pieces: counted(pieces, tally),
    length: size * 2 * TILE,
    bounds: { x: 0, y: 0, width: 2 * size, height: 1 },
  };
}

describe('the tyre model costs a constant a tick', () => {
  it('a car in a slide reads the same number of pieces on a track of any length', () => {
    const ratio = growth((size) => {
      const tally = { touches: 0 };
      const long = strip(size, tally);
      const car = {
        ...newCar(1, 'b1', true),
        x: size * TILE + 500,
        y: TILE / 2,
        piece: Math.floor(size / 2),
        lap: 1,
      };
      setSpeed(car, 200, GRIP_RACE);
      car.vy = 400;
      for (let i = 0; i < 10; i += 1) {
        car.keys = decide(0, [car], binCars([car], long.bounds), long, GRIP_RACE);
        drive(car, long, GRIP_RACE);
      }
      return tally.touches;
    });
    expect(ratio).toBeLessThan(2);
  });

  it('ten times the ticks cost ten times the reads, not a hundred', () => {
    const ratio = growth((size) => {
      const tally = { touches: 0 };
      const long = strip(4, tally);
      const car = { ...newCar(1, 'b1', true), x: TILE, y: TILE / 2, lap: 1 };
      setSpeed(car, 150, GRIP_RACE);
      for (let i = 0; i < size; i += 1) {
        car.keys = decide(0, [car], binCars([car], long.bounds), long, GRIP_RACE);
        drive(car, long, GRIP_RACE);
        car.x = TILE;
      }
      return tally.touches;
    });
    expect(ratio).toBeGreaterThan(LINEAR * 0.5);
    expect(ratio).toBeLessThan(LINEAR * 2);
  });
});

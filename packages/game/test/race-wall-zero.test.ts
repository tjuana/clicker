import { describe, expect, it } from 'vitest';
import { driveAir } from '../src/modes/race/car';
import { RACE } from '../src/modes/race/config';
import { TURN } from '../src/modes/race/fixed';
import { newCar } from '../src/modes/race/state';
import { buildTrack, point } from '../src/modes/race/track';
import { TRACKS } from '../src/modes/race/tracks';

describe('a wall hit', () => {
  it('leaves a reversing car at zero speed without a negative sign', () => {
    const track = buildTrack(TRACKS.ring as never);
    // On the first piece's straight, in the wall, nose square to it, backing into it.
    const at = point(track, 0, 100, track.wall - RACE.radius + 40);
    const car = newCar(0, 'p', false);
    Object.assign(car, {
      x: at.x,
      y: at.y,
      piece: 0,
      heading: (at.heading + TURN / 4) & (TURN - 1),
      speed: -1,
    });
    driveAir(car, track, RACE);
    expect(car.speed).toBe(0);
    expect(Object.is(car.speed, -0)).toBe(false);
  });
});

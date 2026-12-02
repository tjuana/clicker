import { describe, expect, it } from 'vitest';
import { binCars } from '../src/modes/race/bins';
import { decide } from '../src/modes/race/bot';
import { BRAKE, GAS, LEFT, RIGHT } from '../src/modes/race/car';
import { GRIP_RACE, type RaceConfig } from '../src/modes/race/config';
import { drive } from '../src/modes/race/drive';
import { TURN } from '../src/modes/race/fixed';
import { newCar } from '../src/modes/race/state';
import { buildTrack, point, walk } from '../src/modes/race/track';
import { TRACKS } from '../src/modes/race/tracks';

/**
 * A grip bot parked against a wall, nose any way round, must get back to racing: this once
 * alternated gas and brake at the wall for ever (the brake stops at exactly 0, the car never
 * moved, the contact ended, the gas came back). "Racing" is not "off the wall": a car standing
 * beside the wall is off it too. It is moving forward along the road at half the top speed or
 * more, inside the road, for half a second.
 */
const FPS = 30;
const LIMIT_SECONDS = 10;
const G = GRIP_RACE;
const wrap = (d: number) => ((d + TURN / 2) & (TURN - 1)) - TURN / 2;

function freedAfter(id: string, piece: number, side: number, frac: number, deg: number): number {
  const track = buildTrack(TRACKS[id] as never);
  const length = (track.pieces[piece] as { length: number }).length;
  const at = point(track, piece, Math.trunc(length * frac), side * (track.wall - G.radius - 30));
  const car = newCar(0, 'p', true);
  Object.assign(car, {
    x: at.x,
    y: at.y,
    piece,
    heading: (at.heading + Math.round((deg * TURN) / 360)) & (TURN - 1),
    pace: 100,
  });
  for (let k = 0; k < 3; k += 1) drive(car, track, G);
  let streak = 0;
  for (let k = 0; k < LIMIT_SECONDS * FPS; k += 1) {
    car.keys = decide(0, [car], binCars([car], track.bounds), track, G);
    drive(car, track, G);
    const w = walk(track, car.piece, car.x, car.y);
    const off = wrap(point(track, car.piece, w.along, 0).heading - car.heading);
    const racing =
      Math.abs(w.lateral) <= track.road &&
      car.wall === 0 &&
      car.speed >= G.topSpeed / 2 &&
      Math.abs(off) < TURN / 12;
    streak = racing ? streak + 1 : 0;
    if (streak >= FPS / 2) return (k - streak + 1) / FPS;
  }
  return Number.POSITIVE_INFINITY;
}

describe('a grip bot at a wall', () => {
  for (const id of ['temple', 'ring']) {
    it(`is racing again within ${LIMIT_SECONDS} s, ${id}, every piece, both sides, every nose angle`, () => {
      const pieces = buildTrack(TRACKS[id] as never).pieces.length;
      const stuck: string[] = [];
      let worst = 0;
      for (let piece = 0; piece < pieces; piece += 1) {
        for (const side of [1, -1]) {
          for (const frac of [0.2, 0.5, 0.8]) {
            for (let deg = 0; deg < 360; deg += 15) {
              const t = freedAfter(id, piece, side, frac, deg);
              if (t === Number.POSITIVE_INFINITY)
                stuck.push(`p${piece} s${side} f${frac} ${deg}deg`);
              else worst = Math.max(worst, t);
            }
          }
        }
      }
      expect(stuck).toEqual([]);
    }, 120000);
  }
});

/**
 * A wall turns a glancing car's nose along it, but never round: a car that slides backwards along
 * the wall (reversing off it with the wheel held) must not have its nose swung the other way.
 * Compared with the same run with the alignment switched off, the nose may differ by a little,
 * never by more than a right angle.
 */
describe('the wall and a reversing grip car', () => {
  const NO_ALIGN: RaceConfig = { ...G, grip: { ...G.grip, wallAlign: 0 } };
  const track = buildTrack(TRACKS.temple as never);

  function endingNose(piece: number, side: number, into: number, wheel: number, cfg: RaceConfig) {
    const length = (track.pieces[piece] as { length: number }).length;
    const at = point(
      track,
      piece,
      Math.trunc(length / 2),
      side * (track.wall - cfg.radius - cfg.reach),
    );
    const car = newCar(0, 'c', false);
    Object.assign(car, {
      x: at.x,
      y: at.y,
      heading: (at.heading + side * into) & (TURN - 1),
      piece,
      keys: GAS,
    });
    for (let k = 0; k < FPS; k += 1) drive(car, track, cfg);
    car.keys = BRAKE | wheel;
    for (let k = 0; k < 2 * FPS; k += 1) drive(car, track, cfg);
    return car.heading;
  }

  it('never ends with the nose more than a right angle from where it ends without alignment', () => {
    const swung: string[] = [];
    for (let piece = 0; piece < track.pieces.length; piece += 1) {
      for (const side of [1, -1]) {
        for (const into of [171, 341, 512, 683]) {
          for (const wheel of [LEFT, RIGHT]) {
            const a = endingNose(piece, side, into, wheel, G);
            const b = endingNose(piece, side, into, wheel, NO_ALIGN);
            if (Math.abs(wrap(a - b)) > TURN / 4) swung.push(`p${piece} s${side} ${into} ${wheel}`);
          }
        }
      }
    }
    expect(swung).toEqual([]);
  });
});

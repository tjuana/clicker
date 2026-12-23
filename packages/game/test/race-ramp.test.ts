import { describe, expect, it } from 'vitest';
import { carFlags } from '../src/modes/race';
import { BRAKE, type Car, GAS, LEFT } from '../src/modes/race/car';
import { cos, ONE, sin } from '../src/modes/race/fixed';
import { JUMPING } from '../src/modes/race/flight';
import { newCar, type RaceState } from '../src/modes/race/state';
import { point, project } from '../src/modes/race/track';
import { deal, HANDLINGS, me, onPad, run, step, track } from './race-pads';

describe.each(HANDLINGS)('the ramp (%s)', (_, config) => {
  const ramp = deal('ramp', 12);

  it('throws a car at top speed 6642 units along its heading, whatever the keys say', () => {
    const takeoff = step(onPad(ramp, config, { speed: 246, keys: GAS }), config).state;
    expect(me(takeoff).jumpTicks).toBeGreaterThan(0);
    const from = me(takeoff);
    const air = run({ ...takeoff, cars: [{ ...from, keys: LEFT | BRAKE }] }, config, 27);
    const to = me(air);
    // 27 moves of 246 along the nose, truncated per axis as on the ground (the straight is not
    // axis-aligned, so the spec's round 6,642 is a little short here).
    expect(to.x - from.x).toBe(27 * Math.trunc((246 * cos(from.heading)) / ONE));
    expect(to.y - from.y).toBe(27 * Math.trunc((246 * sin(from.heading)) / ONE));
    expect(Math.abs(Math.hypot(to.x - from.x, to.y - from.y) - 6642)).toBeLessThan(40);
    expect(to.heading).toBe(from.heading);
    expect(to.speed).toBe(246);
  });

  it('shows the jumping bit on exactly 27 consecutive steps from the take-off', () => {
    let state = onPad(ramp, config, { speed: 200, keys: GAS });
    const bits: boolean[] = [];
    for (let i = 0; i < 32; i++) {
      state = step(state, config).state;
      bits.push((carFlags(state, me(state)) & JUMPING) !== 0);
    }
    expect(bits.indexOf(false)).toBe(27);
    expect(bits.lastIndexOf(true)).toBe(26);
  });

  it('clears the wheel at take-off', () => {
    const car = me(step(onPad(ramp, config, { speed: 150, steer: 100, turn: 30 }), config).state);
    expect([car.steer, car.turn]).toEqual([0, 0]);
  });

  it('keeps the wall in the air: the car is pushed back, slowed and turned along it', () => {
    const along = (track.pieces[12]?.length ?? 0) / 2;
    const edge = track.wall - config.radius - 200;
    const tangent = point(track, 12, along, 0).heading;
    const start = onPad(ramp, config, {
      ...point(track, 12, along, edge),
      heading: (tangent + 200) & 4095,
      speed: 200,
      jumpTicks: 20,
    });
    // `onPad` finds the dealt pad's tick; here only the wall matters, so no pad is entered.
    let now: RaceState = { ...start, padSeed: undefined };
    for (let i = 0; i < 6; i++) now = step(now, config).state;
    const car = me(now);
    expect(Math.abs(project(track, car.piece, car.x, car.y).lateral)).toBeLessThanOrEqual(
      track.wall - config.radius,
    );
    expect(car.speed).toBeLessThan(200);
    // Under grip the velocity follows the nose through the wall's turn, so landing is clean.
    expect(Math.abs(-car.vx * sin(car.heading) + car.vy * cos(car.heading)) / ONE).toBeLessThan(2);
    const off = (h: number) => Math.abs(((h - tangent + 2048) & 4095) - 2048);
    expect(off(car.heading)).toBeLessThan(200);
    expect(car.jumpTicks).toBe(14);
  });

  it('counts a boost down in the air and leaves the speed alone', () => {
    const base = onPad(ramp, config, { speed: 246, jumpTicks: 12, boostTicks: 5 });
    let now: RaceState = { ...base, padSeed: undefined };
    for (let i = 0; i < 8; i++) {
      now = step(now, config).state;
      expect(me(now).speed).toBe(246);
    }
    expect(me(now).boostTicks).toBe(0);
  });

  it('gives the keys back on landing', () => {
    let now = step(onPad(ramp, config, { speed: 100, keys: GAS }), config).state;
    const flying = me(now).speed;
    now = run(now, config, 27);
    expect(me(now).jumpTicks).toBeFalsy();
    expect(me(now).speed).toBe(flying);
    const heading = me(now).heading;
    const after = run({ ...now, cars: [{ ...me(now), keys: GAS | LEFT }] }, config, 6);
    expect(me(after).speed).toBeGreaterThan(flying);
    expect(me(after).heading).not.toBe(heading);
  });

  it('passes over a car in the way without moving it or being moved', () => {
    const takeoff = step(onPad(ramp, config, { speed: 150, keys: GAS }), config).state;
    const jumper = me(takeoff);
    const rock: Car = {
      ...newCar(1, 'p1', false),
      x: jumper.x + 600,
      y: jumper.y,
      heading: jumper.heading,
      piece: jumper.piece,
      lap: 1,
    };
    const alone = step(takeoff, config).state;
    const crowd = step({ ...takeoff, cars: [jumper, rock] }, config);
    expect(crowd.changes.bumped).toEqual([]);
    expect(crowd.state.cars[1]?.x).toBe(rock.x);
    expect(crowd.state.cars[1]?.y).toBe(rock.y);
    expect(me(crowd.state).x).toBe(me(alone).x);
    expect(me(crowd.state).y).toBe(me(alone).y);
  });

  it('does not take a pad it flies over, but takes it after leaving and entering again', () => {
    const boost = deal('boost');
    const start = onPad(boost, config, { speed: 60, jumpTicks: 1, keys: GAS });
    let now = step(start, config).state;
    expect(me(now).boostTicks ?? 0).toBe(0);
    for (let i = 0; i < 80 && me(now).onPad; i++) {
      now = step(now, config).state;
      expect(me(now).boostTicks ?? 0).toBe(0);
    }
    expect(me(now).onPad).toBe(false);
    const along = (track.pieces[boost.piece]?.length ?? 0) / 2;
    const back = {
      ...me(now),
      ...point(track, boost.piece, along, boost.lateral),
      piece: boost.piece,
    };
    now = step({ ...now, cars: [back] }, config).state;
    expect(me(now).boostTicks).toBeGreaterThan(0);
  });

  it('does not start a jump in flight, nor a flight in a jump', () => {
    const flying = step(onPad(ramp, config, { speed: 100, flightTicks: 50 }), config).state;
    expect(me(flying).jumpTicks ?? 0).toBe(0);
    const flight = deal('flight');
    const jumping = step(onPad(flight, config, { speed: 100, jumpTicks: 10 }), config).state;
    expect(me(jumping).flightTicks ?? 0).toBe(0);
  });

  if (config.handling === 'grip') {
    it('drops the sideways slide at take-off: the car moves along its nose', () => {
      const start = onPad(ramp, config, { speed: 150, keys: GAS });
      const car = me(start);
      // Sliding 45 degrees off the nose, as after a spin.
      const side = ((car.heading + 512) & 4095) as number;
      const sliding = {
        ...car,
        vx: Math.round((150 * config.grip.scale * cos(side)) / ONE),
        vy: Math.round((150 * config.grip.scale * sin(side)) / ONE),
      };
      const takeoff = step({ ...start, cars: [sliding] }, config).state;
      const from = me(takeoff);
      const sideways = -from.vx * sin(from.heading) + from.vy * cos(from.heading);
      expect(Math.abs(sideways / ONE)).toBeLessThan(2);
      const air = run({ ...takeoff, cars: [{ ...from, keys: 0 }] }, config, 10);
      const to = me(air);
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const across = Math.abs(-dx * sin(from.heading) + dy * cos(from.heading)) / ONE;
      expect(across).toBeLessThan(10);
      expect(dx * cos(from.heading) + dy * sin(from.heading)).toBeGreaterThan(0);
    });
  }
});

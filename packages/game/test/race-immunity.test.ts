import { describe, expect, it } from 'vitest';
import { type Car, GAS } from '../src/modes/race/car';
import { ARCADE, ARCADE_GRIP, type RaceConfig } from '../src/modes/race/config';
import { TILE } from '../src/modes/race/fixed';
import { BONUS, type PadKind, pickup } from '../src/modes/race/flight';
import { setSpeed } from '../src/modes/race/grip';
import { emptyRace, newCar, type RaceState } from '../src/modes/race/state';
import { point, project } from '../src/modes/race/track';
import { type Drop, deal, me, onPad, RESET, run, step, track } from './race-pads';

const STRAIGHTS = [0, 3, 5, 8, 10, 12, 14, 18];

/** A pad of `kind` is live on the same piece and lane at ticks `from` and `from + 1`; returns where. */
function liveTwice(kind: PadKind, seed: number, from: number): Drop | null {
  for (const piece of STRAIGHTS) {
    const now = pickup(track.id, piece, seed, from);
    const next = pickup(track.id, piece, seed, from + 1);
    if (now?.kind === kind && next?.kind === kind && now.lateral === next.lateral)
      return { seed, tick: from, piece, lateral: now.lateral };
  }
  return null;
}

/** A `first` pad at some tick, and a `second` pad live `gap` and `gap + 1` ticks after it. */
function pair(first: PadKind, second: PadKind, gap: number): { a: Drop; b: Drop } {
  for (let skip = 0; skip < 200; skip++) {
    const a = deal(first, undefined, 1, skip);
    const b = liveTwice(second, a.seed, a.tick + gap);
    if (b) return { a, b };
  }
  throw new Error('no such pair of pads');
}

/** The owner on a rocket pad at `drop.tick`, and a rival a tile ahead of it on the same piece. */
function shot(drop: Drop, rival: Partial<Car>, config: RaceConfig): RaceState {
  const base = onPad(drop, config, { speed: 100, keys: GAS });
  const owner = me(base);
  const ahead = project(track, owner.piece, owner.x, owner.y).along + TILE;
  const other: Car = {
    ...newCar(1, 'p1', false),
    ...point(track, owner.piece, ahead, 0),
    piece: owner.piece,
    lap: 1,
    ...rival,
  };
  return { ...base, cars: [owner, other] };
}

/**
 * Launches the shot from `state`, lets it fly `late` ticks beyond its due tick's eve, patches the
 * rival (a car must be fair game at the lock, so what protects it is applied afterwards) and takes
 * the due tick's step: the state after the arrival, if the due tick comes `late` ticks after the pad's.
 */
function arrive(state: RaceState, config: RaceConfig, rival: Partial<Car>): RaceState {
  const flying = run(state, config, BONUS.rocketTicks);
  const cars = [me(flying), { ...(flying.cars[1] as Car), ...rival }];
  return step({ ...flying, cars }, config).state;
}

describe.each([ARCADE, ARCADE_GRIP])('immunity ($handling)', (config) => {
  it('a rocket misses a car on its last move in the air, and hits it a move later', () => {
    const drop = deal('rocket');
    for (const [jumpTicks, hit] of [
      [1, false],
      [0, true],
    ] as const) {
      const after = arrive(shot(drop, {}, config), config, { jumpTicks });
      expect(after.cars[1]?.resetTicks === RESET).toBe(hit);
    }
  });

  it('oil protects a car through the 80th tick after it, and not the 81st', () => {
    // The rocket falls on the 80th tick after the spin, or on the 81st.
    const gap = BONUS.spinTicks + BONUS.immuneTicks - BONUS.rocketTicks;
    const { a, b } = pair('oil', 'rocket', gap);
    const spun = me(step(onPad(a, config, { speed: 100 }), config).state);
    expect(spun.oilTicks).toBeGreaterThan(0);
    for (const [late, hit] of [
      [0, false],
      [1, true],
    ] as const) {
      const state = shot({ ...b, tick: b.tick + late }, {}, config);
      const after = arrive(state, config, { immuneUntil: spun.immuneUntil });
      expect(after.cars[1]?.resetTicks === RESET).toBe(hit);
    }
  });

  it('a rocket hit protects a car through the 90th tick after it, and not the 91st', () => {
    const { a, b } = pair('rocket', 'oil', BONUS.rocketTicks + RESET + BONUS.immuneTicks);
    const hit = arrive(shot(a, {}, config), config, {}).cars[1] as Car;
    expect(hit.resetTicks).toBe(RESET);
    for (const [late, spins] of [
      [0, false],
      [1, true],
    ] as const) {
      const state = onPad({ ...b, tick: b.tick + late }, config, { immuneUntil: hit.immuneUntil });
      if (config.handling === 'grip') setSpeed(me(state), 100, config);
      const after = step({ ...state, cars: [{ ...me(state), speed: 100 }] }, config).state;
      expect(!!me(after).oilTicks).toBe(spins);
      if (!spins) expect(me(after).speed).toBeGreaterThan(90);
    }
  });
});

it('an immune car is still pushed by an ordinary bump', () => {
  const along = (track.pieces[12]?.length ?? 0) / 2;
  const car = (slot: number, extra: Partial<Car> = {}): Car => ({
    ...newCar(slot, `p${slot}`, false),
    ...point(track, 12, along + slot * 200, 0),
    piece: 12,
    lap: 1,
    ...extra,
  });
  const state = { ...emptyRace(track.id, 7, [car(0, { immuneUntil: 9999 }), car(1)]), tick: 10 };
  const after = step(state, ARCADE);
  expect(after.changes.bumped).toContain(0);
  const moved = me(after.state);
  expect(Math.hypot(moved.x - me(state).x, moved.y - me(state).y)).toBeGreaterThan(0);
});

import { describe, expect, it } from 'vitest';
import type { Car } from '../src/modes/race/car';
import type { RaceConfig } from '../src/modes/race/config';
import { BONUS } from '../src/modes/race/flight';
import { setSpeed } from '../src/modes/race/grip';
import { stepRace } from '../src/modes/race/race';
import { newCar, type RaceState } from '../src/modes/race/state';
import { point, project } from '../src/modes/race/track';
import { growth, LINEAR, traversalCost } from './complexity';
import { deal, HANDLINGS, me, onPad, run, step, track } from './race-pads';

const d2 = (a: Car, b: Car) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

/** A stationary car in lap 1 on `piece`, `along` units in and `lateral` off the centreline. */
function carAt(
  config: RaceConfig,
  slot: number,
  piece: number,
  along: number,
  lateral: number,
  extra: Partial<Car> = {},
): Car {
  const car: Car = {
    ...newCar(slot, `p${slot}`, false),
    ...point(track, piece, along, lateral),
    piece,
    lap: 1,
    ...extra,
  };
  if (extra.speed !== undefined && config.handling === 'grip') setSpeed(car, extra.speed, config);
  return car;
}

describe.each(HANDLINGS)('a cracker (%s)', (_, config) => {
  const drop = deal('cracker', 12);
  const T = drop.tick;
  const mid = (track.pieces[12]?.length ?? 0) / 2;
  const lane = drop.lateral;
  const at = (slot: number, along: number, lateral: number, extra: Partial<Car> = {}) =>
    carAt(config, slot, 12, mid + along, lateral, extra);

  /** The taker on the pad, stationary, with rivals around it. */
  const scene = (rivals: Car[], extra: Partial<Car> = {}): RaceState =>
    onPad(drop, config, { speed: 0, ...extra }, rivals);
  /** The same tick with no pad to enter: what the rivals would have done untouched. */
  const control = (state: RaceState) => step({ ...state, padSeed: undefined }, config);

  it('bursts where its taker stands, and spins, slows and shields the cars it hits', () => {
    const rivals = [at(1, 3000, lane + 1200, { speed: 2000, boostTicks: 50 })];
    const start = scene(rivals);
    const out = step(start, config);
    const taker = me(out.state);
    expect(out.changes.bursts).toEqual([
      { kind: 'cracker', slot: 0, x: taker.x, y: taker.y, victims: [1] },
    ]);
    const plain = control(start).state.cars[1] as Car;
    const victim = out.state.cars[1] as Car;
    expect(victim.oilTicks).toBe(BONUS.spinTicks);
    expect(victim.boostTicks).toBe(0);
    expect(plain.boostTicks).toBeGreaterThan(0);
    expect(victim.speed).toBe(Math.trunc(plain.speed / 2));
    expect(victim.vx).toBe(Math.trunc(plain.vx / 2));
    expect(victim.vy).toBe(Math.trunc(plain.vy / 2));
    expect(victim.immuneUntil).toBe(T + BONUS.spinTicks + BONUS.immuneTicks);
    expect(Object.is(victim.vx, -0) || Object.is(victim.vy, -0)).toBe(false);
    // The taker is untouched.
    expect(taker.oilTicks ?? 0).toBe(0);
    expect(taker.immuneUntil ?? 0).toBe(0);
  });

  it('is aimed away from its taker with a vector of the set length', () => {
    const out = step(scene([at(1, 3000, 1200)]), config);
    const v = out.state.cars[1] as Car;
    expect(v.shoveStep).toBe(0);
    expect(Math.hypot(v.shoveX ?? 0, v.shoveY ?? 0)).toBeGreaterThan(BONUS.shove - 4);
    expect(Math.hypot(v.shoveX ?? 0, v.shoveY ?? 0)).toBeLessThanOrEqual(BONUS.shove);
    const taker = me(out.state);
    // Same side: the shove points the way the victim lies from the taker.
    expect((v.shoveX ?? 0) * (v.x - taker.x) + (v.shoveY ?? 0) * (v.y - taker.y)).toBeGreaterThan(
      0,
    );
  });

  it('reaches exactly the radius and no further', () => {
    // The start straight runs due north, so a whole number of units along it is a whole distance:
    // the taker stands at the middle of piece 0 and the rivals on the straight before it.
    const first = deal('cracker', 0);
    const len = track.pieces[0]?.length ?? 0;
    const last = track.pieces.length - 1;
    const behind = track.pieces[last]?.length ?? 0;
    const edge = BONUS.blastRadius - len / 2;
    for (const [gap, hit] of [
      [0, true],
      [1, false],
    ] as const) {
      const taker = carAt(config, 0, 0, len / 2, first.lateral, { speed: 0 });
      // The two straights meet with a few units of rounding: find the spot whose distance is exact.
      let rival: Car | undefined;
      for (let da = -12; da <= 12 && !rival; da++)
        for (let dl = -12; dl <= 12 && !rival; dl++) {
          const car = carAt(config, 1, last, behind - edge + gap + da, first.lateral + dl);
          if (d2(car, taker) === (BONUS.blastRadius + gap) ** 2) rival = car;
        }
      expect(rival).toBeDefined();
      const start: RaceState = { ...onPad(first, config, {}, []), cars: [taker, rival as Car] };
      expect(step(start, config).changes.bursts[0]?.victims).toEqual(hit ? [1] : []);
    }
  });

  it('takes the two nearest, and the lower slots on a tie, in whatever order the cars are stored', () => {
    const four = [
      at(1, 4000, lane + 1200),
      at(2, 2000, lane - 1200),
      at(3, 5000, lane + 1200),
      at(4, 3000, lane - 1200),
    ];
    expect(step(scene(four), config).changes.bursts[0]?.victims).toEqual([2, 4]);
    // Two spots at exactly the same squared distance, one the point reflection of the other
    // through the taker, fight for the last place; a nearer car already holds the first.
    const taker = me(scene([]));
    const ahead = at(2, 3000, lane + 1200);
    const behind = {
      ...at(1, -3000, lane - 1200),
      x: 2 * taker.x - ahead.x,
      y: 2 * taker.y - ahead.y,
    };
    expect(d2(ahead, taker)).toBe(d2(behind, taker));
    const tied = [at(3, 1500, lane + 300), ahead, behind];
    for (const rivals of [tied, [...tied].reverse()]) {
      const start = scene(rivals);
      for (const cars of [start.cars, [...start.cars].reverse()]) {
        const out = step({ ...start, cars }, config);
        expect(out.changes.bursts[0]?.victims).toEqual([3, 1]);
      }
    }
  });

  it('shoves a car it stands on with the full vector, whichever slot is the taker', () => {
    // Bump pushes the pair apart before the blast, so they are never found on top of each other:
    // the coincident-centres rule is a guard, and the shove is the full length either way.
    for (const [mine, theirs] of [
      [0, 5],
      [5, 0],
    ] as const) {
      const taker = onPad(drop, config, { speed: 0, slot: mine });
      // Already on the pad: it does not fire a cracker of its own.
      const near = { ...me(taker), slot: theirs, publicId: 'q', onPad: true };
      const out = step({ ...taker, cars: [me(taker), near] }, config);
      const v = out.state.cars.find((car) => car.slot === theirs) as Car;
      expect(out.changes.bursts[0]?.victims).toEqual([theirs]);
      expect(Math.hypot(v.shoveX ?? 0, v.shoveY ?? 0)).toBeGreaterThan(BONUS.shove - 4);
    }
  });

  describe('the shove', () => {
    /** The state right after the blast, and the vector it dealt to car 1. */
    function blasted(rival: Car) {
      const out = step(scene([rival]), config).state;
      const v = out.cars[1] as Car;
      return { out, vx: v.shoveX ?? 0, vy: v.shoveY ?? 0 };
    }
    const cleared = (state: RaceState): RaceState => ({
      ...state,
      cars: state.cars.map((car) => ({ ...car, shoveX: 0, shoveY: 0, shoveStep: 0 })),
    });

    it('moves a car by exactly its vector over nine moves, whatever its signs', () => {
      const cases = [
        at(1, 3000, 1200),
        at(1, -3000, 1200),
        at(1, 2500, -1100),
        at(1, -2700, -1100),
      ];
      const signs = new Set<string>();
      for (const rival of cases) {
        const { out, vx, vy } = blasted(rival);
        signs.add(`${Math.sign(vx)}${Math.sign(vy)}`);
        const moved = run(out, config, BONUS.shoveTicks);
        const still = run(cleared(out), config, BONUS.shoveTicks);
        const a = moved.cars[1] as Car;
        const b = still.cars[1] as Car;
        expect([a.x - b.x, a.y - b.y]).toEqual([vx, vy]);
        expect([a.shoveX, a.shoveY, a.shoveStep]).toEqual([0, 0, 0]);
        // Nothing is left over for later.
        const later = run(moved, config, 5);
        const laterStill = run(still, config, 5);
        expect([later.cars[1]?.x, later.cars[1]?.y]).toEqual([
          (laterStill.cars[1]?.x ?? 0) + vx,
          (laterStill.cars[1]?.y ?? 0) + vy,
        ]);
        expect(a.shoveX).toBe(0);
      }
      // A negative component and a vector that is not a multiple of nine were both exercised.
      expect([...signs].some((s) => s.includes('-'))).toBe(true);
      const odd = blasted(cases[0] as Car);
      expect(odd.vx % 9 !== 0 || odd.vy % 9 !== 0).toBe(true);
    });

    it('is stopped by a wall and does not carry the car past it', () => {
      const limit = track.wall - config.radius;
      const side = lane > 0 ? -1 : 1;
      const rival = at(1, 400, side * (limit - 150));
      const { out, vx, vy } = blasted(rival);
      const before = project(track, 12, rival.x, rival.y).lateral;
      const free = project(track, 12, rival.x + vx, rival.y + vy).lateral;
      // Premise: unwalled, the shove would have gone well through the wall.
      expect(Math.abs(free)).toBeGreaterThan(limit + 500);
      const end = run(out, config, BONUS.shoveTicks + 2).cars[1] as Car;
      const lateral = project(track, 12, end.x, end.y).lateral;
      expect(Math.abs(lateral)).toBeLessThanOrEqual(limit + 2);
      expect(Math.abs(before)).toBeLessThan(limit);
    });

    it('counts a shove back across the start line once', () => {
      const first = deal('cracker', 0);
      const along = (track.pieces[0]?.length ?? 0) / 2;
      const taker = carAt(config, 0, 0, along, first.lateral, { speed: 0 });
      const victim = carAt(config, 1, 0, 300, first.lateral);
      const start: RaceState = {
        ...onPad(first, config, {}, []),
        cars: [taker, victim],
      };
      const out = step(start, config);
      expect(out.changes.bursts[0]?.victims).toEqual([1]);
      let now = out.state;
      const laps: number[] = [];
      for (let i = 0; i < BONUS.shoveTicks + 3; i++) {
        const next = step(now, config);
        laps.push(next.state.cars[1]?.lap ?? -9);
        now = next.state;
      }
      // Pushed over the line the wrong way: one lap lost, once, and not again afterwards.
      expect(laps[0]).toBe(1);
      expect(laps.at(-1)).toBe(0);
      expect(laps.filter((lap, i) => i > 0 && lap !== laps[i - 1])).toHaveLength(1);
      expect(Math.min(...laps)).toBe(0);
      expect(now.cars[1]?.piece).toBe(track.pieces.length - 1);
    });

    it('is dropped by a car that is rolling to a reset', () => {
      const { out } = blasted(at(1, 3000, 1200));
      const mended = out.cars.map((car, i) => (i === 1 ? { ...car, resetTicks: 5 } : car));
      const after = step({ ...out, cars: mended }, config).state.cars[1] as Car;
      const was = out.cars[1] as Car;
      expect([after.x, after.y]).toEqual([was.x, was.y]);
      expect([after.shoveX, after.shoveY, after.shoveStep]).toEqual([0, 0, 0]);
    });

    it('survives a trip through JSON mid-way', () => {
      const { out } = blasted(at(1, 3000, 1200));
      const half = run(out, config, 4);
      expect(half.cars[1]?.shoveStep).toBe(4);
      const revived = JSON.parse(JSON.stringify(half)) as RaceState;
      expect(run(revived, config, 8)).toEqual(run(half, config, 8));
    });
  });

  describe('leaves alone a car that is', () => {
    it.each([
      ['immune', { immuneUntil: T }],
      ['on a jump', { jumpTicks: 3 }],
      ['in a flight', { flightTicks: 3 }],
      ['finished', { finish: 1 }],
      ['at lap zero', { lap: 0 }],
      ['rolling to a reset', { resetTicks: 5 }],
    ] as [string, Partial<Car>][])('%s', (_, extra) => {
      // The very same car, not protected, is hit: the rest is no excuse.
      expect(step(scene([at(1, 2000, lane + 1200)]), config).changes.bursts[0]?.victims).toEqual([
        1,
      ]);
      const out = step(scene([at(1, 2000, lane + 1200, extra)]), config);
      expect(out.changes.bursts[0]?.victims).toEqual([]);
      expect(out.state.cars[1]?.oilTicks ?? 0).toBe(0);
    });
  });

  it('still fires for a taker another blast hit, and the second blast picks from the cars left', () => {
    const base = scene([at(2, 3000, lane + 1200), at(3, 3500, lane - 1200)]);
    // A second taker, close behind the first on the same pad.
    const second = carAt(config, 1, 12, mid + 700, lane, { speed: 0 });
    const out = step({ ...base, cars: [me(base), second, ...base.cars.slice(1)] }, config);
    expect(out.changes.bursts.map((b) => [b.slot, b.victims])).toEqual([
      [0, [1, 2]],
      [1, [0, 3]],
    ]);
  });

  it('reports a blast with nobody in range, with no victims', () => {
    const out = step(scene([at(1, 8000, lane)]), config);
    expect(out.changes.bursts).toEqual([
      { kind: 'cracker', slot: 0, x: me(out.state).x, y: me(out.state).y, victims: [] },
    ]);
  });

  it('does not fire for a taker that is out of control or has no live pad', () => {
    expect(step(scene([at(1, 2000, lane + 1200)], { oilTicks: 4 }), config).changes.bursts).toEqual(
      [],
    );
    const start = scene([at(1, 2000, lane + 1200)]);
    expect(step({ ...start, padSeed: undefined }, config).changes.bursts).toEqual([]);
  });

  it('reads each rival once: the cost of a blast grows linearly with the field', () => {
    const t0 = (track.pieces[12]?.start ?? 0) + mid;
    const ratio = growth((size) => {
      const field = Array.from({ length: size }, (_, i) => {
        const t = t0 - 3000 + Math.floor(i / 9) * 700;
        const piece = track.pieces.findIndex((p) => t >= p.start && t < p.start + p.length);
        const own = track.pieces[piece];
        return carAt(config, i + 1, piece, t - (own?.start ?? 0), ((i % 9) - 4) * 700);
      });
      const base = scene(field);
      const cost = (padSeed: number | undefined) => {
        let victims = 0;
        const total = traversalCost(() => {
          const out = stepRace({ ...base, padSeed }, track, config);
          victims = out.changes.bursts[0]?.victims.length ?? 0;
        });
        if (padSeed !== undefined) expect(victims).toBe(BONUS.blastVictims);
        return total;
      };
      return Math.max(1, cost(drop.seed) - cost(undefined) + 1);
    });
    expect(ratio).toBeLessThan(LINEAR * 2);
  });
});

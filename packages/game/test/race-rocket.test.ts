import { describe, expect, it } from 'vitest';
import { carFlags } from '../src/modes/race';
import type { Car } from '../src/modes/race/car';
import type { RaceConfig } from '../src/modes/race/config';
import { BONUS, FLYING, pickup } from '../src/modes/race/flight';
import { stepRace } from '../src/modes/race/race';
import { newCar, type RaceState } from '../src/modes/race/state';
import { point, project } from '../src/modes/race/track';
import { counted, growth, LINEAR, type Tally } from './complexity';
import { deal, HANDLINGS, me, onPad, RESET, run, step, track } from './race-pads';

/** How far round the track a car is: the same sum the rules take. */
function progress(car: Car): number {
  const piece = track.pieces[car.piece];
  return (
    (car.lap - 1) * track.length +
    (piece?.start ?? 0) +
    project(track, car.piece, car.x, car.y).along
  );
}

/** A stationary rival exactly `gap` progress units ahead of `owner`, at its own lateral offset. */
function rival(
  slot: number,
  owner: Car,
  gap: number,
  lateral: number,
  extra: Partial<Car> = {},
): Car {
  const goal = progress(owner) + gap;
  for (let d = -3; d <= 3; d++) {
    for (let dl = 0; dl < 6; dl++) {
      const t = goal + d - (owner.lap - 1) * track.length;
      const piece = track.pieces.findIndex((p) => t >= p.start && t < p.start + p.length);
      const car: Car = {
        ...newCar(slot, `p${slot}`, false),
        ...point(track, piece, t - (track.pieces[piece]?.start ?? 0), lateral + dl),
        piece,
        lap: owner.lap,
        ...extra,
      };
      if (progress(car) - progress(owner) === gap) return car;
    }
  }
  throw new Error(`no spot ${gap} ahead`);
}

describe.each(HANDLINGS)('a rocket in flight (%s)', (_, config) => {
  const drop = deal('rocket', 12);
  const side = drop.lateral > 0 ? drop.lateral - 1000 : drop.lateral + 1000;
  // A second lane a car's width and more from the first, so that two rivals never touch.
  const other = side > 0 ? side - 700 : side + 700;
  const due = drop.tick + BONUS.rocketTicks;

  /** The shooter on the pad, stationary, with the rivals placed relative to it. */
  function scene(gaps: number[], extra: Partial<Car> = {}): RaceState {
    const base = onPad(drop, config, { speed: 0 });
    const owner = me(base);
    return {
      ...base,
      cars: [owner, ...gaps.map((g, i) => rival(i + 1, owner, g, i % 2 ? other : side, extra))],
    };
  }

  it('is launched at entry, lands twelve ticks later, and touches nobody in between', () => {
    const start = scene([TILE_GAP]);
    const launched = step(start, config);
    const target = launched.state.cars[1] as Car;
    expect(launched.changes.shots).toEqual([
      { kind: 'rocket', from: 0, to: 1, x: me(start).x, y: me(start).y, at: drop.tick, due },
    ]);
    expect(launched.state.shots).toEqual([
      {
        kind: 'rocket',
        from: 0,
        to: 1,
        at: drop.tick,
        due,
        x: me(start).x,
        y: me(start).y,
        tx: target.x,
        ty: target.y,
      },
    ]);
    expect(launched.changes.arrivals).toEqual([]);
    let now = launched.state;
    for (let t = drop.tick + 1; t < due; t++) {
      const out = step(now, config);
      expect(out.state.cars[1]?.resetTicks ?? 0).toBe(0);
      expect(out.changes.arrivals).toEqual([]);
      now = out.state;
    }
    const landed = step(now, config);
    const victim = landed.state.cars[1] as Car;
    expect(victim.resetTicks).toBe(RESET);
    expect([victim.speed, victim.vx, victim.vy]).toEqual([0, 0, 0]);
    expect(victim.immuneUntil).toBe(due + RESET + BONUS.immuneTicks);
    expect(landed.changes.arrivals).toEqual([
      { kind: 'rocket', to: 1, at: drop.tick, hit: true, x: victim.x, y: victim.y },
    ]);
    expect(landed.state.shots).toEqual([]);
  });

  it.each([
    [0, false],
    [1, true],
    [BONUS.range, true],
    [BONUS.range + 1, false],
  ])('a rival %i units ahead is locked: %s', (gap, locked) => {
    const out = step(scene([gap]), config);
    expect(out.changes.shots.length).toBe(locked ? 1 : 0);
    expect(out.state.shots?.length).toBe(locked ? 1 : 0);
    // The gap is what the rules saw: both cars have stayed where they were put.
    expect(progress(out.state.cars[1] as Car) - progress(me(out.state))).toBe(gap);
  });

  it('locks the nearest rival, and the lower slot on a tie', () => {
    const state = scene([6000, 3000, 3000]);
    const out = step(state, config);
    expect(out.changes.shots.map((s) => s.to)).toEqual([2]);
    // Whichever order the cars are stored in.
    const flipped = step({ ...state, cars: [...state.cars].reverse() }, config);
    expect(flipped.changes.shots.map((s) => s.to)).toEqual([2]);
  });

  it('puts one shot on a target: a second shooter takes the next rival, or nobody', () => {
    const base = onPad(drop, config, { speed: 0 });
    const first = { ...me(base), y: me(base).y };
    const place = (lateral: number, slot: number): Car => ({
      ...newCar(slot, `p${slot}`, false),
      ...point(track, drop.piece, (track.pieces[drop.piece]?.length ?? 0) / 2, lateral),
      piece: drop.piece,
      lap: 1,
    });
    // Immune, so that the two shooters are not each other's nearest rival.
    const a = { ...first, ...place(drop.lateral - 300, 0), immuneUntil: 9999 };
    const b = { ...place(drop.lateral + 300, 1), immuneUntil: 9999 };
    const front = rival(2, a, 3000, side);
    const far = rival(3, a, 6000, side);
    for (const [cars, expected] of [
      [
        [a, b, front, far],
        [
          [0, 2],
          [1, 3],
        ],
      ],
      [[a, b, front], [[0, 2]]],
    ] as const) {
      const out = step({ ...base, cars: [...cars] }, config);
      expect(out.changes.shots.map((s) => [s.from, s.to])).toEqual(expected);
    }
  });

  it('keeps the target it locked: the lead changes in flight and the shot still lands', () => {
    const launched = step(scene([4000]), config).state;
    const near = run(launched, config, 5);
    const shooter = me(near);
    // The target is now behind the shooter, which is no longer anything it has to be ahead of.
    const behind = rival(1, shooter, 1, side);
    const moved = {
      ...(near.cars[1] as Car),
      x: behind.x - 3 * 4096,
      y: behind.y,
      piece: behind.piece,
    };
    const out = run({ ...near, cars: [shooter, moved] }, config, due - near.tick - 1);
    const landed = step(out, config);
    expect(landed.changes.arrivals[0]?.hit).toBe(true);
    // The shot followed the car to where it stood, not to where it stood when locked.
    expect(out.shots?.[0]?.tx).toBe(out.cars[1]?.x);
    expect(landed.changes.arrivals[0]?.x).toBe(landed.state.cars[1]?.x);
    expect(landed.state.cars[1]?.resetTicks).toBe(RESET);
  });

  it('lands even when the shooter has finished in the meantime', () => {
    const launched = step(scene([4000]), config).state;
    const done = { ...me(launched), finish: launched.tick };
    const landed = run(
      { ...launched, cars: [done, launched.cars[1] as Car] },
      config,
      BONUS.rocketTicks,
    );
    expect(landed.cars[1]?.resetTicks).toBeGreaterThan(0);
  });

  describe('at the due tick', () => {
    const launched = () => run(scene([4000]), config, 1);
    const toDue = (state: RaceState, mend: Partial<Car>) => {
      const before = run(state, config, BONUS.rocketTicks - 1);
      const cars = [me(before), { ...(before.cars[1] as Car), ...mend }];
      return step({ ...before, cars }, config);
    };

    it('a car on its last airborne move dodges: a jump, a flight', () => {
      for (const mend of [{ jumpTicks: 1 }, { flightTicks: 1 }]) {
        const out = toDue(launched(), mend);
        expect(out.changes.arrivals.map((a) => a.hit)).toEqual([false]);
        expect(out.state.cars[1]?.resetTicks ?? 0).toBe(0);
      }
    });

    it('a flight dodges on its last airborne move and not a move later', () => {
      const before = run(launched(), config, BONUS.rocketTicks - 2);
      for (const [flightTicks, hit] of [
        [2, false],
        [1, true],
      ] as const) {
        const cars = [me(before), { ...(before.cars[1] as Car), flightTicks }];
        const out = run({ ...before, cars }, config, 2);
        expect((out.cars[1]?.resetTicks ?? 0) > 0).toBe(hit);
        expect(out.shots).toEqual([]);
      }
    });

    it('immunity makes it miss', () => {
      const out = toDue(launched(), { immuneUntil: due });
      expect(out.changes.arrivals.map((a) => a.hit)).toEqual([false]);
      expect(out.state.cars[1]?.resetTicks ?? 0).toBe(0);
    });

    it('a finished target is a miss, and the arrival ends at its last centre', () => {
      const out = toDue(launched(), { finish: 3 });
      const target = out.state.cars[1] as Car;
      expect(out.changes.arrivals).toEqual([
        { kind: 'rocket', to: 1, at: drop.tick, hit: false, x: target.x, y: target.y },
      ]);
    });

    it('a target that has left the field is a miss at its last known centre', () => {
      const state = launched();
      const before = run(state, config, BONUS.rocketTicks - 2);
      const last = before.cars[1] as Car;
      const cars = [me(before), { ...last, out: true }];
      const out = run({ ...before, cars }, config, 1);
      expect(out.shots?.length).toBe(1);
      const landed = step(out, config);
      expect(landed.changes.arrivals).toEqual([
        { kind: 'rocket', to: 1, at: drop.tick, hit: false, x: last.x, y: last.y },
      ]);
    });
  });

  it('is dropped without an arrival when the race ends in flight', () => {
    const launched = step(scene([4000]), config).state;
    const ending = { ...config, cap: launched.tick + 3 };
    let now = launched;
    const arrivals: unknown[] = [];
    for (let i = 0; i < 4; i++) {
      const out = stepRace(now, track, ending);
      arrivals.push(...out.changes.arrivals);
      now = out.state;
    }
    expect(now.shots).toEqual([]);
    expect(arrivals).toEqual([]);
    expect(now.cars[1]?.resetTicks ?? 0).toBe(0);
  });

  it('survives a trip through JSON: the same states and changes to the due tick', () => {
    const launched = run(scene([4000]), config, 5);
    let a = launched;
    let b: RaceState = JSON.parse(JSON.stringify(launched));
    for (let i = 0; i < 8; i++) {
      const x = step(a, config);
      const y = step(b, config);
      expect(y.state).toEqual(x.state);
      expect(y.changes).toEqual(x.changes);
      a = x.state;
      b = y.state;
    }
    expect(a.cars[1]?.resetTicks).toBeGreaterThan(0);
  });

  it('leaves the state it was given as it was', () => {
    const launched = step(scene([4000]), config).state;
    const frozen = JSON.stringify(launched);
    step(launched, config);
    expect(JSON.stringify(launched)).toBe(frozen);
  });
});

const TILE_GAP = 4096;

describe('a rocket that meets a ramp on its due tick', () => {
  const config: RaceConfig = HANDLINGS[0]?.[1] as RaceConfig;
  const STRAIGHTS = [0, 3, 5, 8, 10, 12, 14, 18];

  it('is dodged by a jump taken on that very tick', () => {
    const start = (p: number) => track.pieces[p]?.start ?? 0;
    const middle = (p: number) => start(p) + (track.pieces[p]?.length ?? 0) / 2;
    for (let seed = 1; seed < 400; seed++) {
      for (const from of STRAIGHTS) {
        for (let tick = 1; tick <= BONUS.period; tick++) {
          if (pickup(track.id, from, seed, tick)?.kind !== 'rocket') continue;
          const due = tick + BONUS.rocketTicks;
          for (const p of STRAIGHTS) {
            const ramp = pickup(track.id, p, seed, due);
            const gap = middle(p) - middle(from);
            // The ramp opens on the due tick itself: the straight lies bare until then.
            // The shooter stands at the far end of its pad and the target at the near end of its own.
            if (ramp?.kind !== 'ramp' || gap <= 0 || gap - 1800 > BONUS.range) continue;
            let bare = true;
            for (let k = tick; k < due; k++) if (pickup(track.id, p, seed, k)) bare = false;
            if (!bare) continue;
            const base = onPad({ seed, tick, piece: from, lateral: 0 }, config, { speed: 0 });
            const where = point(
              track,
              from,
              (track.pieces[from]?.length ?? 0) / 2 + 900,
              pickup(track.id, from, seed, tick)?.lateral ?? 0,
            );
            const owner = { ...me(base), ...where };
            const target: Car = {
              ...newCar(1, 'p1', false),
              ...point(track, p, (track.pieces[p]?.length ?? 0) / 2 - 900, ramp.lateral),
              piece: p,
              lap: 1,
            };
            const out = step(
              run({ ...base, cars: [owner, target] }, config, BONUS.rocketTicks - 1),
              config,
            );
            expect(out.changes.shots).toEqual([]);
            const launched = run({ ...base, cars: [owner, target] }, config, 1);
            expect(launched.shots?.length).toBe(1);
            const landed = step(run(launched, config, BONUS.rocketTicks - 1), config);
            expect(landed.changes.arrivals.map((a) => a.hit)).toEqual([false]);
            expect(landed.state.cars[1]?.jumpTicks).toBeGreaterThan(0);
            expect(landed.state.cars[1]?.resetTicks ?? 0).toBe(0);
            return;
          }
        }
      }
    }
    throw new Error('no rocket pad with a ramp opening twelve ticks later ahead of it');
  });
});

describe('locking a rocket', () => {
  it('reads each car once more, however many there are', () => {
    const config = HANDLINGS[0]?.[1] as RaceConfig;
    const drop = deal('rocket', 12);
    const ratio = growth((size) => {
      const base = onPad(drop, config, { speed: 0 });
      const owner = me(base);
      const field = Array.from({ length: size - 1 }, (_, i) =>
        rival(i + 1, owner, 1100 + i * 9, i % 2 ? 1000 : -1000),
      );
      // Every read of the track's pieces is a projection: the cost of one car's progress. What the
      // lock adds is the difference between a tick that has a pad to enter and one that has none.
      const cost = (padSeed: number | undefined) => {
        const tally: Tally = { touches: 0 };
        const watched = { ...track, pieces: counted(track.pieces, tally) };
        const out = stepRace({ ...base, padSeed, cars: [owner, ...field] }, watched, config);
        if (padSeed !== undefined) expect(out.changes.shots.length).toBeGreaterThan(0);
        return tally.touches;
      };
      return cost(drop.seed) - cost(undefined);
    });
    expect(ratio).toBeGreaterThan(LINEAR * 0.5);
    expect(ratio).toBeLessThan(LINEAR * 2);
  });
});

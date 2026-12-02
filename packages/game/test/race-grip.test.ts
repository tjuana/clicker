import { describe, expect, it } from 'vitest';
import { binCars } from '../src/modes/race/bins';
import { decide } from '../src/modes/race/bot';
import { type Car, GAS, RIGHT } from '../src/modes/race/car';
import { GRIP_RACE, RACE, type RaceConfig } from '../src/modes/race/config';
import { drive } from '../src/modes/race/drive';
import { TILE } from '../src/modes/race/fixed';
import { setSpeed } from '../src/modes/race/grip';
import { over, startRace, stepRace } from '../src/modes/race/race';
import { emptyRace, newCar } from '../src/modes/race/state';
import { buildTrack, point, project, type TrackData } from '../src/modes/race/track';
import { TRACKS } from '../src/modes/race/tracks';

/**
 * What the tyre model promises, seen from outside: where the cars go, never how `grip.ts` gets
 * them there. Angles and velocities here are read with `Math` and the cars' public fields, so
 * nothing is shared with the code under test. Each test names a defect that turns it red.
 */
const FPS = 30;
const SCALE = GRIP_RACE.grip.scale;
const RAD = (2 * Math.PI) / 4096;

// The Temple's first piece: a straight 2.5 tiles long, a corridor 4 tiles wide, heading north.
const temple = buildTrack(TRACKS.temple as TrackData);
const WALL = temple.wall;

/** A car on the Temple's first straight, `offset` heading steps off the road's direction. */
function carAt(along: number, lateral: number, offset = 0): Car {
  const spot = point(temple, 0, along, lateral);
  const car = newCar(0, 'c', false);
  Object.assign(car, { x: spot.x, y: spot.y, heading: (spot.heading + offset) & 4095, piece: 0 });
  return car;
}

/** The velocity in units a tick, and its parts along and across the nose. */
function motion(car: Car) {
  const vx = car.vx / SCALE;
  const vy = car.vy / SCALE;
  const h = car.heading * RAD;
  return {
    speed: Math.hypot(vx, vy),
    along: vx * Math.cos(h) + vy * Math.sin(h),
    across: -vx * Math.sin(h) + vy * Math.cos(h),
  };
}

/** The velocity's part towards the right wall of the first straight, whose direction is north. */
function towardsWall(car: Car): number {
  const road = temple.pieces[0]?.heading ?? 0;
  const h = ((road + 1024) & 4095) * RAD;
  return (car.vx * Math.cos(h) + car.vy * Math.sin(h)) / SCALE;
}

function run(car: Car, ticks: number, config: RaceConfig, each?: (tick: number) => void): void {
  for (let tick = 1; tick <= ticks; tick += 1) {
    drive(car, temple, config);
    each?.(tick);
  }
}

describe('the turning circle at walking pace', () => {
  /** Radius of the path a car draws at full lock, from where it has been: half its extent. */
  function radius(config: RaceConfig, tilesPerSecond: number): number {
    const car = carAt(5000, -1000);
    // The pace caps the gas, so the car holds the speed the test asks for.
    car.pace = Math.round(((tilesPerSecond * TILE) / FPS / config.topSpeed) * 100);
    car.keys = GAS | RIGHT;
    const xs: number[] = [];
    const ys: number[] = [];
    run(car, 60, config);
    // Longer than one lap of the circle (about 10000 units at 26 a tick).
    run(car, 450, config, () => {
      expect(car.wall).toBe(0);
      xs.push(car.x);
      ys.push(car.y);
    });
    return (Math.max(...xs) - Math.min(...xs) + Math.max(...ys) - Math.min(...ys)) / 4;
  }

  // Planted defect: GripConfig.lock 260 -> 400 in RACE.grip makes the circle 0.26 tile: red.
  // On `RACE` (classic: the nose is the direction of travel) the same measure is 0.21 tile.
  it('is at least 0.38 tile across at 0.2 tiles/s', () => {
    expect(radius(GRIP_RACE, 0.2)).toBeGreaterThanOrEqual(0.38 * TILE);
  });
});

describe('the nose and the velocity', () => {
  /** The largest part of the velocity across the nose, once the wheel has reached lock. */
  function acrossAtLock(tilesPerSecond: number, ticks: number, config = GRIP_RACE): number {
    const car = carAt(1000, -1500);
    const speed = Math.round((tilesPerSecond * TILE) / FPS);
    // The pace caps the gas, so the car holds the speed the test asks for.
    car.pace = Math.round((speed / config.topSpeed) * 100);
    setSpeed(car, speed, config);
    car.keys = GAS | RIGHT;
    let worst = 0;
    run(car, ticks, config, (tick) => {
      // The wheel moves at a fixed rate, so it is at lock after a few ticks; a wall ends the run.
      if (tick > 15 && car.wall === 0) worst = Math.max(worst, Math.abs(motion(car).across));
    });
    return worst;
  }

  // Planted defect: GripConfig.gripRoad 8 -> 0 (no tyres: the turn's sideways speed is never taken off): red.
  it('follows the nose at 0.5 tiles/s, at full lock', () => {
    expect(acrossAtLock(0.5, 60)).toBeLessThan(1);
  });

  // Planted defect: GripConfig.gripRoad 8 -> 1000 (the tyres never let go): red.
  it('slides at top speed, at full lock, within two seconds', () => {
    // 1.6 tiles/s is 218 units a tick.
    const car = carAt(500, -2200);
    setSpeed(car, GRIP_RACE.topSpeed, GRIP_RACE);
    car.keys = GAS | RIGHT;
    let worst = 0;
    // Until the first wall: a slide into a wall would be measured as the wall's work.
    for (let tick = 0; tick < 2 * FPS && car.wall === 0; tick += 1) {
      drive(car, temple, GRIP_RACE);
      if (car.wall === 0) worst = Math.max(worst, Math.abs(motion(car).across));
    }
    expect(worst).toBeGreaterThan(5);
  });
});

describe('a wall', () => {
  /** A car at top speed, nose `offset` steps off the road's direction, with no key pressed. */
  function hitsRightWall(config: RaceConfig, offset: number) {
    const car = carAt(1000, 2800, offset);
    car.pace = 100;
    if (config.handling === 'grip') setSpeed(car, config.topSpeed, config);
    else car.speed = config.topSpeed;
    const trace: { heading: number; speed: number; wall: number; away: number }[] = [];
    for (let tick = 0; tick < 3 * FPS; tick += 1) {
      drive(car, temple, config);
      trace.push({
        heading: car.heading,
        speed: config.handling === 'grip' ? motion(car).speed : Math.abs(car.speed),
        wall: car.wall,
        away: -towardsWall(car),
      });
    }
    return { trace, startHeading: carAt(1000, 2800, offset).heading };
  }

  // 15 degrees is 171 heading steps. The speed is compared with the tick before the touch, not
  // with top speed: the strip of grass in front of the wall has already taken some.
  // Planted defect: GripConfig.wallFriction 30 -> 300 (a scrape stops the car) or restitution
  // 20 -> 200 (the car is thrown back) takes the speed through the contact below 80%.
  it('keeps 80% of the speed through a 15 degree touch, and lets go within half a second', () => {
    const { trace } = hitsRightWall(GRIP_RACE, 171);
    const first = trace.findIndex((t) => t.wall > 0);
    expect(first).toBeGreaterThan(0);
    // The first tick without contact after the touch began.
    const release = trace.findIndex((t, i) => i > first && t.wall === 0);
    expect(release).toBeGreaterThan(first);
    expect(release - first).toBeLessThanOrEqual(FPS / 2);
    // Ticks in contact only: the release tick is also the one on which the grass slows the car.
    const before = trace[first - 1]?.speed ?? 0;
    const through = Math.min(...trace.slice(first, release).map((t) => t.speed));
    expect(through).toBeGreaterThanOrEqual(0.8 * before);
  });

  // Planted defect: GripConfig.alignSpeed 10 -> 0 turns a head-on car
  // along the wall (the nose moves by 512 steps); or restitution 20 -> 0 leaves the car stuck to the wall.
  // Run against `RACE` (classic turns the nose a quarter of the way to the wall every tick) the
  // heading assertion fails.
  it('turns the nose by at most 8 steps in a head-on hit, and sends the car away from the wall', () => {
    const { trace, startHeading } = hitsRightWall(GRIP_RACE, 1024);
    const first = trace.findIndex((t) => t.wall > 0);
    expect(first).toBeGreaterThanOrEqual(0);
    // How far the nose ever strays from the heading it had on entry, round the circle.
    const strayed = trace.map((t) => Math.abs(((t.heading - startHeading + 2048) & 4095) - 2048));
    expect(Math.max(...strayed)).toBeLessThanOrEqual(8);
    // On the tick of the hit the velocity already points away from the wall, and the car is
    // clear of it a tick later: not stuck.
    expect(trace[first]?.away).toBeGreaterThan(0);
    expect(trace[first + 1]?.wall).toBe(0);
  });
});

describe('a bot stopped against a wall', () => {
  // Planted defect: GRIP_BOT.backOut and backIn 0 (the bot never reverses): red.
  it('is off the wall for good within five seconds', () => {
    const car = carAt(2000, WALL - GRIP_RACE.radius - GRIP_RACE.reach + 40, 1024);
    car.bot = true;
    car.pace = 100;
    // Nose straight into the right-hand wall, standing still, already touching it.
    let clear = 0;
    let freed = -1;
    for (let tick = 0; tick < 5 * FPS && freed < 0; tick += 1) {
      const bins = binCars([car], temple.bounds);
      car.keys = decide(0, [car], bins, temple, GRIP_RACE);
      drive(car, temple, GRIP_RACE);
      clear = car.wall === 0 ? clear + 1 : 0;
      // Half a second clear of the wall, and the nose back on the road: not a bounce.
      if (clear >= FPS / 2) freed = tick;
    }
    expect(freed).toBeGreaterThanOrEqual(0);
  });
});

/** Whole races: the bots of one physics, twenty on the track, three laps. */
interface Race {
  finishers: number;
  lapTimes: number[];
  /** Longest run of seconds in which a car gained under a tenth of a tile on its place a second ago. */
  longestStall: number;
  /** Car-ticks spent touching a wall. */
  atWall: number;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function race(id: string, config: RaceConfig): Race {
  const track = buildTrack(TRACKS[id] as TrackData);
  const cars = Array.from({ length: 20 }, (_, s) => newCar(s, `b${s}`, true));
  let state = startRace(emptyRace(id, 1, cars, config.handling), track, config);
  const lapTimes: number[] = [];
  const past: number[][] = cars.map(() => []);
  const stall = cars.map(() => 0);
  let longestStall = 0;
  let atWall = 0;
  while (!over(state, config)) {
    const step = stepRace(state, track, config);
    state = step.state;
    for (const lap of step.changes.laps) if (lap.time !== null) lapTimes.push(lap.time);
    state.cars.forEach((car, i) => {
      if (car.wall > 0) atWall += 1;
      if (car.finish !== null) return;
      const ground =
        (car.lap - 1) * track.length +
        (track.pieces[car.piece]?.start ?? 0) +
        project(track, car.piece, car.x, car.y).along;
      const history = past[i] as number[];
      history.push(ground);
      if (history.length > FPS) {
        const before = history.shift() ?? ground;
        stall[i] = ground - before < TILE / 10 ? (stall[i] ?? 0) + 1 : 0;
        longestStall = Math.max(longestStall, stall[i] ?? 0);
      }
    });
  }
  return {
    finishers: state.cars.filter((car) => car.finish !== null).length,
    lapTimes,
    longestStall,
    atWall,
  };
}

describe('twenty grip bots race three laps', () => {
  for (const id of ['temple', 'ring']) {
    const classic = race(id, RACE);
    const grip = race(id, GRIP_RACE);

    // Planted defect: GRIP_BOT.wheelBand 20 -> 400 (the bot hardly steers) strands cars.
    it(`${id}: every car finishes and none goes a second without gaining ground`, () => {
      expect(grip.finishers).toBe(20);
      expect(grip.longestStall).toBeLessThanOrEqual(0);
    });

    it(`${id}: the median lap is within 10% of the classic bots'`, () => {
      const ratio = median(grip.lapTimes) / median(classic.lapTimes);
      expect(ratio).toBeGreaterThan(0.9);
      expect(ratio).toBeLessThan(1.1);
    });

    it(`${id}: the bots touch walls no more than the classic bots do`, () => {
      expect(grip.atWall).toBeLessThanOrEqual(classic.atWall);
    });
  }
});

describe('the same grip race twice', () => {
  /** One number a tick that depends on every car's place, nose and velocity. */
  function digests(): number[] {
    const track = buildTrack(TRACKS.temple as TrackData);
    const cars = Array.from({ length: 20 }, (_, s) => newCar(s, `b${s}`, true));
    let state = startRace(emptyRace('temple', 7, cars, 'grip'), track, GRIP_RACE);
    const out: number[] = [];
    for (let tick = 0; tick < 40 * FPS; tick += 1) {
      state = stepRace(state, track, GRIP_RACE).state;
      let hash = 17;
      for (const car of state.cars) {
        for (const v of [car.x, car.y, car.heading, car.vx, car.vy, car.steer, car.turn]) {
          hash = (Math.imul(hash, 31) + v) | 0;
        }
      }
      out.push(hash);
    }
    return out;
  }

  // Planted defect: a module-level call counter in grip.ts that adds 1 to car.x on every 1001st
  // call (not every 1000th: one race is 24000 calls, so the second would repeat the first's pattern).
  it('is identical tick for tick', () => {
    expect(digests()).toEqual(digests());
  });
});

describe('the cars in a grip race', () => {
  it('never hold a negative zero, which JSON would turn into a plain zero', () => {
    // A state compared with the one a client rebuilds from the wire (the planned prediction) or
    // with toEqual must not differ by a sign on nothing.
    const track = buildTrack(TRACKS.temple as TrackData);
    const cars = Array.from({ length: 12 }, (_, s) => newCar(s, `b${s}`, true));
    let state = startRace(emptyRace('temple', 3, cars, 'grip'), track, GRIP_RACE);
    const bad = new Set<string>();
    for (let tick = 0; tick < 1500 && !over(state, GRIP_RACE); tick += 1) {
      state = stepRace(state, track, GRIP_RACE).state;
      for (const car of state.cars) {
        for (const [field, value] of Object.entries(car)) {
          if (Object.is(value, -0)) bad.add(field);
        }
      }
    }
    expect([...bad]).toEqual([]);
  });
});

import { randomBelow } from '../cycles/random';
import { binCars } from './bins';
import { decide } from './bot';
import { bump } from './bump';
import { type Car, driveAir, onField } from './car';
import type { RaceConfig } from './config';
import { drive } from './drive';
import { BONUS, FLIGHT_PADS, PAD_HALF_LENGTH, PAD_HALF_WIDTH, PAD_KINDS, pickup } from './flight';
import { setSpeed } from './grip';
import type { RaceChanges, RaceResultRow, RaceState, Shot } from './state';
import { gridPitch, point, project, type Track, walk } from './track';

/**
 * How far round the track a car is, in units: the laps it has completed, the pieces before its
 * own and the distance into it. Lap 1 begins when the start line is first crossed, so a car
 * still on the grid is a little short of zero.
 */
function progress(car: Car, track: Track): number {
  const piece = track.pieces[car.piece];
  const along = project(track, car.piece, car.x, car.y).along;
  return (car.lap - 1) * track.length + (piece?.start ?? 0) + along;
}

/** Cars in the order they stand in the race, as indices into `state.cars`. */
function order(state: RaceState, track: Track): number[] {
  const { cars } = state;
  // Worked out once per car: the comparator below runs n log n times.
  const covered = cars.map((car) => progress(car, track));
  return cars
    .map((_, i) => i)
    .filter((i) => onField(cars[i] as Car))
    .sort((a, b) => {
      const x = cars[a] as Car;
      const y = cars[b] as Car;
      if (x.finish !== null && y.finish !== null) return x.finish - y.finish || x.slot - y.slot;
      if (x.finish !== null) return -1;
      if (y.finish !== null) return 1;
      return (covered[b] as number) - (covered[a] as number) || x.slot - y.slot;
    });
}

/**
 * Out of reach of a rocket's hit: still inside the deadline a loss of control bought, or off the
 * ground. Ordinary bumps and the pads that help a car ignore it.
 */
function protectedCar(car: Car, tick: number): boolean {
  return tick <= (car.immuneUntil ?? -1) || !!car.jumpTicks || !!car.flightTicks;
}

/** Whether a rocket can hit the car: on the field, racing, past the grid, and not protected. */
function validTarget(car: Car, tick: number): boolean {
  return (
    onField(car) &&
    car.finish === null &&
    car.lap > 0 &&
    !car.resetTicks &&
    !protectedCar(car, tick)
  );
}

/** A loss of control without a reset: the controls are cut, the car slows, and it is immune for a while. */
function spin(car: Car, tick: number): void {
  car.boostTicks = 0;
  car.oilTicks = BONUS.spinTicks;
  car.immuneUntil = tick + BONUS.spinTicks + BONUS.immuneTicks;
  // `+ 0`: truncating a small negative gives -0, which is not an integer of the state.
  car.speed = Math.trunc(car.speed / 2) + 0;
  car.vx = Math.trunc(car.vx / 2) + 0;
  car.vy = Math.trunc(car.vy / 2) + 0;
}

/**
 * One of a cracker shove's moves, done before the car's own drive so that the wall and the start
 * line see the shoved position. The cumulative integer share makes the nine moves sum exactly to
 * the vector, and nothing is carried over: what a wall refuses is lost.
 */
function shoveMove(car: Car): void {
  const x = car.shoveX ?? 0;
  const y = car.shoveY ?? 0;
  if (!x && !y) return;
  const k = (car.shoveStep ?? 0) + 1;
  const n = BONUS.shoveTicks;
  car.x += Math.trunc((x * k) / n) - Math.trunc((x * (k - 1)) / n) + 0;
  car.y += Math.trunc((y * k) / n) - Math.trunc((y * (k - 1)) / n) + 0;
  car.shoveStep = k;
  if (k >= n) car.shoveX = car.shoveY = car.shoveStep = 0;
}

/** The cars on the field in race order: finishers by their finish tick, then the rest by progress. */
export function raceOrder(state: RaceState, track: Track): Car[] {
  return order(state, track).map((i) => state.cars[i] as Car);
}

/** Slots in race order. */
export function standings(state: RaceState, track: Track): number[] {
  return raceOrder(state, track).map((car) => car.slot);
}

/**
 * The place-th spot on the grid: in rows behind the start line, back along the centreline,
 * facing the way round.
 */
export function gridSpot(
  track: Track,
  config: RaceConfig,
  place: number,
): { x: number; y: number; heading: number; piece: number } {
  const count = track.pieces.length;
  let piece = count - 1;
  let along =
    (track.pieces[piece]?.length ?? 0) -
    config.gridFront -
    Math.floor(place / track.gridColumns) * config.gridRow;
  while (along < 0) {
    piece = (piece + count - 1) % count;
    along += track.pieces[piece]?.length ?? 0;
  }
  // Columns evenly spaced across the corridor, centred on the centreline; two columns on a
  // one-wide track are the old +-gridLateral.
  const columns = track.gridColumns;
  const pitch = gridPitch(config, track.width, columns);
  const lateral = Math.round(((place % columns) - (columns - 1) / 2) * pitch);
  const where = point(track, piece, along, lateral);
  return { x: where.x, y: where.y, heading: where.heading, piece };
}

/**
 * Cars in rows behind the start line, in slot order (`gridSpot`). A new race: the clock,
 * the finish and the results are cleared. Bots draw their pace from the seed here, so a replay
 * from this state is the same race.
 */
export function startRace(state: RaceState, track: Track, config: RaceConfig): RaceState {
  const rank = state.cars
    .map((_, i) => i)
    .sort((a, b) => (state.cars[a] as Car).slot - (state.cars[b] as Car).slot);
  const places = rank.map((_, i) => i);
  let seed = state.seed;
  if (config.arcade && state.padSeed !== undefined) {
    let draw = state.padSeed;
    for (let i = places.length - 1; i > 0; i--) {
      const next = randomBelow(draw, i + 1);
      draw = next.seed;
      const other = places[next.value] as number;
      places[next.value] = places[i] as number;
      places[i] = other;
    }
  }
  const cars = state.cars.map((car) => ({ ...car }));
  rank.forEach((index, order) => {
    const place = places[order] as number;
    const car = cars[index] as Car;
    const spot = gridSpot(track, config, place);
    let pace = 100;
    if (car.abandoned) {
      // Nobody is at the wheel of a person's car, so it does not race, and it takes no draw: the
      // bots' paces must not depend on whether somebody's connection happened to be down.
      pace = config.coolPace;
    } else if (car.bot) {
      const drawn = randomBelow(seed, 10);
      seed = drawn.seed;
      pace = 88 + drawn.value;
    }
    Object.assign(car, {
      ...spot,
      speed: 0,
      boostTicks:
        config.arcade && state.padSeed !== undefined
          ? Math.min(
              BONUS.launchCap,
              Math.floor(place / track.gridColumns) * BONUS.launchTicksPerRow,
            )
          : 0,
      oilTicks: 0,
      resetTicks: 0,
      flightTicks: 0,
      jumpTicks: 0,
      immuneUntil: 0,
      shoveX: 0,
      shoveY: 0,
      shoveStep: 0,
      onPad: false,
      vx: 0,
      vy: 0,
      steer: 0,
      turn: 0,
      lap: 0,
      keys: 0,
      finish: null,
      best: null,
      lapStart: 0,
      pace,
      wall: 0,
      touch: 0,
      out: false,
    });
  });
  return {
    ...state,
    cars,
    seed,
    tick: 0,
    firstFinish: null,
    results: null,
    onGrid: true,
    shots: [],
  };
}

export function over(state: RaceState, config: RaceConfig): boolean {
  if (state.tick >= config.cap) return true;
  if (state.firstFinish !== null && state.tick >= state.firstFinish + config.afterFirst)
    return true;
  return state.cars.every((car) => !onField(car) || car.finish !== null);
}

/**
 * `names` are fixed into the rows: the results stay on screen between races, when the room may
 * already have forgotten a player who left.
 */
export function raceResults(
  state: RaceState,
  track: Track,
  config: RaceConfig,
  names: Record<string, string> = {},
): RaceResultRow[] {
  return order(state, track).map((i, place) => {
    const car = state.cars[i] as Car;
    const done = car.finish !== null;
    return {
      rank: place + 1,
      slot: car.slot,
      publicId: car.publicId,
      name: names[car.publicId] ?? '',
      laps: done ? config.laps : Math.max(0, Math.min(config.laps, car.lap - 1)),
      best: car.best,
      finish: car.finish,
      short: done ? null : Math.max(0, config.laps * track.length - progress(car, track)),
    };
  });
}

/**
 * One tick of the race. The cars are copied and the copies driven, so the state it was given
 * is left as it was. Order: drive, bump, then the start line, counted from where the car
 * ends up: a push over the line one way and a drive over it the other cancel.
 */
export function stepRace(
  state: RaceState,
  track: Track,
  config: RaceConfig,
): { state: RaceState; changes: RaceChanges } {
  // A race that is over stays as it ended: a late tick must not add a finish, or move the
  // results the players have already been shown.
  if (over(state, config))
    return {
      state,
      changes: { laps: [], finished: [], bumped: [], bursts: [], shots: [], arrivals: [] },
    };
  const tick = state.tick + 1;
  const cars = state.cars.map((car) => ({ ...car }));
  // A car that joined mid-race is not on the field: it is neither driven, nor bumped, nor
  // counted, and the bots do not see it. `live` holds the same objects as `cars`.
  const live = cars.some((car) => car.out) ? cars.filter(onField) : cars;
  // Bots, and finished cars of either kind, decide before anybody moves, all from the one
  // picture of where the cars stand.
  const bins = live.some((car) => car.bot || car.finish !== null)
    ? binCars(live, track.bounds)
    : null;
  for (let i = 0; i < live.length; i += 1) {
    const car = live[i] as Car;
    if ((car.bot || car.finish !== null) && bins !== null) {
      car.keys = decide(i, live, bins, track, config);
    }
  }
  // Two tunings for the whole tick, not one copy of the config per boosted or flying car per tick:
  // a full grid on a pad is up to twenty copies, thirty times a second, for objects that never differ.
  const boostedConfig = {
    ...config,
    topSpeed: Math.round(config.topSpeed * BONUS.boostFactor),
    accel: config.accel * 3,
  };
  const flyingConfig = {
    ...config,
    topSpeed: Math.round(config.topSpeed * BONUS.flightFactor),
    accel: config.accel * 2,
  };
  const crossings = new Int8Array(live.length);
  // Whether each car began its move out of control or in the air: such a car collects nothing on
  // that move, even though the occupancy latch still follows it.
  const blind = new Uint8Array(live.length);
  // Cars that began the move in the air (1 a jump, 2 a flight): their timer counts down after this
  // tick's resolution, so the last airborne move still dodges a shot and a grant is never counted.
  const aloft = new Uint8Array(live.length);
  const reset = Math.round(config.ticksPerSecond * BONUS.resetSeconds);
  for (let i = 0; i < live.length; i += 1) {
    const car = live[i] as Car;
    blind[i] = car.resetTicks || car.oilTicks || car.flightTicks || car.jumpTicks ? 1 : 0;
    aloft[i] = (car.jumpTicks ? 1 : 0) | (car.flightTicks ? 2 : 0);
    if (car.resetTicks) {
      car.shoveX = car.shoveY = car.shoveStep = 0;
      car.resetTicks--;
      if (!car.resetTicks) {
        const at = project(track, car.piece, car.x, car.y);
        car.heading = point(track, car.piece, at.along, at.lateral).heading;
      }
      continue;
    }
    if (car.shoveStep !== undefined && car.shoveStep < BONUS.shoveTicks) shoveMove(car);
    const keys = car.keys;
    if (car.oilTicks) {
      car.keys = 0;
      car.oilTicks--;
    }
    const boosted = !!car.boostTicks;
    if (boosted) car.boostTicks = (car.boostTicks ?? 1) - 1;
    if (car.jumpTicks) {
      crossings[i] = driveAir(car, track, config);
      // Under grip the velocity follows the nose, so landing resumes along the landing heading.
      if (config.handling === 'grip') setSpeed(car, car.speed, config);
    } else {
      const tuning = boosted ? boostedConfig : car.flightTicks ? flyingConfig : config;
      crossings[i] = drive(car, track, tuning);
    }
    car.keys = keys;
  }

  // Indices into `live` of the cars that entered a rocket pad this tick.
  const shooters: number[] = [];
  // Likewise the cars that entered a cracker pad and an oil pad.
  const crackers: number[] = [];
  const oilers: number[] = [];
  const touchedBefore = Int32Array.from(live, (car) => car.touch);
  bump(live, track.bounds, config);
  // A push can carry a car back over the line it has just crossed. Its piece is then stale and
  // the next tick would count the same crossing again, as a lap lost and a lap won; walking it
  // here puts the push in this tick's count, where the two cancel.
  for (let i = 0; i < live.length; i += 1) {
    const car = live[i] as Car;
    const moved = walk(track, car.piece, car.x, car.y);
    car.piece = moved.piece;
    const length = track.pieces[moved.piece]?.length ?? 0;
    let inside = false;
    if (
      Math.abs(moved.along - length / 2) <= PAD_HALF_LENGTH &&
      car.finish === null &&
      !car.resetTicks &&
      // Behind the start line (lap 0) is the grid: on the Ring its back rows stand inside a pad's
      // area, and a pickup there would be taken before the car has moved.
      car.lap > 0
    ) {
      const dynamic = state.padSeed !== undefined && config.arcade;
      const drop = dynamic ? pickup(track.id, moved.piece, state.padSeed ?? 0, tick) : null;
      for (const kind of PAD_KINDS) {
        if (!config.arcade && kind !== 'flight') continue;
        const lane = dynamic
          ? drop?.kind === kind
            ? drop.lateral
            : undefined
          : kind === 'flight'
            ? FLIGHT_PADS[track.id]?.[moved.piece]
            : undefined;
        if (lane === undefined || Math.abs(moved.lateral - lane) > PAD_HALF_WIDTH) continue;
        inside = true;
        if (car.onPad || blind[i]) break;
        const hz = config.ticksPerSecond;
        if (kind === 'flight') car.flightTicks = 3 * hz;
        if (kind === 'boost') {
          car.boostTicks = Math.round(BONUS.boostSeconds * hz);
          if (car.speed > 0) {
            const v = Math.min(
              Math.round(config.topSpeed * BONUS.boostFactor),
              car.speed + Math.round(config.topSpeed * 0.25),
            );
            const ratio = v / car.speed;
            car.speed = v;
            car.vx = Math.round(car.vx * ratio);
            car.vy = Math.round(car.vy * ratio);
          }
        }
        // Oil and crackers resolve after the pads, in slot order: a cracker chooses its victims
        // before any oil spin this tick has made a car immune.
        if (kind === 'oil') oilers.push(i);
        if (kind === 'cracker') crackers.push(i);
        if (kind === 'ramp') {
          car.jumpTicks = BONUS.jumpTicks;
          car.steer = car.turn = 0;
          // The slide is dropped at take-off: all the velocity is along the nose.
          if (config.handling === 'grip') setSpeed(car, car.speed, config);
        }
        if (kind === 'rocket') shooters.push(i);
        break;
      }
    }
    car.onPad = inside;
    crossings[i] = (crossings[i] as number) + moved.crossed;
  }
  const changes: RaceChanges = {
    laps: [],
    finished: [],
    bumped: [],
    bursts: [],
    shots: [],
    arrivals: [],
  };
  let firstFinish = state.firstFinish;
  for (let i = 0; i < live.length; i += 1) {
    const car = live[i] as Car;
    // A car newly touching someone: a contact that goes on is not another bump.
    if ((car.touch & ~(touchedBefore[i] as number)) !== 0) changes.bumped.push(car.slot);
    if (car.finish !== null) continue;
    const crossed = crossings[i] as number;
    if (crossed < 0) {
      car.lap += crossed;
      // The lap being driven was cut short; its time would be a lie.
      car.lapStart = -1;
    } else if (crossed > 0) {
      car.lap += crossed;
      let time: number | null = null;
      if (car.lap >= 2 && car.lapStart >= 0) {
        time = tick - car.lapStart;
        car.best = car.best === null ? time : Math.min(car.best, time);
      }
      car.lapStart = tick;
      changes.laps.push({ slot: car.slot, lap: car.lap, time, best: car.best });
      if (car.lap > config.laps) {
        car.finish = tick;
        // Not frozen: a car stopped on the line is a wall for the cars still racing, and twenty
        // of them across a tile-wide road were one. It cruises on, out of the way, under autopilot.
        car.pace = config.coolPace;
        firstFinish ??= tick;
        changes.finished.push(car.slot);
      }
    }
  }

  // Crackers, then oil, each in ascending slot and each after every pad has been entered. A blast
  // picks from the cars still vulnerable, so a second cracker sees what the first left.
  if (crackers.length > 0) {
    crackers.sort((a, b) => (live[a] as Car).slot - (live[b] as Car).slot);
    const reach = BONUS.blastRadius * BONUS.blastRadius;
    for (const c of crackers) {
      const taker = live[c] as Car;
      // The nearest few, kept sorted by (distance, slot) while one pass over the field fills them.
      const near: Car[] = [];
      const gaps: number[] = [];
      for (let i = 0; i < live.length; i += 1) {
        const rival = live[i] as Car;
        if (i === c || !validTarget(rival, tick)) continue;
        const dx = rival.x - taker.x;
        const dy = rival.y - taker.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > reach) continue;
        let at = near.length;
        while (
          at > 0 &&
          (d2 < (gaps[at - 1] as number) ||
            (d2 === gaps[at - 1] && rival.slot < (near[at - 1] as Car).slot))
        )
          at--;
        if (at >= BONUS.blastVictims) continue;
        near.splice(at, 0, rival);
        gaps.splice(at, 0, d2);
        if (near.length > BONUS.blastVictims) {
          near.pop();
          gaps.pop();
        }
      }
      for (const victim of near) {
        const dx = victim.x - taker.x;
        const dy = victim.y - taker.y;
        const d = Math.floor(Math.sqrt(dx * dx + dy * dy));
        if (d >= 64) {
          victim.shoveX = Math.trunc((dx * BONUS.shove) / d) + 0;
          victim.shoveY = Math.trunc((dy * BONUS.shove) / d) + 0;
        } else {
          // On top of each other there is no direction: the higher slot goes right, the lower left.
          victim.shoveX = victim.slot > taker.slot ? BONUS.shove : -BONUS.shove;
          victim.shoveY = 0;
        }
        victim.shoveStep = 0;
        spin(victim, tick);
      }
      changes.bursts.push({
        kind: 'cracker',
        slot: taker.slot,
        x: taker.x,
        y: taker.y,
        victims: near.map((car) => car.slot),
      });
    }
  }
  if (oilers.length > 0) {
    oilers.sort((a, b) => (live[a] as Car).slot - (live[b] as Car).slot);
    // An immune car drives over it: no spin, no slow-down, no new deadline.
    for (const i of oilers) if (!protectedCar(live[i] as Car, tick)) spin(live[i] as Car, tick);
  }

  // Rockets, resolved only now that every car has moved, crossed the line and taken its pads: the
  // result then does not depend on the order of the cars, and a lap is settled before anyone's
  // progress is read. The shots are copies: the state we were given is left alone.
  let flying: Shot[] = state.shots?.length ? state.shots.map((shot) => ({ ...shot })) : [];
  if (flying.length > 0 || shooters.length > 0) {
    const bySlot = new Map<number, Car>();
    for (const car of live) bySlot.set(car.slot, car);
    for (const shot of flying) {
      const target = bySlot.get(shot.to);
      if (target) {
        shot.tx = target.x;
        shot.ty = target.y;
      }
    }
    // Due this tick: a hit if the target is still fair game; hit or miss, the shot is over.
    const pending: Shot[] = [];
    for (const shot of flying) {
      if (shot.due > tick) {
        pending.push(shot);
        continue;
      }
      const target = bySlot.get(shot.to);
      const hit = target !== undefined && validTarget(target, tick);
      if (hit) {
        target.speed = target.vx = target.vy = target.turn = target.steer = 0;
        target.boostTicks = target.oilTicks = 0;
        target.resetTicks = reset;
        target.immuneUntil = tick + reset + BONUS.immuneTicks;
      }
      changes.arrivals.push({
        kind: shot.kind,
        to: shot.to,
        at: shot.at,
        hit,
        x: hit ? target.x : shot.tx,
        y: hit ? target.y : shot.ty,
      });
    }
    flying = pending;
    if (shooters.length > 0) {
      // Worked out once per car, and only on a tick that locks a shot.
      const covered = live.map((car) => progress(car, track));
      const reserved = new Set(flying.map((shot) => shot.to));
      shooters.sort((a, b) => (live[a] as Car).slot - (live[b] as Car).slot);
      for (const s of shooters) {
        const owner = live[s] as Car;
        let target: Car | undefined;
        let nearest = 0;
        for (let i = 0; i < live.length; i += 1) {
          const rival = live[i] as Car;
          const gap = (covered[i] as number) - (covered[s] as number);
          if (gap <= 0 || gap > BONUS.range || reserved.has(rival.slot)) continue;
          if (target && (gap > nearest || (gap === nearest && rival.slot > target.slot))) continue;
          if (validTarget(rival, tick)) {
            target = rival;
            nearest = gap;
          }
        }
        if (!target) continue;
        reserved.add(target.slot);
        const { x, y } = owner;
        const due = tick + BONUS.rocketTicks;
        flying.push({
          kind: 'rocket',
          from: owner.slot,
          to: target.slot,
          at: tick,
          due,
          x,
          y,
          tx: target.x,
          ty: target.y,
        });
        changes.shots.push({
          kind: 'rocket',
          from: owner.slot,
          to: target.slot,
          x,
          y,
          at: tick,
          due,
        });
      }
    }
  }

  // After the rockets: a car's last move in the air still dodges one. A timer granted this tick
  // is not counted down, so it lasts exactly its moves.
  for (let i = 0; i < live.length; i += 1) {
    const car = live[i] as Car;
    if ((aloft[i] as number) & 1) car.jumpTicks = (car.jumpTicks ?? 1) - 1;
    if ((aloft[i] as number) & 2) car.flightTicks = (car.flightTicks ?? 1) - 1;
  }

  const next: RaceState = { ...state, cars, tick, firstFinish, shots: flying };
  if (over(next, config)) {
    next.results = raceResults(next, track, config);
    // The race is decided: a rocket still in the air has nobody left to hit and says nothing.
    next.shots = [];
  }
  return { state: next, changes };
}

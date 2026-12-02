import type { Bins } from './bins';
import { BRAKE, type Car, GAS, LEFT, RIGHT } from './car';
import type { RaceConfig } from './config';
import { atan2, cos, ONE, sin, TILE, TURN } from './fixed';
import { point, project, type Track } from './track';

/** The cars in the same bin and the eight round it, `index` itself excluded. */
function neighbours(bins: Bins, index: number): number[] {
  const { width, height, head, next } = bins;
  const home = bins.bin[index] as number;
  const bx = home % width;
  const by = Math.floor(home / width);
  const found: number[] = [];
  for (let ny = Math.max(0, by - 1); ny <= Math.min(height - 1, by + 1); ny += 1) {
    for (let nx = Math.max(0, bx - 1); nx <= Math.min(width - 1, bx + 1); nx += 1) {
      for (let j = head[ny * width + nx] as number; j >= 0; j = next[j] as number) {
        if (j !== index) found.push(j);
      }
    }
  }
  return found;
}

/**
 * The lane to drive in: the bot's own, unless a car ahead in it is close, in which case the
 * freer side of that car, if nobody is driving there alongside.
 *
 * Only the cars in the bot's own and neighbouring bins are looked at, so the cost does not grow
 * with the field. A prototype that scanned every car for every bot was the O(n²) this replaces.
 */
function chooseLane(
  index: number,
  cars: Car[],
  bins: Bins,
  track: Track,
  config: RaceConfig,
  mine: number,
  lane: number,
): number {
  const { bot } = config;
  const { length } = track;
  const wrap = (d: number) => ((d % length) + length) % length;
  const near = neighbours(bins, index).map((j) => {
    const other = cars[j] as Car;
    const place = project(track, other.piece, other.x, other.y);
    const there = (track.pieces[other.piece]?.start ?? 0) + place.along;
    // Round the lap: a car just behind the line is just behind it, not nearly a lap ahead.
    return { slot: other.slot, ahead: wrap(there - mine), lateral: place.lateral };
  });

  let blocker: (typeof near)[number] | null = null;
  for (const o of near) {
    if (o.ahead <= 0 || o.ahead > bot.blockGap || Math.abs(o.lateral - lane) >= bot.blockWidth) {
      continue;
    }
    // The nearest, the lower slot on a tie: the answer must not depend on the cars' order.
    if (
      blocker === null ||
      o.ahead < blocker.ahead ||
      (o.ahead === blocker.ahead && o.slot < blocker.slot)
    ) {
      blocker = o;
    }
  }
  if (blocker === null) return lane;
  const swerveMax = bot.swerveMax * track.width;

  const want =
    blocker.lateral > 0
      ? Math.max(-swerveMax, blocker.lateral - bot.swerve)
      : Math.min(swerveMax, blocker.lateral + bot.swerve);
  const taken = near.some((o) => {
    const alongside = Math.abs(wrap(o.ahead + length / 2) - length / 2);
    return alongside < bot.freeGap && Math.abs(o.lateral - want) < bot.freeWidth;
  });
  return taken ? lane : want;
}

/** Lanes grow with the corridor: 3 at width 1, 5 at width 2, spread evenly about the centreline. */
export function laneCount(track: Track): number {
  return Math.round(1 + 2 * track.width);
}

function laneOf(slot: number, track: Track, config: RaceConfig): number {
  const n = laneCount(track);
  return Math.round(((2 * (slot % n) - (n - 1)) * config.bot.lane * track.width) / 2);
}

/**
 * Speed to hold through an arc of the centreline radius `rc`: today's three points (0.5, 1.5
 * and 2.5 tiles are 130, 184 and 218 units a tick) joined by straight lines, held flat beyond.
 */
export function arcSpeed(rc: number, config: RaceConfig): number {
  const [a, b, c] = config.bot.cornerSpeed;
  const t = rc / TILE;
  if (t <= 0.5) return a;
  if (t >= 2.5) return c;
  if (t <= 1.5) return a + Math.round(((rc - TILE / 2) * (b - a)) / TILE);
  return b + Math.round(((rc - 1.5 * TILE) * (c - b)) / TILE);
}

/** The speed to hold: top speed at the bot's pace, or less for the slowest corner it will reach. */
function speedLimit(car: Car, along: number, track: Track, config: RaceConfig): number {
  const { pieces } = track;
  const { bot } = config;
  let limit = Math.round((config.topSpeed * car.pace) / 100);
  const speed = Math.max(0, car.speed);
  // Distance to stop from here at the brakes' pace, plus room; a corner nearer than this
  // (and a horizon beyond) must already be taken at its own speed. The loop therefore visits
  // the few pieces in that distance, not the track.
  const reach = (speed * speed) / (2 * config.brake) + bot.slack + bot.horizon;
  let at = car.piece;
  let distance = (pieces[at]?.length ?? 0) - along;
  const take = (i: number) => {
    const piece = pieces[i];
    if (piece?.kind !== 'arc') return;
    // The slowest arc within reach counts, so the two arcs of a chicane read as one corner.
    limit = Math.min(limit, arcSpeed(piece.rc, config));
  };
  take(at);
  while (distance < reach) {
    at = (at + 1) % pieces.length;
    take(at);
    distance += pieces[at]?.length ?? 0;
  }
  return limit;
}

const wrapSteps = (d: number) => ((d + TURN / 2) & (TURN - 1)) - TURN / 2;

/**
 * Keys under the tyre model. The wheel is a state with a rate, and the velocity lags the nose, so
 * the bang-bang of `classic` overshoots. Instead: the nose is aimed past the target by a part of
 * the angle by which the velocity lags it, a wheel angle that would close the nose's error in
 * `settle` ticks is worked out, and the key pressed is the one that moves the wheel towards it.
 */
function gripKeys(
  car: Car,
  target: { x: number; y: number },
  limit: number,
  config: RaceConfig,
  track: Track,
  here: { along: number; lateral: number },
): number {
  const { bot, grip } = config;
  const gx = target.x - car.x;
  const gy = target.y - car.y;
  const toTarget = atan2(gx, gy);
  const noseErr = wrapSteps(toTarget - car.heading);
  const speed = Math.sqrt(car.vx * car.vx + car.vy * car.vy) / grip.scale;
  const moving = speed > bot.leadSpeed;
  const velErr = moving ? wrapSteps(toTarget - atan2(car.vx, car.vy)) : noseErr;

  if (bot.backOut > 0) {
    // A nose turned away from where the bot wants to go, at a wall and nearly stopped: a bicycle
    // cannot turn without moving, so reverse (the wheel then works the other way) until the nose
    // has come round. Only the car's own state decides, so this stays stateless.
    const aim = (cos(car.heading) * gx + sin(car.heading) * gy) / ONE;
    const dist = Math.sqrt(gx * gx + gy * gy);
    // Reversing only helps when the nose points into the wall, so that backwards is away from it.
    // With the nose turned from the wall the car drives forward and turns round on the move;
    // reversing there only pushed it into the wall behind, for ever.
    const road = point(track, car.piece, here.along, 0).heading;
    const facing = here.lateral * (cos(road) * sin(car.heading) - sin(road) * cos(car.heading)) > 0;
    // Two thresholds, so that the bot does not flicker between reversing and driving: it starts
    // reversing at a wall once the nose is turned far off (cosine under `backIn`) and goes on until
    // it is well round (cosine back over `backOut`).
    const start =
      facing && car.wall > 0 && car.speed < grip.backSpeed && aim * 100 < bot.backIn * dist;
    // Standing still under the brake counts as reversing: the brake stops the car at exactly 0, and
    // without this the next tick's gas pushed it back into the wall for ever.
    const reversing = car.speed < 0 || (car.speed === 0 && (car.keys & BRAKE) !== 0);
    const goOn = facing && reversing && aim * 100 < bot.backOut * dist;
    if (start || goOn) {
      const want = Math.sign(noseErr);
      // Reversing, the nose turns the other way: press the side opposite the target.
      return BRAKE | (want > 0 ? LEFT : RIGHT);
    }
  }

  // Aim the nose past the target by the part of the velocity's lag that `lead` asks for.
  const goal =
    noseErr + Math.trunc((bot.lead * Math.max(-bot.leadMax, Math.min(bot.leadMax, velErr))) / 100);
  // Heading steps a tick are forward speed x wheel / wheelbase, so this wheel angle closes `goal`
  // in `settle` ticks; slow, it is the lock that limits.
  // While the car is still rolling backwards (the gas is slowing it) the wheel works the other way.
  const wheel =
    (car.speed < 0 ? -1 : 1) *
    Math.trunc((goal * grip.wheelbase) / (Math.max(speed, bot.minSpeed) * bot.settle));
  let keys = 0;
  if (wheel > car.steer + bot.wheelBand) keys |= RIGHT;
  else if (wheel < car.steer - bot.wheelBand) keys |= LEFT;
  if (car.speed < limit) keys |= GAS;
  else if (car.speed > limit + config.brake) keys |= BRAKE;
  return keys;
}

/**
 * The key mask of bot `index` for this tick: steer at a point on its lane a little ahead, with
 * the gas down until the speed it may hold, the brake down when it is far over. `bins` are the
 * cars as they stand at the start of the tick, so that every bot decides from the same picture.
 */
export function decide(
  index: number,
  cars: Car[],
  bins: Bins,
  track: Track,
  config: RaceConfig,
): number {
  const car = cars[index] as Car;
  const { bot } = config;
  const { pieces } = track;
  const here = project(track, car.piece, car.x, car.y);
  const mine = (pieces[car.piece]?.start ?? 0) + here.along;
  const lane = chooseLane(index, cars, bins, track, config, mine, laneOf(car.slot, track, config));

  const ahead =
    bot.lookBase + Math.round((bot.lookSpeed * Math.max(0, car.speed)) / config.topSpeed);
  let at = car.piece;
  let along = here.along + ahead;
  while (along > (pieces[at]?.length ?? 0)) {
    along -= pieces[at]?.length ?? 0;
    at = (at + 1) % pieces.length;
  }
  const target = point(track, at, along, lane);
  const limit = speedLimit(car, here.along, track, config);
  if (config.handling === 'grip') return gripKeys(car, target, limit, config, track, here);
  // The cross product's sign says which side the target is on; no angle is ever computed.
  const cross = Math.trunc(
    (cos(car.heading) * (target.y - car.y) - sin(car.heading) * (target.x - car.x)) / ONE,
  );
  let keys = 0;
  if (cross > bot.deadZone) keys |= RIGHT;
  else if (cross < -bot.deadZone) keys |= LEFT;
  if (car.speed < limit) keys |= GAS;
  else if (car.speed > limit + config.brake) keys |= BRAKE;
  return keys;
}

import type { RaceConfig } from './config';
import { cos, ONE, sin, TURN } from './fixed';
import { onRoad, point, project, type Track, walk } from './track';

export const GAS = 1;
export const BRAKE = 2;
export const LEFT = 4;
export const RIGHT = 8;

export interface Car {
  flightTicks?: number;
  onPad?: boolean;
  boostTicks?: number;
  oilTicks?: number;
  resetTicks?: number;
  /** Moves left in the air after a ramp. */
  jumpTicks?: number;
  /** The last tick of immunity after a loss of control (spec, "Immunity"). */
  immuneUntil?: number;
  /** A cracker's shove: the whole vector, and how many of its moves are done. */
  shoveX?: number;
  shoveY?: number;
  shoveStep?: number;
  slot: number;
  /** The id other players see; the secret one never reaches the rules. */
  publicId: string;
  bot: boolean;
  /** A person's car left to the autopilot: it cruises and draws no pace, unlike a bot of the room. */
  abandoned: boolean;
  /** Joined in the middle of a race: off the field until the next one begins. */
  out: boolean;
  x: number;
  y: number;
  /** In `TURN` steps; 0 is east, increasing clockwise as drawn (y down). */
  heading: number;
  /** Signed, along the heading: negative is reversing. */
  speed: number;
  /** `grip` only: velocity in units a tick times `grip.scale`; `speed` is its part along the nose. */
  vx: number;
  vy: number;
  /** `grip` only: the wheel angle in heading steps, positive to the right. */
  steer: number;
  /** `grip` only: heading in 1/64 steps not yet carried into `heading`. */
  turn: number;
  piece: number;
  lap: number;
  keys: number;
  finish: number | null;
  best: number | null;
  lapStart: number;
  /** Percent of top speed this car can use; 100 for a human. */
  pace: number;
  /** Consecutive ticks the car has been touching a wall. */
  wall: number;
  /**
   * The cars this one overlapped last tick, a bit for each slot. Kept so that a bump is
   * reported when a contact begins and not on every tick it lasts. A mask over slots, one number
   * a car, because a list of pairs would grow with the square of the field; it fits since slots
   * are numbered from zero at each start and a room holds at most twenty (`maxCars`).
   */
  touch: number;
}

/** Whether the car takes part in the race. One that joined in the middle of it waits off the field. */
export function onField(car: Pick<Car, 'out'>): boolean {
  return !car.out;
}

/** The speed after gas, brake or drag; `scale` lets the grip model run it on a scaled value. */
export function alongAfter(
  speed: number,
  keys: number,
  config: RaceConfig,
  top: number,
  scale = 1,
): number {
  if (keys & GAS) {
    // Never pulled down by the gas itself: the grass drag slows a car entering grass gradually.
    const gain =
      config.arcade && speed >= (config.topSpeed * scale) / 2
        ? Math.max(1, config.accel - 1)
        : config.accel;
    return speed < top ? Math.min(top, speed + gain * scale) : speed;
  }
  if (keys & BRAKE) {
    return speed > 0
      ? Math.max(0, speed - config.brake * scale)
      : Math.max(-config.reverseSpeed * scale, speed - config.accel * scale);
  }
  if (speed > 0) return Math.max(0, speed - config.drag * scale);
  return Math.min(0, speed + config.drag * scale);
}

function accelerate(car: Car, config: RaceConfig, top: number): void {
  car.speed = alongAfter(car.speed, car.keys, config, top);
}

function steer(car: Car, config: RaceConfig): void {
  const wheel = ((car.keys & RIGHT) !== 0 ? 1 : 0) - ((car.keys & LEFT) !== 0 ? 1 : 0);
  if (wheel === 0) return;
  const speed = Math.abs(car.speed);
  // Integer form of turnRate × min(1, v / turnSpeed) × (1 − understeer × v / topSpeed).
  const rate = Math.round(
    (config.turnRate *
      Math.min(speed, config.turnSpeed) *
      (100 * config.topSpeed - config.understeer * speed)) /
      (config.turnSpeed * 100 * config.topSpeed),
  );
  car.heading = (car.heading + wheel * rate * (car.speed < 0 ? -1 : 1)) & (TURN - 1);
}

/**
 * One tick of a car: speed from the keys and the surface, heading from the wheel, a move, the
 * walk to the right piece, then the walls. Mutates the car, which is the step's own copy.
 * Returns how the start line was crossed on the way, +1 forward and -1 backward.
 */
export function driveClassic(car: Car, track: Track, config: RaceConfig): number {
  const road = onRoad(track, car);
  const top = Math.round(((road ? config.topSpeed : config.grassSpeed) * car.pace) / 100);
  if (road && car.speed > top) car.speed = Math.max(top, car.speed - config.grassDrag);
  accelerate(car, config, top);
  if (!road && car.speed > config.grassSpeed) {
    car.speed = Math.max(config.grassSpeed, car.speed - config.grassDrag);
  }
  if (
    config.arcade &&
    car.speed > config.turnSpeed &&
    car.keys & (LEFT | RIGHT) &&
    !(car.keys & LEFT && car.keys & RIGHT)
  ) {
    // At full throttle a sustained turn still scrubs speed.
    car.speed -= Math.ceil((4 * car.speed * car.speed) / (config.topSpeed * config.topSpeed));
  }
  steer(car, config);
  car.x += Math.trunc((car.speed * cos(car.heading)) / ONE);
  car.y += Math.trunc((car.speed * sin(car.heading)) / ONE);

  const moved = walk(track, car.piece, car.x, car.y);
  car.piece = moved.piece;
  const hit = wall(car, track, config);
  if (!hit) return moved.crossed;
  const settled = walk(track, car.piece, car.x, car.y);
  car.piece = settled.piece;
  return moved.crossed + settled.crossed;
}

/**
 * One move of a car in the air after a ramp: no keys, no acceleration, no drag and no grass, just
 * `speed` along the nose with the same truncation as `driveClassic`. The walk and the wall still
 * apply, so a wall may turn the nose and cost speed. The same for both handlings: the caller keeps
 * the grip velocity in line with the result. Returns the start-line crossings, as `drive` does.
 */
export function driveAir(car: Car, track: Track, config: RaceConfig): number {
  car.x += Math.trunc((car.speed * cos(car.heading)) / ONE);
  car.y += Math.trunc((car.speed * sin(car.heading)) / ONE);
  const moved = walk(track, car.piece, car.x, car.y);
  car.piece = moved.piece;
  if (!wall(car, track, config)) return moved.crossed;
  const settled = walk(track, car.piece, car.x, car.y);
  car.piece = settled.piece;
  return moved.crossed + settled.crossed;
}

/** The deeper of the capsule's two ends against the wall, or null when clear; classic and grip both walls start here. */
export function contact(
  car: Car,
  track: Track,
  config: RaceConfig,
): { deepest: number; along: number; side: number } | null {
  const limit = track.wall - config.radius;
  let deepest = 0;
  let along = 0;
  let side = 0;
  for (const end of [config.reach, -config.reach]) {
    const cx = car.x + Math.trunc((end * cos(car.heading)) / ONE);
    const cy = car.y + Math.trunc((end * sin(car.heading)) / ONE);
    const place = project(track, car.piece, cx, cy);
    const over = Math.abs(place.lateral) - limit;
    if (over > deepest) {
      deepest = over;
      along = place.along;
      side = Math.sign(place.lateral);
    }
  }
  return deepest === 0 ? null : { deepest, along, side };
}

/**
 * Both ends of the car's axis are checked, and the deeper one decides: against a straight wall
 * or a bend's outer wall a capsule is deepest at one of its ends. Against a bend's inner wall its
 * middle can be deeper than both ends; plan 18 measured that at 6 to 14 car-ticks of a twenty-bot
 * race, at most 69 units deep, and left it. The car is pushed back by the overlap;
 * its speed is scaled by the cosine between heading and wall, taken once, so a glancing hit
 * keeps nearly all of it and a head-on hit none; and the nose turns a quarter of the way to the
 * wall's direction. Without that last part a car that hit head-on stays pointed into the wall at
 * zero speed, where the wheel does nothing, and never gets out.
 */
function wall(car: Car, track: Track, config: RaceConfig): boolean {
  const found = contact(car, track, config);
  if (found === null) {
    car.wall = 0;
    return false;
  }
  const { deepest, along, side } = found;

  const tangent = point(track, car.piece, along, 0).heading;
  // The right-hand normal of the wall; the push is against the side that was crossed.
  const back = -side * deepest;
  car.x += Math.round((back * -sin(tangent)) / ONE);
  car.y += Math.round((back * cos(tangent)) / ONE);

  const dot = Math.max(
    -ONE,
    Math.min(
      ONE,
      Math.trunc((cos(car.heading) * cos(tangent) + sin(car.heading) * sin(tangent)) / ONE),
    ),
  );
  // `+ 0`: a reversing car truncating to nothing would otherwise keep a negative zero in the state.
  car.speed = Math.trunc((car.speed * Math.abs(dot)) / ONE) + 0;
  const target = dot >= 0 ? tangent : tangent + TURN / 2;
  const diff = ((target - car.heading + TURN / 2) & (TURN - 1)) - TURN / 2;
  // Truncated, not rounded: rounding sends +2 to 1 and -2 to 0, so the nose would turn for one
  // side of the wall and not for the other.
  car.heading = (car.heading + Math.trunc(diff / 4)) & (TURN - 1);
  car.wall += 1;
  return true;
}

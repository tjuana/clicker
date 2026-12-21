import { alongAfter, type Car, contact, LEFT, RIGHT } from './car';
import type { RaceConfig } from './config';
import { cos, ONE, sin, TURN } from './fixed';
import { onRoad, point, type Track, walk } from './track';

/** Math.round, but never -0: JSON turns -0 into 0, so a state and its copy off the wire would differ. */
const whole = (v: number): number => Math.round(v) + 0;

/** Heading steps in a radian: TURN / 2 pi. A literal: no Math.PI arithmetic is needed at run time. */
const STEPS_PER_RADIAN = 651.8986469044033;
const FINE = 64;

/** The velocity's part along the nose, in units a tick (rounded). */
export function alongNose(car: Car, config: RaceConfig): number {
  return whole((car.vx * cos(car.heading) + car.vy * sin(car.heading)) / (ONE * config.grip.scale));
}

/** Gives the car a velocity of `speed` along its nose and none across it. */
export function setSpeed(car: Car, speed: number, config: RaceConfig): void {
  car.speed = speed;
  car.vx = whole((speed * config.grip.scale * cos(car.heading)) / ONE);
  car.vy = whole((speed * config.grip.scale * sin(car.heading)) / ONE);
}

/** Replaces the part of the velocity along the nose, keeping the part across it. */
export function setAlong(car: Car, along: number, config: RaceConfig): void {
  const S = config.grip.scale;
  const now = (car.vx * cos(car.heading) + car.vy * sin(car.heading)) / ONE;
  const d = along * S - now;
  car.vx = whole(car.vx + (d * cos(car.heading)) / ONE);
  car.vy = whole(car.vy + (d * sin(car.heading)) / ONE);
  car.speed = alongNose(car, config);
}

/**
 * One tick of a car under the tyre model: surface, gas along the nose, the wheel, the nose turned
 * along a radius, the tyres, the move, the walls. All velocity arithmetic is on values times
 * `grip.scale`.
 */
export function driveGrip(car: Car, track: Track, config: RaceConfig): number {
  const g = config.grip;
  const S = g.scale;
  const road = onRoad(track, car);
  const grass = g.grassTop;
  const top = whole(((road ? config.topSpeed : grass) * car.pace) / 100);

  // Along the nose: the same gas, brake, drag and grass limit as the classic model.
  let f = (car.vx * cos(car.heading) + car.vy * sin(car.heading)) / ONE;
  let c = (-car.vx * sin(car.heading) + car.vy * cos(car.heading)) / ONE;
  if (road && f > top * S) f = Math.max(top * S, f - config.grassDrag * S);
  f = alongAfter(f, car.keys, config, top * S, S);
  if (!road && f > grass * S) {
    f = Math.max(grass * S, f - config.grassDrag * S);
  }

  // The wheel: full lock shrinks with speed; the wheel moves towards it at a fixed rate.
  const side = ((car.keys & RIGHT) !== 0 ? 1 : 0) - ((car.keys & LEFT) !== 0 ? 1 : 0);
  const fast = Math.min(Math.abs(f) / S, config.topSpeed);
  const lock = whole(
    (g.lock * (100 * config.topSpeed - g.lockShrink * fast)) / (100 * config.topSpeed),
  );
  const want = side * lock;
  car.steer +=
    want > car.steer
      ? Math.min(g.steerRate, want - car.steer)
      : -Math.min(g.steerRate, car.steer - want);

  // The bicycle: heading changes by v tan(steer) / wheelbase, carried in 1/64 steps.
  // A kinematic bicycle turns by its forward speed only, so a car sliding sideways cannot bring
  // its nose round at all (measured: stuck for seconds after a wall hit). Half of the sideways
  // speed counts as well, which stands in for the yaw a front tyre gives in a slide.
  const yawSpeed = f >= 0 ? f + (Math.sqrt(f * f + c * c) - f) * (g.slideYaw / 100) : f;
  const turned =
    whole(
      (yawSpeed * sin(car.steer) * FINE * STEPS_PER_RADIAN) / (S * cos(car.steer) * g.wheelbase),
    ) + car.turn;
  const steps = Math.floor(turned / FINE);
  car.turn = turned - steps * FINE;
  const old = car.heading;
  car.heading = (car.heading + steps) & (TURN - 1);

  // The velocity stays where it was in the world; only the split changes with the nose.
  const wx = (f * cos(old) - c * sin(old)) / ONE;
  const wy = (f * sin(old) + c * cos(old)) / ONE;
  f = (wx * cos(car.heading) + wy * sin(car.heading)) / ONE;
  c = (-wx * sin(car.heading) + wy * cos(car.heading)) / ONE;

  // The tyres: up to `grip` a tick off the across part; what they cannot take is a slide, and
  // a slide scrubs forward speed.
  const hold = (road ? g.gripRoad : g.gripGrass) * S;
  const take = Math.min(Math.abs(c), hold);
  const left = Math.abs(c) - take;
  c -= Math.sign(c) * take;
  f -= Math.sign(f) * Math.min(Math.abs(f), (left * g.scrub) / 100);
  car.vx = whole((f * cos(car.heading) - c * sin(car.heading)) / ONE);
  car.vy = whole((f * sin(car.heading) + c * cos(car.heading)) / ONE);

  car.x += whole(car.vx / S);
  car.y += whole(car.vy / S);

  const moved = walk(track, car.piece, car.x, car.y);
  car.piece = moved.piece;
  const hit = gripWall(car, track, config);
  car.speed = alongNose(car, config);
  if (!hit) return moved.crossed;
  const settled = walk(track, car.piece, car.x, car.y);
  car.piece = settled.piece;
  return moved.crossed + settled.crossed;
}

/**
 * Pushed out by the overlap; then against the wall's own direction the part going in comes back
 * out scaled by the restitution and the part along it loses a friction proportional to the hit.
 * The heading is never touched.
 */
function gripWall(car: Car, track: Track, config: RaceConfig): boolean {
  const g = config.grip;
  const found = contact(car, track, config);
  if (found === null) {
    car.wall = 0;
    return false;
  }
  const { deepest, along, side } = found;
  const tangent = point(track, car.piece, along, 0).heading;
  const back = -side * deepest;
  car.x += whole((back * -sin(tangent)) / ONE);
  car.y += whole((back * cos(tangent)) / ONE);

  // The unit normal pointing away from the wall, and the unit tangent, both scaled by ONE.
  const mx = -side * -sin(tangent);
  const my = -side * cos(tangent);
  const tx = cos(tangent);
  const ty = sin(tangent);
  const vn = (car.vx * mx + car.vy * my) / ONE;
  if (vn < 0) {
    let vt = (car.vx * tx + car.vy * ty) / ONE;
    vt -= Math.sign(vt) * Math.min(Math.abs(vt), (-vn * g.wallFriction) / 100);
    const out = (-vn * g.restitution) / 100;
    car.vx = whole((out * mx + vt * tx) / ONE);
    car.vy = whole((out * my + vt * ty) / ONE);
  }
  // A glancing hit turns the nose a part of the way to the direction the car is sliding along the
  // wall; a head-on one, which slides nowhere, turns nothing, and a nose already clear of the
  // wall is left alone. Only when the car slides the way its nose points along the wall: one
  // sliding backwards would have its nose swung right round.
  const slide = (car.vx * tx + car.vy * ty) / (ONE * g.scale);
  const into = cos(car.heading) * mx + sin(car.heading) * my < 0;
  const forward = slide * (cos(car.heading) * tx + sin(car.heading) * ty) > 0;
  if (into && forward && Math.abs(slide) >= g.alignSpeed && g.wallAlign > 0) {
    const goal = slide > 0 ? tangent : tangent + TURN / 2;
    const diff = ((goal - car.heading + TURN / 2) & (TURN - 1)) - TURN / 2;
    car.heading = (car.heading + Math.trunc((diff * g.wallAlign) / 100)) & (TURN - 1);
  }
  car.wall += 1;
  return true;
}

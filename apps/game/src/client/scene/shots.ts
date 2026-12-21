import { BONUS, TILE } from '@clicker/game';
import type { RaceDeltaMessage } from '@clicker/protocol';
import type { Shot } from '../race/model';
import type { Sample } from '../race/timeline';
import { confettiSpeed } from './particles';
import type { Spawner } from './race-effects';
import { CONFETTI, ROAD_Y, ROCKET } from './race-look';

type Arrival = Extract<RaceDeltaMessage['events'][number], { type: 'arrival' }>;
type Burst = Extract<RaceDeltaMessage['events'][number], { type: 'burst' }>;

/** Where a rocket is and which way it points: a position in tiles and a direction, not unit length. */
export interface Pose {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
}

/** Slightly faster at the end than at the start, never still: a still end has no heading to point along. */
const ease = (p: number) => (1 - ROCKET.accel) * p + ROCKET.accel * p * p;
const easeSlope = (p: number) => 1 - ROCKET.accel + 2 * ROCKET.accel * p;

/**
 * The rocket at progress `p` from `(lx, lz)` to `(tx, tz)`, in tiles: along the straight line,
 * lifted on a parabola that is `ROCKET.arc` higher at the middle than at its ends. The direction is
 * the derivative of that path, so the nose follows the motion.
 */
export function rocketPose(out: Pose, p: number, lx: number, lz: number, tx: number, tz: number) {
  const e = ease(p);
  const s = easeSlope(p);
  out.x = lx + (tx - lx) * e;
  out.z = lz + (tz - lz) * e;
  out.y = ROAD_Y + ROCKET.base + ROCKET.arc * 4 * p * (1 - p);
  out.dx = (tx - lx) * s;
  out.dz = (tz - lz) * s;
  out.dy = ROCKET.arc * 4 * (1 - 2 * p);
}

export interface Rocket extends Pose {
  to: number;
  at: number;
  due: number;
  /** Launch place and the target's last known place, tiles. */
  lx: number;
  lz: number;
  tx: number;
  tz: number;
  /** Progress through the flight, 0…1, as last drawn. */
  p: number;
  /** The tick the arrival played on, or NaN while it flies. */
  endTick: number;
  /** 0 before the launch tick and when gone; 1 in the air; shrinking over a miss's fade. */
  scale: number;
}

/**
 * The rockets in the air. Each is the pair (target slot, launch tick) the protocol identifies a
 * shot by, so one that came in a `full` and again as a `shot` event is one rocket.
 */
export function createRockets() {
  const live: Rocket[] = [];
  const find = (to: number, at: number) => live.find((r) => r.to === to && r.at === at);
  return {
    live,
    launch(shot: Pick<Shot, 'to' | 'at' | 'due' | 'x' | 'y'>): void {
      if (find(shot.to, shot.at) !== undefined || live.length >= ROCKET.capacity) return;
      live.push({
        to: shot.to,
        at: shot.at,
        due: shot.due,
        lx: shot.x / TILE,
        lz: shot.y / TILE,
        tx: shot.x / TILE,
        tz: shot.y / TILE,
        p: 0,
        endTick: Number.NaN,
        scale: 0,
        x: 0,
        y: 0,
        z: 0,
        dx: 0,
        dy: 0,
        dz: 0,
      });
    },
    seed(shots: readonly Shot[]): void {
      for (const shot of shots) this.launch(shot);
    },
    /** Ends a rocket's flight; whether this one held it. A hit removes it, a miss lets it shrink. */
    arrive(arrival: Pick<Arrival, 'to' | 'at' | 'hit' | 'x' | 'y'>, tick: number): boolean {
      const rocket = find(arrival.to, arrival.at);
      if (rocket === undefined) return false;
      if (arrival.hit) {
        live.splice(live.indexOf(rocket), 1);
      } else {
        rocket.endTick = tick;
        rocket.tx = arrival.x / TILE;
        rocket.tz = arrival.y / TILE;
      }
      return true;
    },
    /** Follows the targets, poses every rocket at `tick` and drops the ones that are done. */
    advance(sample: Sample, tick: number): void {
      for (let i = live.length - 1; i >= 0; i -= 1) {
        const r = live[i] as Rocket;
        const fading = !Number.isNaN(r.endTick);
        if (fading ? tick >= r.endTick + ROCKET.fadeTicks : tick > r.due + ROCKET.staleTicks) {
          live.splice(i, 1);
          continue;
        }
        if (!fading) {
          for (let k = 0; k < sample.count; k += 1) {
            const car = sample.cars[k];
            if (car !== undefined && car.slot === r.to) {
              r.tx = car.x / TILE;
              r.tz = car.y / TILE;
              break;
            }
          }
        }
        r.p = Math.min(1, Math.max(0, (tick - r.at) / (r.due - r.at)));
        rocketPose(r, r.p, r.lx, r.lz, r.tx, r.tz);
        r.scale = fading ? 1 - (tick - r.endTick) / ROCKET.fadeTicks : tick < r.at ? 0 : 1;
      }
    },
  };
}

export interface ShotPools {
  smoke: Spawner;
  sparks: Spawner;
  confetti: Spawner;
}

/**
 * Smoke behind each rocket, a reticle under its target, the flash of a hit and the cracker's
 * confetti. Everything is spawned into pools that are always drawn, so no effect here changes the
 * number of draw calls.
 */
export function createShotEffects(
  pools: ShotPools,
  rockets: ReturnType<typeof createRockets>,
  random: () => number,
) {
  let trailDebt = 0;
  let reticleDebt = 0;

  function flash(x: number, z: number, tickS: number, now: number): void {
    const f = ROCKET.flash;
    for (let n = 0; n < f.count; n += 1) {
      pools.sparks.spawn(x, ROAD_Y + f.height, z, 0, 0, 0, f.ticks * tickS, f.size, now);
    }
    for (let n = 0; n < f.sparks; n += 1) {
      const a = random() * 2 * Math.PI;
      const v = f.speed * (0.4 + random() * 0.6);
      pools.sparks.spawn(
        x,
        ROAD_Y + 0.08,
        z,
        Math.cos(a) * v,
        0.8 + random() * 1.2,
        Math.sin(a) * v,
        0.3 + random() * 0.2,
        0.025,
        now,
      );
    }
  }

  /** The blast: pieces tossed out at all angles, each reaching the radius on the same tick. */
  function confetti(burst: Burst, tickS: number, now: number): void {
    const radius = BONUS.blastRadius / TILE;
    const speed = confettiSpeed(radius, CONFETTI.ticks * tickS, CONFETTI.drag);
    const x = burst.x / TILE;
    const z = burst.y / TILE;
    for (let n = 0; n < CONFETTI.count; n += 1) {
      // Evenly round, nudged, so a ring and not a blob; the radius itself is exact.
      const a = ((n + random() * 0.6) / CONFETTI.count) * 2 * Math.PI;
      pools.confetti.spawn(
        x,
        ROAD_Y + CONFETTI.height,
        z,
        Math.cos(a) * speed,
        CONFETTI.toss * random(),
        Math.sin(a) * speed,
        CONFETTI.life,
        CONFETTI.size,
        now,
      );
    }
  }

  return {
    /**
     * `events` are what the playback queue holds for this tick; `tick` is the picture's tick and
     * `now` the pools' clock in seconds. Order matters: an arrival may land on the frame its shot
     * does, and the shot must exist for it.
     */
    update(
      events: readonly RaceDeltaMessage['events'][number][],
      sample: Sample,
      tick: number,
      now: number,
      dt: number,
      tickS: number,
    ): void {
      for (const e of events) {
        if (e.type === 'shot') rockets.launch(e);
        else if (e.type === 'arrival') {
          rockets.arrive(e, tick);
          if (e.hit) flash(e.x / TILE, e.y / TILE, tickS, now);
        } else if (e.type === 'burst') confetti(e, tickS, now);
      }
      rockets.advance(sample, tick);
      const live = rockets.live;
      if (live.length === 0) return;
      trailDebt += dt * ROCKET.trailRate;
      reticleDebt += dt * ROCKET.reticle.rate;
      const puffs = Math.floor(trailDebt);
      const rings = Math.floor(reticleDebt);
      trailDebt -= puffs;
      reticleDebt -= rings;
      for (const r of live) {
        if (r.scale !== 1) continue;
        // The tail, a little behind the nose along the heading.
        const norm = Math.hypot(r.dx, r.dy, r.dz) || 1;
        const back = ROCKET.length / 2 / norm;
        for (let n = 0; n < puffs; n += 1) {
          pools.smoke.spawn(
            r.x - r.dx * back,
            r.y - r.dy * back,
            r.z - r.dz * back,
            (random() - 0.5) * 0.1,
            0.05 + random() * 0.05,
            (random() - 0.5) * 0.1,
            ROCKET.trailLife,
            ROCKET.trailSize,
            now,
          );
        }
        if (rings > 0 && Number.isNaN(r.endTick)) {
          const k = ROCKET.reticle;
          const radius = k.from + (k.to - k.from) * r.p;
          for (let n = 0; n < k.dots; n += 1) {
            const a = (n / k.dots) * 2 * Math.PI;
            pools.sparks.spawn(
              r.tx + Math.cos(a) * radius,
              ROAD_Y + k.height,
              r.tz + Math.sin(a) * radius,
              0,
              0,
              0,
              k.life,
              k.size,
              now,
            );
          }
        }
      }
    },
  };
}

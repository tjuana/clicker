import type { Car } from '../src/modes/race/car';
import { ARCADE, ARCADE_GRIP, type RaceConfig } from '../src/modes/race/config';
import { BONUS, type PadKind, pickup } from '../src/modes/race/flight';
import { setSpeed } from '../src/modes/race/grip';
import { stepRace } from '../src/modes/race/race';
import { emptyRace, newCar, type RaceState } from '../src/modes/race/state';
import { buildTrack, point, type TrackData } from '../src/modes/race/track';
import { TRACKS } from '../src/modes/race/tracks';

// The temple: its 5.2-tile straight (piece 12) is long enough for a whole jump at top speed.
export const track = buildTrack(TRACKS.temple as TrackData);
export const HANDLINGS: [string, RaceConfig][] = [
  ['classic', ARCADE],
  ['grip', ARCADE_GRIP],
];
export const RESET = Math.round(ARCADE.ticksPerSecond * BONUS.resetSeconds);

export interface Drop {
  seed: number;
  tick: number;
  piece: number;
  lateral: number;
}

/** A seed and the first tick at which `kind` lies live on `piece` (any straight when not given). */
export function deal(kind: PadKind, piece?: number, from = 1, skip = 0): Drop {
  for (let seed = 1; seed < 400; seed++) {
    for (let tick = from; tick < from + BONUS.period; tick++) {
      for (const p of piece === undefined ? [0, 3, 5, 8, 10, 12, 14, 18] : [piece]) {
        const drop = pickup(track.id, p, seed, tick);
        if (drop?.kind === kind && skip-- <= 0)
          return { seed, tick, piece: p, lateral: drop.lateral };
      }
    }
  }
  throw new Error(`no ${kind} pad`);
}

/** A car in the middle of a pad, lap 1, ready for the step at `drop.tick`. */
export function onPad(
  drop: Drop,
  config: RaceConfig,
  extra: Partial<Car> = {},
  others: Car[] = [],
): RaceState {
  const along = (track.pieces[drop.piece]?.length ?? 0) / 2;
  const where = point(track, drop.piece, along, drop.lateral);
  const car: Car = {
    ...newCar(0, 'p0', false),
    ...where,
    piece: drop.piece,
    lap: 1,
    ...extra,
  };
  if (extra.speed !== undefined && config.handling === 'grip') setSpeed(car, extra.speed, config);
  return { ...emptyRace(track.id, 7, [car, ...others]), tick: drop.tick - 1, padSeed: drop.seed };
}

export const step = (state: RaceState, config: RaceConfig) => stepRace(state, track, config);
export function run(state: RaceState, config: RaceConfig, n: number): RaceState {
  let now = state;
  for (let i = 0; i < n; i++) now = step(now, config).state;
  return now;
}
export const me = (state: RaceState) => state.cars[0] as Car;

import type { Car } from './car';
import { driveClassic } from './car';
import type { RaceConfig } from './config';
import { driveGrip } from './grip';
import type { Track } from './track';

/**
 * One tick of a car under the configured handling. It lives apart from both models because
 * `grip` builds on parts of `car.ts` (keys, gas and drag, the wall contact), so the choice between
 * them must sit above both and not inside either.
 */
export function drive(car: Car, track: Track, config: RaceConfig): number {
  return config.handling === 'grip'
    ? driveGrip(car, track, config)
    : driveClassic(car, track, config);
}

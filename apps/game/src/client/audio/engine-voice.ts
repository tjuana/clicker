/**
 * The engine's shape: what speed and the gas pedal ask of one recorded loop. Pure, so the sound's
 * character is pinned by a test and the WebAudio side stays a thin player.
 */

/** Where each gear ends, as a share of top speed: four gears, so a car climbs through revs four times. */
const GEARS = [0, 0.28, 0.52, 0.76, 1];
/** Revs just after a shift: the drop that makes a gear change audible. */
const REVS_AFTER_SHIFT = 0.35;
/** The loop played this much faster is the screaming top of the highest gear. */
const TOP_RATE = 2.45;
/** Gear 1 reaches this share of the pitch range, so each later gear screams a little higher. */
const FIRST_GEAR_REACH = 0.7;
/** Off the gas the engine is quieter and duller: the car is coasting. */
const GAIN_OFF = 0.55;
const GAIN_ON = 1;
const CUTOFF_OFF = 1900;
const CUTOFF_ON = 5200;

/** `speed` is 0…1 of the top speed; anything outside is clamped. */
export function engineVoice(
  speed: number,
  gas: boolean,
): { rate: number; gain: number; cutoff: number } {
  const s = Number.isNaN(speed) ? 0 : Math.min(1, Math.max(0, speed));
  let gear = 1;
  while (gear < 4 && s >= (GEARS[gear] as number)) gear += 1;
  const lo = GEARS[gear - 1] as number;
  const hi = GEARS[gear] as number;
  // At a standstill the revs are the recording's own idle, not the post-shift 35%.
  const revs =
    gear === 1 ? s / hi : REVS_AFTER_SHIFT + (1 - REVS_AFTER_SHIFT) * ((s - lo) / (hi - lo));
  const ceiling = 1 + (TOP_RATE - 1) * (FIRST_GEAR_REACH + (1 - FIRST_GEAR_REACH) * (gear / 4));
  return {
    rate: 1 + (ceiling - 1) * revs,
    gain: gas ? GAIN_ON : GAIN_OFF,
    cutoff: gas ? CUTOFF_ON : CUTOFF_OFF,
  };
}

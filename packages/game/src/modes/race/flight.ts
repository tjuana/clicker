import { randomBelow } from '../cycles/random';
import { TILE } from './fixed';

export const FLYING = 16;
export const JUMPING = 256;
export const PAD_HALF_LENGTH = TILE / 4;
export const PAD_HALF_WIDTH = Math.round(TILE * 0.19);

// Straight index and signed distance from its centreline. The pad sits halfway along it.
export const FLIGHT_PADS: Record<string, Readonly<Record<number, number>>> = {
  temple: { 0: -1843, 12: 1229 },
  ring: { 1: -614, 8: 614 },
};

export const BOOST = 32;
export const SLIP = 64;
export const RESETTING = 128;
export const BONUS = {
  boostSeconds: 1.6,
  oilSeconds: 0.65,
  resetSeconds: 1,
  boostFactor: 1.36,
  flightFactor: 1.17,
  launchTicksPerRow: 3,
  launchCap: 18,
  period: 270,
  hidden: 36,
  range: 3 * TILE,
  jumpTicks: 27,
  spinTicks: 20,
  immuneTicks: 60,
  rocketTicks: 12,
  blastRadius: 6144,
  blastVictims: 2,
  shove: 2458,
  shoveTicks: 9,
};
// The order the pads are checked in. Every kind but flight exists only as `pickup` deals it;
// the fixed table above is the flight pads of the non-arcade presets.
export const PAD_KINDS = ['flight', 'boost', 'oil', 'rocket', 'ramp', 'cracker'] as const;
export type PadKind = (typeof PAD_KINDS)[number];

// Each straight has its own phase. Both the renderer and server can reconstruct
// any tick after joining late, without sending objects in every frame.
const straights: Record<string, readonly number[]> = {
  temple: [0, 3, 5, 8, 10, 12, 14, 18],
  ring: [1, 3, 6, 8, 9, 11],
};
// Plan 31's deck (spec, "The deal"): read in this order, so every 18 consecutive spawns on a
// track hold exactly these counts. The spec's snowball and icicle cards are boost until they ship.
export const DECK: readonly PadKind[] = [
  'boost',
  'rocket',
  'ramp',
  'boost',
  'flight',
  'cracker',
  'boost',
  'oil',
  'ramp',
  'boost',
  'boost',
  'flight',
  'boost',
  'cracker',
  'boost',
  'ramp',
  'oil',
  'flight',
];
export function pickup(id: string, piece: number, seed: number, tick: number) {
  const choices = straights[id];
  const i = choices?.indexOf(piece) ?? -1;
  if (!choices || i < 0) return null;
  const clock = Math.max(0, tick) + Math.floor((i * BONUS.period) / choices.length);
  if (clock % BONUS.period >= BONUS.period - BONUS.hidden) return null;
  const epoch = Math.floor(clock / BONUS.period);
  const wave = randomBelow(seed ^ Math.imul(epoch + 1, 0x27d4eb2d), choices.length);
  const lane = randomBelow(wave.seed ^ Math.imul(piece + 1, 0x45d9f3b), 3).value - 1;
  const count = choices.length;
  const rotation = randomBelow(seed, DECK.length).value;
  // Straight i's boundaries fall in the order 0, N-1, ..., 1, so card e*N - i makes consecutive
  // spawns take consecutive cards (spec, "The deal").
  const card = (((rotation + epoch * count - i) % DECK.length) + DECK.length) % DECK.length;
  return { kind: DECK[card] as PadKind, lateral: lane * (id === 'temple' ? 1550 : 720) };
}
export function padLayout(id: string, seed: number, tick: number) {
  const pads = Object.fromEntries(PAD_KINDS.map((kind) => [kind, {}])) as Record<
    PadKind,
    Record<number, number>
  >;
  for (const piece of straights[id] ?? []) {
    const pad = pickup(id, piece, seed, tick);
    if (pad) pads[pad.kind][piece] = pad.lateral;
  }
  return pads;
}

// Latest transition at or before this tick, so React only updates on a spawn or expiry.
export function layoutTick(id: string, tick: number) {
  const count = straights[id]?.length ?? 0;
  let latest = 0;
  for (let i = 0; i < count; i++) {
    const phase = (tick + Math.floor((i * BONUS.period) / count)) % BONUS.period;
    const elapsed =
      phase >= BONUS.period - BONUS.hidden ? phase - (BONUS.period - BONUS.hidden) : phase;
    latest = Math.max(latest, tick - elapsed);
  }
  return latest;
}

import { randomBelow } from '../cycles/random';
import { TILE } from './fixed';

export const FLYING = 16;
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
};
export const PADS = {
  flight: FLIGHT_PADS,
  boost: { temple: { 5: 0, 18: -1200 }, ring: { 3: 0 } },
  oil: { temple: { 8: 1100 }, ring: { 6: 700 } },
  rocket: { temple: { 12: -1150 }, ring: { 11: -650 } },
} satisfies Record<string, typeof FLIGHT_PADS>;
export type PadKind = keyof typeof PADS;
export const PAD_KINDS = Object.keys(PADS) as PadKind[];
export function lanes(kind: PadKind, id: string) {
  const table: typeof FLIGHT_PADS = PADS[kind];
  return table[id] ?? {};
}

// Each straight has its own phase. Both the renderer and server can reconstruct
// any tick after joining late, without sending objects in every frame.
const straights: Record<string, readonly number[]> = {
  temple: [0, 3, 5, 8, 10, 12, 14, 18],
  ring: [1, 3, 6, 8, 9, 11],
};
const rewards: readonly PadKind[] = [
  'boost',
  'flight',
  'boost',
  'oil',
  'flight',
  'rocket',
  'boost',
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
  const kind = rewards[(i + wave.value) % choices.length] as PadKind;
  const lane = randomBelow(wave.seed ^ Math.imul(piece + 1, 0x45d9f3b), 3).value - 1;
  return { kind, lateral: lane * (id === 'temple' ? 1550 : 720) };
}
export function padLayout(id: string, seed: number, tick: number) {
  const pads: Record<PadKind, Record<number, number>> = {
    boost: {},
    flight: {},
    oil: {},
    rocket: {},
  };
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

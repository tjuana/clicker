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
  boostFactor: 1.25,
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

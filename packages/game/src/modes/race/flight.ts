import { TILE } from './fixed';

export const FLYING = 16;
export const PAD_HALF_LENGTH = TILE / 4;
export const PAD_HALF_WIDTH = Math.round(TILE * 0.19);

// Straight index and signed distance from its centreline. The pad sits halfway along it.
export const FLIGHT_PADS: Record<string, Readonly<Record<number, number>>> = {
  temple: { 0: -1843, 12: 1229 },
  ring: { 1: -614, 8: 614 },
};

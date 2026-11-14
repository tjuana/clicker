import { TILE } from './fixed';
import type { Piece, TrackData } from './track';

const S = (length: number): Piece => ({ kind: 'straight', length });
const R = (radius: number, angle: number): Piece => ({ kind: 'arc', radius, angle, turn: 'right' });
const L = (radius: number, angle: number): Piece => ({ kind: 'arc', radius, angle, turn: 'left' });
const CLOSE: Piece = { kind: 'close' };

/**
 * 29.28 tiles round in a 10 × 9 box. The start line is where the main straight ends, so the
 * grid stands on the last two straights.
 */
const RING: TrackData = {
  id: 'ring',
  name: 'The Ring',
  width: 1,
  gridColumns: 2,
  start: { x: 6 * TILE, y: TILE / 2, heading: 0 },
  pieces: [
    R(2.5, 90),
    S(2),
    R(2.5, 90),
    S(2),
    L(0.5, 90),
    R(0.5, 90),
    S(1),
    R(2.5, 90),
    S(2),
    S(1),
    R(2.5, 90),
    S(2),
    CLOSE,
  ],
};

/** Monza-inspired, clockwise, start line facing north. Lengths in tiles, angles in degrees. */
function monza(id: string, name: string, width: number, gridColumns: number): TrackData {
  return {
    id,
    name,
    width,
    gridColumns,
    start: { x: 0, y: 0, heading: (3 * 4096) / 4 },
    pieces: [
      S(2.5),
      R(1.3, 55),
      L(1.3, 55),
      S(0.8),
      R(4.2, 92), // Curva Grande
      S(2.6),
      L(1.3, 45),
      R(1.3, 45), // Roggia
      S(1.2),
      R(1.6, 82), // Lesmo 1
      S(0.8),
      R(1.8, 58), // Lesmo 2
      S(SERRAGLIO),
      L(6.0, 14),
      S(0.6),
      L(1.5, 52),
      R(1.6, 70),
      L(1.7, 40), // Ascari
      S(BACK),
      R(2.1, 164), // Parabolica
      CLOSE,
    ],
  };
}
const SERRAGLIO = 5.2;
const BACK = 2.95;

/** The tracks the lobby lists, in its order. */
export const TRACK_IDS = ['monza15', 'monza20', 'ring'] as const;
export type TrackId = (typeof TRACK_IDS)[number];

export const TRACKS: Record<string, TrackData> = {
  [RING.id]: RING,
  monza15: monza('monza15', 'Temple of Speed', 1.5, 3),
  monza20: monza('monza20', 'Temple of Speed', 2, 4),
};

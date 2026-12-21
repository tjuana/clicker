import { PAD_KINDS, type PadKind, point, TILE, type Track } from '@clicker/game';
import { carYaw } from './race-cars';

/** A gift's colour says which pickup is under it: the hue of the pad's own lettering. */
export const GIFT_COLOURS: Record<PadKind, string> = {
  boost: '#b2ff50',
  flight: '#62edff',
  oil: '#ffb039',
  rocket: '#ff6350',
  ramp: '#ffd84a',
  cracker: '#ff5fd2',
};

export interface GiftSpot {
  x: number;
  z: number;
  yaw: number;
  kind: PadKind;
}

/** Where the gifts hang: one over the middle of every live pad, in scene tiles. */
export function giftSpots(
  track: Track,
  layout: Record<PadKind, Record<number, number>>,
): GiftSpot[] {
  const spots: GiftSpot[] = [];
  for (const kind of PAD_KINDS) {
    for (const [piece, lateral] of Object.entries(layout[kind])) {
      const index = Number(piece);
      const at = point(track, index, (track.pieces[index]?.length ?? 0) / 2, lateral);
      spots.push({ x: at.x / TILE, z: at.y / TILE, yaw: carYaw(at.heading), kind });
    }
  }
  return spots;
}

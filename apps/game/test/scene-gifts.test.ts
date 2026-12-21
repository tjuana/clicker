import { buildTrack, PAD_KINDS, padLayout, point, TILE, TRACKS } from '@clicker/game';
import { describe, expect, it } from 'vitest';
import { GIFT_COLOURS, giftSpots } from '../src/client/scene/gift-spots';

const data = TRACKS.temple;
if (data === undefined) throw new Error('the Temple of Speed is missing');
const track = buildTrack(data);

describe('the gifts', () => {
  it('hang one over the middle of every live pad, of that pad’s kind', () => {
    // Several moments of the schedule, so pads appear, move and hide between them.
    for (const tick of [0, 90, 250, 271, 1000, 5000]) {
      const layout = padLayout('temple', 12345, tick);
      const spots = giftSpots(track, layout);
      let pads = 0;
      for (const kind of PAD_KINDS) {
        for (const [piece, lateral] of Object.entries(layout[kind])) {
          pads += 1;
          const index = Number(piece);
          const at = point(track, index, (track.pieces[index]?.length ?? 0) / 2, lateral);
          const over = spots.some(
            (spot) =>
              spot.kind === kind &&
              Math.abs(spot.x - at.x / TILE) < 1e-9 &&
              Math.abs(spot.z - at.y / TILE) < 1e-9,
          );
          expect(over, `${kind} pad on piece ${piece} at tick ${tick}`).toBe(true);
        }
      }
      expect(spots).toHaveLength(pads);
    }
  });

  it('give every pickup a colour of its own', () => {
    expect(new Set(PAD_KINDS.map((kind) => GIFT_COLOURS[kind])).size).toBe(PAD_KINDS.length);
  });

  it('wear the retro palette: a yellow ramp, a magenta cracker', () => {
    expect(GIFT_COLOURS.ramp).toBe('#ffd84a');
    expect(GIFT_COLOURS.cracker).toBe('#ff4fd8');
  });
});

import { describe, expect, it } from 'vitest';
import { TILE } from '../src/modes/race/fixed';
import { buildTrack, type Piece, point, type TrackData, walk } from '../src/modes/race/track';
import { mathCost } from './complexity';

const S: Piece = { kind: 'straight', length: 1 };
const R: Piece = { kind: 'arc', radius: 1.5, angle: 90, turn: 'right' };

function square(k: number): TrackData {
  const side = (n: number) => Array.from({ length: n }, () => S);
  return {
    id: 'square',
    name: 'Square',
    width: 1,
    gridColumns: 2,
    start: { x: 3 * TILE, y: 3 * TILE, heading: 0 },
    pieces: [R, ...side(k), R, ...side(k), R, ...side(k), R, ...side(k - 1), { kind: 'close' }],
  };
}

describe('walk', () => {
  const small = buildTrack(square(10));
  const large = buildTrack(square(100));

  // The same place on both tracks: relative to a piece at the same position on the third side.
  const cases = (k: number) => [
    { name: 'inside a late straight', piece: 2 * k + 3, offset: 2000, hint: 2 * k + 3 },
    { name: 'inside the closing straight', piece: 4 * k + 3, offset: 500, hint: 4 * k + 3 },
    { name: 'one piece past the hint', piece: 2 * k + 4, offset: 2000, hint: 2 * k + 3 },
    { name: 'in the corner before', piece: 2 * k + 2, offset: 1000, hint: 2 * k + 2 },
  ];

  for (const [i, c] of cases(10).entries()) {
    it(`does the same work on a track ten times longer: ${c.name}`, () => {
      const at = (track: typeof small, k: number) => {
        const spec = cases(k)[i];
        if (!spec) throw new Error('no case');
        const p = point(track, spec.piece, spec.offset, 0);
        return { p, hint: spec.hint, piece: spec.piece };
      };
      const a = at(small, 10);
      const b = at(large, 100);
      let resultA: ReturnType<typeof walk> | undefined;
      let resultB: ReturnType<typeof walk> | undefined;
      const workA = mathCost(() => {
        resultA = walk(small, a.hint, a.p.x, a.p.y);
      });
      const workB = mathCost(() => {
        resultB = walk(large, b.hint, b.p.x, b.p.y);
      });
      // It finds the piece it was asked for, and the work does not depend on where it is.
      expect(resultA?.piece).toBe(a.piece);
      expect(resultB?.piece).toBe(b.piece);
      expect(workB).toBe(workA);
    });
  }
});

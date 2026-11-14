import { describe, expect, it } from 'vitest';
import { TILE } from '../src/modes/race/fixed';
import { buildTrack, type Piece, type TrackData, TrackError } from '../src/modes/race/track';
import { TRACKS } from '../src/modes/race/tracks';
import { growth, mathCost } from './complexity';

const S = (length: number): Piece => ({ kind: 'straight', length });
const R = (radius: number, angle = 90): Piece => ({ kind: 'arc', radius, angle, turn: 'right' });
const CLOSE: Piece = { kind: 'close' };

const base: TrackData = {
  id: 'test',
  name: 'Test',
  width: 1,
  gridColumns: 2,
  start: { x: 6 * TILE, y: 6 * TILE, heading: 0 },
  pieces: [],
};

/**
 * A closed stadium: two straights of six tiles joined by two half-turns. The line is on the
 * first straight, so the last straights (and the closing one) hold the grid.
 */
function stadium(radius: number, back = radius): TrackData {
  return {
    ...base,
    pieces: [S(1), R(radius, 180), S(2), S(2), S(2), R(back, 180), S(2), S(2), CLOSE],
  };
}

function faultOf(data: TrackData): string {
  try {
    buildTrack(data);
  } catch (error) {
    expect(error).toBeInstanceOf(TrackError);
    return (error as Error).message;
  }
  throw new Error('the track was accepted');
}

describe('a track that runs too close to itself', () => {
  it('is refused when two straights are a tile apart in a corridor a tile wide', () => {
    // The straights are pieces 2..4 on one side and 0, 6, 7 and the closing 8 on the other.
    const named = (faultOf(stadium(0.5)).match(/piece (\d+)/g) ?? []).map((m) =>
      Number(m.slice(6)),
    );
    expect(named.some((n) => n >= 2 && n <= 4)).toBe(true);
    expect(named.some((n) => n === 0 || n >= 6)).toBe(true);
  });

  it('loads when the same stadium has room between its straights', () => {
    expect(() => buildTrack(stadium(1.5))).not.toThrow();
  });

  it('loads every track the game ships', () => {
    for (const id of ['ring', 'monza15', 'monza20']) {
      expect(() => buildTrack(TRACKS[id] as TrackData), id).not.toThrow();
    }
  });
});

describe('a track whose corridor crosses itself', () => {
  const L = (radius: number, angle: number): Piece => ({
    kind: 'arc',
    radius,
    angle,
    turn: 'left',
  });

  const top = [S(1), S(1)];
  const bottom = [S(4), S(4)];
  const end = [R(1, 180), S(2), S(2), CLOSE];

  /**
   * A stadium with a full loop to the right on its first straight, which sweeps across the
   * opposite straight, and one to the left, outside, on the other: the loops cancel, so the
   * track still turns one turn and closes. A loop is two half-turns: one arc may not be 360.
   */
  function loops(radius: number): TrackData {
    return {
      ...base,
      pieces: [
        S(1),
        R(radius, 180),
        R(radius, 180),
        S(1),
        R(1, 180),
        S(4),
        L(radius, 180),
        L(radius, 180),
        S(4),
        ...end,
      ],
    };
  }

  it('is refused, and the fault names two pieces', () => {
    expect(faultOf(loops(1.5))).toMatch(/piece \d+ and piece \d+/);
  });

  it('loads without the loops, so it is they that are refused', () => {
    const plain: TrackData = { ...base, pieces: [...top, R(1, 180), ...bottom, ...end] };
    expect(() => buildTrack(plain)).not.toThrow();
  });
});

describe('a piece that is nothing', () => {
  it('is refused when an arc sweeps so little that it rounds to no heading step', () => {
    // 0.04 degrees is 0.46 of one of 4096 steps; the rest of the half-turn keeps the sum at 360.
    const pieces = [S(1), R(1.5, 179.96), R(1.5, 0.04), S(2), S(2), S(2), R(1.5, 180)];
    const data = { ...base, pieces: [...pieces, S(2), S(2), CLOSE] };
    expect(() => buildTrack(data)).toThrow(TrackError);
  });

  it('is refused when a straight is so short that it has no length in units', () => {
    const data = { ...stadium(1.5), pieces: [S(0.00001), ...stadium(1.5).pieces] };
    // (a straight of 0.1 unit; the rest is a track that loads)
    expect(() => buildTrack(data)).toThrow(TrackError);
  });

  it('loads the same track with the arc and the straight made whole', () => {
    const pieces = [S(1), R(1.5, 179), R(1.5, 1), S(2), S(2), S(2), R(1.5, 180), S(2), S(2), CLOSE];
    expect(() => buildTrack({ ...base, pieces })).not.toThrow();
  });
});

describe('the grid across the corridor', () => {
  const columns = (gridColumns: number, width = 1): TrackData => ({
    ...stadium(1.5),
    width,
    gridColumns,
  });

  it('is refused when its columns would be closer than a car is wide', () => {
    expect(() => buildTrack(columns(2))).not.toThrow();
    expect(() => buildTrack(columns(8))).toThrow(TrackError);
  });

  it.each([0, 2.5, -1, Number.NaN])('is refused for %s columns', (gridColumns) => {
    expect(() => buildTrack(columns(gridColumns))).toThrow(TrackError);
  });

  it('is accepted for the columns the shipped tracks have', () => {
    for (const id of ['ring', 'monza15', 'monza20']) {
      expect(() => buildTrack(TRACKS[id] as TrackData), id).not.toThrow();
    }
  });
});

describe('the closure tolerance', () => {
  it('refuses a track that misses its start by 0.02 tile, giving the miss in units', () => {
    // The two half-turns shift the line by twice their radius each: 2 x 0.01 tile too much.
    const fault = faultOf(stadium(1.5, 1.49));
    expect(fault).toMatch(/close/);
    const miss = /misses by (-?\d+) units/.exec(fault);
    expect(miss, fault).not.toBeNull();
    expect(Math.abs(Number(miss?.[1]))).toBeGreaterThanOrEqual(80);
    expect(Math.abs(Number(miss?.[1]))).toBeLessThanOrEqual(84);
  });

  it('accepts the tuned Monza, whose miss is a few units', () => {
    for (const id of ['monza15', 'monza20']) {
      const track = buildTrack(TRACKS[id] as TrackData);
      expect(Math.abs(track.closeMiss), id).toBeLessThanOrEqual(TILE / 100);
      expect(track.closeMiss, id).toBe(-7);
    }
  });
});

describe('an arc too narrow for the corridor', () => {
  it('is refused, naming the piece, when its radius is under half the width', () => {
    const data = TRACKS.monza15 as TrackData;
    const pieces = data.pieces.slice();
    pieces[1] = R(0.6, 55);
    expect(data.width / 2).toBe(0.75);
    expect(faultOf({ ...data, pieces })).toMatch(/piece 1\b/);
  });
});

describe('the Monza arcs', () => {
  for (const id of ['monza15', 'monza20']) {
    it(`${id}: every arc keeps 0.2 tile between its centre and the inner wall`, () => {
      const data = TRACKS[id] as TrackData;
      const arcs = data.pieces.filter((p) => p.kind === 'arc');
      expect(arcs.length).toBeGreaterThan(0);
      for (const p of arcs) {
        if (p.kind === 'arc') expect(p.radius).toBeGreaterThanOrEqual(data.width / 2 + 0.2);
      }
    });
  }
});

/** The sides each of k tiles, in 4k + 4 pieces; the start is at the entry of the first corner. */
function square(k: number): TrackData {
  const side = (n: number) => Array.from({ length: n }, () => S(1));
  return {
    ...base,
    start: { x: 3 * TILE, y: 3 * TILE, heading: 0 },
    pieces: [
      R(1.5),
      ...side(k),
      R(1.5),
      ...side(k),
      R(1.5),
      ...side(k),
      R(1.5),
      ...side(k - 1),
      CLOSE,
    ],
  };
}

describe('growth with the length of the track', () => {
  it('the square has 4k + 4 pieces and closes for any k', () => {
    for (const k of [10, 100]) {
      const track = buildTrack(square(k));
      expect(track.pieces.length).toBe(4 * k + 4);
      expect(Math.abs(track.closeMiss)).toBeLessThanOrEqual(TILE / 100);
    }
  });

  it('building a track costs work in proportion to its pieces', () => {
    const ratio = growth((size) => {
      const k = size === 100 ? 10 : 100;
      const data = square(k);
      return mathCost(() => buildTrack(data));
    });
    expect(ratio).toBeGreaterThan(5);
    expect(ratio).toBeLessThan(30);
  });
});

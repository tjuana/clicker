import { describe, expect, it } from 'vitest';
import { RACE } from '../src/modes/race/config';
import { cos, ONE, sin, TILE, TURN } from '../src/modes/race/fixed';
import {
  buildTrack,
  type Piece,
  point,
  project,
  type TrackData,
  TrackError,
  walk,
} from '../src/modes/race/track';
import { TRACKS } from '../src/modes/race/tracks';

const ring = TRACKS.ring as TrackData;
const track = buildTrack(ring);

const S = (length: number): Piece => ({ kind: 'straight', length });
const R = (radius: number, angle = 90): Piece => ({ kind: 'arc', radius, angle, turn: 'right' });
/** The unit vector of a heading, in tiles' worth of units per unit. */
const DX = (h: number) => cos(h) / ONE;
const DY = (h: number) => sin(h) / ONE;

function withPieces(pieces: Piece[]): TrackData {
  return { ...ring, pieces };
}

/** Where the message of a failed build points, or fails the test if the build succeeded. */
function faultOf(data: TrackData): string {
  try {
    buildTrack(data);
  } catch (error) {
    expect(error).toBeInstanceOf(TrackError);
    return (error as Error).message;
  }
  throw new Error('the track was accepted');
}

describe('the Ring', () => {
  it('is 29.28 tiles round, to a unit per corner', () => {
    const tiles = 12 + 5 * Math.PI + Math.PI / 2;
    expect(Math.abs(track.length - tiles * TILE)).toBeLessThanOrEqual(6);
  });

  it('lays its pieces end to end', () => {
    let start = 0;
    track.pieces.forEach((piece) => {
      expect(piece.start).toBe(start);
      start += piece.length;
    });
    expect(start).toBe(track.length);
  });

  it('keeps every point of the corridor inside its bounds', () => {
    track.pieces.forEach((piece, index) => {
      for (let k = 0; k <= 8; k += 1) {
        for (const lateral of [-track.wall, track.wall]) {
          const p = point(track, index, Math.round((piece.length * k) / 8), lateral);
          expect(Math.floor(p.x / TILE)).toBeGreaterThanOrEqual(track.bounds.x);
          expect(Math.floor(p.x / TILE)).toBeLessThan(track.bounds.x + track.bounds.width);
          expect(Math.floor(p.y / TILE)).toBeGreaterThanOrEqual(track.bounds.y);
          expect(Math.floor(p.y / TILE)).toBeLessThan(track.bounds.y + track.bounds.height);
        }
      }
    });
  });
});

describe('the validator', () => {
  it('refuses a chain that does not close, naming the piece that misses the start', () => {
    // A smaller first corner moves the whole lap sideways: the closing straight cannot absorb that.
    const pieces = [R(2.4), ...ring.pieces.slice(1)];
    expect(faultOf(withPieces(pieces))).toMatch(/piece 12\b.*close.*misses by/);
  });

  it('refuses a chain that does not end in `close`', () => {
    const pieces = [...ring.pieces.slice(0, -1), S(1)];
    expect(faultOf(withPieces(pieces))).toMatch(/piece 12\b.*close/);
  });

  it('refuses a track whose trailing straights cannot hold the grid for every car', () => {
    // The Ring's last two straights are four tiles: ten rows of two fit, eleven do not.
    expect(() => buildTrack(ring, { ...RACE, maxCars: 20 })).not.toThrow();
    let fault = '';
    try {
      buildTrack(ring, { ...RACE, maxCars: 21 });
    } catch (error) {
      expect(error).toBeInstanceOf(TrackError);
      fault = (error as Error).message;
    }
    expect(fault).toMatch(/grid.*21 cars/);
  });

  it('refuses a track of fewer than eight pieces', () => {
    expect(faultOf(withPieces([S(1), S(1), S(1), S(1)]))).toMatch(/8 pieces/);
  });

  it('refuses a piece out of range, naming it', () => {
    const pieces = ring.pieces.slice();
    pieces[3] = { kind: 'straight', length: 0 };
    expect(faultOf(withPieces(pieces))).toMatch(/piece 3\b/);
    pieces[3] = { kind: 'arc', radius: 2, angle: 400, turn: 'left' };
    expect(faultOf(withPieces(pieces))).toMatch(/piece 3\b/);
  });

  it('refuses a start that is not an integer or whose heading is out of range', () => {
    for (const start of [
      { ...ring.start, x: ring.start.x + 0.5 },
      { ...ring.start, heading: TURN },
    ]) {
      expect(faultOf({ ...ring, start })).toMatch(/start/);
    }
  });
});

describe('project and point', () => {
  // Past 0.345 the asphalt is over; the wall stands at 0.4 for a car of radius 0.1, and beside
  // the centre of a one-tile corner the angle is too sensitive to a unit of rounding to ask more.
  const LATERALS = [-0.3, -0.15, 0, 0.15, 0.3].map((l) => Math.round(l * TILE));

  it('return a point to where it came from, on every piece', () => {
    const worst: string[] = [];
    track.pieces.forEach((piece, index) => {
      for (let step = 0; step <= 16; step += 1) {
        const along = Math.round((piece.length * step) / 16);
        for (const lateral of LATERALS) {
          const p = point(track, index, along, lateral);
          const q = project(track, index, p.x, p.y);
          if (Math.abs(q.along - along) > 2 || Math.abs(q.lateral - lateral) > 2) {
            worst.push(`piece ${index} ${along}/${lateral}: ${q.along}/${q.lateral}`);
          }
        }
      }
    });
    expect(worst).toEqual([]);
  });

  it('give the centreline of a straight in a straight line facing the way it runs', () => {
    const p = point(track, 1, 1000, 0);
    const start = point(track, 1, 0, 0);
    expect(p.heading).toBe(start.heading);
    expect(p.heading % (TURN / 4)).toBe(0);
    expect(Math.hypot(p.x - start.x, p.y - start.y)).toBeCloseTo(1000, 0);
  });

  it('turn the heading by a quarter turn over a corner, to the right or to the left', () => {
    const turned = (index: number) => {
      const first = point(track, index, 0, 0).heading;
      const last = point(track, index, track.pieces[index]?.length ?? 0, 0).heading;
      return (last - first + TURN) % TURN;
    };
    expect(turned(0)).toBe(TURN / 4); // R3
    expect(turned(4)).toBe((3 * TURN) / 4); // L1
  });

  it('put the right of travel at positive lateral', () => {
    const p = point(track, 1, 0, 500);
    const centre = point(track, 1, 0, 0);
    // The first straight runs south after the first right turn: its right is west.
    expect(p.x - centre.x).toBe(-500);
    expect(p.y).toBe(centre.y);
  });

  it('keep going as a straight line past either end of a corner, along growing monotonically', () => {
    track.pieces.forEach((piece, index) => {
      if (piece.kind !== 'arc') return;
      const exit = track.pieces[(index + 1) % track.pieces.length];
      if (!exit) throw new Error('no exit');
      const rx = exit.heading + TURN / 4;
      for (const lateral of [-0.3, 0, 0.3].map((l) => l * TILE)) {
        let previous = Number.NEGATIVE_INFINITY;
        for (let s = -0.4 * TILE; s <= 0.8 * TILE; s += 128) {
          const x = exit.x + DX(exit.heading) * s + DX(rx) * lateral;
          const y = exit.y + DY(exit.heading) * s + DY(rx) * lateral;
          const { along } = project(track, index, Math.round(x), Math.round(y));
          expect(along, `piece ${index}, s ${s}, lateral ${lateral}`).toBeGreaterThan(previous);
          previous = along;
        }
      }
    });
  });

  it('measure along linearly before the entry of a corner as well', () => {
    const entry = track.pieces[0];
    if (!entry) throw new Error('no piece');
    const back = project(track, 0, entry.x - 300, entry.y);
    expect(back.along).toBe(-300);
    expect(Math.abs(back.lateral)).toBeLessThanOrEqual(2);
  });
});

describe('walk', () => {
  const exitOf = (index: number) => {
    const next = track.pieces[(index + 1) % track.pieces.length];
    if (!next) throw new Error('no piece');
    return next;
  };

  it('stays in the piece while the car is inside it', () => {
    const p = point(track, 1, 2000, 100);
    expect(walk(track, 1, p.x, p.y)).toMatchObject({ piece: 1, along: 2000, crossed: 0 });
  });

  it('steps onto the next piece at the exit edge', () => {
    const edge = exitOf(1);
    const walked = walk(
      track,
      1,
      Math.round(edge.x + 100 * DX(edge.heading)),
      Math.round(edge.y + 100 * DY(edge.heading)),
    );
    expect(walked).toMatchObject({ piece: 2, crossed: 0 });
    expect(walked.along).toBeGreaterThan(0);
    expect(walked.along).toBeLessThan(200);
  });

  it('steps back at the entry edge', () => {
    const entry = track.pieces[2];
    if (!entry) throw new Error('no piece');
    const walked = walk(
      track,
      2,
      Math.round(entry.x - 100 * DX(entry.heading)),
      Math.round(entry.y - 100 * DY(entry.heading)),
    );
    expect(walked.piece).toBe(1);
    expect(walked.crossed).toBe(0);
    expect(Math.abs((track.pieces[1]?.length ?? 0) - walked.along - 100)).toBeLessThanOrEqual(2);
  });

  it('reports crossing the start line forward and backward', () => {
    const last = track.pieces.length - 1;
    const line = track.pieces[0];
    if (!line) throw new Error('no piece');
    const dx = DX(line.heading);
    const dy = DY(line.heading);
    const forward = walk(track, last, Math.round(line.x + 50 * dx), Math.round(line.y + 50 * dy));
    expect(forward).toMatchObject({ piece: 0, crossed: 1 });
    expect(forward.along).toBeGreaterThan(0);
    const backward = walk(track, 0, Math.round(line.x - 50 * dx), Math.round(line.y - 50 * dy));
    expect(backward).toMatchObject({ piece: last, crossed: -1 });
    expect(backward.along).toBeLessThan(track.pieces[last]?.length ?? 0);
  });
});

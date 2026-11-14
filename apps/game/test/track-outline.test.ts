import { buildTrack, point, TRACK_IDS, TRACKS, type TrackId } from '@clicker/game';
import { describe, expect, it } from 'vitest';
import { outlinePath } from '../src/client/screens/track-outline';

const BOX = { width: 160, height: 100 };

function fail(id: string): never {
  throw new Error(`no track ${id}`);
}

/** The centreline as the rules place it, sampled every fiftieth of a tile along every piece. */
function centreline(id: TrackId): Array<{ x: number; y: number }> {
  const track = buildTrack(TRACKS[id] ?? fail(id));
  const points: Array<{ x: number; y: number }> = [];
  track.pieces.forEach((piece, index) => {
    const step = 4096 / 50;
    for (let d = 0; d < piece.length; d += step) points.push(point(track, index, d, 0));
  });
  return points;
}

function extent(points: Array<{ x: number; y: number }>) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return { minX, minY, width: Math.max(...xs) - minX, height: Math.max(...ys) - minY };
}

/** The vertices of one `M x y L x y ... Z` path. */
function vertices(path: string): Array<{ x: number; y: number }> {
  const numbers = (path.match(/-?\d+(?:\.\d+)?(?:e-?\d+)?/gi) ?? []).map(Number);
  const out: Array<{ x: number; y: number }> = [];
  for (let i = 0; i + 1 < numbers.length; i += 2)
    out.push({ x: numbers[i] ?? Number.NaN, y: numbers[i + 1] ?? Number.NaN });
  return out;
}

describe('outlinePath', () => {
  it.each(TRACK_IDS)('is a single closed path of %s', (id) => {
    const path = outlinePath(id, BOX.width, BOX.height).trim();
    expect(path).toMatch(/^M/);
    expect(path).toMatch(/Z$/i);
    expect(path.match(/M/g)).toHaveLength(1);
    expect(path.match(/Z/gi)).toHaveLength(1);
    expect(vertices(path).length).toBeGreaterThan(20);
  });

  it.each(TRACK_IDS)('keeps every point of %s inside the box', (id) => {
    for (const { x, y } of vertices(outlinePath(id, BOX.width, BOX.height))) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(BOX.width);
      expect(y).toBeLessThanOrEqual(BOX.height);
    }
  });

  it.each(TRACK_IDS)('keeps the proportions of %s', (id) => {
    const drawn = extent(vertices(outlinePath(id, BOX.width, BOX.height)));
    const real = extent(centreline(id));
    expect(drawn.width / drawn.height).toBeCloseTo(real.width / real.height, 1);
    expect(Math.abs(drawn.width / drawn.height / (real.width / real.height) - 1)).toBeLessThan(
      0.01,
    );
  });

  it.each(TRACK_IDS)('fills the box on its longer side for %s', (id) => {
    const drawn = extent(vertices(outlinePath(id, BOX.width, BOX.height)));
    // A uniform fit touches the box on one axis; a drawing far smaller than the box wastes the picker.
    expect(Math.max(drawn.width / BOX.width, drawn.height / BOX.height)).toBeGreaterThan(0.8);
  });

  it.each(TRACK_IDS)('follows the rules centreline of %s', (id) => {
    const drawn = vertices(outlinePath(id, BOX.width, BOX.height));
    const dExt = extent(drawn);
    const line = centreline(id);
    const rExt = extent(line);
    const scale = dExt.width / rExt.width;
    const back = drawn.map((p) => ({
      x: (p.x - dExt.minX) / scale + rExt.minX,
      y: (p.y - dExt.minY) / scale + rExt.minY,
    }));
    const tolerance = 0.03 * Math.max(rExt.width, rExt.height);
    for (const p of back) {
      const nearest = Math.min(...line.map((q) => Math.hypot(q.x - p.x, q.y - p.y)));
      expect(nearest).toBeLessThan(tolerance);
    }
    // And the outline covers the lap: every stretch of the centreline has a vertex near it.
    for (const q of line) {
      const nearest = Math.min(...back.map((p) => Math.hypot(q.x - p.x, q.y - p.y)));
      expect(nearest).toBeLessThan(tolerance * 3);
    }
  });

  it('draws the ring differently from the Monza', () => {
    const [monza15, monza20, ring] = TRACK_IDS.map((id) => outlinePath(id, BOX.width, BOX.height));
    expect(ring).not.toBe(monza15);
    expect(ring).not.toBe(monza20);
  });

  // The two Monzas share one centreline and differ in the width of the road (see tracks.ts), so
  // their outlines are the same drawing; the picker tells them apart by label, not by shape.
  it('draws the two Monzas on the same centreline', () => {
    expect(outlinePath('monza15', BOX.width, BOX.height)).toBe(
      outlinePath('monza20', BOX.width, BOX.height),
    );
  });

  it('scales with the box', () => {
    const small = extent(vertices(outlinePath('ring', 50, 50)));
    const large = extent(vertices(outlinePath('ring', 200, 200)));
    expect(large.width / small.width).toBeGreaterThan(3.5);
  });
});

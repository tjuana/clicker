import { buildTrack, point, TILE, TRACK_IDS, TRACKS } from '@clicker/game';
import type { BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { BARRIER } from '../src/client/scene/race-look';
import { type Block, buildRoad } from '../src/client/scene/road';

/**
 * The road is a drawing of the rules' track, so it is held to the rules' own `point`: the world is
 * in tiles, x = rules x / TILE and z = rules y / TILE (as the scene's barrier blocks already are).
 * Distances are measured against a dense polyline of the centreline, sampled every 0.01 tile; the
 * rules' `project` is not exported from the package.
 */

/** Half the asphalt's width on a track of width 1, in tiles (design section 2). */
const ASPHALT = 0.345;
const SLACK = 0.002;
const STEP = 0.01;

interface Seg {
  ax: number;
  az: number;
  bx: number;
  bz: number;
}

function build(id: (typeof TRACK_IDS)[number]) {
  const data = TRACKS[id];
  if (data === undefined) throw new Error(`no track ${id}`);
  const track = buildTrack(data);
  const centre: Seg[] = [];
  const edge = (lateral: number): Seg[] => {
    const out: Seg[] = [];
    track.pieces.forEach((piece, i) => {
      const n = Math.max(1, Math.ceil(piece.length / (TILE * STEP)));
      let last = point(track, i, 0, lateral);
      for (let k = 1; k <= n; k++) {
        const here = point(track, i, (piece.length * k) / n, lateral);
        out.push({ ax: last.x / TILE, az: last.y / TILE, bx: here.x / TILE, bz: here.y / TILE });
        last = here;
      }
    });
    return out;
  };
  centre.push(...edge(0));
  return { track, centre, edge };
}

function toSegment(x: number, z: number, s: Seg): { d: number; side: number } {
  const dx = s.bx - s.ax;
  const dz = s.bz - s.az;
  const len2 = dx * dx + dz * dz;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / len2));
  const px = s.ax + t * dx;
  const pz = s.az + t * dz;
  // The right of travel in (x, z) with z south is (-dz, dx): the rules' lateral is positive there.
  const side = (x - px) * -dz + (z - pz) * dx;
  return { d: Math.hypot(x - px, z - pz), side };
}

/** Distance to the nearest segment, and which side of travel the point is on there. */
function nearest(x: number, z: number, segs: readonly Seg[]): { d: number; side: number } {
  let best = { d: Number.POSITIVE_INFINITY, side: 0 };
  for (const s of segs) {
    const r = toSegment(x, z, s);
    if (r.d < best.d) best = r;
  }
  return best;
}

function vertices(geometry: BufferGeometry): [number, number][] {
  const position = geometry.getAttribute('position');
  const out: [number, number][] = [];
  for (let i = 0; i < position.count; i++) out.push([position.getX(i), position.getZ(i)]);
  return out;
}

/** The distinct edges of the triangles whose both ends satisfy `keep`. */
function edgesWhere(geometry: BufferGeometry, keep: (x: number, z: number) => boolean): Seg[] {
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const count = index === null ? position.count : index.count;
  const at = (n: number) => (index === null ? n : index.getX(n));
  const out: Seg[] = [];
  for (let t = 0; t < count; t += 3) {
    for (let k = 0; k < 3; k++) {
      const a = at(t + k);
      const b = at(t + ((k + 1) % 3));
      const ax = position.getX(a);
      const az = position.getZ(a);
      const bx = position.getX(b);
      const bz = position.getZ(b);
      if (keep(ax, az) && keep(bx, bz)) out.push({ ax, az, bx, bz });
    }
  }
  return out;
}

/** Whether two blocks' footprints overlap, by separating axes. */
function overlap(a: Block, b: Block): boolean {
  const corners = (block: Block) => {
    const c = Math.cos(block.yaw);
    const s = Math.sin(block.yaw);
    const hl = block.length / 2;
    const ht = BARRIER.thickness / 2;
    // A box rotated about +y by yaw: its long axis in the xz plane is (cos, -sin).
    return [
      [hl, ht],
      [hl, -ht],
      [-hl, -ht],
      [-hl, ht],
    ].map(([u, v]) => [
      block.x + (u ?? 0) * c + (v ?? 0) * s,
      block.z - (u ?? 0) * s + (v ?? 0) * c,
    ]);
  };
  const axes = (block: Block) => [
    [Math.cos(block.yaw), -Math.sin(block.yaw)],
    [Math.sin(block.yaw), Math.cos(block.yaw)],
  ];
  const ca = corners(a);
  const cb = corners(b);
  for (const [ax, az] of [...axes(a), ...axes(b)]) {
    const shadow = (points: number[][]) =>
      points.map(([x, z]) => (x ?? 0) * (ax ?? 0) + (z ?? 0) * (az ?? 0));
    const pa = shadow(ca);
    const pb = shadow(cb);
    if (Math.max(...pa) <= Math.min(...pb) + 1e-9 || Math.max(...pb) <= Math.min(...pa) + 1e-9) {
      return false;
    }
  }
  return true;
}

describe.each(TRACK_IDS)('the road of %s, built from the rules geometry', (id) => {
  const { track, centre, edge } = build(id);
  const road = buildRoad(id);
  const asphalt = track.width * ASPHALT;
  const kerb = track.road / TILE;
  const wall = track.wall / TILE;

  it('keeps asphalt, kerb and verge in their bands across the centreline', () => {
    const bands: [string, BufferGeometry, number, number][] = [
      ['asphalt', road.asphalt, 0, asphalt],
      ['kerb', road.kerb, asphalt, kerb],
      ['verge', road.verge, kerb, wall],
    ];
    for (const [name, geometry, low, high] of bands) {
      const list = vertices(geometry);
      expect(list.length, `${name} has vertices`).toBeGreaterThan(0);
      let lowest = Number.POSITIVE_INFINITY;
      let highest = 0;
      for (const [x, z] of list) {
        const d = nearest(x, z, centre).d;
        lowest = Math.min(lowest, d);
        highest = Math.max(highest, d);
      }
      expect(lowest, `${name} inner edge`).toBeGreaterThanOrEqual(low - SLACK);
      expect(highest, `${name} outer edge`).toBeLessThanOrEqual(high + SLACK);
      // Not merely inside the band: the strip reaches both of its edges.
      expect(lowest, `${name} reaches its inner edge`).toBeLessThanOrEqual(low + SLACK);
      expect(highest, `${name} reaches its outer edge`).toBeGreaterThanOrEqual(high - SLACK);
    }
  });

  it('follows the true edges of the corridor on the arcs, chord error under 0.01 tile', () => {
    const edges: [string, BufferGeometry, number][] = [
      ['asphalt', road.asphalt, asphalt],
      ['kerb', road.kerb, kerb],
      ['verge', road.verge, wall],
    ];
    for (const [name, geometry, lateral] of edges) {
      const onEdge = (x: number, z: number) => Math.abs(nearest(x, z, centre).d - lateral) <= SLACK;
      const polyline = edgesWhere(geometry, onEdge);
      expect(polyline.length, `${name} has an outer edge`).toBeGreaterThan(0);
      // The true edge, sampled densely, is never far from the strip's own edge...
      for (const side of [-1, 1]) {
        for (const s of edge(side * lateral * TILE)) {
          expect(nearest(s.ax, s.az, polyline).d, `${name} true edge`).toBeLessThanOrEqual(STEP);
        }
      }
      // ...and the strip's edge, taken at the middle of each chord, is never far from the true edge.
      for (const s of polyline) {
        const mid = nearest((s.ax + s.bx) / 2, (s.az + s.bz) / 2, centre).d;
        expect(Math.abs(mid - lateral), `${name} chord midpoint`).toBeLessThanOrEqual(STEP);
      }
    }
  });

  it('lays barrier blocks on both wall lines', () => {
    expect(road.blocks.length).toBeGreaterThan(100);
    const sides = new Set<number>();
    for (const block of road.blocks) {
      const here = nearest(block.x, block.z, centre);
      expect(Math.abs(here.d - wall), `block at (${block.x}, ${block.z})`).toBeLessThanOrEqual(
        0.03,
      );
      sides.add(Math.sign(here.side));
    }
    expect([...sides].sort()).toEqual([-1, 1]);
  });

  it('never lets two blocks overlap, so none z-fights', () => {
    const list = road.blocks;
    const clashes: string[] = [];
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        if (a === undefined || b === undefined) continue;
        if (Math.hypot(a.x - b.x, a.z - b.z) > 2) continue;
        if (overlap(a, b)) clashes.push(`${i}/${j}`);
      }
    }
    expect(clashes).toEqual([]);
  });

  it('bounds the corridor tightly: each side is the outermost wall point, to 0.05 tile', () => {
    // Not read off the strips: the walls sampled densely with the rules' own `point`, so a bound
    // that is too small (a strip sticking out) or too large (a margin left in) both fail.
    let minX = Number.POSITIVE_INFINITY;
    let minZ = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxZ = Number.NEGATIVE_INFINITY;
    for (const lateral of [-track.wall, track.wall]) {
      for (const s of edge(lateral)) {
        minX = Math.min(minX, s.ax);
        maxX = Math.max(maxX, s.ax);
        minZ = Math.min(minZ, s.az);
        maxZ = Math.max(maxZ, s.az);
      }
    }
    const { bounds } = road;
    expect(Math.abs(bounds.minX - minX)).toBeLessThanOrEqual(0.05);
    expect(Math.abs(bounds.maxX - maxX)).toBeLessThanOrEqual(0.05);
    expect(Math.abs(bounds.minZ - minZ)).toBeLessThanOrEqual(0.05);
    expect(Math.abs(bounds.maxZ - maxZ)).toBeLessThanOrEqual(0.05);
  });

  it('is built once and kept', () => {
    expect(buildRoad(id)).toBe(road);
  });

  it('closes the loop: the asphalt starts and ends on the same cross-section', () => {
    const list = vertices(road.asphalt);
    const near = (x: number, z: number) =>
      Math.min(...list.map(([vx, vz]) => Math.hypot(vx - x, vz - z)));
    const last = track.pieces.length - 1;
    const end = track.pieces[last];
    if (end === undefined) throw new Error('no pieces');
    for (const side of [-1, 1]) {
      const lateral = side * asphalt * TILE;
      const from = point(track, 0, 0, lateral);
      const to = point(track, last, end.length, lateral);
      expect(near(from.x / TILE, from.y / TILE), `start, side ${side}`).toBeLessThanOrEqual(SLACK);
      expect(near(to.x / TILE, to.y / TILE), `end, side ${side}`).toBeLessThanOrEqual(SLACK);
    }
  });
});

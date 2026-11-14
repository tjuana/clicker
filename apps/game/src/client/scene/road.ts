import { buildTrack, point, TILE, TRACKS, type TrackId } from '@clicker/game';
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { ASPHALT_HALF, BARRIER, CHORD_ERROR, REPEAT, ROAD_Y } from './race-look';

/**
 * The race's road as the scene draws it, built from the rules' own geometry (`point`), so any
 * track the rules accept can be drawn. The world is in tiles: x = rules x / TILE and z = rules y /
 * TILE, positive lateral to the right of travel. Nothing here runs per frame; a road is built once
 * per track id and kept.
 */

export interface Block {
  x: number;
  z: number;
  /** Rotation about +y that lays a box's long side along the centreline. */
  yaw: number;
  /** The block's length along the centreline's tangent. */
  length: number;
  red: boolean;
}

export interface Road {
  asphalt: BufferGeometry;
  kerb: BufferGeometry;
  verge: BufferGeometry;
  blocks: Block[];
  bounds: { minX: number; minZ: number; maxX: number; maxZ: number };
}

type Track = ReturnType<typeof buildTrack>;

/** How many cross-sections a piece needs: one segment for a straight, enough chords for an arc. */
function segments(track: Track, piece: number): number {
  const p = track.pieces[piece];
  if (p === undefined || p.kind === 'straight') return 1;
  const sweep = (p.steps * 2 * Math.PI) / 4096;
  // A chord of angle a on radius r is `r (1 - cos(a / 2))` off the arc; the outermost edge is the
  // worst, so it sets the count.
  const outer = (p.rc + track.wall) / TILE;
  const chord = 2 * Math.acos(Math.max(0, 1 - CHORD_ERROR / outer));
  return Math.max(1, Math.ceil(sweep / chord));
}

/**
 * Strips of triangles along the whole loop. Each group is a polyline of laterals (in rules units);
 * quads join neighbours in a group. UVs are in tiles times `repeat`, along and across, so a texture
 * repeats as it did on the Kit's tiles.
 */
function ribbons(track: Track, groups: number[][], repeat: number): BufferGeometry {
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (const laterals of groups) {
    track.pieces.forEach((piece, i) => {
      const n = segments(track, i);
      for (let k = 0; k <= n; k++) {
        const along = (piece.length * k) / n;
        for (const lateral of laterals) {
          const at = point(track, i, along, lateral);
          position.push(at.x / TILE, ROAD_Y, at.y / TILE);
          uv.push(((piece.start + along) / TILE) * repeat, (lateral / TILE) * repeat);
        }
      }
      // Rows of `laterals.length` vertices, a row per cross-section. Counter-clockwise seen from
      // above (+y), or the face is culled.
      const width = laterals.length;
      const base = position.length / 3 - (n + 1) * width;
      for (let k = 0; k < n; k++) {
        for (let j = 0; j + 1 < width; j++) {
          const a = base + k * width + j;
          const b = a + 1;
          const c = a + width;
          index.push(a, b, c, b, c + 1, c);
        }
      }
    });
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  const normal = new Float32Array(position.length);
  for (let i = 1; i < normal.length; i += 3) normal[i] = 1;
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

/** How far a wall at `lateral` is from an arc's centre, as a multiple of the centreline's radius; 1 on a straight. */
function radiusShare(track: Track, piece: number, lateral: number): number {
  const p = track.pieces[piece];
  if (p === undefined || p.kind === 'straight') return 1;
  return (p.rc - (p.right ? lateral : -lateral)) / p.rc;
}

/** Whether the inner wall of an arc shrinks to nothing: the small corner's inside is a point. */
function vanishes(track: Track, piece: number, lateral: number): boolean {
  const p = track.pieces[piece];
  if (p === undefined || p.kind === 'straight') return false;
  return (radiusShare(track, piece, lateral) * p.rc) / TILE < BARRIER.minRadius;
}

/**
 * Red and white blocks down both sides of the corridor. Each block is its share of the wall on its
 * own side, so neighbours meet without overlapping; on a curve the outer side is longer and the
 * inner shorter in proportion to their radii.
 */
function layBlocks(track: Track): Block[] {
  const out: Block[] = [];
  const count = [0, 0];
  const n = track.pieces.length;
  const offset = track.wall + BARRIER.gap * TILE;
  track.pieces.forEach((piece, i) => {
    const length = piece.length / TILE;
    const steps = Math.max(2, Math.round(length * BARRIER.perTile));
    [-1, 1].forEach((sign, side) => {
      const lateral = sign * offset;
      if (vanishes(track, i, lateral)) return;
      // Straight blocks along a curve meet at an angle, and their inner corners cross first: a
      // block fits where its length is under 2 (r - thickness / 2) tan(a / 2) for radius r and
      // step angle a. On a tight inner wall that is less than `curveShare`.
      const radius =
        (radiusShare(track, i, lateral) * (piece.kind === 'arc' ? piece.rc : 0)) / TILE;
      const share =
        piece.kind === 'arc'
          ? Math.min(
              BARRIER.curveShare,
              BARRIER.innerFit * (1 - BARRIER.thickness / (2 * Math.max(radius, 1e-6))),
            )
          : BARRIER.straightShare;
      for (let k = 0; k < steps; k++) {
        const at = point(track, i, ((k + 0.5) / steps) * piece.length, lateral);
        let size = (length / steps) * radiusShare(track, i, lateral) * share;
        // Where this wall runs into a neighbour whose inner wall vanished, the two meet at a right
        // angle and their squares would cross: stand back from the corner.
        if (
          (k === 0 && vanishes(track, (i + n - 1) % n, lateral)) ||
          (k === steps - 1 && vanishes(track, (i + 1) % n, lateral))
        ) {
          size -= BARRIER.cornerGap;
        }
        const index = count[side] ?? 0;
        count[side] = index + 1;
        out.push({
          x: at.x / TILE,
          z: at.y / TILE,
          yaw: -((at.heading * 2 * Math.PI) / 4096),
          length: size,
          red: index % 2 === 0,
        });
      }
    });
  });
  return out;
}

function boundsOf(...geometries: BufferGeometry[]): Road['bounds'] {
  const bounds = {
    minX: Number.POSITIVE_INFINITY,
    minZ: Number.POSITIVE_INFINITY,
    maxX: Number.NEGATIVE_INFINITY,
    maxZ: Number.NEGATIVE_INFINITY,
  };
  for (const geometry of geometries) {
    const position = geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      bounds.minX = Math.min(bounds.minX, position.getX(i));
      bounds.maxX = Math.max(bounds.maxX, position.getX(i));
      bounds.minZ = Math.min(bounds.minZ, position.getZ(i));
      bounds.maxZ = Math.max(bounds.maxZ, position.getZ(i));
    }
  }
  return bounds;
}

const roads = new Map<TrackId, Road>();

export function buildRoad(id: TrackId): Road {
  const kept = roads.get(id);
  if (kept !== undefined) return kept;
  const data = TRACKS[id];
  if (data === undefined) throw new Error(`no track ${id}`);
  const track = buildTrack(data);
  const asphalt = track.width * ASPHALT_HALF * TILE;
  const { road: kerb, wall } = track;
  const built: Road = {
    asphalt: ribbons(track, [[-asphalt, 0, asphalt]], REPEAT.road),
    kerb: ribbons(
      track,
      [
        [-kerb, -asphalt],
        [asphalt, kerb],
      ],
      REPEAT.kerb,
    ),
    verge: ribbons(
      track,
      [
        [-wall, -kerb],
        [kerb, wall],
      ],
      REPEAT.grass,
    ),
    blocks: layBlocks(track),
    bounds: { minX: 0, minZ: 0, maxX: 0, maxZ: 0 },
  };
  built.bounds = boundsOf(built.asphalt, built.kerb, built.verge);
  roads.set(id, built);
  return built;
}

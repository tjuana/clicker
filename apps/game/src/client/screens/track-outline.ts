import { buildTrack, point, TRACKS, type TrackId } from '@clicker/game';

/** Samples per piece: enough that the tightest arc reads as a curve at picker size. */
const STEPS = 24;
const MARGIN = 2;

function fail(id: string): never {
  throw new Error(`no track ${id}`);
}

/**
 * The track's centreline as one closed path, fitted uniformly into the box: a plain translate and
 * scale of the rules' x and y, so what the picker shows is the shape the cars drive.
 */
export function outlinePath(id: TrackId, width: number, height: number): string {
  const track = buildTrack(TRACKS[id] ?? fail(id));
  const points: Array<{ x: number; y: number }> = [];
  track.pieces.forEach((piece, index) => {
    for (let i = 0; i < STEPS; i++) points.push(point(track, index, (piece.length * i) / STEPS, 0));
  });
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const spanX = Math.max(...xs) - minX || 1;
  const spanY = Math.max(...ys) - minY || 1;
  const scale = Math.min((width - 2 * MARGIN) / spanX, (height - 2 * MARGIN) / spanY);
  const offX = (width - spanX * scale) / 2;
  const offY = (height - spanY * scale) / 2;
  const vertex = (p: { x: number; y: number }) =>
    `${((p.x - minX) * scale + offX).toFixed(2)} ${((p.y - minY) * scale + offY).toFixed(2)}`;
  return `M ${points.map(vertex).join(' L ')} Z`;
}

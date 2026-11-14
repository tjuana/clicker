import type { TrackId } from '@clicker/game';
import { outlinePath } from './track-outline';

/** Paths are computed once per track, not on every render. */
const cache = new Map<TrackId, string>();
const SIZE = { width: 96, height: 60 };

export function TrackOutline({ id, color }: { id: TrackId; color: string }) {
  let d = cache.get(id);
  if (d === undefined) {
    d = outlinePath(id, SIZE.width, SIZE.height);
    cache.set(id, d);
  }
  return (
    <svg
      width={SIZE.width}
      height={SIZE.height}
      viewBox={`0 0 ${SIZE.width} ${SIZE.height}`}
      aria-hidden="true"
    >
      <path d={d} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" />
    </svg>
  );
}

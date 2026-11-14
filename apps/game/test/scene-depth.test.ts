import { TRACK_IDS } from '@clicker/game';
import { expect, it } from 'vitest';
import { CHASE, GROUND_Y, OVERVIEW } from '../src/client/scene/race-look';
import { buildRoad } from '../src/client/scene/road';

// The depth buffer the scene models: 24 bits. gl.DEPTH_BITS reports 24, but that is only the
// format Chrome asked for; on the M2, ANGLE's Metal appears to store float32 (a probe showed
// reversed depth removing fighting that standard depth had at an offset of 1e-4, which a 24-bit
// unorm buffer could not do). Near depth 1 a float32 step is also 2^-24, so the formula holds for
// standard depth either way. WebGL guarantees only 16 bits; desktop Chrome requests 24.
const DEPTH_BITS = 24;

// RTR 4.7.2: at view distance z, a perspective camera with near n and far f resolves depth in
// steps of about z^2 (f - n) / (f n 2^bits). Two surfaces closer than that fight (z-fight).
function depthStep(z: number): number {
  const { near, far } = OVERVIEW;
  return (z * z * (far - near)) / (far * near * 2 ** DEPTH_BITS);
}

it.each(TRACK_IDS)(
  'the ground sits below the verge of %s by twice the depth step at the farthest distance a camera sees',
  (id) => {
    const road = buildRoad(id);

    // The lowest verge vertex as the scene draws it: the gap to the ground is smallest there.
    // Signed, so a ground above the verge fails too.
    const position = road.verge.getAttribute('position');
    let verge = Number.POSITIVE_INFINITY;
    for (let i = 0; i < position.count; i++) verge = Math.min(verge, position.getY(i));

    // The overview's rectangle is the road's own bounds; it stands at its centre plus the offset.
    const { minX, maxX, minZ, maxZ } = road.bounds;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const [ox, oy, oz] = OVERVIEW.offset;
    let overview = 0;
    for (const x of [minX, maxX]) {
      for (const z of [minZ, maxZ]) {
        overview = Math.max(overview, Math.hypot(x - (cx + ox), oy, z - (cz + oz)));
      }
    }
    // Chase: can be anywhere over the track, up to `behind` outside it; bound by the diagonal.
    const diagonal = Math.hypot(maxX - minX, maxZ - minZ);
    const chase = Math.hypot(diagonal + CHASE.behind, CHASE.above);
    const farthest = Math.max(overview, chase);

    expect(verge - GROUND_Y).toBeGreaterThanOrEqual(2 * depthStep(farthest));
  },
);

import {
  buildTrack,
  layoutTick,
  PAD_HALF_LENGTH,
  PAD_HALF_WIDTH,
  PAD_KINDS,
  type PadKind,
  padLayout,
  point,
  TILE,
  TRACKS,
  type TrackId,
} from '@clicker/game';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CanvasTexture,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';
import { useRace } from '../race/store';
import { useClient } from '../store';
import { GIFT_COLOURS } from './gift-spots';
import { Gifts } from './gifts';
import { carYaw } from './race-cars';
import { ROAD_Y } from './race-look';

export function FlightPads({ id }: { id: TrackId }) {
  const seed = useClient((s) => s.snapshot?.round?.goAt ?? 0);
  // The cars are drawn behind the newest tick (the timeline's render tick), so the pads follow
  // the picture: laid out at the newest tick, a pad would appear or vanish before the cars on
  // screen reach it. The state changes only when the layout does, about once a second.
  const [tick, setTick] = useState(0);
  const shown = useRef(0);
  useFrame(() => {
    const t = useRace.getState().timeline?.renderTick(performance.now());
    const next = layoutTick(id, Math.max(0, Math.floor(t ?? 0)));
    if (next === shown.current) return;
    shown.current = next;
    setTick(next);
  });
  const layout = useMemo(() => padLayout(id, seed, tick), [id, seed, tick]);
  return (
    <>
      <PadSet id={id} layout={layout} />
      <Gifts id={id} layout={layout} />
    </>
  );
}
const padTracks = new Map<TrackId, ReturnType<typeof buildTrack>>();

const CELL_WIDTH = 256;
const CELL_HEIGHT = 320;
const PAD_TEXT = { boost: 'TURBO', oil: 'OIL', rocket: 'HIT', ramp: 'JUMP', cracker: 'POP' };

/** A star of `points` tips, filled; the cracker's mark. */
function star(ctx: CanvasRenderingContext2D, x: number, y: number, outer: number, inner: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  ctx.closePath();
  ctx.fill();
}

/**
 * The ramp: a wedge seen from behind, the top of the cell being the way the car drives. Stripes
 * crowd together towards the far edge as they do in perspective, so it reads as a slope rising
 * ahead, not as a flat sign.
 */
function wedge(ctx: CanvasRenderingContext2D) {
  const near = 238;
  const far = 106;
  const halfNear = 100;
  const halfFar = 52;
  ctx.save();
  // The glow would smear the dark stripes into their neighbours.
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.moveTo(128 - halfNear, near);
  ctx.lineTo(128 + halfNear, near);
  ctx.lineTo(128 + halfFar, far);
  ctx.lineTo(128 - halfFar, far);
  ctx.closePath();
  ctx.clip();
  // Stripe k starts at depth d(k) = 1 - r^k of the wedge: each is r times the one before it.
  const ratio = 0.78;
  const span = near - far;
  const norm = 1 - ratio ** 7;
  for (let k = 0; k < 7; k++) {
    const y0 = near - (span * (1 - ratio ** k)) / norm;
    const y1 = near - (span * (1 - ratio ** (k + 1))) / norm;
    ctx.fillStyle = k % 2 ? '#1b2330' : GIFT_COLOURS.ramp;
    ctx.fillRect(0, y1, CELL_WIDTH, y0 - y1 + 1);
  }
  ctx.restore();
}

function drawPad(ctx: CanvasRenderingContext2D, kind: PadKind) {
  ctx.fillStyle = '#113847';
  ctx.fillRect(0, 0, CELL_WIDTH, CELL_HEIGHT);
  ctx.strokeStyle = GIFT_COLOURS[kind];
  ctx.lineWidth = 7;
  ctx.strokeRect(5, 5, 246, 310);
  ctx.lineWidth = 18;
  ctx.shadowColor = ctx.strokeStyle;
  ctx.shadowBlur = 17;
  if (kind === 'ramp') {
    wedge(ctx);
    ctx.lineWidth = 14;
    // The double chevron past the far end of the wedge, the word below its near end.
    for (const y of [44, 78]) {
      ctx.beginPath();
      ctx.moveTo(60, y + 20);
      ctx.lineTo(128, y - 16);
      ctx.lineTo(196, y + 20);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = ctx.strokeStyle;
    ctx.font = 'bold 50px sans-serif';
    ctx.fillText(PAD_TEXT.ramp, 128, 293);
    return;
  }
  if (kind === 'cracker') {
    ctx.fillStyle = ctx.strokeStyle;
    star(ctx, 128, 92, 62, 26);
  }
  if (kind !== 'flight') {
    ctx.textAlign = 'center';
    ctx.fillStyle = ctx.strokeStyle;
    ctx.font = 'bold 55px sans-serif';
    ctx.fillText(PAD_TEXT[kind], 128, 210);
  }
  for (const y of kind === 'flight' ? [72, 160, 248] : kind === 'cracker' ? [] : [85]) {
    ctx.beginPath();
    ctx.moveTo(35, y + 23);
    ctx.lineTo(128, y - 22);
    ctx.lineTo(221, y + 23);
    ctx.stroke();
  }
}

// All pads are one InstancedMesh with one atlas texture. three issues no draw call for an
// instanced mesh whose count is 0, so one mesh per kind made a frame's draw calls follow the
// pad schedule; one mesh is always exactly one draw (the schedule never hides every pad).
function PadSet({ id, layout }: { id: TrackId; layout: Record<PadKind, Record<number, number>> }) {
  const pads = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = CELL_WIDTH * PAD_KINDS.length;
    canvas.height = CELL_HEIGHT;
    const ctx = canvas.getContext('2d');
    const data = TRACKS[id];
    if (!ctx || !data) return null;
    PAD_KINDS.forEach((kind, k) => {
      ctx.save();
      ctx.translate(CELL_WIDTH * k, 0);
      ctx.beginPath();
      ctx.rect(0, 0, CELL_WIDTH, CELL_HEIGHT);
      ctx.clip();
      drawPad(ctx, kind);
      ctx.restore();
    });
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    const track = padTracks.get(id) ?? buildTrack(data);
    padTracks.set(id, track);

    const geometry = new PlaneGeometry(
      (2 * PAD_HALF_WIDTH) / TILE,
      (2 * PAD_HALF_LENGTH) / TILE,
    ).rotateX(-Math.PI / 2);
    geometry.setAttribute(
      'padKind',
      new InstancedBufferAttribute(new Float32Array(track.pieces.length), 1),
    );
    const material = new MeshBasicMaterial({ map, side: DoubleSide });
    // Pick the atlas cell per instance; the small inset keeps mipmaps from bleeding a neighbour.
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float padKind;')
        .replace(
          '#include <uv_vertex>',
          `#include <uv_vertex>\nvMapUv.x = (padKind + 0.02 + 0.96 * vMapUv.x) / ${PAD_KINDS.length}.0;`,
        );
    };
    const mesh = new InstancedMesh(geometry, material, track.pieces.length);
    mesh.frustumCulled = false;
    mesh.count = 0;
    return mesh;
  }, [id]);
  useEffect(() => {
    const track = padTracks.get(id);
    if (!pads || !track) return;
    const kinds = pads.geometry.getAttribute('padKind') as InstancedBufferAttribute;
    const pose = new Object3D();
    let i = 0;
    PAD_KINDS.forEach((kind, k) => {
      for (const [piece, lateral] of Object.entries(layout[kind])) {
        const index = Number(piece);
        const at = point(track, index, (track.pieces[index]?.length ?? 0) / 2, lateral);
        pose.position.set(at.x / TILE, ROAD_Y + 0.002, at.y / TILE);
        pose.rotation.y = carYaw(at.heading) + Math.PI;
        pose.updateMatrix();
        pads.setMatrixAt(i, pose.matrix);
        kinds.setX(i++, k);
      }
    });
    pads.count = i;
    pads.instanceMatrix.needsUpdate = true;
    kinds.needsUpdate = true;
  }, [id, pads, layout]);
  useEffect(
    () => () => {
      pads?.geometry.dispose();
      pads?.material.map?.dispose();
      pads?.material.dispose();
      pads?.dispose();
    },
    [pads],
  );
  return pads && <primitive object={pads} />;
}

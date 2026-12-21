import {
  BONUS,
  buildTrack,
  FLYING,
  layoutTick,
  PAD_HALF_LENGTH,
  PAD_HALF_WIDTH,
  PAD_KINDS,
  type PadKind,
  padLayout,
  point,
  RESETTING,
  SLIP,
  TILE,
  TRACKS,
  type TrackId,
} from '@clicker/game';
import { useEffect, useMemo } from 'react';
import {
  CanvasTexture,
  Color,
  ConeGeometry,
  DoubleSide,
  Float32BufferAttribute,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  SRGBColorSpace,
  Vector2,
} from 'three';
import { useRace } from '../race/store';
import type { Sample } from '../race/timeline';
import { useClient } from '../store';
import { Gifts } from './gifts';
import { carYaw } from './race-cars';
import { CAR, ROAD_Y } from './race-look';

const RADIUS = 0.028;

// A single revolved profile includes the axle, bevelled tyre, rim and turbine hub.
function wheelGeometry() {
  const profile = [
    [0, -1.15],
    [0.27, -1.15],
    [0.27, -0.34],
    [0.86, -0.34],
    [1, -0.24],
    [1, 0.24],
    [0.9, 0.36],
    [0.73, 0.36],
    [0.7, 0.38],
    [0.62, 0.38],
    [0.56, 0.31],
    [0.21, 0.31],
    [0.18, 0.39],
    [0, 0.39],
  ] as const;
  const geometry = new LatheGeometry(
    profile.map(([r, x]) => new Vector2(r * RADIUS, x * RADIUS)),
    16,
  );
  const colors: number[] = [];
  for (let sector = 0; sector <= 16; sector++) {
    for (let row = 0; row < profile.length; row++) {
      let color = 0x171c25;
      if (row === 8 || row === 9) color = 0xb8cad2;
      if (row === 10 || row === 11) color = sector % 2 ? 0x526578 : 0x172635;
      if (row >= 12) color = 0x58dfef;
      colors.push(...new Color(color).toArray());
    }
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}

export function createLandingGear() {
  const wheels = new InstancedMesh(
    wheelGeometry(),
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.58 }),
    CAR.capacity * 4,
  );
  const flame = new ConeGeometry(0.015, 0.085, 12).translate(0, 0.053, 0);
  const vertices = flame.getAttribute('position');
  const fade: number[] = [];
  for (let i = 0; i < vertices.count; i++) {
    const tip = vertices.getY(i) > 0.06;
    fade.push(tip ? 0 : 0.67, tip ? 0.37 : 1, 1, tip ? 0 : 1);
  }
  flame.setAttribute('color', new Float32BufferAttribute(fade, 4));
  const jets = new InstancedMesh(
    flame,
    new MeshBasicMaterial({
      color: 0x81f9ff,
      toneMapped: false,
      transparent: true,
      opacity: 0.95,
      vertexColors: true,
      depthWrite: false,
    }),
    CAR.capacity * 4,
  );
  wheels.castShadow = true;
  wheels.frustumCulled = jets.frustumCulled = false;
  wheels.count = jets.count = 0;
  const progress = new Float32Array(CAR.capacity);
  const roll = new Float32Array(CAR.capacity);
  const skid = new Float32Array(CAR.capacity);
  const lift = new Float32Array(CAR.capacity);
  const spin = new Float32Array(CAR.capacity);
  const chassis = new Object3D();
  const mount = new Object3D();
  const matrix = new Matrix4();
  return {
    wheels,
    jets,
    lift,
    roll,
    skid,
    update(sample: Sample, delta: number) {
      const dt = Math.min(delta, 0.05);
      let count = 0;
      for (let k = 0; k < sample.count; k++) {
        const car = sample.cars[k];
        if (!car || car.slot >= CAR.capacity) continue;
        const slot = car.slot;
        const direction = car.flags & FLYING ? 1 : -1;
        const t = Math.max(0, Math.min(1, (progress[slot] ?? 0) + (direction * dt) / 0.42));
        progress[slot] = t;
        const phase =
          car.flags & RESETTING
            ? Math.min(1, (roll[slot] ?? 0) / (2 * Math.PI) + dt / BONUS.resetSeconds)
            : 0;
        roll[slot] = phase * 2 * Math.PI;
        skid[slot] =
          (skid[slot] ?? 0) +
          ((car.flags & SLIP ? 0.55 : 0) - (skid[slot] ?? 0)) * Math.min(1, dt * 10);
        const height = t * t * (3 - 2 * t) + 1.5 * Math.sin(Math.PI * phase);
        lift[slot] = height;
        // Gain clearance first. On descent the tyres turn upright before touchdown.
        const fold = Math.max(0, (t * t * (3 - 2 * t) - 0.18) / 0.82);
        const angle = ((spin[slot] ?? 0) + (car.speed * 30 * dt) / (TILE * RADIUS)) % (2 * Math.PI);
        spin[slot] = angle;
        chassis.position.set(car.x / TILE, ROAD_Y + height * CAR.flightLift, car.y / TILE);
        chassis.rotation.set(0, carYaw(car.heading) + (skid[slot] ?? 0), roll[slot] ?? 0, 'YXZ');
        chassis.updateMatrix();
        for (let i = 0; i < 4; i++) {
          const side = i % 2 ? 1 : -1;
          mount.position.set(
            side * (0.055 - 0.016 * fold),
            RADIUS - 0.028 * fold,
            i < 2 ? 0.076 : -0.103,
          );
          mount.rotation.set(0, side * angle, (-side * Math.PI * (1 + fold)) / 2, 'ZXY');
          mount.updateMatrix();
          matrix.multiplyMatrices(chassis.matrix, mount.matrix);
          wheels.setMatrixAt(count, matrix);
          const power = Math.max(0, (fold - 0.7) / 0.3);
          matrix.scale(mount.scale.setScalar(power));
          mount.scale.setScalar(1);
          jets.setMatrixAt(count++, matrix);
        }
      }
      wheels.count = jets.count = count;
      wheels.instanceMatrix.needsUpdate = jets.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const mesh of [wheels, jets]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
      }
    },
  };
}

export function FlightPads({ id }: { id: TrackId }) {
  const seed = useClient((s) => s.snapshot?.round?.goAt ?? 0);
  const tick = useRace((s) => layoutTick(id, s.model?.tick ?? 0));
  const layout = useMemo(() => padLayout(id, seed, tick), [id, seed, tick]);
  return (
    <>
      {PAD_KINDS.map((kind) => (
        <PadSet key={kind} id={id} kind={kind} layout={layout[kind]} />
      ))}
      <Gifts id={id} layout={layout} />
    </>
  );
}
const padTracks = new Map<TrackId, ReturnType<typeof buildTrack>>();
function PadSet({
  id,
  kind,
  layout,
}: {
  id: TrackId;
  kind: PadKind;
  layout: Record<number, number>;
}) {
  const pads = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 320;
    const ctx = canvas.getContext('2d');
    const data = TRACKS[id];
    if (!ctx || !data) return null;
    ctx.fillStyle = '#113847';
    ctx.fillRect(0, 0, 256, 320);
    ctx.strokeStyle = { flight: '#62edff', boost: '#b2ff50', oil: '#ffb039', rocket: '#ff6350' }[
      kind
    ];
    ctx.lineWidth = 7;
    ctx.strokeRect(5, 5, 246, 310);
    ctx.lineWidth = 18;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 17;
    if (kind !== 'flight') {
      ctx.textAlign = 'center';
      ctx.fillStyle = ctx.strokeStyle;
      ctx.font = 'bold 55px sans-serif';
      ctx.fillText({ boost: 'TURBO', oil: 'OIL', rocket: 'HIT' }[kind], 128, 210);
    }
    for (const y of kind === 'flight' ? [72, 160, 248] : [85]) {
      ctx.beginPath();
      ctx.moveTo(35, y + 23);
      ctx.lineTo(128, y - 22);
      ctx.lineTo(221, y + 23);
      ctx.stroke();
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    const track = padTracks.get(id) ?? buildTrack(data);
    padTracks.set(id, track);

    const geometry = new PlaneGeometry(
      (2 * PAD_HALF_WIDTH) / TILE,
      (2 * PAD_HALF_LENGTH) / TILE,
    ).rotateX(-Math.PI / 2);
    const mesh = new InstancedMesh(
      geometry,
      new MeshBasicMaterial({ map, side: DoubleSide }),
      track.pieces.length,
    );
    mesh.frustumCulled = false;
    mesh.count = 0;
    return mesh;
  }, [id, kind]);
  useEffect(() => {
    const track = padTracks.get(id);
    if (!pads || !track) return;
    const entries = Object.entries(layout);
    const pose = new Object3D();
    entries.forEach(([piece, lateral], i) => {
      const index = Number(piece);
      const at = point(track, index, (track.pieces[index]?.length ?? 0) / 2, lateral);
      pose.position.set(at.x / TILE, ROAD_Y + 0.002, at.y / TILE);
      pose.rotation.y = carYaw(at.heading) + Math.PI;
      pose.updateMatrix();
      pads.setMatrixAt(i, pose.matrix);
    });
    pads.count = entries.length;
    pads.instanceMatrix.needsUpdate = true;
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

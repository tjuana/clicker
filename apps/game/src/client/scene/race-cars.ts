import { TILE, TURN } from '@clicker/game';
import {
  Box3,
  type BufferGeometry,
  type Color,
  type InstancedMesh,
  type Material,
  Matrix4,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
  Quaternion,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Sample } from '../race/timeline';
import { SLOT_COLOURS } from './look';
import { CAR, CHASE, ROAD_Y } from './race-look';

/** One material of the car with every mesh that wears it merged: one draw call per part. */
export interface CarPart {
  material: Material;
  geometry: BufferGeometry;
}

/**
 * Bake the model by material, centre its footprint, and put its lowest point at local y = 0.
 * The geometry and cloned materials belong to the caller.
 */
export function bakeCar(root: Object3D): CarPart[] {
  root.updateMatrixWorld(true);
  const box = new Box3().setFromObject(root, true);
  const scale = CAR.length / (box.max.z - box.min.z);
  // GLB roots can carry their own translation, so centre by the transformed bounds.
  const fit = new Matrix4()
    .makeScale(scale * CAR.widthScale, scale * 0.78, scale)
    .multiply(
      new Matrix4().makeTranslation(
        -(box.min.x + box.max.x) / 2,
        -box.min.y,
        -(box.min.z + box.max.z) / 2,
      ),
    );

  const byMaterial = new Map<
    string,
    { material: MeshStandardMaterial; geometries: BufferGeometry[] }
  >();
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const material = mesh.material as MeshStandardMaterial;
    const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld).applyMatrix4(fit);
    const entry = byMaterial.get(material.name) ?? { material, geometries: [] };
    entry.geometries.push(geometry);
    byMaterial.set(material.name, entry);
  });

  return [...byMaterial.values()].map(({ material, geometries }) => {
    const merged = mergeGeometries(geometries);
    for (const geometry of geometries) geometry.dispose();
    const own = material.clone();
    if (material.name === CAR.bodyMaterial) own.color.set('#ffffff');
    return { material: own, geometry: merged };
  });
}

/**
 * Rotate the model's +z nose to the rules heading (0 east, south = +z, full turn = TURN).
 */
export const carYaw = (heading: number): number =>
  (3 * Math.PI) / 2 - (heading / TURN) * 2 * Math.PI + Math.PI;

const UP = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);
const place = new Matrix4();
const spot = new Vector3();
const turn = new Quaternion();
const tilt = new Quaternion();
const lean = new Quaternion();
const SIDE = new Vector3(1, 0, 0);
const nose = new Vector3(0, 0, 1);
/** A car with no place this frame: scaled to nothing, so it draws no pixel. */
const HIDDEN = new Matrix4().makeScale(0, 0, 0);

/**
 * Gives every instance of the body its slot's colour, once. The palette is shorter than the grid
 * (twelve against `CAR.capacity` twenty), so the slot wraps: an instance left unpainted draws white.
 */
export function paintBodies(mesh: InstancedMesh): void {
  for (let slot = 0; slot < CAR.capacity; slot++) {
    mesh.setColorAt(slot, SLOT_COLOURS[slot % SLOT_COLOURS.length] as Color);
  }
}

/** Writes the sample into the instances, the slot being the instance, so colours are set once. */
export function poseCars(
  meshes: readonly InstancedMesh[],
  sample: Sample,
  lift?: Float32Array,
  roll?: Float32Array,
  skid?: Float32Array,
  pitch?: Float32Array,
): void {
  for (const mesh of meshes) {
    for (let i = 0; i < CAR.capacity; i++) mesh.setMatrixAt(i, HIDDEN);
  }
  for (let k = 0; k < sample.count; k++) {
    const car = sample.cars[k];
    if (car === undefined || car.slot >= CAR.capacity) continue;
    turn
      .setFromAxisAngle(UP, carYaw(car.heading) + (skid?.[car.slot] ?? 0))
      // Nose up is a negative turn about x: the model's nose is +z. The same order as the wheels'
      // chassis (yaw, pitch, roll), so the body and the wheels lean together.
      .multiply(lean.setFromAxisAngle(SIDE, -(pitch?.[car.slot] ?? 0)))
      .multiply(tilt.setFromAxisAngle(nose, roll?.[car.slot] ?? 0));
    place.compose(
      spot.set(
        car.x / TILE,
        ROAD_Y + CAR.rideHeight + (lift?.[car.slot] ?? 0) * CAR.flightLift,
        car.y / TILE,
      ),
      turn,
      ONE,
    );
    for (const mesh of meshes) mesh.setMatrixAt(car.slot, place);
  }
  for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
}

/**
 * Where the chase camera wants to stand and what it looks at, for a car at (x, z) heading `angle`.
 * `rise` lifts the stand, in tiles: a jumping car's share of its height.
 */
export function chasePlace(
  x: number,
  z: number,
  angle: number,
  stand: Vector3,
  look: Vector3,
  rise = 0,
): void {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  stand.set(x - c * CHASE.behind, CHASE.above + rise, z - s * CHASE.behind);
  look.set(x + c * CHASE.ahead, CHASE.lookHeight, z + s * CHASE.ahead);
}

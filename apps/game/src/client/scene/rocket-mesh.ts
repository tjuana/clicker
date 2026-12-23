import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ROCKET } from './race-look';
import type { Rocket } from './shots';

/** Paints a whole geometry one colour: vertex colours stand in for three materials in one draw. */
function tint(geometry: BufferGeometry, colour: string): BufferGeometry {
  const c = new Color(colour);
  const n = geometry.getAttribute('position').count;
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(c.r, c.g, c.b);
  geometry.setAttribute('color', new Float32BufferAttribute(out, 3));
  return geometry;
}

/**
 * Nose cone, body and three fins, nose along +z like the car's, centred on the origin. One
 * geometry, one draw call for every rocket in the air.
 */
export function rocketGeometry(): BufferGeometry {
  const { length, radius } = ROCKET;
  const noseLength = length * 0.35;
  const bodyLength = length - noseLength;
  const parts = [
    tint(
      new ConeGeometry(radius, noseLength, 12)
        .rotateX(Math.PI / 2)
        .translate(0, 0, length / 2 - noseLength / 2),
      ROCKET.nose,
    ),
    tint(
      new CylinderGeometry(radius, radius, bodyLength, 12)
        .rotateX(Math.PI / 2)
        .translate(0, 0, -length / 2 + bodyLength / 2),
      ROCKET.body,
    ),
  ];
  for (let i = 0; i < 3; i++) {
    parts.push(
      tint(
        new BoxGeometry(0.004, radius * 2.6, length * 0.22)
          .translate(0, radius * 1.3, -length / 2 + length * 0.11)
          .rotateZ((i * 2 * Math.PI) / 3),
        ROCKET.fins,
      ),
    );
  }
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}

/** The mesh for every rocket. Not tone-mapped and not lit: see `ROCKET`. */
export function createRocketMesh(): InstancedMesh {
  const mesh = new InstancedMesh(
    rocketGeometry(),
    new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    ROCKET.capacity,
  );
  // Instances move every frame, and a shadow of a rocket would cost another draw in the sun's pass.
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  drawRockets(mesh, []);
  return mesh;
}

const matrix = new Matrix4();
const position = new Vector3();
const scale = new Vector3();
const nose = new Vector3();
const forward = new Vector3(0, 0, 1);
const turn = new Quaternion();
const HIDDEN = new Vector3(0, 0, 0);

/**
 * Writes the rockets as instances. With none in the air one instance stays, collapsed to nothing:
 * an instanced mesh with no instances issues no draw call, and the frame's count would then
 * follow the schedule of shots instead of staying fixed.
 */
export function drawRockets(mesh: InstancedMesh, rockets: readonly Rocket[]): void {
  let n = 0;
  for (const r of rockets) {
    if (r.scale <= 0 || n >= ROCKET.capacity) continue;
    nose.set(r.dx, r.dy, r.dz);
    if (nose.lengthSq() === 0) nose.copy(forward);
    turn.setFromUnitVectors(forward, nose.normalize());
    matrix.compose(position.set(r.x, r.y, r.z), turn, scale.setScalar(r.scale));
    mesh.setMatrixAt(n, matrix);
    n += 1;
  }
  if (n === 0) {
    matrix.compose(HIDDEN, turn.identity(), scale.setScalar(0));
    mesh.setMatrixAt(0, matrix);
    n = 1;
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
}

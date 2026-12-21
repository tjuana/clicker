import { Component, type ReactNode, useEffect, useMemo } from 'react';
import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
} from 'three';
import { GROUND_Y } from './race-look';

/** Scenery can fail independently of the road and the cars. */
export class DecorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

// A fixed seed keeps the silhouette stable between rounds. All placements are outside the road.
function buildStation() {
  let seed = 716;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const rust = '#a8462c',
    iron = '#33434a',
    ice = '#e6f3fa',
    pine = '#244443',
    amber = '#ffad40';
  const pose = new Object3D();
  const material = new MeshStandardMaterial({ roughness: 0.91, flatShading: true });
  function batch(geometry: BufferGeometry, capacity: number) {
    const mesh = new InstancedMesh(geometry, material, capacity);
    mesh.count = 0;
    const put = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: string,
      angle = 0,
    ) => {
      if (mesh.count >= capacity) throw new RangeError('Scenery instance capacity exceeded');
      pose.position.set(x, y + GROUND_Y, z);
      pose.scale.set(w, h, d);
      pose.rotation.set(0, angle, 0);
      pose.updateMatrix();
      mesh.setMatrixAt(mesh.count, pose.matrix);
      mesh.setColorAt(mesh.count++, new Color(color));
    };
    return { mesh, put };
  }
  const boxes = batch(new BoxGeometry(), 720);
  const cones = batch(new ConeGeometry(0.5, 1, 7), 1800);
  const drums = batch(new CylinderGeometry(0.5, 0.5, 1, 12), 140);
  const box = boxes.put,
    cone = cones.put,
    drum = drums.put;
  function spruce(x: number, z: number, h: number) {
    box(x, h * 0.15, z, 0.045, h * 0.3, 0.045, iron);
    for (let k = 0; k < 3; k++) {
      const w = h * (0.42 - k * 0.075);
      const y = h * (0.39 + k * 0.19);
      cone(x, y, z, w, h * 0.53, w, k === 0 ? pine : '#385655', k);
      cone(x, y + h * 0.059, z, w * 0.84, h * 0.45, w * 0.84, ice, k);
    }
  }
  for (let i = 0; i < 200; i++) {
    const side = i % 4;
    const offset = 2.35 + random() * 4;
    const x = side === 0 ? -offset : side === 1 ? 14 + offset : random() * 23 - 5;
    const z = side === 2 ? -15 - offset : side === 3 ? 6 + offset : random() * 24 - 16;
    spruce(x, z, 0.55 + random() * 1.65);
  }
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16;
    const x = 5 + Math.cos(a) * 22,
      z = -4 + Math.sin(a) * 23;
    const h = 2 + random() * 5;
    cone(x, h * 0.32, z, 14, h, 12, '#718692', a);
    cone(x, h * 0.58, z, 7.1, h * 0.52, 6.1, ice, a);
  }
  // District heating plant: a ribbed turbine hall, window bands and painted stacks.
  function plant(x: number, z: number) {
    box(x, 0.84, z, 3.3, 1.68, 2.3, '#695852');
    box(x, 1.72, z, 3.45, 0.1, 2.46, ice);
    for (const sign of [-1, 1]) {
      box(x, 1.14, z + sign * 1.16, 3.28, 0.36, 0.05, iron);
      for (let i = -5; i <= 5; i++) {
        box(x + i * 0.29, 1.15, z + sign * 1.2, 0.22, 0.2, 0.04, i % 3 ? amber : '#819598');
        box(x + i * 0.29, 0.82, z + sign * 1.18, 0.04, 1.64, 0.08, rust);
      }
    }
    for (const dx of [-0.92, 0.1, 0.92]) {
      const h = dx < 0 ? 4.4 : 3.5;
      drum(x + dx, h / 2, z, 0.42, h, 0.42, rust);
      for (let i = 0; i < 3; i++) drum(x + dx, h - 0.35 - i * 0.56, z, 0.43, 0.26, 0.43, ice);
      drum(x + dx, h, z, 0.5, 0.12, 0.5, iron);
      drum(x + dx, h + 0.1, z, 0.11, 0.12, 0.11, amber);
    }
  }
  plant(-3.7, -8);
  plant(3, -17);
  plant(16, -4);
  plant(5, 9);
  for (const x of [-1.6, 1.65]) {
    for (let i = 0; i < 9; i++) {
      const z = 2 - i * 0.8;
      if (x > 0 && z < -1.6) continue;
      box(x, 0.39, z, 0.08, 0.78, 0.08, iron);
      box(x, 0.75, z, 0.33, 0.07, 0.11, rust);
      box(x, 0.83, z, 0.12, 0.1, 0.12, amber);
    }
    const length = x < 0 ? 6.6 : 3.4;
    for (const dx of [-0.09, 0.09])
      box(x + dx, 0.68, 2.05 - length / 2, 0.13, 0.13, length, dx > 0 ? rust : iron);
  }
  return [boxes.mesh, cones.mesh, drums.mesh];
}

export function Monolith() {
  const meshes = useMemo(buildStation, []);
  useEffect(
    () => () => {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      meshes[0]?.material.dispose();
    },
    [meshes],
  );
  return (
    <group dispose={null}>
      {meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </group>
  );
}

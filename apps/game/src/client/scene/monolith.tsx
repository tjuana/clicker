import { TILE, TRACKS, TURN } from '@clicker/game';
import { useLoader } from '@react-three/fiber';
import { Component, type ReactNode, useEffect, useMemo } from 'react';
import { BoxGeometry, type BufferGeometry, type Material, Mesh, Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ASSETS, GROUND_Y } from './race-look';

const MODELS = ['start-gate', 'viaduct-pier', 'facade-bay'].map(
  (name) => `${ASSETS}/monolith/${name}.glb`,
);

/** Cosmetic downloads can fail independently of the road and the cars. */
export class DecorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function Monolith() {
  const [gate, pier, facade] = useLoader(GLTFLoader, MODELS);
  const meshes = useMemo(() => {
    const track = TRACKS.temple;
    if (!track || !gate || !pier || !facade) return [];

    // The kit shares four materials by name. Bake the static placements into one draw per material.
    const batches = new Map<string, { material: Material; geometries: BufferGeometry[] }>();
    const add = (geometry: BufferGeometry, material: Material) => {
      const batch = batches.get(material.name) ?? { material, geometries: [] };
      batch.geometries.push(geometry);
      batches.set(material.name, batch);
    };
    const pose = new Object3D();
    const place = (model: Object3D, x: number, z: number, yaw: number, height = 1) => {
      pose.position.set(x, GROUND_Y, z);
      pose.rotation.y = yaw;
      pose.scale.set(1, height, 1);
      pose.updateMatrix();
      model.updateMatrixWorld(true);
      model.traverse((node) => {
        if (node instanceof Mesh && !Array.isArray(node.material)) {
          add(
            node.geometry.clone().applyMatrix4(node.matrixWorld).applyMatrix4(pose.matrix),
            node.material,
          );
        }
      });
    };

    const { start } = track;
    const heading = (start.heading / TURN) * 2 * Math.PI;
    // Set the gate ahead of the grid so the full crossbeam is visible from the chase camera.
    place(
      gate.scene,
      start.x / TILE + Math.cos(heading),
      start.y / TILE + Math.sin(heading),
      Math.PI / 2 - heading,
    );
    // The service viaduct runs parallel to the start straight, beyond its outer barrier.
    const viaductX = -3.5;
    for (const z of [-6, -2, 2]) place(pier.scene, viaductX, z, 0);
    const concrete = batches.get('concrete');
    if (concrete) {
      const box = new BoxGeometry(2.55, 0.22, 12);
      const deck = box.toNonIndexed().translate(viaductX, GROUND_Y + 3.18, -2);
      box.dispose();
      add(deck, concrete.material);
    }
    // A short facade row in the infield to frame the entry to the first bend.
    for (const z of [-3.1, 0.2]) place(facade.scene, 3.7, z, Math.PI / 2);

    // A broken skyline outside the circuit gives the long straights a vanishing point.
    for (const [x, z, h] of [
      [-4, -13, 2.2],
      [0, -19, 1.7],
      [4, -14, 2.8],
      [10, -15, 1.4],
      [17, -10, 2.6],
      [19, -5, 1.6],
      [15, 2, 2.2],
      [9, 8, 1.7],
      [4, 12, 2.4],
      [-2, 11, 1.3],
      [-8, 4, 2],
      [-8, -5, 1.5],
    ] as const)
      place(facade.scene, x, z, Math.atan2(x - 5, z + 2), h);

    return [...batches.values()].map(({ material, geometries }) => {
      const geometry = mergeGeometries(geometries);
      for (const part of geometries) part.dispose();
      const mesh = new Mesh(geometry, material);
      mesh.receiveShadow = true;
      return mesh;
    });
  }, [gate, pier, facade]);
  useEffect(
    () => () => {
      // The materials belong to the GLTF loader cache and are reused on every race.
      for (const mesh of meshes) mesh.geometry.dispose();
    },
    [meshes],
  );

  return (
    <group dispose={null}>
      {meshes.map((mesh) => (
        <primitive key={mesh.material.name} object={mesh} />
      ))}
    </group>
  );
}

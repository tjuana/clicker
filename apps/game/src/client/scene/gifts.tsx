import { buildTrack, type PadKind, TRACKS, type Track, type TrackId } from '@clicker/game';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { BoxGeometry, Color, InstancedMesh, MeshStandardMaterial, Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GIFT_COLOURS, type GiftSpot, giftSpots } from './gift-spots';
import { ROAD_Y } from './race-look';

/** In tiles and seconds. A car is 0.3 tiles long; a gift under half that reads at chase distance. */
const GIFT = { size: 0.13, hover: 0.16, bob: 0.025, spin: 1.2, ribbon: 0.024 };

const built = new Map<TrackId, Track>();
/** Scratch for the frame loop; nothing is made per frame. */
const pose = new Object3D();
const colour = new Color();

/**
 * Wrapped boxes over the pickups, turning and bobbing. Two instanced meshes, the boxes tinted per
 * instance and one gold ribbon: two draws whatever the number of gifts. They cast no shadow, which
 * would cost two more draws in the sun's pass.
 */
export function Gifts({
  id,
  layout,
}: {
  id: TrackId;
  layout: Record<PadKind, Record<number, number>>;
}) {
  const track = useMemo(() => {
    const data = TRACKS[id];
    if (data === undefined) return null;
    const known = built.get(id) ?? buildTrack(data);
    built.set(id, known);
    return known;
  }, [id]);

  const meshes = useMemo(() => {
    if (track === null) return null;
    // At most one live pad a piece, so a piece's worth of gifts is room enough.
    const capacity = track.pieces.length;
    const box = new InstancedMesh(
      new BoxGeometry(GIFT.size, GIFT.size, GIFT.size),
      new MeshStandardMaterial({ roughness: 0.45 }),
      capacity,
    );
    const wrap = GIFT.size * 1.04;
    const ribbon = new InstancedMesh(
      mergeGeometries([
        new BoxGeometry(wrap, wrap, GIFT.ribbon),
        new BoxGeometry(GIFT.ribbon, wrap, wrap),
      ]),
      new MeshStandardMaterial({ color: '#ffd36b', roughness: 0.3, metalness: 0.6 }),
      capacity,
    );
    // Colours exist from the first frame, so the shader is compiled once, with instance colours.
    for (let i = 0; i < capacity; i++) box.setColorAt(i, colour.set('#ffffff'));
    for (const mesh of [box, ribbon]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
    }
    return { box, ribbon };
  }, [track]);

  const spots = useMemo(() => (track === null ? [] : giftSpots(track, layout)), [track, layout]);

  useEffect(() => {
    if (meshes === null) return;
    for (let i = 0; i < spots.length; i++) {
      meshes.box.setColorAt(i, colour.set(GIFT_COLOURS[(spots[i] as GiftSpot).kind]));
    }
    if (meshes.box.instanceColor) meshes.box.instanceColor.needsUpdate = true;
    meshes.box.count = meshes.ribbon.count = spots.length;
  }, [meshes, spots]);

  useEffect(
    () => () => {
      if (meshes === null) return;
      for (const mesh of [meshes.box, meshes.ribbon]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
      }
    },
    [meshes],
  );

  useFrame((state) => {
    if (meshes === null) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < spots.length; i++) {
      const spot = spots[i] as GiftSpot;
      pose.position.set(spot.x, ROAD_Y + GIFT.hover + GIFT.bob * Math.sin(2 * t + i), spot.z);
      pose.rotation.set(0, spot.yaw + GIFT.spin * t, 0);
      pose.updateMatrix();
      meshes.box.setMatrixAt(i, pose.matrix);
      meshes.ribbon.setMatrixAt(i, pose.matrix);
    }
    meshes.box.instanceMatrix.needsUpdate = meshes.ribbon.instanceMatrix.needsUpdate = true;
  });

  return (
    meshes && (
      <>
        <primitive object={meshes.box} />
        <primitive object={meshes.ribbon} />
      </>
    )
  );
}

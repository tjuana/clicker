import { ARCADE, BOOST, FLYING, TILE, TURN } from '@clicker/game';
import { useFrame, useLoader } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { InstancedMesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CarInfo } from '../race/model';
import { playback } from '../race/playback';
import { useRace } from '../race/store';
import type { RaceTimeline } from '../race/timeline';
import { useClient } from '../store';
import { useDriverLabels } from './driver-labels';
import { createLandingGear } from './landing-gear';
import { createPool } from './particles';
import { bakeCar, chasePlace, paintBodies, poseCars } from './race-cars';
import { createRaceEffects } from './race-effects';
import { ASSETS, CAR, CHASE, CONFETTI, DUST, OVERVIEW, SPARKS } from './race-look';
import { createRocketMesh, drawRockets } from './rocket-mesh';
import { createRockets, createShotEffects } from './shots';

const CAR_URL = `${ASSETS}/monolith-bolid.glb`;

/** Scratch for the camera; nothing is made per frame. */
const stand = new Vector3();
const target = new Vector3();

/** The slot whose car is the player's, or -1. `info` changes only with a full, so this is cached by it. */
function slotOf(info: Map<number, CarInfo>, you: string | null): number {
  if (you === null) return -1;
  for (const [slot, car] of info) if (car.id === you) return slot;
  return -1;
}

/**
 * The cars, drawn every frame between the timeline's last two ticks (never at one: at 30 Hz on
 * a 120 Hz screen the leader stood still on 271 frames of 361), and the camera that chases the
 * player's own car, or the leader's when the player has none.
 */
export function Racers() {
  const gltf = useLoader(GLTFLoader, CAR_URL);
  const meshes = useMemo(() => {
    const out = bakeCar(gltf.scene).map(({ geometry, material }) => {
      const mesh = new InstancedMesh(geometry, material, CAR.capacity);
      mesh.castShadow = true;
      // Instances move every frame, so the bounds of the one geometry at the origin mean nothing.
      mesh.frustumCulled = false;
      if (material.name === CAR.bodyMaterial) paintBodies(mesh);
      return mesh;
    });
    return out;
  }, [gltf]);

  // Geometry and materials are ours; the loaded model gives back its GPU memory too but stays in
  // useLoader's cache, for the reason given at the track's cleanup in ring.tsx.
  useEffect(
    () => () => {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        (mesh.material as { dispose(): void }).dispose();
        mesh.dispose();
      }
      gltf.scene.traverse((object) => {
        const mesh = object as { geometry?: { dispose(): void }; material?: { dispose(): void } };
        mesh.geometry?.dispose();
        mesh.material?.dispose();
      });
    },
    [meshes, gltf],
  );

  const gear = useMemo(createLandingGear, []);
  useEffect(() => () => gear.dispose(), [gear]);
  const look = useMemo(() => new Vector3(), []);
  const follow = useRef({
    info: null as Map<number, CarInfo> | null,
    you: null as string | null,
    slot: -1,
  });
  const drawLabels = useDriverLabels();
  const engaged = useRef(false);

  useFrame((state, delta) => {
    const { model, timeline } = useRace.getState();
    const sample = timeline?.sample(performance.now()) ?? null;
    if (model === null || sample === null) return;
    gear.update(sample, delta, timeline?.renderTick(performance.now()) ?? 0);
    poseCars(meshes, sample, gear.lift, gear.roll, gear.skid, gear.pitch);
    if (sample.count === 0) return;

    const you = useClient.getState().you;
    const f = follow.current;
    if (f.info !== model.info || f.you !== you) {
      f.info = model.info;
      f.you = you;
      f.slot = slotOf(model.info, you);
    }
    // Race order puts the leader first; a player who is not in the sample has no car to follow.
    let car = sample.cars[0];
    for (let k = 0; k < sample.count; k++) {
      const candidate = sample.cars[k];
      if (candidate !== undefined && candidate.slot === f.slot) car = candidate;
    }
    if (car === undefined) return;

    const camera = state.camera;
    chasePlace(
      car.x / TILE,
      car.y / TILE,
      (car.heading / TURN) * 2 * Math.PI,
      stand,
      target,
      (gear.jump[car.slot] ?? 0) * CHASE.jumpRise,
    );
    if (!engaged.current) {
      // The first sight of a car: start behind it rather than fly in from the overview.
      engaged.current = true;
      camera.position.copy(stand);
      look.copy(target);
    } else {
      const k = 1 - Math.exp(-CHASE.ease * Math.min(CHASE.maxDt, delta));
      camera.position.lerp(stand, k);
      look.lerp(target, k);
    }
    if ('fov' in camera) {
      const speed = Math.min(1, Math.max(0, car.speed / ARCADE.topSpeed));
      const desired =
        OVERVIEW.fov +
        CHASE.speedFov * speed ** 2 +
        (car.flags & BOOST ? 7 : car.flags & FLYING ? 4 : 0);
      camera.fov += (desired - camera.fov) * (1 - Math.exp(-4 * Math.min(delta, 0.05)));
      camera.updateProjectionMatrix();
    }
    camera.lookAt(look);
    drawLabels(sample, camera, state.size.width, state.size.height, gear.lift);
  });

  return (
    <>
      <primitive object={gear.wheels} />
      <primitive object={gear.jets} />
      {meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  );
}

/** Pool sizes: the longest life times the busiest rate for a full grid, with room to spare. */
const DUST_CAPACITY = 1024;
const SPARK_CAPACITY = 512;
/** Ten blasts' worth of pieces: more than a crowd's crackers within one second. */
const CONFETTI_CAPACITY = 500;

/**
 * Dust and sparks, driven by the same timeline sample the cars are drawn from, and the effects of
 * the race's shots and bursts: rockets, their smoke and reticle, the hit's flash, the cracker's
 * confetti. Rocket mesh and confetti pool are always drawn, so the frame's draw calls do not move.
 */
export function RaceEffects() {
  const { pools, fx, shots, rockets, rocketMesh } = useMemo(() => {
    const dust = createPool(DUST_CAPACITY, DUST);
    const sparks = createPool(SPARK_CAPACITY, SPARKS);
    const confetti = createPool(CONFETTI_CAPACITY, CONFETTI);
    const rockets = createRockets();
    return {
      pools: { dust, sparks, confetti },
      fx: createRaceEffects({ dust, sparks }, Math.random),
      shots: createShotEffects({ smoke: dust, sparks, confetti }, rockets, Math.random),
      rockets,
      rocketMesh: createRocketMesh(),
    };
  }, []);
  useEffect(
    () => () => {
      pools.dust.dispose();
      pools.sparks.dispose();
      pools.confetti.dispose();
      rocketMesh.geometry.dispose();
      (rocketMesh.material as { dispose(): void }).dispose();
      rocketMesh.dispose();
    },
    [pools, rocketMesh],
  );
  const start = useMemo(() => performance.now(), []);
  /** What the rockets were last seeded from and which race's clock they are on. */
  const seen = useRef<{ shots: unknown; timeline: RaceTimeline | null }>({
    shots: null,
    timeline: null,
  });
  useFrame((_, delta) => {
    const at = performance.now();
    const now = (at - start) / 1000;
    const { model, timeline } = useRace.getState();
    const sample = timeline?.sample(at) ?? null;
    if (sample !== null) fx.update(sample, now, delta);
    if (model === null || timeline === null || sample === null) {
      rockets.live.length = 0;
      seen.current.shots = null;
      seen.current.timeline = null;
    } else {
      // Another race has its own tick numbers; its rockets are not these.
      if (seen.current.timeline !== timeline) {
        rockets.live.length = 0;
        seen.current.timeline = timeline;
      }
      // A full (changed list) carries the rockets in flight: seed them once, not every frame.
      if (seen.current.shots !== model.shots) {
        seen.current.shots = model.shots;
        rockets.seed(model.shots);
      }
      const tick = timeline.renderTick(at);
      shots.update(
        playback.due(tick),
        sample,
        tick,
        now,
        Math.min(delta, CHASE.maxDt),
        model.tickMs / 1000,
      );
    }
    drawRockets(rocketMesh, rockets.live);
    pools.dust.tick(now);
    pools.sparks.tick(now);
    pools.confetti.tick(now);
  });
  return (
    <>
      <primitive object={pools.dust.mesh} />
      <primitive object={pools.sparks.mesh} />
      <primitive object={pools.confetti.mesh} />
      <primitive object={rocketMesh} />
    </>
  );
}

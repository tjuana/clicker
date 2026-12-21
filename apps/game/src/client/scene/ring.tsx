import { TRACK_IDS, type TrackId } from '@clicker/game';
import { Environment } from '@react-three/drei';
import { Canvas, useLoader, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo } from 'react';
import {
  BoxGeometry,
  Color,
  type DirectionalLight,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector3,
} from 'three';
import { FlightPads } from './flight';
import { FrameMeter } from './frame-meter';
import { DecorBoundary, Monolith } from './monolith';
import { RaceEffects, Racers } from './race';
import {
  ASSETS,
  BARRIER,
  ENVIRONMENT_INTENSITY,
  GRASS_TINT,
  GROUND_REPEAT,
  GROUND_SIZE,
  GROUND_Y,
  KERB_COLOUR,
  KERB_ROUGHNESS,
  OVERVIEW,
  PIXEL_RATIO,
  ROAD_ROUGHNESS,
  SKY,
  SUN,
  TONE_MAPPING,
} from './race-look';
import { buildRoad, type Road } from './road';
import { Snow } from './snow';

const TEXTURE_URLS = [
  `${ASSETS}/asphalt_track_diff_1k.jpg`,
  `${ASSETS}/asphalt_track_nor_gl_1k.jpg`,
  `${ASSETS}/leafy_grass_diff_1k.jpg`,
  `${ASSETS}/leafy_grass_nor_gl_1k.jpg`,
];

/** Scratch for building the barrier matrices once; nothing here runs per frame. */
const spot = new Object3D();
const paint = new Color();

/** The road's three strips, the barriers around them and the grass under it all. */
function Track({ id }: { id: TrackId }) {
  const gl = useThree((state) => state.gl);
  const textures = useLoader(TextureLoader, TEXTURE_URLS);
  const road = useMemo(() => buildRoad(id), [id]);

  const built = useMemo(() => {
    const [asphalt, asphaltNormal, grass, grassNormal] = textures as [
      Texture,
      Texture,
      Texture,
      Texture,
    ];
    // Without anisotropy a texture seen at a grazing angle, as the road ahead always is, smears.
    for (const texture of textures) {
      texture.wrapS = texture.wrapT = RepeatWrapping;
      texture.anisotropy = gl.capabilities.getMaxAnisotropy();
    }
    asphalt.colorSpace = SRGBColorSpace;
    grass.colorSpace = SRGBColorSpace;

    const temple = id === 'temple';
    const materials = {
      asphalt: new MeshStandardMaterial({
        map: asphalt,
        normalMap: asphaltNormal,
        roughness: ROAD_ROUGHNESS,
        metalness: 0,
      }),
      verge: new MeshStandardMaterial({
        map: temple ? asphalt : grass,
        normalMap: temple ? asphaltNormal : grassNormal,
        color: temple ? '#bbc9d5' : GRASS_TINT,
        roughness: 1,
        metalness: 0,
      }),
      kerb: new MeshStandardMaterial({ color: KERB_COLOUR, roughness: KERB_ROUGHNESS }),
    };

    // The ground reuses the grass image with its own repeat, so it needs its own texture object.
    const groundMap = grass.clone();
    groundMap.repeat.set(GROUND_SIZE * GROUND_REPEAT, GROUND_SIZE * GROUND_REPEAT);
    groundMap.needsUpdate = true;
    const ground = new MeshStandardMaterial({
      map: temple ? null : groundMap,
      roughness: 1,
      color: temple ? '#cadce5' : GRASS_TINT,
    });
    // At least today's size; a track wider than that would show the ground's edge.
    const { minX, maxX, minZ, maxZ } = road.bounds;
    const size = Math.max(GROUND_SIZE, 2 * Math.max(maxX - minX, maxZ - minZ));
    const groundGeometry = new PlaneGeometry(size, size);
    groundMap.repeat.set(size * GROUND_REPEAT, size * GROUND_REPEAT);

    const barrierGeometry = new BoxGeometry(1, BARRIER.height, BARRIER.thickness);
    const barrierMaterial = new MeshStandardMaterial({ roughness: BARRIER.roughness });
    const barriers = new InstancedMesh(barrierGeometry, barrierMaterial, road.blocks.length);
    road.blocks.forEach((block, i) => {
      spot.position.set(block.x, BARRIER.height / 2, block.z);
      spot.rotation.set(0, block.yaw, 0);
      spot.scale.set(block.length, 1, 1);
      spot.updateMatrix();
      barriers.setMatrixAt(i, spot.matrix);
      barriers.setColorAt(
        i,
        paint.set(block.red ? (temple ? '#a64023' : BARRIER.red) : BARRIER.white),
      );
    });
    barriers.castShadow = true;
    barriers.receiveShadow = true;

    const centre = new Vector3((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
    return { materials, ground, groundMap, groundGeometry, barriers, centre };
  }, [textures, road, gl, id]);

  // Everything above is ours and goes with the component; the loaded textures give back their GPU
  // memory too. The road's geometries are cached per track (`buildRoad`), so they are disposed
  // here but rebuilt-free: three re-uploads a disposed geometry the next time it is drawn. The
  // textures stay in useLoader's cache: the lobby fills it before every race, and React runs this
  // cleanup once right after mounting in development, so clearing the cache here would make the
  // next render fetch everything again and leave the race blank for two seconds at the start.
  useEffect(
    () => () => {
      for (const geometry of [road.asphalt, road.kerb, road.verge]) geometry.dispose();
      for (const material of Object.values(built.materials)) material.dispose();
      built.ground.dispose();
      built.groundMap.dispose();
      built.groundGeometry.dispose();
      built.barriers.geometry.dispose();
      (built.barriers.material as MeshStandardMaterial).dispose();
      built.barriers.dispose();
      for (const texture of textures) texture.dispose();
    },
    [built, road, textures],
  );

  return (
    <>
      <mesh geometry={road.asphalt} material={built.materials.asphalt} receiveShadow />
      <mesh geometry={road.kerb} material={built.materials.kerb} receiveShadow />
      <mesh geometry={road.verge} material={built.materials.verge} receiveShadow />
      <mesh
        rotation-x={-Math.PI / 2}
        position={[built.centre.x, GROUND_Y, built.centre.z]}
        geometry={built.groundGeometry}
        material={built.ground}
        receiveShadow
      />
      <primitive object={built.barriers} />
      <Lights bounds={road.bounds} />
      <Overview centre={built.centre} />
    </>
  );
}

/** One sun whose shadow camera just covers the track. */
function Lights({ bounds }: { bounds: Road['bounds'] }) {
  const scene = useThree((state) => state.scene);
  const light = useMemo(() => {
    const centre = new Vector3((bounds.minX + bounds.maxX) / 2, 0, (bounds.minZ + bounds.maxZ) / 2);
    const radius =
      Math.hypot(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) / 2 + SUN.margin;
    return { centre, radius, position: centre.clone().add(new Vector3(...SUN.from)) };
  }, [bounds]);

  const ref = (sun: DirectionalLight | null) => {
    if (sun === null) return;
    sun.target.position.copy(light.centre);
    sun.target.updateMatrixWorld();
    const camera = sun.shadow.camera;
    camera.left = camera.bottom = -light.radius;
    camera.right = camera.top = light.radius;
    camera.near = 1;
    camera.far = light.position.distanceTo(light.centre) + light.radius * 2;
    camera.updateProjectionMatrix();
  };
  useEffect(() => {
    scene.environmentIntensity = ENVIRONMENT_INTENSITY;
  }, [scene]);

  return (
    <directionalLight
      ref={ref}
      position={light.position}
      intensity={SUN.intensity}
      castShadow
      shadow-mapSize={[SUN.mapSize, SUN.mapSize]}
      shadow-bias={SUN.bias}
    />
  );
}

/** The camera stands above the track until the cars arrive and give it something to follow. */
function Overview({ centre }: { centre: Vector3 }) {
  const camera = useThree((state) => state.camera);
  useEffect(() => {
    camera.position.copy(centre).add(new Vector3(...OVERVIEW.offset));
    camera.lookAt(centre);
  }, [camera, centre]);
  return null;
}

export default function Ring({ track = 'ring' }: { track?: string }) {
  const id = (TRACK_IDS as readonly string[]).includes(track) ? (track as TrackId) : null;
  if (id === null) return null;
  return (
    <Canvas
      shadows="percentage"
      dpr={PIXEL_RATIO}
      gl={{ toneMapping: TONE_MAPPING }}
      camera={{ fov: OVERVIEW.fov, near: OVERVIEW.near, far: OVERVIEW.far }}
      style={{ width: '100%', height: '100%' }}
    >
      {id === 'temple' && <color attach="background" args={['#cddce3']} />}
      {id === 'temple' && <fogExp2 attach="fog" args={['#cddce3', 0.043]} />}
      <FrameMeter />
      <Suspense fallback={null}>
        <Environment
          files={SKY}
          background={id !== 'temple'}
          backgroundBlurriness={0}
          environmentIntensity={ENVIRONMENT_INTENSITY}
        />
        <Track id={id} />
        <FlightPads id={id} />
        <Racers />
        <RaceEffects />
        <Snow />
      </Suspense>
      {id === 'temple' && (
        <DecorBoundary>
          <Suspense fallback={null}>
            <Monolith />
          </Suspense>
        </DecorBoundary>
      )}
    </Canvas>
  );
}

import { TILE } from '@clicker/game';
import {
  AdditiveBlending,
  type Blending,
  NeutralToneMapping,
  NormalBlending,
  type ToneMapping,
} from 'three';

/**
 * Every brightness, size and texture figure of the ring race's scene lives here, so the owner's
 * correction by eye is a one-line change. All were tried in the visual prototype (design §8).
 */

/** Where the Kit's models and the Poly Haven textures are served from. */
export const ASSETS = '/race';
export const SKY = `${ASSETS}/kloofendal_48d_partly_cloudy_puresky_1k.hdr`;

/**
 * ACES crushes the Kit's saturated red and green towards orange and yellow; Neutral keeps hues and
 * only rolls off the highlights (Real-Time Rendering study, P4). The owner has seen both.
 */
export const TONE_MAPPING: ToneMapping = NeutralToneMapping;

/** Canvas pixel ratio range: the owner's machine lagged with a fixed 2x, so it may fall back to 1. */
export const PIXEL_RATIO: [number, number] = [1, 2];

/** How many times a texture repeats over one tile, per material: the tiles' own UVs are palette coordinates. */
export const REPEAT = { road: 3, grass: 2, kerb: 2 };
/** Half the asphalt's width on a track of width 1, in tiles (design section 2); the kerb runs from there to the rules' `road`. */
export const ASPHALT_HALF = 0.345;
/** The most a chord of the drawn road may stray from the true arc, in tiles; `scene-road.test.ts` holds it at 0.01. */
export const CHORD_ERROR = 0.004;
export const ROAD_ROUGHNESS = 0.85;
/** Kerb stones are the Kit's near-white; a touch under 1 so the sun does not clip them. */
export const KERB_COLOUR = '#e8e8e8';
export const KERB_ROUGHNESS = 0.7;

/** The ground reaches past the horizon haze of the camera; textured like the road's grass. */
export const GROUND_SIZE = 200;
/** Grass repeats per unit of ground: same density as the tiles' (REPEAT.grass). */
export const GROUND_REPEAT = REPEAT.grass;
/**
 * Below the road's surface, or it z-fights with the verge. Not found by eye: `test/scene-depth.test.ts`
 * holds the signed gap between the lowest verge vertex (at `ROAD_Y`) and the ground at twice the
 * 24-bit depth step at the farthest distance a camera sees on each track, so a ground above the
 * verge or a changed lift fails.
 */
export const GROUND_Y = -0.003;
/** The grass is a little darker and cooler than the texture: untinted, the verge read tan against the ground. */
export const GRASS_TINT = '#9ab88a';

/** Height of the road's strips above y = 0, clear of the ground plane under them. */
export const ROAD_Y = 0.01;

/** Barriers: red and white blocks, in tile units. */
export const BARRIER = {
  /** How far outside the wall line the blocks stand, in tiles: the car's contact reads as touching. */
  gap: 0.02,
  height: 0.12,
  thickness: 0.06,
  /** Blocks per tile of centreline, at least two a piece. */
  perTile: 4,
  /** Share of its slot a block fills on a straight: blocks that overlap z-fight and flicker. */
  straightShare: 0.985,
  /** On a curve straight blocks meet at an angle, so their inner corners need more room. */
  curveShare: 0.9,
  /** A tight inner wall limits a block to what its own inner corners allow; this is the margin kept under that limit. */
  innerFit: 0.97,
  /** Inner arcs of the small corner shrink to nothing; below this radius no block is laid. */
  minRadius: 0.05,
  /** Two thicknesses: where two walls meet at a right angle (the inside of a small corner) their squares would cross. */
  cornerGap: 0.12,
  red: '#d33a3a',
  white: '#f2f2f2',
  roughness: 0.6,
};

/** Light. The sky does the filling, the sun draws the shadows. */
export const ENVIRONMENT_INTENSITY = 0.8;
export const SUN = {
  intensity: 2.2,
  /** Direction from the track's centre towards the sun, in tiles; only the direction matters. */
  from: [10, 14, 6] as [number, number, number],
  /** Filtered shadows (PCF; three 0.186 has dropped the separate soft mode); 2048 over the track is about 0.007 tile a texel. */
  mapSize: 2048,
  bias: -0.0005,
  /** Extra tiles around the track's bounds that the shadow camera covers. */
  margin: 1,
};

/** The view until the race's first message: above and behind, looking down. */
export const OVERVIEW = {
  fov: 60,
  near: 0.02,
  far: 400,
  /** Where the camera stands relative to the track's centre. */
  offset: [0, 7, 7.5] as [number, number, number],
};

/**
 * The cars. Their colours are the light cycles' slot palette (`slots.ts`): twelve hues far apart,
 * wrapping past twelve, and tried against the Kit's body red, white-multiplied, they read on
 * asphalt and on grass.
 */
export const CAR = {
  /** Nose to tail in tiles; a lane is 0.69 wide, so a car takes under half of it. */
  length: 0.3,
  /** Fit the visual footprint to the width of the collision capsule. */
  widthScale: 0.61,
  /** Leave suspension clearance below the chassis. */
  rideHeight: 0.012,
  flightLift: 0.12,
  /** This material is made white so the slot colour tints the livery. */
  bodyMaterial: 'red',
  /** Instances per mesh: the room seats twenty and a slot beyond this is not drawn. */
  capacity: 20,
};

/**
 * The ramp's jump. The peak is 0.2 tiles (about 820 rules units, half the spec's 1,536): the chase
 * camera stands 0.29 up, and a jump of 0.375 put the car above its eye line, against the sky, far up
 * the screen. At 0.2 it stays below the camera and reads as a hop over the pack. The pitch is in radians,
 * nose up positive: up early, down late, level at take-off, at the top and on landing.
 */
export const JUMP = {
  peak: 0.2,
  pitchUp: 0.25,
  pitchDown: 0.2,
  /** Puffs raised under the car when it lands: the spec's six ticks of dust at a hard landing's rate. */
  landingPuffs: 10,
};

/**
 * The rocket, in tiles, seconds and ticks. Colours are not tone-mapped: a lit red rocket would
 * dull to brown against the pale snow, and these must stay hot to read at chase distance.
 */
export const ROCKET = {
  /** Nose to tail: a third of a car. */
  length: 0.1,
  radius: 0.014,
  nose: '#fff1cf',
  body: '#ff3417',
  fins: '#ffa11f',
  /** Above the road at launch and landing, and the extra height at mid-flight: 0.15 at the top. */
  base: 0.03,
  arc: 0.12,
  /** Share of the flight's pace that grows with time: 0 is steady, 1 starts from rest. */
  accel: 0.45,
  /** Instances: one pending shot per target, and the room seats twenty. */
  capacity: 20,
  /** A rocket whose arrival never came (the race ended) is dropped this many ticks past its due. */
  staleTicks: 30,
  /** A miss shrinks away over this many ticks. */
  fadeTicks: 3,
  /** Smoke from the dust pool: puffs a second, life in seconds, size in tiles. */
  trailRate: 55,
  trailLife: 0.5,
  trailSize: 0.05,
  /** The reticle under the target: dots on a ring that shrinks over the flight, from the sparks pool. */
  reticle: { from: 0.34, to: 0.1, dots: 10, rate: 30, life: 0.075, size: 0.03, height: 0.02 },
  /** The hit: a flash of a few large additive puffs for `ticks`, and a burst of sparks. */
  // `height` lifts the flash so the billboard's lower half is not cut off by the road.
  flash: { ticks: 6, count: 2, size: 0.3, height: 0.16, sparks: 22, speed: 2.4 },
};

/**
 * The cracker's confetti. Five colours, dealt out by the instance index. A blast spreads to its
 * radius over `ticks` ticks with `drag` slowing it, then drifts down and fades over `life` seconds.
 */
export const CONFETTI = {
  /** The pool wants one; the palette below is what is drawn. */
  colour: '#ffffff',
  colours: ['#ff2e63', '#ffd23f', '#2ee6a6', '#2e9bff', '#c04dff'],
  /** Pieces in a blast, a few more than the five colours' multiples need. */
  count: 50,
  ticks: 9,
  life: 1.1,
  size: 0.06,
  /** Per second: the share of its speed a piece keeps falls as exp(-drag * age). */
  drag: 7,
  /** Where pieces start above the road, tiles, and how fast they are tossed up, tiles a second. */
  height: 0.12,
  toss: 0.7,
  gravity: 0.45,
  grow: 0,
  opacity: 1,
  toneMapped: false,
  blending: NormalBlending,
};

/**
 * The chase camera, in tiles. It eases towards its place behind the car instead of sitting on
 * it: a camera nailed to the car shakes the whole picture with every correction the car makes.
 */
export const CHASE = {
  speedFov: 9,
  behind: 0.67,
  above: 0.29,
  /** The share of a jump's height the camera climbs with the car, so it stays in frame and the road falls away under it. */
  jumpRise: 0.5,
  /** How far ahead of the car, and how high, the camera looks. */
  ahead: 0.51,
  lookHeight: 0.05,
  /** Per second; the share of the gap closed each frame is `1 - exp(-ease * dt)`. */
  ease: 6,
  /** A stalled tab's first frame back must not throw the camera across the track. */
  maxDt: 0.05,
};

/**
 * Particles. Dust rises behind a car on the grass, sparks fly where it scrapes a wall or meets
 * another car. `rate` is per second, `minSpeed` in rules units a tick, `life` in seconds, `size` in
 * tiles, `gravity` in tiles a second squared, `grow` the share of its size a particle gains over
 * its life.
 */
export const DUST: PoolFigures = {
  // The first cut (30 a second, 0.9 s, tripling, 0.45 opaque) piled into a brown smear; the
  // second (10, 0.55 s, 0.04, 0.25) could not be seen from the chase camera at all. Puffs that
  // grow and thin out before the next ones overlap them read as dust kicked up.
  rate: 18,
  minSpeed: 40,
  life: 0.7,
  size: 0.06,
  colour: '#b59a72',
  blending: NormalBlending,
  toneMapped: true,
  gravity: -0.05,
  grow: 2,
  opacity: 0.35,
};
export const SPARKS: PoolFigures & { burst: number } = {
  // `rate` is for scraping a wall only; cars that rub in a pack get the one burst, because
  // TOUCHING is on for most ticks there and a stream made every pack a fountain.
  rate: 25,
  minSpeed: 30,
  /** Sparks at the moment two cars touch. */
  burst: 8,
  life: 0.3,
  size: 0.02,
  colour: '#ffb347',
  blending: AdditiveBlending,
  toneMapped: false,
  gravity: 3,
  grow: -0.6,
  opacity: 1,
};

export interface PoolFigures {
  rate: number;
  minSpeed: number;
  life: number;
  size: number;
  colour: string;
  blending: Blending;
  toneMapped: boolean;
  gravity: number;
  grow: number;
  opacity: number;
}

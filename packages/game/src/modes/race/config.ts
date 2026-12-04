import { ONE } from './fixed';

/**
 * Everything the car physics and the bumps are tuned by. Distances are in units, speeds in units
 * a tick (30 ticks a second), so 1 tile/s is about 137. The numbers are the ones a prototype
 * raced well on; the comments say what each one buys.
 */
/** What a bot is tuned by; the numbers are those a prototype raced twenty bots well on. */
export interface BotConfig {
  /** The lane of slot 0, 1 and 2 is minus, zero and plus this: 0.17 tile. 0.12 overlapped. */
  lane: number;
  /** The aim point is this far ahead at rest, 0.45 tile... */
  lookBase: number;
  /** ...and this much farther at top speed, 0.8 tile. */
  lookSpeed: number;
  /** A cross product smaller than this steers nothing: 0.02 tile. */
  deadZone: number;
  /** Speed to hold through a corner of size 1, 2 and 3: 0.95, 1.35 and 1.6 tiles/s. */
  cornerSpeed: [number, number, number];
  /** Distance kept beyond the braking distance before a corner: 0.3 tile. */
  slack: number;
  /** How much farther than the braking distance a bot looks for corners: 0.6 tile. */
  horizon: number;
  /** A car ahead closer than this, 0.5 tile, in the bot's lane makes it swerve... */
  blockGap: number;
  /** ...if its lateral place is within 0.15 tile of the lane. */
  blockWidth: number;
  /** A swerve moves the lane 0.2 tile away from the blocker, but never past 0.22 from the centre. */
  swerve: number;
  swerveMax: number;
  /** The swerve is refused when a car within 0.35 tile along is within 0.14 tile of its lane. */
  freeGap: number;
  freeWidth: number;
  /** `grip` only: percent by which the aim leans against the slide, so the nose leads the velocity. */
  lead: number;
  /** ...by at most this many heading steps. */
  leadMax: number;
  /** Below this speed (units a tick) the velocity's direction is not trusted. */
  leadSpeed: number;
  /** Ticks in which the wheel is asked to close the nose's error. */
  settle: number;
  /** The speed the wheel is worked out for, at the least. */
  minSpeed: number;
  /** The wheel is left where it is within this many steps of the one wanted. */
  wheelBand: number;
  /**
   * `grip` only: a car reversing off a wall goes on until the cosine of the nose's angle to the
   * target is over this (70 = within 45 degrees); 0 never reverses.
   */
  backOut: number;
  /** ...and starts reversing at a wall when that cosine is below this (30 = over 73 degrees off). */
  backIn: number;
}

/** The two car physics a host can choose for a race. */
export const HANDLINGS = ['classic', 'grip'] as const;
export type Handling = (typeof HANDLINGS)[number];

/** The tyre model's numbers (`handling: 'grip'`); distances in units, speeds in units a tick. */
export interface GripConfig {
  /** Velocity is stored ×16: the grip and the drag work in fractions of a unit a tick. */
  scale: number;
  /** Axle to axle, 0.2 tile. With full lock 21 degrees the tightest circle is wheelbase / tan(lock). */
  wheelbase: number;
  /** Full lock at rest, in heading steps: 240 = 21 degrees. */
  lock: number;
  /** Percent of the lock lost at top speed; 60 leaves 96 steps (8 degrees), which slides at top speed. */
  lockShrink: number;
  /** Wheel steps a tick towards the held side, or back to centre when none is held. */
  steerRate: number;
  /** Lateral velocity, in whole units, the tyres remove a tick on the road, and on grass. */
  gripRoad: number;
  gripGrass: number;
  /** Top speed on grass under `grip`. */
  grassTop: number;
  /** Percent of the lateral velocity left after the tyres that is taken off the forward speed. */
  scrub: number;
  /** Percent of the into-the-wall velocity that comes back out. */
  restitution: number;
  /** Percent of the into-the-wall velocity taken off the along-the-wall velocity. */
  wallFriction: number;
  /** Percent of the speed beyond the forward part that still turns the nose, for a car in a slide. */
  slideYaw: number;
  /** Percent of the way the nose turns to the direction of the slide along the wall, a tick of contact. */
  wallAlign: number;
  /** ...only when the car slides along the wall faster than this, units a tick. */
  alignSpeed: number;
  /** The bot reverses out of a wall only below this speed. */
  backSpeed: number;
}

export interface RaceConfig {
  bot: BotConfig;
  /** `classic`: the nose is the direction of travel. `grip`: a velocity of its own, a bicycle on tyres. */
  handling: Handling;
  grip: GripConfig;
  /** The race's own pace: the one place that says 30 Hz. The room's tick length follows it. */
  ticksPerSecond: number;
  /** Top speed on the road: 1.6 tiles/s. */
  topSpeed: number;
  arcade?: boolean;
  /** Top speed on grass, 0.6 tiles/s: cutting a corner costs more than it saves. */
  grassSpeed: number;
  /** Reverse limit, 0.4 tiles/s. */
  reverseSpeed: number;
  /** Speed gained a tick with the gas down: tapers at half speed. */
  accel: number;
  /** Speed lost a tick braking, while moving forward. */
  brake: number;
  /** Speed lost a tick with no key down. */
  drag: number;
  /** Extra speed lost a tick over the grass limit while on grass. */
  grassDrag: number;
  /**
   * Heading steps a tick at full effect, of 4096 to the turn. Understeer already takes 35% off
   * a car at 0.5 tiles/s, where the wheel is at full effect, so the most a car ever turns is
   * 52 × (1 − 0.35 × 68 / 218) = 46 steps a tick, a full turn in about 2.9 s.
   */
  turnRate: number;
  /** The speed at which the wheel is at full effect, 0.5 tiles/s; below it the car barely steers. */
  turnSpeed: number;
  /** Percent of the steering lost at top speed, so a fast car cannot take a hairpin. */
  understeer: number;
  /** Where the kerb ends and the grass begins, for a corridor of width 1; a track scales it by its width. */
  road: number;
  /** Radius of the car's capsule, swept along its axis: 0.065 tile. */
  radius: number;
  /** How far ahead of and behind the centre the capsule's axis reaches: 0.085 tile. */
  reach: number;
  /** Cosine, scaled by `ONE`, above which a nose is said to point at the other car. */
  aim: number;
  /** Cars the grid is laid out for: rows of two, `gridRow` apart, behind the start line. */
  maxCars: number;
  /** Laps to complete: the start line is crossed once to begin the first and once to end each. */
  laps: number;
  /** Percent of top speed a finished car cruises at, on autopilot, so that it is not a roadblock. */
  coolPace: number;
  /** Ticks the race goes on after the first car finishes: 30 s. */
  afterFirst: number;
  /** Ticks after which a race ends whatever happens: 5 minutes. */
  cap: number;
  /** Lateral offset of the two grid columns, 0.15 tile either side of the centreline. */
  gridLateral: number;
  /** Distance from the start line to the first row, a quarter tile. */
  gridFront: number;
  /** Distance between rows: 0.4 tile, a car length and a gap. */
  gridRow: number;
}

const TICKS_PER_SECOND = 30;

export const RACE: RaceConfig = {
  handling: 'classic',
  // The tyre model's numbers; they are inert while `handling` is 'classic'. Reasons: spec 10a.
  grip: {
    // Sixteenths of a unit: the grip and the drag act in fractions of a unit a tick.
    scale: 16,
    // Axle to axle: with this lock the tightest circle at walking pace is 0.40 tile.
    wheelbase: 640,
    // 260 steps (23 degrees) of lock at rest: with the wheelbase, the 0.40 tile circle above.
    lock: 260,
    // The lock shrinks 55% by top speed, so the car can slide there but not spin.
    lockShrink: 55,
    // 40 steps a tick: the wheel takes about six ticks to cross from lock to lock, not one.
    steerRate: 40,
    // 8 whole units a tick on the road (grip.ts scales it by `scale`): the tyres hold a bend until the lock at speed asks too much.
    gripRoad: 8,
    // 3 whole units on grass, a third of the road's: the verge is a place to slide, not to race.
    gripGrass: 3,
    // Grass top speed, the classic figure: the surface rule stays the same.
    grassTop: 82,
    // A slide eats 20% of what the tyres could not take off the forward speed: sliding is slower.
    scrub: 20,
    // 20% of the speed into a wall comes back out: a bounce that reads as a knock, not a rebound.
    restitution: 20,
    // 30% of the into-the-wall speed taken off the speed along it: scraping costs, glancing is cheap.
    wallFriction: 30,
    // 50% of the sideways speed still turns the nose: a kinematic bicycle cannot turn a sliding car.
    slideYaw: 50,
    // A nose pointing into a wall turns 50% of the way to the wall's direction a tick: it scrapes off.
    wallAlign: 50,
    // ...only above 10 units a tick along the wall, so a car stopped head-on is not spun.
    alignSpeed: 10,
    // The bot reverses out of a wall only below 40 units a tick, i.e. when nearly stopped.
    backSpeed: 40,
  },
  ticksPerSecond: TICKS_PER_SECOND,
  bot: {
    lane: 696,
    lookBase: 1843,
    lookSpeed: 3277,
    deadZone: 82,
    cornerSpeed: [130, 184, 218],
    slack: 1229,
    horizon: 2458,
    blockGap: 2048,
    blockWidth: 614,
    swerve: 819,
    swerveMax: 901,
    freeGap: 1434,
    freeWidth: 573,
    lead: 0,
    leadMax: 0,
    leadSpeed: 0,
    settle: 0,
    minSpeed: 0,
    wheelBand: 0,
    backOut: 0,
    backIn: 0,
  },
  topSpeed: 218,
  grassSpeed: 82,
  reverseSpeed: 55,
  accel: 3,
  brake: 7,
  drag: 1,
  grassDrag: 5,
  turnRate: 52,
  turnSpeed: 68,
  understeer: 35,
  road: 1712,
  radius: 266,
  reach: 348,
  aim: Math.round(0.3 * ONE),
  maxCars: 20,
  laps: 3,
  coolPace: 50,
  afterFirst: 30 * TICKS_PER_SECOND,
  cap: 5 * 60 * TICKS_PER_SECOND,
  gridLateral: 614,
  gridFront: 1024,
  gridRow: 1638,
};

/** What a bot is tuned by under `grip`; classic keeps `RACE.bot`. */
export const GRIP_BOT: BotConfig = {
  ...RACE.bot,
  // Aim half of the velocity's lag past the target: the nose leads, the slide catches up.
  lead: 50,
  // ...but never more than 300 steps, so one bad reading cannot swing the aim round.
  leadMax: 300,
  // Under 16 units a tick the velocity's direction is noise, so the nose's error is used.
  leadSpeed: 16,
  // The wheel is asked to close the nose's error in 8 ticks: quick, yet not the bang-bang that overshoots.
  settle: 8,
  // The wheel angle is worked out for at least this speed, so a crawl does not ask for absurd lock.
  minSpeed: 30,
  // A wheel within 20 steps of the wanted one is left alone: no flicker of the keys.
  wheelBand: 20,
  // Reversing goes on until the nose is within 45 degrees of the target (cosine 0.7)...
  backOut: 70,
  // ...and starts at a wall with it over 73 degrees off (cosine 0.3): a band, so it cannot flicker.
  backIn: 30,
};

/** The tyre model, raced by its own bots. */
export const GRIP_RACE: RaceConfig = { ...RACE, handling: 'grip', bot: GRIP_BOT };

// Arcade races use a taller final gear. Keep the baseline presets for handling benchmarks.
export const ARCADE: RaceConfig = {
  ...RACE,
  arcade: true,
  topSpeed: 246,
  understeer: 56,
  brake: 9,
  drag: 2,
};
export const ARCADE_GRIP: RaceConfig = {
  ...ARCADE,
  handling: 'grip',
  bot: GRIP_BOT,
  grip: { ...RACE.grip, gripRoad: 6, lockShrink: 62, scrub: 26 },
};

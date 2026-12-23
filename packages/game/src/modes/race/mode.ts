import type { Mode } from '..';
import { comparePublicIds } from '../clicker';
import { DEFAULT_ROOM_SETTINGS } from '../cycles/config';
import { BRAKE, type Car, GAS, LEFT, RIGHT } from './car';
import { ARCADE, ARCADE_GRIP, type RaceConfig } from './config';
import { BONUS, BOOST, FLYING, JUMPING, RESETTING, SLIP } from './flight';

export { HANDLINGS, type Handling } from './config';

import { gridSpot, over, raceOrder, raceResults, startRace, stepRace } from './race';
import { emptyRace, newCar, type RaceChanges, type RaceState } from './state';
import { buildTrack, type Track, walk } from './track';
import { TRACKS } from './tracks';

export interface RaceInput {
  type: 'keys';
  /** Gas, brake, left, right in the low four bits. The protocol refuses the rest; here they are masked off. */
  mask: number;
}

const KEYS = GAS | BRAKE | LEFT | RIGHT;

// Built once per track and then kept: a track is derived from constant data, and the step needs
// it every tick. Keyed by the id the state carries, so the rules follow the race they are given.
const built = new Map<string, Track>();
/** The numbers a race is run by: the car physics is part of the race's state, fixed at the start. */
function configOf(state: RaceState): RaceConfig {
  return state.handling === 'grip' ? ARCADE_GRIP : ARCADE;
}

function trackOf(state: RaceState): Track {
  let track = built.get(state.track);
  if (track === undefined) {
    const data = TRACKS[state.track];
    if (data === undefined) throw new Error(`no track called ${state.track}`);
    track = buildTrack(data);
    built.set(state.track, track);
  }
  return track;
}

/** The bits of `carFlags`, named so that a client reads them from the rules instead of copying them. */
export const FINISHED = 1;
export const ON_GRASS = 2;
export const AT_WALL = 4;
export const TOUCHING = 8;

/**
 * What a client needs to know about a car besides where it is: finished, on grass, touching a
 * wall, touching another car (see the constants above). Worked out here, where the track is, so
 * the wire format needs none.
 */
export function carFlags(state: RaceState, car: Car): number {
  const track = trackOf(state);
  const onGrass = Math.abs(walk(track, car.piece, car.x, car.y).lateral) > track.road;
  return (
    (car.boostTicks ? BOOST : 0) |
    (car.oilTicks ? SLIP : 0) |
    (car.resetTicks ? RESETTING : 0) |
    (car.flightTicks ? FLYING : 0) |
    (car.jumpTicks ? JUMPING : 0) |
    (car.finish !== null ? FINISHED : 0) |
    (onGrass ? ON_GRASS : 0) |
    (car.wall > 0 ? AT_WALL : 0) |
    (car.touch !== 0 ? TOUCHING : 0)
  );
}

/** The cars on the field in the order of the race: what a client lists as the standings. */
export function carsInOrder(state: RaceState): Car[] {
  return raceOrder(state, trackOf(state));
}

function withCars(state: RaceState, cars: Car[]): RaceState {
  return { ...state, cars, index: emptyRace(state.track, state.seed, cars).index };
}

export const raceMode: Mode<RaceState, RaceInput, RaceChanges> = {
  create: (seed) => emptyRace(DEFAULT_ROOM_SETTINGS.track, seed),
  addPlayer: (state, publicId, bot) => {
    if (state.index[publicId] !== undefined) return state;
    // A new car takes the next free slot.
    const slot = state.cars.reduce((top, car) => Math.max(top, car.slot + 1), 0);
    // In the countdown the cars stand still on the grid: the newcomer takes the lowest place no
    // car holds, and races. Not "the one after the top slot": the grid was shuffled, and when a
    // car has left, that place may already be somebody's.
    if (state.onGrid && state.tick === 0) {
      const road = trackOf(state);
      const held = new Set(state.cars.map((car) => `${car.x},${car.y}`));
      let place = 0;
      let spot = gridSpot(road, configOf(state), place);
      while (held.has(`${spot.x},${spot.y}`)) spot = gridSpot(road, configOf(state), ++place);
      const car = {
        ...newCar(slot, publicId, bot),
        ...spot,
        boostTicks: Math.min(
          BONUS.launchCap,
          Math.floor(place / road.gridColumns) * BONUS.launchTicksPerRow,
        ),
      };
      return withCars(state, [...state.cars, car]);
    }
    // Otherwise off the field until the next round: a car put on the grid's origin mid-race
    // would walk back over the line, be shoved by a wall and keep the race from ever being over.
    // The round that follows brings everybody in (`startRace`).
    return withCars(state, [...state.cars, { ...newCar(slot, publicId, bot), out: true }]);
  },
  // Slots are left alone: the results are drawn per slot and are on the screen between races, so
  // a player leaving must not repaint the others. `startRound` numbers them afresh.
  removePlayers: (state, publicIds) => {
    if (publicIds.length === 0) return state;
    const leaving = new Set(publicIds);
    const cars = state.cars.filter((car) => !leaving.has(car.publicId));
    return withCars(state, cars);
  },
  // Slots are given here, in the room's order of the public ids, and not when a player joins: the
  // grid shuffle, the bots' pace and every tie-break follow the slot, and none of them may depend on
  // who happened to connect first.
  // The track and the handling are the room's settings, read here and nowhere else: a lobby may change it any time
  // before the round, and the cars are put on the grid of the track the round is raced on.
  startRound: (state, goAt, _config, settings) => {
    const cars = [...state.cars]
      .sort((a, b) => comparePublicIds(a.publicId, b.publicId))
      .map((car, slot) => ({ ...car, slot }));
    const chosen = { ...state, padSeed: goAt, track: settings.track, handling: settings.handling };
    return startRace(withCars(chosen, cars), trackOf(chosen), configOf(chosen));
  },
  applyInput: (state, publicId, input) => {
    if (input.type !== 'keys') return state;
    const i = state.index[publicId];
    const car = i === undefined ? undefined : state.cars[i];
    if (i === undefined || car === undefined || car.bot || car.finish !== null) return state;
    const keys = input.mask & KEYS;
    if (keys === car.keys) return state;
    const cars = [...state.cars];
    cars[i] = { ...car, keys };
    return { ...state, cars };
  },
  step: (state) => stepRace(state, trackOf(state), configOf(state)),
  // A person is back: the car the autopilot has been driving is theirs again. Called only for
  // people, so a bot's car is never taken by this.
  rejoin: (state, publicId) => {
    const i = state.index[publicId];
    const car = i === undefined ? undefined : state.cars[i];
    if (i === undefined || car === undefined || !car.bot) return state;
    const cars = [...state.cars];
    // No keys: the autopilot has been setting them each tick and the client sends a mask only
    // when it changes, so a key left over would be held until the player pressed and released it.
    // A finished car keeps cruising; the full pace would make it a faster roadblock.
    cars[i] = {
      ...car,
      bot: false,
      abandoned: false,
      keys: 0,
      pace: car.finish === null ? 100 : configOf(state).coolPace,
    };
    return { ...state, cars };
  },
  // The car stays and is driven on by the autopilot, like a finished car: a parked car would be
  // a wall for the others. Its keys are released so that it does not hold the last ones forever.
  abandon: (state, publicId) => {
    const i = state.index[publicId];
    const car = i === undefined ? undefined : state.cars[i];
    if (i === undefined || car === undefined || car.bot) return state;
    const cars = [...state.cars];
    cars[i] = { ...car, bot: true, abandoned: true, keys: 0, pace: configOf(state).coolPace };
    return { ...state, cars };
  },
  // Rockets in flight die with the round: this path skips the last stepRace, which clears them.
  finish: (state, names) => ({
    ...state,
    shots: [],
    results: raceResults(state, trackOf(state), configOf(state), names),
  }),
  // Back to a lobby: the same players, none of the round.
  clear: (state) =>
    withCars(
      { ...state, tick: 0, onGrid: false, firstFinish: null, results: null },
      state.cars.map((car) => ({
        ...newCar(car.slot, car.publicId, car.bot),
        abandoned: car.abandoned,
      })),
    ),
  over: (state) => over(state, configOf(state)),
  bots: true,
};

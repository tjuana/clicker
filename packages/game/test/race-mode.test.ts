import { describe, expect, it } from 'vitest';
import { DEFAULT_ROOM_SETTINGS } from '../src/modes/cycles/config';
import { random } from '../src/modes/cycles/random';
import { carsInOrder, onField, raceMode } from '../src/modes/race';
import { RACE } from '../src/modes/race/config';
import { gridSpot, over, raceResults, standings } from '../src/modes/race/race';
import type { RaceState } from '../src/modes/race/state';
import { buildTrack, type TrackData } from '../src/modes/race/track';
import { TRACKS } from '../src/modes/race/tracks';
import { config as gameConfig } from './support';

const config = gameConfig();
// These tests were written against the Ring's geometry; the room's default track is another one.
const settings = { ...DEFAULT_ROOM_SETTINGS, track: 'ring' } as const;

function build(ids: string[], humans: Set<string>): RaceState {
  let state = raceMode.create(42);
  for (const id of ids) state = raceMode.addPlayer(state, id, !humans.has(id), 0, config, settings);
  return raceMode.startRound(state, 0, config, settings);
}

const ids = Array.from({ length: 20 }, (_, i) => String(100 + i));
const humans = new Set(['103', '111']);

/** Every tick's state as text, with the humans fed masks from a seeded generator. */
function play(order: string[], ticks: number): { frames: string[]; last: RaceState } {
  let state = build(order, humans);
  let seed = 9;
  const frames: string[] = [];
  const sorted = [...humans].sort();
  for (let t = 0; t < ticks; t += 1) {
    for (const id of sorted) {
      const drawn = random(seed);
      seed = drawn.seed;
      state = raceMode.applyInput(
        state,
        id,
        { type: 'keys', mask: Math.floor(drawn.value * 16) },
        t,
        config,
        settings,
      );
    }
    state = (raceMode.step as NonNullable<typeof raceMode.step>)(state, settings).state;
    frames.push(JSON.stringify(state));
  }
  return { frames, last: state };
}

describe('the race mode', () => {
  it('runs twenty cars bit-identically twice', () => {
    const a = play(ids, 300);
    const b = play(ids, 300);
    expect(a.frames).toEqual(b.frames);
  });

  it('ranks the same whatever order the players were added in', () => {
    const shuffled = [...ids].reverse();
    shuffled.push(shuffled.splice(3, 1)[0] as string);
    const track = buildTrack(TRACKS.ring as TrackData);
    const rank = (s: RaceState) =>
      standings(s, track).map((slot) => s.cars.find((c) => c.slot === slot)?.publicId);
    const a = play(shuffled, 300).last;
    const b = play(ids, 300).last;
    expect(rank(a)).toEqual(rank(b));
    expect(JSON.stringify(a.cars.map((c) => [c.publicId, c.x, c.y]).sort())).toBe(
      JSON.stringify(b.cars.map((c) => [c.publicId, c.x, c.y]).sort()),
    );
  });

  it('never mutates the state it steps', () => {
    const state = build(ids, humans);
    const before = structuredClone(state);
    (raceMode.step as NonNullable<typeof raceMode.step>)(state, settings);
    expect(state).toEqual(before);
  });

  it('keeps only the four key bits', () => {
    const state = build(['a'], new Set(['a']));
    const next = raceMode.applyInput(state, 'a', { type: 'keys', mask: 0xff }, 0, config, settings);
    expect(next.cars[0]?.keys).toBe(15);
  });

  it('ignores foreign input, bots and finished cars', () => {
    const state = build(['a', 'b'], new Set(['a']));
    expect(raceMode.applyInput(state, 'a', { type: 'click' } as never, 0, config, settings)).toBe(
      state,
    );
    const keys = { type: 'keys', mask: 1 } as const;
    expect(raceMode.applyInput(state, 'b', keys, 0, config, settings)).toBe(state);
    const done = {
      ...state,
      cars: state.cars.map((c) => ({ ...c, finish: 5 })),
    };
    expect(raceMode.applyInput(done, 'a', keys, 0, config, settings)).toBe(done);
  });

  it('keeps the car of a player who left, and drives it on', () => {
    let state = build(['a', 'b'], new Set(['a', 'b']));
    state = raceMode.applyInput(state, 'a', { type: 'keys', mask: 1 }, 0, config, settings);
    state = raceMode.abandon(state, 'a');
    // At once, before any tick: the held key is let go and the autopilot has the wheel.
    expect(state.cars[0]).toMatchObject({
      bot: true,
      abandoned: true,
      keys: 0,
      pace: RACE.coolPace,
    });
    const step = raceMode.step as NonNullable<typeof raceMode.step>;
    for (let i = 0; i < 60; i += 1) state = step(state, settings).state;
    expect(state.cars).toHaveLength(2);
    expect(state.cars[0]?.speed).toBeGreaterThan(0);
  });

  it('finishes with results and clears back to a lobby', () => {
    const state = raceMode.finish(build(ids, humans), {});
    expect(state.results).toHaveLength(20);
    const cleared = raceMode.clear(state, settings);
    expect(cleared.results).toBeNull();
    expect(cleared.tick).toBe(0);
    expect(cleared.cars).toHaveLength(20);
    expect(RACE.laps).toBe(3);
  });

  it('drops rockets in flight when the race ends without a last tick, by deadline or desertion', () => {
    const flying = {
      ...build(ids, humans),
      shots: [{ kind: 'rocket', from: 0, to: 1, x: 0, y: 0, tx: 5, ty: 5, at: 10, due: 20 }],
    } as RaceState;
    expect(raceMode.finish(flying, {}).shots).toEqual([]);
  });

  it('writes the players’ names into the results, so a player who leaves keeps theirs', () => {
    const finished = raceMode.finish(build(['1', '2'], new Set(['1', '2'])), {
      '1': 'Ann',
      '2': 'Bob',
    });
    const gone = raceMode.removePlayers(finished, ['1']);

    const names = Object.fromEntries((gone.results ?? []).map((row) => [row.publicId, row.name]));
    expect(names).toEqual({ '1': 'Ann', '2': 'Bob' });
  });

  it('says which cars are on the field, and puts them in the order of the race', () => {
    const step = raceMode.step as NonNullable<typeof raceMode.step>;
    const racing = step(build(['1', '2', '3'], new Set()), settings).state;
    const joined = raceMode.addPlayer(racing, '9', false, 0, config, settings);
    // Slot 2 has finished first, slot 0 second; the rest are where the grid left them.
    const cars = joined.cars.map((car) =>
      car.slot === 2 ? { ...car, finish: 100 } : car.slot === 0 ? { ...car, finish: 200 } : car,
    );

    const order = carsInOrder({ ...joined, cars });

    expect(order.map((car) => car.slot)).toEqual([2, 0, 1]);
    expect(cars.filter(onField)).toHaveLength(3);
  });

  describe('a player who joins in the countdown', () => {
    const track = buildTrack(TRACKS.ring as TrackData);

    it('never takes a place another car holds, however the grid was shuffled', () => {
      const six = ['1', '2', '3', '4', '5', '6'];
      const clashes: number[] = [];
      for (let seed = 1; seed <= 200; seed += 1) {
        let state = raceMode.create(42);
        for (const id of six) state = raceMode.addPlayer(state, id, false, 0, config, settings);
        state = raceMode.startRound(state, seed, config, settings);
        // The car in the top slot leaves, and somebody else joins.
        state = raceMode.removePlayers?.(state, ['6']) as RaceState;
        state = raceMode.addPlayer(state, '7', false, 0, config, settings);
        const spots = new Set(state.cars.map((car) => `${car.x},${car.y}`));
        if (spots.size !== state.cars.length) clashes.push(seed);
      }
      expect(clashes).toEqual([]);
    });

    it('takes the next place on the grid and races', () => {
      const grid = build(['1', '2'], new Set());
      const joined = raceMode.addPlayer(grid, '3', false, 0, config, settings);

      const late = joined.cars[joined.index['3'] as number];
      expect(late?.out).toBe(false);
      expect(standings(joined, track)).toContain(late?.slot);
      // The original shuffled grid stays put. Late players occupy the next empty place.
      const expected = gridSpot(track, RACE, grid.cars.length);
      expect(joined.cars.slice(0, grid.cars.length)).toEqual(grid.cars);
      expect(late).toMatchObject({ x: expected?.x, y: expected?.y, heading: expected?.heading });
      let state = raceMode.applyInput(joined, '3', { type: 'keys', mask: 1 }, 0, config, settings);
      const step = raceMode.step as NonNullable<typeof raceMode.step>;
      for (let i = 0; i < 30; i += 1) state = step(state, settings).state;
      expect(state.cars[state.index['3'] as number]?.speed).toBeGreaterThan(0);
    });

    it('waits off the field when it comes to a lobby, where nobody stands on the grid yet', () => {
      let lobby = raceMode.create(1);
      lobby = raceMode.addPlayer(lobby, '1', false, 0, config, settings);
      expect(lobby.cars[0]?.out).toBe(true);
    });

    it('waits off the field once the lights are out', () => {
      const step = raceMode.step as NonNullable<typeof raceMode.step>;
      const state = step(build(['1', '2'], new Set(['1'])), settings).state;
      const joined = raceMode.addPlayer(state, '3', false, 0, config, settings);
      expect(joined.cars[joined.index['3'] as number]?.out).toBe(true);
    });
  });

  describe('a player who joins in the middle of a race', () => {
    const step = raceMode.step as NonNullable<typeof raceMode.step>;
    function running(): RaceState {
      let state = build(['1', '2'], new Set(['1']));
      for (let i = 0; i < 40; i += 1) state = step(state, settings).state;
      return raceMode.addPlayer(state, '0', false, 0, config, settings);
    }
    const track = buildTrack(TRACKS.ring as TrackData);

    it('sits where it was put, off the field, and does not move', () => {
      let state = running();
      state = raceMode.applyInput(state, '0', { type: 'keys', mask: 1 }, 0, config, settings);
      const before = JSON.stringify(state.cars[state.index['0'] as number]);
      for (let i = 0; i < 30; i += 1) state = step(state, settings).state;
      expect(JSON.stringify(state.cars[state.index['0'] as number])).toBe(before);
      expect(standings(state, track)).not.toContain(state.cars[state.index['0'] as number]?.slot);
      expect(raceResults(state, track, RACE).map((r) => r.publicId)).not.toContain('0');
    });

    it('does not keep the race from ending when everyone else has finished', () => {
      const state = running();
      const done = {
        ...state,
        cars: state.cars.map((c) => (c.publicId === '0' ? c : { ...c, finish: 100 })),
      };
      expect(over(done, RACE)).toBe(true);
    });

    it('races from the grid in the next round', () => {
      const next = raceMode.startRound(running(), 0, config, settings);
      const late = next.cars[next.index['0'] as number];
      expect(standings(next, track)).toContain(late?.slot);
      let state = raceMode.applyInput(next, '0', { type: 'keys', mask: 1 }, 0, config, settings);
      for (let i = 0; i < 30; i += 1) state = step(state, settings).state;
      expect(state.cars[state.index['0'] as number]?.speed).toBeGreaterThan(0);
    });
  });

  describe('a player who comes back to a car', () => {
    const step = raceMode.step as NonNullable<typeof raceMode.step>;

    it('finds no key held: the autopilot never asked the client for any', () => {
      let state = build(['1', '2'], new Set(['1', '2']));
      state = raceMode.abandon(state, '1');
      for (let i = 0; i < 30; i += 1) state = step(state, settings).state;
      state = raceMode.rejoin(state, '1', settings);
      expect(state.cars[state.index['1'] as number]).toMatchObject({ bot: false, keys: 0 });
    });

    it('is handed the full pace, but a finished car keeps cruising', () => {
      let state = build(['1', '2'], new Set(['1', '2']));
      state = {
        ...state,
        cars: state.cars.map((c) => (c.publicId === '1' ? { ...c, finish: 50, bot: true } : c)),
      };
      state = raceMode.rejoin(state, '1', settings);
      expect(state.cars[state.index['1'] as number]?.pace).toBe(RACE.coolPace);
      const racing = raceMode.rejoin(
        raceMode.abandon(build(['1'], new Set(['1'])), '1'),
        '1',
        settings,
      );
      expect(racing.cars[0]?.pace).toBe(100);
    });
  });

  describe('a human who was abandoned before the start', () => {
    function lobby(ids: string[], gone: string[]): RaceState {
      let state = raceMode.create(42);
      for (const id of ids) state = raceMode.addPlayer(state, id, id !== '1', 0, config, settings);
      for (const id of gone) state = raceMode.abandon(state, id);
      return raceMode.startRound(state, 0, config, settings);
    }
    const pace = (s: RaceState, id: string) => s.cars[s.index[id] as number]?.pace;

    it('cruises instead of racing, and is driven on by the autopilot', () => {
      const state = lobby(['1', '2', '3'], ['1']);
      expect(pace(state, '1')).toBe(RACE.coolPace);
      const step = raceMode.step as NonNullable<typeof raceMode.step>;
      const later = step(step(state, settings).state, settings).state;
      expect(later.cars[later.index['1'] as number]?.speed).toBeGreaterThan(0);
    });

    it('does not change what the bots draw', () => {
      const withHim = lobby(['1', '2', '3'], ['1']);
      const without = lobby(['2', '3'], []);
      expect(pace(withHim, '2')).toBe(pace(without, '2'));
      expect(pace(withHim, '3')).toBe(pace(without, '3'));
    });

    it('races again at full pace once he is back', () => {
      const back = raceMode.rejoin(lobby(['1', '2'], ['1']), '1', settings);
      expect(raceMode.startRound(back, 0, config, settings).cars[0]?.pace).toBe(100);
    });
  });

  it('lines the grid up in the order the room seats its players, not in string order', () => {
    const state = build(['1', '10', '2', '9'], new Set());
    const slotOf = (id: string) => state.cars[state.index[id] as number]?.slot;
    expect(['1', '2', '9', '10'].map(slotOf)).toEqual([0, 1, 2, 3]);
  });

  it('keeps every slot where it was when a player is removed, and numbers a newcomer after them', () => {
    let state = build(['1', '2', '3'], new Set());
    state = raceMode.removePlayers(state, ['2']);
    const slots = () => Object.fromEntries(state.cars.map((c) => [c.publicId, c.slot]));
    expect(slots()).toEqual({ '1': 0, '3': 2 });
    state = raceMode.addPlayer(state, '4', true, 0, config, settings);
    expect(slots()).toEqual({ '1': 0, '3': 2, '4': 3 });
  });
});

describe('the keys of the input', () => {
  it('are four distinct bits, exported for the wire', async () => {
    const game = await import('../src');
    const bits = [game.GAS, game.BRAKE, game.LEFT, game.RIGHT];
    expect(new Set(bits).size).toBe(4);
    expect(bits.reduce((a, b) => a | b, 0)).toBe(15);
  });
});

import { PROTOCOL_VERSION, type RaceDeltaMessage, type RaceFullMessage } from '@clicker/protocol';
import { beforeEach, describe, expect, it } from 'vitest';
import { isIncoming, shownTick } from '../src/client/race/incoming';
import { clearRace, feedRace, useRace } from '../src/client/race/store';

type Event = RaceDeltaMessage['events'][number];
type Shot = RaceFullMessage['shots'][number];

const ME = 2;
const rocket = (from: number, to: number, at = 10, due = 22): Shot => ({
  kind: 'rocket',
  from,
  to,
  x: 0,
  y: 0,
  at,
  due,
});
const shotEvent = (s: Shot): Event => ({ type: 'shot', ...s });
const arrival = (to: number, at: number): Event => ({
  type: 'arrival',
  kind: 'rocket',
  to,
  at,
  hit: true,
  x: 0,
  y: 0,
});

const full = (tick: number, shots: Shot[]): RaceFullMessage => ({
  v: PROTOCOL_VERSION,
  type: 'full',
  mode: 'race',
  tick,
  tickMs: 33,
  track: 'ring',
  laps: 3,
  cars: [0, 1, 2].map((slot) => ({
    slot,
    id: String(slot),
    bot: false,
    x: 0,
    y: 0,
    heading: 0,
    speed: 0,
    lap: 0,
    finish: null,
    best: null,
    lapStart: 0,
    flags: 0,
  })),
  shots,
});

const delta = (tick: number, events: Event[]): RaceDeltaMessage => ({
  v: PROTOCOL_VERSION,
  type: 'delta',
  mode: 'race',
  t: tick,
  cars: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0],
  events,
});

const incoming = (tick?: number): boolean => {
  const state = useRace.getState();
  return isIncoming(state.shots, ME, tick ?? state.model?.tick ?? 0);
};

describe('a rocket coming at the own car', () => {
  beforeEach(() => clearRace());

  it('shows from the shot to its arrival and not after', () => {
    feedRace(full(9, []), 0);
    expect(incoming()).toBe(false);
    feedRace(delta(10, [shotEvent(rocket(0, ME))]), 10);
    expect(incoming()).toBe(true);
    feedRace(delta(14, []), 20);
    expect(incoming()).toBe(true);
    feedRace(delta(22, [arrival(ME, 10)]), 30);
    expect(incoming(23)).toBe(false);
  });

  it('does not show for a rocket at another car, nor for the own car firing', () => {
    feedRace(full(9, []), 0);
    feedRace(delta(10, [shotEvent(rocket(ME, 1))]), 10);
    expect(incoming()).toBe(false);
    feedRace(delta(11, [shotEvent(rocket(0, 1, 11, 23))]), 20);
    expect(incoming()).toBe(false);
  });

  it('shows for a rocket a full listed, and goes with its arrival', () => {
    feedRace(full(15, [rocket(0, ME)]), 0);
    expect(incoming()).toBe(true);
    feedRace(delta(16, [arrival(ME, 10)]), 10);
    expect(incoming(16)).toBe(true);
    expect(incoming(23)).toBe(false);
  });

  it('goes when the due tick has passed even if the arrival never came', () => {
    feedRace(full(15, [rocket(0, ME, 10, 22)]), 0);
    expect(incoming(22)).toBe(true);
    expect(incoming(23)).toBe(false);
  });

  it('keeps a second rocket when the first lands', () => {
    feedRace(full(9, []), 0);
    feedRace(delta(10, [shotEvent(rocket(0, ME, 10, 22)), shotEvent(rocket(1, ME, 11, 23))]), 10);
    feedRace(delta(22, [arrival(ME, 10)]), 20);
    expect(incoming(23)).toBe(true);
  });

  describe('against the picture, which lags the newest delta by 4 ticks', () => {
    const shown = (own = ME): boolean => {
      const { shots, model, timeline } = useRace.getState();
      const lagging = timeline === null ? null : { renderTick: () => (model?.tick ?? 0) - 4 + 0.6 };
      return isIncoming(shots, own, shownTick(lagging, model?.tick ?? 0, 0));
    };

    it('waits for the picture to reach the shot and stays until it passes the due tick', () => {
      feedRace(full(9, []), 0);
      feedRace(delta(10, [shotEvent(rocket(0, ME, 10, 22))]), 10);
      expect(shown()).toBe(false); // render tick 6
      feedRace(delta(14, []), 20);
      expect(shown()).toBe(true); // render tick 10
      feedRace(delta(22, [arrival(ME, 10)]), 30);
      expect(shown()).toBe(true); // render tick 18: the delta landed, the picture has not
      feedRace(delta(26, []), 40);
      expect(shown()).toBe(true); // render tick 22 = due
      feedRace(delta(27, []), 50);
      expect(shown()).toBe(false); // render tick 23
    });

    it('is not shown for a rocket at another car', () => {
      feedRace(full(9, []), 0);
      feedRace(delta(10, [shotEvent(rocket(0, 1, 10, 22))]), 10);
      feedRace(delta(14, []), 20);
      expect(shown()).toBe(false);
    });
  });
});

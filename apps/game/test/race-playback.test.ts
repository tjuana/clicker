import { PROTOCOL_VERSION, type RaceDeltaMessage, type RaceFullMessage } from '@clicker/protocol';
import { beforeEach, describe, expect, it } from 'vitest';
import { createPlayback, playback } from '../src/client/race/playback';
import { clearRace, feedRace } from '../src/client/race/store';

type Event = RaceDeltaMessage['events'][number];
const bump = (slot: number): Event => ({ type: 'bump', slot });

describe('the playback queue', () => {
  it('returns nothing before the picture reaches the tick', () => {
    const q = createPlayback();
    q.push([bump(1)], 10);
    expect(q.due(9.9)).toEqual([]);
  });

  it('returns what is at or before the tick once, in arrival order', () => {
    const q = createPlayback();
    q.push([bump(1), bump(2)], 10);
    q.push([bump(3)], 11);
    q.push([bump(4)], 13);
    expect(q.due(11.5)).toEqual([bump(1), bump(2), bump(3)]);
    expect(q.due(11.5)).toEqual([]);
    expect(q.due(13)).toEqual([bump(4)]);
  });

  it('forgets everything when cleared', () => {
    const q = createPlayback();
    q.push([bump(1)], 1);
    q.clear();
    expect(q.due(100)).toEqual([]);
  });
});

const fullMsg = (track: 'ring' | 'temple', tick: number): RaceFullMessage => ({
  v: PROTOCOL_VERSION,
  type: 'full',
  mode: 'race',
  tick,
  tickMs: 50,
  track,
  laps: 3,
  cars: [
    {
      slot: 0,
      id: '1',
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
    },
  ],
  shots: [],
});

const deltaMsg = (tick: number, events: Event[]): RaceDeltaMessage => ({
  v: PROTOCOL_VERSION,
  type: 'delta',
  mode: 'race',
  t: tick,
  cars: [0, 10, 0, 0, 0, 0, 0],
  events,
});

describe('the shared queue and the race store', () => {
  beforeEach(() => {
    clearRace();
    playback.clear();
  });

  it('holds a delta’s events at the delta’s tick', () => {
    feedRace(fullMsg('ring', 5), 1000);
    feedRace(deltaMsg(6, [bump(0)]), 1050);
    expect(playback.due(5)).toEqual([]);
    expect(playback.due(6)).toEqual([bump(0)]);
  });

  it('is emptied when a full of another race arrives', () => {
    feedRace(fullMsg('ring', 5), 1000);
    feedRace(deltaMsg(6, [bump(0)]), 1050);
    feedRace(fullMsg('temple', 0), 2000);
    expect(playback.due(100)).toEqual([]);
  });

  it('is kept by a full of the same race', () => {
    feedRace(fullMsg('ring', 5), 1000);
    feedRace(deltaMsg(6, [bump(0)]), 1050);
    feedRace(fullMsg('ring', 6), 1060);
    expect(playback.due(100)).toEqual([bump(0)]);
  });

  it('is emptied when the race is cleared', () => {
    feedRace(fullMsg('ring', 5), 1000);
    feedRace(deltaMsg(6, [bump(0)]), 1050);
    clearRace();
    expect(playback.due(100)).toEqual([]);
  });
});

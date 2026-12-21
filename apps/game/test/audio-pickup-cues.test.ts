import { BOOST, FINISHED, FLYING, JUMPING, RESETTING, SLIP } from '@clicker/game';
import { describe, expect, it } from 'vitest';
import {
  BELL,
  BONK,
  cueWatch,
  eventCues,
  gatherCues,
  POP,
  pickupCues,
  resolveCues,
  SKID,
  THUD,
  WHISTLE,
  ZIP,
} from '../src/client/audio/pickup-cues';

describe('the pickup cues', () => {
  it('ring once when a boost is taken, not on every frame it lasts', () => {
    expect(pickupCues(0, BOOST)).toBe(BELL);
    expect(pickupCues(BOOST, BOOST)).toBe(0);
    expect(pickupCues(BOOST, 0)).toBe(0);
    expect(pickupCues(0, BOOST)).toBe(BELL);
  });

  it('ring for a flight, even one taken while boosting', () => {
    expect(pickupCues(0, FLYING)).toBe(BELL);
    expect(pickupCues(BOOST, BOOST | FLYING)).toBe(BELL);
  });

  it('bonk when a rocket stops the car', () => {
    expect(pickupCues(0, RESETTING)).toBe(BONK);
    expect(pickupCues(RESETTING, RESETTING)).toBe(0);
  });

  it('stay quiet for oil and for the finish', () => {
    expect(pickupCues(0, SLIP | FINISHED)).toBe(0);
  });
});

describe('the cue watch over a race', () => {
  it('does not ring at the green light for a launch boost held through the countdown', () => {
    const watch = cueWatch();
    expect(watch(0, false)).toBe(0);
    expect(watch(BOOST, false)).toBe(0);
    expect(watch(BOOST, true)).toBe(0);
  });

  it('still rings for a pickup taken once the race runs', () => {
    const watch = cueWatch();
    expect(watch(BOOST, false)).toBe(0);
    expect(watch(0, true)).toBe(0);
    expect(watch(BOOST, true)).toBe(BELL);
    expect(watch(BOOST | RESETTING, true)).toBe(BONK);
  });

  it('forgets nothing over a frame with no own car, as during a reconnect', () => {
    const watch = cueWatch();
    expect(watch(BOOST, true)).toBe(BELL);
    expect(watch(undefined, true)).toBe(0);
    expect(watch(BOOST, true)).toBe(0);
  });
});

describe('the cues of the pickups of plan 31', () => {
  const OWN = 3;
  const burst = (slot: number, victims: number[]) =>
    ({ type: 'burst', kind: 'cracker', slot, x: 0, y: 0, victims }) as const;
  const shot = (from: number, to: number) =>
    ({ type: 'shot', kind: 'rocket', from, to, x: 0, y: 0, at: 10, due: 22 }) as const;

  it('thuds when the jump ends, not while it lasts or when it begins', () => {
    expect(pickupCues(JUMPING, 0)).toBe(THUD);
    expect(pickupCues(JUMPING, JUMPING)).toBe(0);
    expect(pickupCues(0, JUMPING)).toBe(0);
  });

  it('pops for the cracker the own car set off and skids for one that caught it', () => {
    expect(eventCues([burst(OWN, [1, 2])], OWN)).toBe(POP);
    expect(eventCues([burst(1, [2, OWN])], OWN)).toBe(SKID);
    expect(eventCues([burst(1, [2])], OWN)).toBe(0);
  });

  it('zips for the rocket the own car fired and whistles for one coming at it', () => {
    expect(eventCues([shot(OWN, 1)], OWN)).toBe(ZIP);
    expect(eventCues([shot(1, OWN)], OWN)).toBe(WHISTLE);
    expect(eventCues([shot(1, 2)], OWN)).toBe(0);
  });

  it('lets the whistle drown the pickup sounds of its tick', () => {
    expect(resolveCues(WHISTLE | BELL | POP | ZIP)).toBe(WHISTLE);
  });

  it('plays one impact sound per tick: bonk over skid over thud', () => {
    expect(resolveCues(BONK | SKID | THUD)).toBe(BONK);
    expect(resolveCues(SKID | THUD)).toBe(SKID);
    expect(resolveCues(THUD | BELL)).toBe(THUD | BELL);
  });

  it('hears the event cues through the watch once the race runs, and not before', () => {
    const watch = cueWatch();
    expect(watch(0, false, POP)).toBe(0);
    expect(watch(0, true, POP)).toBe(POP);
    expect(watch(JUMPING, true)).toBe(0);
    expect(watch(0, true)).toBe(THUD);
    expect(watch(JUMPING, true, 0)).toBe(0);
    expect(watch(0, true, SKID)).toBe(SKID);
  });
});

describe('cues gathered while the tab is hidden', () => {
  const OWN = 3;
  const pop: Parameters<typeof eventCues>[0] = [
    { type: 'burst', kind: 'cracker', slot: OWN, x: 0, y: 0, victims: [1] },
  ];

  it('are not kept, so nothing from long ago plays on return', () => {
    let heard = gatherCues(0, true, pop, OWN);
    expect(heard).toBe(0);
    heard = gatherCues(heard, true, pop, OWN);
    expect(heard).toBe(0);
  });

  it('are kept while the tab is shown', () => {
    expect(gatherCues(SKID, false, pop, OWN)).toBe(SKID | POP);
  });
});

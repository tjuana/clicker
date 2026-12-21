import { BOOST, FINISHED, FLYING, RESETTING, SLIP } from '@clicker/game';
import { describe, expect, it } from 'vitest';
import { BELL, BONK, cueWatch, pickupCues } from '../src/client/audio/pickup-cues';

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

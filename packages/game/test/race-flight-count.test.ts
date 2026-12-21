import { describe, expect, it } from 'vitest';
import { carFlags } from '../src/modes/race';
import { FLYING } from '../src/modes/race/flight';
import { deal, HANDLINGS, me, onPad, step } from './race-pads';

describe('flight lasts as many moves as before', () => {
  it.each(HANDLINGS)('ninety moves with the bit on from the grant (%s)', (_, config) => {
    const gift = deal('flight', 12);
    let state = onPad(gift, config, { speed: 100 });
    let on = 0;
    for (let i = 0; i < 100; i++) {
      state = step(state, config).state;
      if (carFlags(state, me(state)) & FLYING) on++;
    }
    expect(on).toBe(3 * config.ticksPerSecond);
  });
});

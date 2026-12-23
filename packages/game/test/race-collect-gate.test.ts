import { describe, expect, it } from 'vitest';
import { ARCADE } from '../src/modes/race/config';
import { deal, me, onPad, step } from './race-pads';

describe('collecting after losing control', () => {
  const boost = deal('boost');
  for (const [name, extra] of [
    ['a spin', { oilTicks: 1 }],
    ['a reset', { resetTicks: 1 }],
    ['a flight', { flightTicks: 1 }],
  ] as const) {
    it(`gives nothing on the move that ends ${name}, nor after it while still on the pad`, () => {
      let now = onPad(boost, ARCADE, { speed: 60, ...extra });
      now = step(now, ARCADE).state;
      expect(me(now).boostTicks ?? 0).toBe(0);
      expect(me(now).onPad).toBe(true);
      now = step(now, ARCADE).state;
      expect(me(now).boostTicks ?? 0).toBe(0);
    });
  }
});

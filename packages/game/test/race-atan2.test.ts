import { describe, expect, it } from 'vitest';
import { atan2, atan2Fine, cos, FINE, ONE, sin, TILE, TURN } from '../src/modes/race/fixed';

describe('atan2', () => {
  it('is within one step of the heading, for every heading and three radii', () => {
    let worst = 0;
    for (const R of [TILE / 4, TILE, 8 * TILE]) {
      for (let h = 0; h < TURN; h += 1) {
        const got = atan2(Math.round((cos(h) * R) / ONE), Math.round((sin(h) * R) / ONE));
        const diff = Math.abs(((got - h + TURN / 2 + TURN) % TURN) - TURN / 2);
        worst = Math.max(worst, diff);
        expect(diff).toBeLessThanOrEqual(1);
      }
    }
    console.log('atan2 worst error in steps', worst);
  });
});

describe('atan2Fine', () => {
  // The vector is rounded to whole units first, which alone moves its angle by up to 0.08 step
  // (5 fine units) at one tile: the truth is the angle of the vector as given, not of h.
  it('is within two fine units (1/64 step) of the true angle, for every heading and two radii', () => {
    const whole = TURN * FINE;
    const worst: string[] = [];
    for (const R of [TILE, 8 * TILE]) {
      for (let h = 0; h < TURN; h += 1) {
        const x = Math.round((cos(h) * R) / ONE);
        const y = Math.round((sin(h) * R) / ONE);
        const truth = (Math.atan2(y, x) * whole) / (2 * Math.PI);
        const diff = Math.abs(
          ((((atan2Fine(x, y) - truth + whole / 2) % whole) + whole) % whole) - whole / 2,
        );
        if (diff > 2) worst.push(`h ${h} R ${R}: off by ${diff.toFixed(2)}`);
      }
    }
    expect(worst).toEqual([]);
  });
});

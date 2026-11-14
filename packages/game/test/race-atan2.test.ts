import { describe, expect, it } from 'vitest';
import { atan2, cos, ONE, sin, TILE, TURN } from '../src/modes/race/fixed';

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

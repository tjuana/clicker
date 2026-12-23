import { BONUS } from '@clicker/game';
import { CAR, JUMP } from './race-look';

/** The share of the peak at progress `p` through a jump: a parabola, 0 at both ends. */
export function jumpArc(p: number): number {
  return p > 0 && p < 1 ? 4 * p * (1 - p) : 0;
}

/**
 * The nose's pitch at progress `p`, nose up positive: up in the first half, down in the second,
 * level at take-off, at the top and on landing. A sine, so the turn over is smooth; the two
 * halves have their own amplitudes.
 */
export function jumpPitch(p: number): number {
  if (p <= 0 || p >= 1) return 0;
  const s = Math.sin(2 * Math.PI * p);
  return s * (s > 0 ? JUMP.pitchUp : JUMP.pitchDown);
}

/**
 * Where each slot is in its jump. The arc is phased from the first render tick the jumping bit is
 * seen on a car, as the reset's roll is phased from its bit: the server sends no jump event
 * because a jump always lasts `BONUS.jumpTicks`. The clock is the picture's tick, not the wall's,
 * so the arc lines up with the 30 Hz positions it rides on.
 */
export function createJumpPhases() {
  const start = new Float64Array(CAR.capacity).fill(Number.NaN);
  return {
    /** -1 when the car is not jumping, else 0…1 through the jump (held at 1 if the bit lingers). */
    progress(slot: number, jumping: boolean, tick: number): number {
      if (!jumping) {
        start[slot] = Number.NaN;
        return -1;
      }
      // The timeline's tick is -Infinity until the first delta: there is no picture yet, so the jump
      // has not begun, and storing that as its start would make every later progress NaN or flat.
      if (!Number.isFinite(tick)) return 0;
      // A clock that went back is another race's: its jump has begun now.
      if (Number.isNaN(start[slot] as number) || tick < (start[slot] as number)) start[slot] = tick;
      return Math.min(1, (tick - (start[slot] as number)) / BONUS.jumpTicks);
    },
  };
}

import { describe, expect, it } from 'vitest';
import { engineVoice } from '../src/client/audio/engine-voice';

const SHIFTS = [0.28, 0.52, 0.76];
const EPS = 1e-6;

describe('engine voice', () => {
  it('idles at the recording own pitch when at rest', () => {
    expect(engineVoice(0, false).rate).toBe(1);
    expect(engineVoice(0, true).rate).toBe(1);
  });

  it('pulls away from idle without a pitch jump', () => {
    expect(engineVoice(0.001, true).rate).toBeLessThan(1.01);
  });

  it('rises with speed inside a gear', () => {
    const bands = [0, ...SHIFTS, 1];
    for (let g = 0; g < 4; g += 1) {
      const lo = (bands[g] as number) + 0.01;
      const hi = (bands[g + 1] as number) - 0.01;
      expect(engineVoice(hi, false).rate).toBeGreaterThan(engineVoice(lo, false).rate);
    }
  });

  it('drops the revs at each shift', () => {
    for (const shift of SHIFTS) {
      const before = engineVoice(shift - EPS, false).rate;
      const after = engineVoice(shift + EPS, false).rate;
      expect(after).toBeLessThan(before);
    }
  });

  it('never goes above the recording ceiling of 2.8', () => {
    for (let i = 0; i <= 1000; i += 1) {
      expect(engineVoice(i / 1000, true).rate).toBeLessThanOrEqual(2.8);
    }
  });

  it('clamps speed outside 0..1', () => {
    expect(engineVoice(-1, false)).toEqual(engineVoice(0, false));
    expect(engineVoice(2, false)).toEqual(engineVoice(1, false));
  });

  it('idles on a speed that is not a number', () => {
    // setTargetAtTime throws on NaN, and the frame loop would throw every frame.
    expect(engineVoice(Number.NaN, false)).toEqual(engineVoice(0, false));
  });

  it('is louder and brighter on the gas than off it', () => {
    for (const speed of [0, 0.3, 0.6, 1]) {
      const on = engineVoice(speed, true);
      const off = engineVoice(speed, false);
      expect(on.gain).toBeGreaterThan(off.gain);
      expect(on.cutoff).toBeGreaterThan(off.cutoff);
    }
  });
});

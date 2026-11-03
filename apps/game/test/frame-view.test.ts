import { describe, expect, it } from 'vitest';
import type { Memory } from '../src/client/audio/mute';
import { createFrameView } from '../src/client/frame-store';

/** Storage that behaves like the browser's: strings in, strings out. */
function memory(): Memory {
  const entries = new Map<string, string>();
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value);
    },
  };
}

/** A private window or blocked storage: every touch throws. */
const blocked: Memory = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
};

const sample = {
  gpu: { median: 1.2, p95: 1.33 },
  cpu: { median: 0.3, p95: 1.2 },
  calls: 15,
  triangles: 64_222,
  frame: { median: 16.7, p95: 17 },
  slow: 2,
  width: 1080,
  height: 2400,
};

describe('the frame cost line', () => {
  it('is hidden to begin with: it is for whoever builds the game, not for players', () => {
    expect(createFrameView(memory()).getState().shown).toBe(false);
  });

  it('is shown and hidden again by its switch', () => {
    const view = createFrameView(memory());
    view.getState().toggle();
    expect(view.getState().shown).toBe(true);
    view.getState().toggle();
    expect(view.getState().shown).toBe(false);
  });

  it('is still shown the next time the page opens', () => {
    const storage = memory();
    createFrameView(storage).getState().toggle();
    expect(createFrameView(storage).getState().shown).toBe(true);
  });

  it('still works when the browser will not keep anything', () => {
    const view = createFrameView(blocked);
    expect(view.getState().shown).toBe(false);
    view.getState().toggle();
    expect(view.getState().shown).toBe(true);
  });

  it('carries what the scene last measured, and nothing once it stops', () => {
    const view = createFrameView(null);
    expect(view.getState().readout).toBeNull();
    view.getState().publish(sample);
    expect(view.getState().readout).toEqual(sample);
    view.getState().publish(null);
    expect(view.getState().readout).toBeNull();
  });

  describe('chosen from the page address', () => {
    const stored = (value: string): Memory => {
      const storage = memory();
      storage.setItem('clicker.frameMeter', value);
      return storage;
    };

    it('is shown by meter=1, and remembered', () => {
      const storage = memory();
      expect(createFrameView(storage, '?meter=1').getState().shown).toBe(true);
      expect(storage.getItem('clicker.frameMeter')).toBe('1');
      expect(createFrameView(storage).getState().shown).toBe(true);
    });

    it('is hidden by meter=0 even when it was shown before, and remembered', () => {
      const storage = stored('1');
      expect(createFrameView(storage, '?meter=0').getState().shown).toBe(false);
      expect(storage.getItem('clicker.frameMeter')).toBe('0');
      expect(createFrameView(storage).getState().shown).toBe(false);
    });

    it('leaves the stored choice alone when the address says nothing about it', () => {
      expect(createFrameView(stored('1'), '').getState().shown).toBe(true);
      expect(createFrameView(stored('0'), '').getState().shown).toBe(false);
      expect(createFrameView(stored('1'), '?room=x').getState().shown).toBe(true);
    });

    it('is shown by meter=1 among other parameters', () => {
      expect(createFrameView(memory(), '?room=x&meter=1').getState().shown).toBe(true);
    });

    it('ignores a parameter that only resembles meter, and any value but 1 and 0', () => {
      expect(createFrameView(stored('1'), '?meterx=0').getState().shown).toBe(true);
      expect(createFrameView(memory(), '?meterx=1').getState().shown).toBe(false);
      expect(createFrameView(stored('1'), '?meter=yes').getState().shown).toBe(true);
      expect(createFrameView(memory(), '?meter=yes').getState().shown).toBe(false);
      expect(createFrameView(memory(), '?meter=').getState().shown).toBe(false);
    });

    it('ignores parameters whose names merely contain meter, and values that merely start with 1', () => {
      expect(createFrameView(memory(), '?xmeter=1').getState().shown).toBe(false);
      expect(createFrameView(memory(), '?parameter=1').getState().shown).toBe(false);
      expect(createFrameView(memory(), '?meter=10').getState().shown).toBe(false);
      const storage = memory();
      createFrameView(storage, '?xmeter=1');
      expect(storage.getItem('clicker.frameMeter')).toBeNull();
      expect(createFrameView(stored('1'), '?xmeter=0').getState().shown).toBe(true);
    });

    it('is shown by meter=1 for this visit even when storage is blocked', () => {
      expect(createFrameView(blocked, '?meter=1').getState().shown).toBe(true);
    });
  });
});

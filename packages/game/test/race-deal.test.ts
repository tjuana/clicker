import { describe, expect, it } from 'vitest';
import { BONUS, type PadKind, padLayout, pickup } from '../src/modes/race/flight';

// The straight lists of the two tracks, as `pickup` knows them.
const STRAIGHTS: Record<string, number[]> = {
  temple: [0, 3, 5, 8, 10, 12, 14, 18],
  ring: [1, 3, 6, 8, 9, 11],
};
const SEEDS = [7, 12345, 987654321];

// The card of every scheduled spawn in chronological order, hidden-again spawns included.
function spawns(id: string, seed: number, periods: number): PadKind[] {
  const straights = STRAIGHTS[id] as number[];
  const n = straights.length;
  const found: { tick: number; i: number; kind: PadKind }[] = [];
  for (let tick = 0; tick < periods * BONUS.period; tick++) {
    straights.forEach((piece, i) => {
      if ((tick + Math.floor((i * BONUS.period) / n)) % BONUS.period !== 0) return;
      const pad = pickup(id, piece, seed, tick);
      if (pad) found.push({ tick, i, kind: pad.kind });
    });
  }
  return found.sort((a, b) => a.tick - b.tick).map((spawn) => spawn.kind);
}

describe('the deal', () => {
  for (const id of Object.keys(STRAIGHTS)) {
    for (const seed of SEEDS) {
      it(`${id}, seed ${seed}: every 18 consecutive spawns hold the same cards`, () => {
        const kinds = spawns(id, seed, 12);
        expect(kinds.length).toBeGreaterThan(36);
        for (let start = 0; start + 18 <= kinds.length; start++) {
          const counts: Record<string, number> = {};
          for (const kind of kinds.slice(start, start + 18)) counts[kind] = (counts[kind] ?? 0) + 1;
          expect(counts, `window at ${start}`).toEqual({
            boost: 7,
            ramp: 3,
            flight: 3,
            oil: 2,
            cracker: 2,
            rocket: 1,
          });
        }
      });
    }
  }

  it('hides a pad for the last 36 ticks of its period and not before', () => {
    // Straight 0 has no stagger, so its local phase is the tick.
    expect(pickup('ring', 1, 7, 233)).not.toBeNull();
    expect(pickup('ring', 1, 7, 234)).toBeNull();
    expect(pickup('ring', 1, 7, 269)).toBeNull();
    expect(pickup('ring', 1, 7, 270)).not.toBeNull();
  });

  it('lays out exactly the pads that pickup gives, in the lane pickup gives', () => {
    for (const id of Object.keys(STRAIGHTS)) {
      for (const tick of [0, 100, 300, 1000]) {
        const layout = padLayout(id, 7, tick);
        for (const piece of STRAIGHTS[id] as number[]) {
          const pad = pickup(id, piece, 7, tick);
          if (pad) expect(layout[pad.kind][piece]).toBe(pad.lateral);
          for (const kind of Object.keys(layout) as PadKind[]) {
            if (!pad || kind !== pad.kind) expect(layout[kind][piece]).toBeUndefined();
          }
        }
      }
    }
  });

  it('keeps the lanes the earlier deal drew', () => {
    // Captured from the implementation before the deck replaced the reward table.
    const lanes: [string, number, number, (number | null)[]][] = LANES;
    for (const [id, seed, tick, expected] of lanes) {
      const got = (STRAIGHTS[id] as number[]).map(
        (p) => pickup(id, p, seed, tick)?.lateral ?? null,
      );
      expect(got).toEqual(expected);
    }
  });
});

const LANES: [string, number, number, (number | null)[]][] = [
  ['temple', 7, 0, [-1550, 1550, 1550, 1550, 0, -1550, 0, null]],
  ['temple', 7, 100, [-1550, 1550, 1550, 1550, null, null, -1550, 1550]],
  ['temple', 7, 300, [0, 0, 1550, 0, 0, 1550, -1550, null]],
  ['temple', 7, 1000, [0, 0, null, -1550, 1550, 1550, 0, 1550]],
  ['temple', 12345, 0, [-1550, 1550, -1550, 1550, 1550, -1550, -1550, null]],
  ['temple', 12345, 300, [0, -1550, 1550, -1550, 0, 0, 0, null]],
  ['ring', 7, 0, [-720, 720, 0, 720, 0, 720]],
  ['ring', 7, 100, [-720, 720, 0, null, 720, 0]],
  ['ring', 7, 1000, [-720, null, 0, -720, 0, -720]],
  ['ring', 12345, 0, [720, 720, 720, 720, 0, 0]],
  ['ring', 12345, 300, [-720, -720, -720, -720, 720, null]],
];

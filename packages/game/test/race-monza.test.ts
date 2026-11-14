import { describe, expect, it } from 'vitest';
import { arcSpeed } from '../src/modes/race/bot';
import type { Car } from '../src/modes/race/car';
import { RACE } from '../src/modes/race/config';
import { TILE } from '../src/modes/race/fixed';
import { over, startRace, stepRace } from '../src/modes/race/race';
import { emptyRace, newCar } from '../src/modes/race/state';
import { buildTrack, point, project, type TrackData } from '../src/modes/race/track';
import { TRACKS } from '../src/modes/race/tracks';

describe('monza geometry', () => {
  for (const id of ['monza15', 'monza20']) {
    const data = TRACKS[id] as TrackData;
    const track = buildTrack(data);
    it(`${id}: closes within 0.01 tile, arcs keep 0.2 tile clear of the inner wall`, () => {
      expect(Math.abs(track.closeMiss)).toBeLessThan(TILE / 100);
      for (const p of data.pieces) {
        if (p.kind === 'arc') expect(p.radius).toBeGreaterThan(data.width / 2 + 0.2);
      }
    });
    it(`${id}: point and project are inverse, on every piece`, () => {
      const worst: string[] = [];
      track.pieces.forEach((piece, index) => {
        for (let k = 0; k <= 16; k += 1) {
          const along = Math.round((piece.length * k) / 16);
          for (const f of [-0.6, -0.3, 0, 0.3, 0.6]) {
            const lateral = Math.round(f * track.wall);
            const p = point(track, index, along, lateral);
            const q = project(track, index, p.x, p.y);
            if (Math.abs(q.along - along) > 3 || Math.abs(q.lateral - lateral) > 3) {
              worst.push(`piece ${index} ${along}/${lateral}: ${q.along}/${q.lateral}`);
            }
          }
        }
      });
      expect(worst).toEqual([]);
    });
  }
  it('arc speeds go through the old points', () => {
    expect([0.5, 1.5, 2.5, 6].map((r) => arcSpeed(r * TILE, RACE))).toEqual([130, 184, 218, 218]);
  });
});

function median(a: number[]): number {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)] ?? 0;
}

interface Race {
  /** Per car, the tick of each lap line it crossed forward. */
  crossings: number[][];
  lapTimes: number[];
  /** The longest run of ticks a car went without gaining ground on its best progress so far. */
  longestStall: number;
  finishers: number;
}

const FPS = 30;
/** A car that gains less than this much ground in a second is not making progress. */
const PROGRESS = TILE / 10;

function race(id: string): Race {
  const track = buildTrack(TRACKS[id] as TrackData);
  const cars = Array.from({ length: 20 }, (_, s) => newCar(s, `b${s}`, true));
  let state = startRace(emptyRace(id, 1, cars), track, RACE);
  const crossings: number[][] = cars.map(() => []);
  const lapTimes: number[] = [];
  // Ground gained, measured once a second against the best place a second ago.
  const window: number[][] = cars.map(() => []);
  let longestStall = 0;
  const stall = cars.map(() => 0);
  while (!over(state, RACE)) {
    const step = stepRace(state, track, RACE);
    state = step.state;
    for (const l of step.changes.laps) {
      crossings[l.slot]?.push(state.tick);
      if (l.time !== null) lapTimes.push(l.time);
    }
    state.cars.forEach((c: Car, i) => {
      if (c.finish !== null) return;
      const ground =
        (c.lap - 1) * track.length +
        (track.pieces[c.piece]?.start ?? 0) +
        project(track, c.piece, c.x, c.y).along;
      const past = window[i] as number[];
      past.push(ground);
      if (past.length > FPS) {
        const before = past.shift() ?? ground;
        stall[i] = ground - before < PROGRESS ? (stall[i] ?? 0) + 1 : 0;
        longestStall = Math.max(longestStall, stall[i] ?? 0);
      }
    });
  }
  return {
    crossings,
    lapTimes,
    longestStall,
    finishers: state.cars.filter((c) => c.finish !== null).length,
  };
}

describe('twenty bots race three laps', () => {
  for (const id of ['monza15', 'monza20']) {
    const first = race(id);
    it(`${id}: every car finishes, with a median lap of 28 to 38 seconds`, () => {
      expect(first.finishers).toBe(20);
      const seconds = median(first.lapTimes) / FPS;
      expect(seconds).toBeGreaterThanOrEqual(28);
      expect(seconds).toBeLessThanOrEqual(38);
    });
    it(`${id}: no car goes a second without gaining ground`, () => {
      // The window needs a second of history, so the standing start is not counted.
      expect(first.longestStall).toBeLessThanOrEqual(0);
    });
    it(`${id}: the same race twice gives the same laps for every car`, () => {
      expect(race(id).crossings).toEqual(first.crossings);
    });
  }
});

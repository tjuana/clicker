import { describe, expect, it } from 'vitest';
import { arcSpeed } from '../src/modes/race/bot';
import type { Car } from '../src/modes/race/car';
import { RACE } from '../src/modes/race/config';
import { TILE } from '../src/modes/race/fixed';
import { over, startRace, stepRace } from '../src/modes/race/race';
import { emptyRace, newCar } from '../src/modes/race/state';
import { buildTrack, point, project, type TrackData } from '../src/modes/race/track';
import { TRACKS } from '../src/modes/race/tracks';

const ids = ['ring', 'monza15', 'monza20'];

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

describe('simulation (informative)', () => {
  for (const id of ids) {
    it(`20 bots on ${id}`, () => {
      const track = buildTrack(TRACKS[id] as TrackData);
      const cars = Array.from({ length: 20 }, (_, s) => newCar(s, `b${s}`, true));
      let state = startRace(emptyRace(id, 1, cars), track, RACE);
      const lapTimes: number[] = [];
      const best = state.cars.map(() => Number.POSITIVE_INFINITY);
      const prog = state.cars.map((c) => {
        void c;
        return Number.NEGATIVE_INFINITY;
      });
      const since = state.cars.map(() => 0);
      let stuck = 0;
      let wallTicks = 0;
      let wallCarTicks = 0;
      const t0 = performance.now();
      let ticks = 0;
      while (!over(state, RACE)) {
        const r = stepRace(state, track, RACE);
        state = r.state;
        ticks += 1;
        for (const l of r.changes.laps) if (l.time !== null) lapTimes.push(l.time);
        let any = false;
        state.cars.forEach((c: Car, i) => {
          if (c.wall > 0) {
            any = true;
            wallCarTicks += 1;
          }
          if (c.finish !== null) return;
          const p =
            (c.lap - 1) * track.length +
            (track.pieces[c.piece]?.start ?? 0) +
            project(track, c.piece, c.x, c.y).along;
          if (p > (prog[i] ?? 0) + 40) {
            prog[i] = p;
            since[i] = 0;
          } else {
            since[i] = (since[i] ?? 0) + 1;
            stuck = Math.max(stuck, since[i] ?? 0);
          }
        });
        if (any) wallTicks += 1;
      }
      const ms = (performance.now() - t0) / ticks;
      const laps = state.cars.map((c) => (c.finish !== null ? 3 : Math.max(0, c.lap - 1)));
      const finishers = state.cars.filter((c) => c.finish !== null).length;
      void best;
      const s = (t: number) => (t / 30).toFixed(1);
      process.stdout.write(
        `SIM ${id}: length ${(track.length / TILE).toFixed(2)} tiles, ticks ${ticks} (${s(ticks)} s), ` +
          `laps/car min ${Math.min(...laps)} max ${Math.max(...laps)} mean ${(laps.reduce((a, b) => a + b, 0) / 20).toFixed(2)}, ` +
          `finishers ${finishers}/20, lap time median ${s(median(lapTimes))} min ${s(Math.min(...lapTimes))} max ${s(Math.max(...lapTimes))} s, ` +
          `longest no-progress ${stuck} ticks (${s(stuck)} s), ticks with a car at a wall ${wallTicks}, car-ticks at wall ${wallCarTicks}, ` +
          `${ms.toFixed(3)} ms/tick\n`,
      );
      expect(ticks).toBeGreaterThan(0);
    });
  }
});

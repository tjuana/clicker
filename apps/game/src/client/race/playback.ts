import type { RaceDeltaMessage } from '@clicker/protocol';

type RaceEvent = RaceDeltaMessage['events'][number];

/**
 * Events held until the picture reaches their tick. The cars are drawn about four ticks behind the
 * newest delta, so an effect started on arrival would run ahead of the car it belongs to; the scene
 * asks for what is `due` at the render tick instead.
 */
export function createPlayback() {
  // Arrival order is tick order (deltas come in sequence), so the front is always the oldest and a
  // scan can stop at the first event that is not yet due.
  let queue: { tick: number; event: RaceEvent }[] = [];
  return {
    push(events: readonly RaceEvent[], tick: number): void {
      for (const event of events) queue.push({ tick, event });
    },
    /** Removes and returns the events at or before `renderTick`, in arrival order. */
    due(renderTick: number): RaceEvent[] {
      const upTo = Math.floor(renderTick);
      let n = 0;
      while (n < queue.length && (queue[n] as { tick: number }).tick <= upTo) n += 1;
      if (n === 0) return EMPTY;
      const out = queue.slice(0, n).map((q) => q.event);
      queue = queue.slice(n);
      return out;
    },
    clear(): void {
      queue = [];
    },
  };
}

/** Shared by every call that finds nothing due: most frames. Never mutated. */
const EMPTY: RaceEvent[] = [];

/** The race's one queue, fed by `feedRace` and emptied when its race ends or another begins. */
export const playback = createPlayback();

import type { RaceDeltaMessage } from '@clicker/protocol';

type RaceEvent = RaceDeltaMessage['events'][number];

/**
 * How many ticks late an event may still start. Only the scene's frame loop drains the queue, so a
 * hidden tab (frames stop, deltas keep coming) or a race still loading would owe a whole backlog,
 * and the first frame back would play every burst and impact at once at stale places. An effect
 * lasts well under a second (about nine ticks), so anything older than this is gone, not late.
 */
const STALE = 9;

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
    /**
     * Removes and returns the events at or before `renderTick`, in arrival order. Events more than
     * `STALE` ticks old are removed but not returned, and so is a rocket's launch once its own
     * `due` has passed: the arrival event, or the full's list of rockets, covers it.
     */
    due(renderTick: number): RaceEvent[] {
      const upTo = Math.floor(renderTick);
      let n = 0;
      while (n < queue.length && (queue[n] as { tick: number }).tick <= upTo) n += 1;
      if (n === 0) return EMPTY;
      const out: RaceEvent[] = [];
      for (let i = 0; i < n; i++) {
        const { tick, event } = queue[i] as { tick: number; event: RaceEvent };
        if (tick < upTo - STALE || (event.type === 'shot' && event.due < upTo)) continue;
        out.push(event);
      }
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

import type { RaceDeltaMessage } from '@clicker/protocol';
import type { Shot } from './model';

/**
 * The rockets still in flight after `events`: each `shot` joins, each `arrival` removes the one it
 * names. A rocket is identified by its target and the tick it was fired on, as the wire does.
 * Returns the same array when nothing changed, so a store keeps its identity.
 */
export function trackShots(shots: Shot[], events: RaceDeltaMessage['events']): Shot[] {
  let next = shots;
  for (const event of events) {
    if (event.type === 'shot') {
      next = [...next, event];
    } else if (event.type === 'arrival') {
      const left = next.filter((s) => s.to !== event.to || s.at !== event.at);
      if (left.length !== next.length) next = left;
    }
  }
  return next;
}

/**
 * Whether a rocket is on its way to `slot` at `tick`. One whose due tick has passed is over even
 * if its arrival was lost, so the HUD never keeps a warning for a rocket that cannot come.
 */
export function isIncoming(shots: Shot[], slot: number, tick: number): boolean {
  return shots.some((s) => s.to === slot && tick <= s.due);
}

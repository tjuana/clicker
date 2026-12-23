import type { RaceDeltaMessage } from '@clicker/protocol';
import type { Shot } from './model';

/**
 * The rockets that may still be on screen after `events`: each `shot` joins. An `arrival` removes
 * nothing, because the delta that carries it lands about a render delay before the picture shows
 * the rocket arrive; a rocket goes only once the render tick has passed its due tick.
 * Returns the same array when nothing changed, so a store keeps its identity.
 */
export function trackShots(
  shots: Shot[],
  events: RaceDeltaMessage['events'],
  renderTick: number,
): Shot[] {
  let next = shots;
  for (const event of events) if (event.type === 'shot') next = [...next, event];
  const live = next.filter((s) => renderTick <= s.due);
  return live.length === next.length ? next : live;
}

/**
 * Whether a rocket is on its way to `slot` at `tick`, from the tick it was fired on. One whose due tick has passed is over even
 * if its arrival was lost, so the HUD never keeps a warning for a rocket that cannot come.
 */
export function isIncoming(shots: Shot[], slot: number, tick: number): boolean {
  return shots.some((s) => s.to === slot && s.at <= tick && tick <= s.due);
}

/** The tick the picture shows at `now`, whole; a rocket warning follows it, not the newest delta. */
export function shownTick(
  timeline: { renderTick: (now: number) => number } | null,
  fallback: number,
  now: number,
): number {
  return timeline === null ? fallback : Math.floor(timeline.renderTick(now));
}

import { BOOST, FLYING, JUMPING, RESETTING } from '@clicker/game';
import type { RaceDeltaMessage } from '@clicker/protocol';

export const BELL = 1;
export const BONK = 2;
export const THUD = 4;
export const POP = 8;
export const SKID = 16;
export const ZIP = 32;
export const WHISTLE = 64;

/**
 * What the own car's flags say has just happened to it: a boost or a flight taken (a bell), a
 * rocket that stopped it (a bonk), a jump that ended (a thud). Only an edge counts, so a cue sounds
 * once and not on every frame the state lasts. A mask, not a list: this runs every frame and makes
 * nothing.
 */
export function pickupCues(previous: number, flags: number): number {
  const risen = flags & ~previous;
  const fallen = previous & ~flags;
  return (
    (risen & (BOOST | FLYING) ? BELL : 0) |
    (risen & RESETTING ? BONK : 0) |
    (fallen & JUMPING ? THUD : 0)
  );
}

/**
 * What a tick's events say to the own car: a pop for the cracker it set off, a skid for one that
 * caught it, a zip for the rocket it fired, a whistle for one coming at it. Other cars' events are
 * silent: eighteen cars sounding would be noise.
 */
export function eventCues(events: RaceDeltaMessage['events'], own: number): number {
  let cues = 0;
  for (const event of events) {
    if (event.type === 'burst') {
      if (event.slot === own) cues |= POP;
      else if (event.victims.includes(own)) cues |= SKID;
    } else if (event.type === 'shot') {
      if (event.to === own) cues |= WHISTLE;
      else if (event.from === own) cues |= ZIP;
    }
  }
  return cues;
}

/**
 * Chooses what is heard of the cues gathered for one moment. The incoming whistle is a warning and
 * covers the pickup sounds; of the impacts (bonk, skid, thud) only the strongest sounds, since three
 * knocks at once are one mud.
 */
export function resolveCues(cues: number): number {
  let heard = cues;
  if (heard & WHISTLE) heard &= ~(BELL | POP | ZIP);
  const impact = heard & BONK ? BONK : heard & SKID ? SKID : heard & THUD ? THUD : 0;
  return (heard & ~(BONK | SKID | THUD)) | impact;
}

/**
 * The own car's cues over a race. It remembers the flags it last saw, through the countdown too:
 * the back rows start with a launch boost already on, and forgetting it before the green light
 * rang a bell for nearly every player at every start. A frame with no own car (a reconnect, a model
 * not yet arrived) changes nothing, so the car's state is not heard again when it comes back.
 * `fromEvents` is what `eventCues` gathered since the last frame; it is heard only while the race runs.
 */
export function cueWatch(): (
  flags: number | undefined,
  running: boolean,
  fromEvents?: number,
) => number {
  let seen = 0;
  return (flags, running, fromEvents = 0) => {
    if (flags === undefined) return 0;
    const cues = running ? resolveCues(pickupCues(seen, flags) | fromEvents) : 0;
    seen = flags;
    return cues;
  };
}

/**
 * `heard` with this tick's event cues added, unless the tab is hidden. A hidden tab runs no frames
 * to play and clear them while deltas keep arriving, so what it gathered would sound on return,
 * long after the thing happened.
 */
export function gatherCues(
  heard: number,
  hidden: boolean,
  events: RaceDeltaMessage['events'],
  own: number,
): number {
  return hidden ? 0 : heard | eventCues(events, own);
}

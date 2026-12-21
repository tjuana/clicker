import { BOOST, FLYING, RESETTING } from '@clicker/game';

export const BELL = 1;
export const BONK = 2;

/**
 * What the own car's flags say has just happened to it: a boost or a flight taken (a bell), or a
 * rocket that stopped it (a bonk). Only a flag going on counts, so a cue sounds once and not on every
 * frame the state lasts. A mask, not a list: this runs every frame and makes nothing.
 */
export function pickupCues(previous: number, flags: number): number {
  const risen = flags & ~previous;
  return (risen & (BOOST | FLYING) ? BELL : 0) | (risen & RESETTING ? BONK : 0);
}

/**
 * The own car's cues over a race. It remembers the flags it last saw, through the countdown too:
 * the back rows start with a launch boost already on, and forgetting it before the green light
 * rang a bell for nearly every player at every start. A frame with no own car (a reconnect, a model
 * not yet arrived) changes nothing, so the car's state is not heard again when it comes back.
 */
export function cueWatch(): (flags: number | undefined, running: boolean) => number {
  let seen = 0;
  return (flags, running) => {
    if (flags === undefined) return 0;
    const cues = running ? pickupCues(seen, flags) : 0;
    seen = flags;
    return cues;
  };
}

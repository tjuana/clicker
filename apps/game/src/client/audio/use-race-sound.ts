import { ARCADE, BOOST, FINISHED, FLYING } from '@clicker/game';
import { useEffect, useRef } from 'react';
import { renderDelay } from '../clock-estimate';
import { onRaceEvents, useRace } from '../race/store';
import { useClient } from '../store';
import { useMuted } from './mute';
import { BELL, BONK, cueWatch, gatherCues, POP, SKID, THUD, WHISTLE, ZIP } from './pickup-cues';
import { synth } from './synth';

/** The slot of a public id in a race's info, or -1. */
function slotOf(id: string | null): number {
  const info = useRace.getState().model?.info;
  if (info === undefined || id === null) return -1;
  for (const [slot, car] of info) if (car.id === id) return slot;
  return -1;
}

/**
 * The race's sound: an engine that follows the player's own car, and a blip, a chord and a thud for
 * what the server says happened to it. The engine is driven from a frame loop of its own, reading
 * the newest tick of the race model: React renders are for the HUD, not for sixty updates a second.
 */
export function useRaceSound(gas: () => boolean): void {
  // What the events said to the own car since the last frame; the frame loop resolves it together
  // with the flag edges, so that one frame makes at most one impact sound.
  const heard = useRef(0);
  // The loop below is made once; this keeps it reading the caller's latest getter.
  const gasRef = useRef(gas);
  gasRef.current = gas;

  const muted = useMuted((state) => state.muted);
  useEffect(() => synth.setMuted(muted), [muted]);

  // Browsers keep a page silent until it has been used; the first key or touch wakes it.
  useEffect(() => {
    const wake = (): void => synth.unlock();
    if (navigator.userActivation?.hasBeenActive) wake();
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    return () => {
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    };
  }, []);

  useEffect(() => {
    let frame = 0;
    let pitch = 0;
    const watch = cueWatch();
    let previous = performance.now();
    const loop = (): void => {
      frame = requestAnimationFrame(loop);
      const running = useClient.getState().snapshot?.phase === 'running';
      const slot = slotOf(useClient.getState().you);
      // The newest tick, not the interpolated one the scene draws: the pitch runs about a tick
      // ahead of the picture, which no ear can tell, and a frame does not sample the timeline twice.
      const car = running && slot >= 0 ? useRace.getState().model?.cars.get(slot) : undefined;
      // The own car's flags, known through the countdown as well, so a launch boost held at the
      // green light is not heard as a pickup; the cue itself sounds only while the race runs. Like
      // the server's other answers it is put back by the render delay, so it lands with the picture.
      const model = useRace.getState().model;
      const own = slot >= 0 ? model?.cars.get(slot) : undefined;
      const cues = watch(own?.flags, running, heard.current);
      heard.current = 0;
      if (cues !== 0) {
        const delay = model === null || model === undefined ? 0 : renderDelay(model.tickMs) / 1000;
        if (cues & BELL) synth.bell(delay);
        if (cues & BONK) synth.bonk(delay);
        if (cues & THUD) synth.landing(delay);
        if (cues & POP) synth.pop(delay);
        if (cues & SKID) synth.skid(delay);
        if (cues & ZIP) synth.zip(delay);
        if (cues & WHISTLE) synth.whistle(delay);
      }
      const ratio =
        car === undefined || (car.flags & FINISHED) !== 0
          ? -1
          : Math.min(1, Math.abs(car.speed) / ARCADE.topSpeed);
      const now = performance.now();
      const dt = Math.min(100, now - previous);
      previous = now;
      if (ratio < 0) {
        pitch = 0;
        synth.engineOff();
        return;
      }
      // Smooth uneven network ticks before selecting a gear, including on high-refresh displays.
      pitch += (ratio - pitch) * (1 - Math.exp(-dt / 70));
      synth.engine(
        pitch,
        gasRef.current(),
        Boolean((car?.flags ?? 0) & FLYING),
        Boolean((car?.flags ?? 0) & BOOST),
      );
    };
    // A hidden tab runs no frames, and a held note would drone on: let go until frames come back.
    const onHidden = (): void => {
      if (document.visibilityState === 'hidden') synth.engineOff();
      // What was heard before the tab hid, or while it was away, is old news on either edge.
      heard.current = 0;
    };
    frame = requestAnimationFrame(loop);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', onHidden);
      synth.engineOff();
    };
  }, []);

  useEffect(
    () =>
      onRaceEvents((events) => {
        const { model } = useRace.getState();
        if (model === null) return;
        const own = slotOf(useClient.getState().you);
        const delay = renderDelay(model.tickMs) / 1000;
        heard.current = gatherCues(heard.current, document.hidden, events, own);
        for (const event of events) {
          if (!('slot' in event) || event.slot !== own) continue;
          // The crossing that ends the race reports lap `laps + 1`; the chord answers that one.
          if (event.type === 'lap' && event.lap <= model.laps) synth.lap(delay);
          if (event.type === 'finished') synth.finish(delay);
          if (event.type === 'bump') synth.thud(delay);
        }
      }),
    [],
  );
}

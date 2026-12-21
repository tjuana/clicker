import { GAS } from '@clicker/game';
import { lazy, Suspense, useCallback, useEffect, useRef } from 'react';
import { useRaceSound } from '../audio/use-race-sound';
import { secondsLeft, useServerClock } from '../clock';
import { Joystick } from '../race/joystick';
import '../race/hud.css';
import { FinishedBanner, RaceBar, RaceDetails, Speed, TopFive } from '../race/hud';
import { createRaceKeys, SOURCE_BITS } from '../race/keys';
import { shownTrack } from '../race/shown-track';
import { useRace } from '../race/store';
import { SceneBoundary } from '../scene-boundary';
import { useClient } from '../store';
import { strings } from '../strings';

import { CountdownOverlay } from '../ui';

/** three.js is about a megabyte: the entry screens must not carry it. */
const Ring = lazy(() => import('../scene/ring'));

/** Reads the clock itself: ten times a second is for the digits, not for the whole arena. */
function Countdown({ goAt }: { goAt: number }) {
  const now = useServerClock();
  return <CountdownOverlay seconds={secondsLeft(goAt, now)} veil={0.45} />;
}

export function RaceArena({ onKeys }: { onKeys: (mask: number) => void }) {
  // Booleans and numbers only: the arena must not follow the snapshot or the race, both of which
  // are new objects on every message.
  const running = useClient((state) => state.snapshot?.phase === 'running');
  const goAt = useClient((state) => state.snapshot?.round?.goAt ?? null);
  const setting = useClient((state) =>
    state.snapshot?.mode === 'race' ? state.snapshot.data.track : undefined,
  );
  const counting = useClient((state) => state.snapshot?.phase === 'countdown');
  // A string, so the arena does not follow every delta of the model.
  const track = useRace((state) => shownTrack(state.model, setting));

  // The set outlives the effects below, so a key already down when the race goes live is counted.
  const keys = useRef(createRaceKeys());
  useRaceSound(() => (keys.current.mask() & GAS) !== 0);
  const runningRef = useRef(running);
  runningRef.current = running;
  const onKeysRef = useRef(onKeys);
  onKeysRef.current = onKeys;
  // Nothing is sent before the race is live: a key or stick held through the countdown is sent
  // at go, which is why the controls are live from the countdown on.
  const say = useCallback((changed: boolean): void => {
    if (changed && runningRef.current) onKeysRef.current(keys.current.mask());
  }, []);
  const steer = useCallback((mask: number) => say(keys.current.stick(mask)), [say]);

  useEffect(() => {
    if (!running) return;
    if (keys.current.mask() !== 0) onKeysRef.current(keys.current.mask());
    // The race is over for this screen: the car must not keep driving on a mask nobody holds.
    return () => {
      if (keys.current.mask() !== 0) onKeysRef.current(0);
    };
  }, [running]);

  useEffect(() => {
    // macOS sends no key-up for a key released while Cmd is down, so what was held is let go
    // when Cmd goes down and again when it comes up.
    const onDown = (event: KeyboardEvent): void => {
      if (event.key === 'Meta') say(keys.current.clear());
      if (event.metaKey || event.ctrlKey || event.altKey || !(event.code in SOURCE_BITS)) return;
      // Arrows scroll the page unless told otherwise.
      event.preventDefault();
      say(keys.current.press(event.code));
    };
    const onUp = (event: KeyboardEvent): void =>
      say(event.key === 'Meta' ? keys.current.clear() : keys.current.release(event.code));
    const onHidden = (): void => {
      if (document.visibilityState === 'hidden') say(keys.current.clear());
    };
    const onBlur = (): void => say(keys.current.clear());

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [say]);

  return (
    <div className="race-screen" data-testid="scene" data-track={track}>
      <SceneBoundary>
        <Suspense fallback={null}>
          <Ring track={track} />
        </Suspense>
      </SceneBoundary>
      <RaceBar />
      <RaceDetails />
      <TopFive />
      <Speed />
      <FinishedBanner />
      {(counting || running) && <Joystick onChange={steer} />}
      {counting && <p className="race-hint">{strings.ringRace.keys}</p>}
      {counting && goAt !== null ? <Countdown goAt={goAt} /> : null}
    </div>
  );
}

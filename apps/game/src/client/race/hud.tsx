import { ARCADE, BOOST, FINISHED, FLYING, RESETTING, SLIP } from '@clicker/game';
import { useEffect, useRef, useState } from 'react';
import { useMuted } from '../audio/mute';
import { raceColour } from '../slots';
import { useClient } from '../store';
import { strings } from '../strings';
import { bestAfterEvents, formatTicks, lapShown, placeOf, slotOfId } from './format';
import { LEADERS } from './hud-config';
import { onRaceEvents, useRace } from './store';

/**
 * The player's slot, or -1. A number, so a component that reads it re-renders when the slot
 * changes and not on every message.
 */
function useOwnSlot(): number {
  const you = useClient((state) => state.you);
  return useRace((state) => (state.model === null ? -1 : slotOfId(state.model.info, you)));
}

function Lap() {
  const slot = useOwnSlot();
  const text = useRace((state) => {
    const car = state.model?.cars.get(slot);
    return car === undefined || state.model === null
      ? ''
      : `${lapShown(car.lap, state.model.laps)}/${state.model.laps}`;
  });
  return (
    <span data-testid="hud-lap">
      <small>{strings.ringRace.lap}</small> <strong>{text || strings.ringRace.noLap}</strong>
    </span>
  );
}

function Place() {
  const slot = useOwnSlot();
  const place = useRace((state) => (state.model === null ? 0 : placeOf(state.model.order, slot)));
  const total = useRace((state) => state.model?.order.length ?? 0);
  return (
    <span data-testid="hud-place">
      <small>{strings.ringRace.place}</small>{' '}
      <strong>
        {place === 0 ? strings.ringRace.noLap : place}
        {total > 0 ? <em> / {total}</em> : ''}
      </strong>
    </span>
  );
}

/** Time since go. The selector returns text, so it re-renders when the tenth changes, not per tick. */
function RaceTime() {
  const text = useRace((state) =>
    state.model === null ? '' : formatTicks(state.model.tick, state.model.tickMs),
  );
  return (
    <span data-testid="hud-time">
      <small>{strings.ringRace.raceTime}</small> <strong>{text || strings.ringRace.noLap}</strong>
    </span>
  );
}

/**
 * The best lap. A `full` carries it, but a full comes only on a join or a resync, so each lap
 * event of the player's own car refreshes it with the time the rules put on it.
 */
function BestLap() {
  const slot = useOwnSlot();
  const fromFull = useRace((state) => state.model?.info.get(slot)?.best ?? null);
  const tickMs = useRace((state) => state.model?.tickMs ?? 0);
  const [shown, setShown] = useState<number | null>(null);
  const best = useRef<number | null>(null);

  useEffect(() => {
    best.current = fromFull;
    setShown(fromFull);
  }, [fromFull]);

  useEffect(
    () =>
      onRaceEvents((events) => {
        best.current = bestAfterEvents(best.current, events, slot);
        setShown(best.current);
      }),
    [slot],
  );

  const text = formatTicks(shown, tickMs);
  return (
    <span data-testid="hud-best">
      <small>{strings.ringRace.bestLap}</small> <strong>{text || strings.ringRace.noLap}</strong>
    </span>
  );
}

export function RaceBar() {
  const muted = useMuted((s) => s.muted);
  const toggle = useMuted((s) => s.toggle);
  return (
    <div className="race-bar" data-testid="hud">
      <div className="race-rank">
        <Place />
        <Lap />
      </div>
      <div className="race-clock">
        <RaceTime />
        <BestLap />
      </div>
      <button
        type="button"
        className="race-audio"
        data-testid="mute"
        data-muted={muted}
        aria-pressed={!muted}
        onClick={toggle}
      >
        {muted ? strings.cycles.soundOff : strings.cycles.soundOn}
      </button>
    </div>
  );
}

export function Speed() {
  const slot = useOwnSlot();
  const speed = useRace((s) =>
    Math.round(((s.model?.cars.get(slot)?.speed ?? 0) * 100) / ARCADE.topSpeed),
  );
  const flags = useRace((s) => s.model?.cars.get(slot)?.flags ?? 0);
  const flying = Boolean(flags & FLYING);
  const effect =
    flags & RESETTING ? 'Recovery' : flags & SLIP ? 'Oil' : flags & BOOST ? 'Turbo' : null;
  if (slot < 0) return null;
  return (
    <div className="race-speed" data-flight={flying}>
      <small>
        {effect ??
          (flying
            ? strings.ringRace.flight
            : speed < 0
              ? strings.ringRace.reverse
              : strings.ringRace.speed)}
      </small>
      <strong>
        {Math.abs(speed)}
        <em>%</em>
      </strong>
      <div>
        <i style={{ width: `${Math.min(100, Math.abs(speed))}%` }} />
      </div>
    </div>
  );
}

/** The leaders, with the colour of their cars. The full table waits for the results. */
export function TopFive() {
  // Slots joined into text: a fresh array on every message would make the store re-render this
  // each time, and the order itself changes rarely.
  const top = useRace((state) => state.model?.order.slice(0, LEADERS).join(',') ?? '');
  const info = useRace((state) => state.model?.info);
  const players = useClient((state) => state.snapshot?.players);
  const own = useOwnSlot();
  if (!top.includes(',') || info === undefined) return null;

  return (
    <ol data-testid="top-five" aria-label={strings.ringRace.topFive} className="race-leaders">
      {top.split(',').map((text, index) => {
        const slot = Number(text);
        const id = info.get(slot)?.id;
        const name = players?.find((player) => player.id === id)?.name ?? '';
        return (
          <li key={slot} aria-current={slot === own ? 'true' : undefined}>
            <span>{index + 1}</span>
            <i style={{ backgroundColor: raceColour(slot) }} />
            <b>{name}</b>
          </li>
        );
      })}
    </ol>
  );
}

/** Shown once the player's car has crossed the line for the last time. */
export function FinishedBanner() {
  const slot = useOwnSlot();
  const done = useRace((state) => ((state.model?.cars.get(slot)?.flags ?? 0) & FINISHED) !== 0);
  const place = useRace((state) => (state.model === null ? 0 : placeOf(state.model.order, slot)));
  if (!done) return null;
  return (
    <strong data-testid="finished" className="race-finish">
      {strings.ringRace.finishedAt}
      {place}
    </strong>
  );
}

import { ARCADE, BOOST, FINISHED, FLYING, RESETTING, SLIP } from '@clicker/game';
import { useEffect, useState } from 'react';

import { useMuted } from '../audio/mute';
import { raceColour } from '../slots';
import { useClient } from '../store';
import { strings } from '../strings';
import { formatTicks, lapShown, placeOf, slotOfId } from './format';
import { LEADERS } from './hud-config';
import { isIncoming, shownTick } from './incoming';
import { useRace } from './store';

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

function BestLap() {
  const slot = useOwnSlot();
  const text = useRace(({ model }) =>
    model ? formatTicks(model.info.get(slot)?.best ?? null, model.tickMs) : '',
  );
  return (
    <span data-testid="hud-best">
      <small>{strings.ringRace.bestLap}</small>
      <strong>{text || strings.ringRace.noLap}</strong>
    </span>
  );
}

export function RaceDetails() {
  const slot = useOwnSlot();
  const players = useClient((s) => s.snapshot?.players);
  const online = players?.filter((p) => p.connected && !p.bot).length ?? 0;
  const lap = useRace(({ model }) => {
    const start = model?.info.get(slot)?.lapStart ?? -1;
    const car = model?.cars.get(slot);
    return model && car && car.lap > 0 && !(car.flags & FINISHED) && start >= 0
      ? formatTicks(model.tick - start, model.tickMs)
      : '';
  });
  const record = useRace(({ model }) => {
    if (!model) return '';
    let best = Infinity;
    let name = '';
    for (const info of model.info.values()) {
      if (info.best === null || info.best >= best) continue;
      best = info.best;
      name = players?.find((p) => p.id === info.id)?.name ?? '—';
    }
    return best === Infinity ? '' : `${formatTicks(best, model.tickMs)} · ${name}`;
  });
  return (
    <aside className="race-details" data-testid="race-details">
      <div>
        {online} online　Lap {lap || '—'}
      </div>
      {record && (
        <div className="race-record" data-testid="race-record">
          ★ {record}
        </div>
      )}
    </aside>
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

/**
 * The tick the picture shows, as a whole number. The picture runs a render delay behind the newest
 * delta, so the rocket warning follows this, not the model's tick. A frame loop sets state only
 * when the whole tick changes, so the HUD re-renders about once per tick.
 */
function useShownTick(): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let frame = 0;
    const loop = (): void => {
      const { timeline, model } = useRace.getState();
      setTick(shownTick(timeline, model?.tick ?? 0, performance.now()));
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);
  return tick;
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
  const shown = useShownTick();
  const warned = useRace((s) => isIncoming(s.shots, slot, shown));
  if (slot < 0) return null;
  return (
    <div className="race-speed" data-flight={flying}>
      {warned && (
        <span
          className="race-incoming"
          data-testid="hud-incoming"
          role="img"
          aria-label={strings.ringRace.incoming}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 1c3 3 4 6 4 10v6h-8v-6c0-4 1-7 4-10z" />
            <path d="M8 14l-4 5v3l4-2zM16 14l4 5v3l-4-2z" />
            <path d="M10 18h4l-2 5z" />
          </svg>
        </span>
      )}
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

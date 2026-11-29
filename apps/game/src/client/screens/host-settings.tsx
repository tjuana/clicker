import {
  buildTrack,
  HANDLINGS,
  type Handling,
  SPEEDS,
  TILE,
  TRACK_IDS,
  TRACKS,
  type TrackId,
  WALL_MODES,
} from '@clicker/game';
import type { SnapshotMessage } from '@clicker/protocol';
import type { ReactNode } from 'react';
import { strings } from '../strings';
import { theme } from '../theme';
import { Button, Choice } from '../ui';
import { TrackOutline } from './track-picture';

type Mode = SnapshotMessage['mode'];
type Speed = (typeof SPEEDS)[number];
type Walls = (typeof WALL_MODES)[number];

/** What the host can change between rounds, in the lobby and again on the results; a guest only reads. */
export interface RoomSettings {
  setMode: (mode: Mode) => void;
  setSpeed: (speed: Speed) => void;
  setWalls: (walls: Walls) => void;
  setTrack: (track: TrackId) => void;
  setHandling: (handling: Handling) => void;
  addBot: () => void;
  removeBot: () => void;
}

const MODES = (['clicker', 'cycles', 'race'] as const).map((value) => ({
  value,
  label: strings.modes[value],
}));
const SPEED_OPTIONS = SPEEDS.map((value) => ({
  value,
  label: `${strings.speeds[value]} ${value}`,
}));

const WALL_OPTIONS = WALL_MODES.map((value) => ({ value, label: strings.walls[value] }));

const TRACK_OPTIONS = TRACK_IDS.map((value) => {
  const data = TRACKS[value];
  const lap = data === undefined ? 0 : buildTrack(data).length / TILE;
  return {
    value,
    label: (
      <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
        <TrackOutline id={value} color="currentColor" />
        <span>{data?.name}</span>
        <span style={{ opacity: 0.75, fontSize: 13, fontWeight: 400 }}>
          {lap.toFixed(1)} {strings.tiles}
        </span>
      </span>
    ),
  };
});

const HANDLING_OPTIONS = HANDLINGS.map((value) => ({
  value,
  label: (
    <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <span>{strings.handlings[value].name}</span>
      <span style={{ opacity: 0.75, fontSize: 13, fontWeight: 400 }}>
        {strings.handlings[value].hint}
      </span>
    </span>
  ),
}));

/** The label above a group of controls, in the same muted voice as the player list's. */
function Setting({
  label,
  testId,
  children,
}: {
  label: string;
  testId?: string;
  children: ReactNode;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span data-testid={testId} style={{ color: theme.muted }}>
        {label}
      </span>
      {children}
    </div>
  );
}

/**
 * The host's controls: the game, and for the light cycles the speed and the bots. Read from the
 * snapshot, which is the room's word on what is set; `null` while the first has not arrived.
 */
export function HostSettings({
  snapshot,
  settings,
}: {
  snapshot: SnapshotMessage | null;
  settings: RoomSettings;
}) {
  const mode: Mode = snapshot?.mode ?? 'clicker';
  const speed = snapshot?.mode === 'cycles' ? snapshot.data.speed : null;
  const walls = snapshot?.mode === 'cycles' ? snapshot.data.walls : null;
  const track = snapshot?.mode === 'race' ? snapshot.data.track : null;
  const handling = snapshot?.mode === 'race' ? snapshot.data.handling : null;
  const bots = snapshot?.players.filter((player) => player.bot).length ?? 0;

  const botsRow = (
    <Setting testId="bots" label={`${strings.botsLabel}: ${bots}`}>
      <div style={{ display: 'flex', gap: 8 }}>
        <Button
          testId="remove-bot"
          variant="secondary"
          onClick={settings.removeBot}
          disabled={bots === 0}
          style={{ flex: 1 }}
        >
          {strings.removeBot}
        </Button>
        <Button testId="add-bot" variant="secondary" onClick={settings.addBot} style={{ flex: 1 }}>
          {strings.addBot}
        </Button>
      </div>
    </Setting>
  );

  return (
    <>
      <Setting label={strings.modeLabel}>
        <Choice testId="mode" options={MODES} value={mode} onChoose={settings.setMode} />
      </Setting>
      {speed !== null ? (
        <>
          <Setting label={strings.speedLabel}>
            <Choice
              testId="speed"
              options={SPEED_OPTIONS}
              value={speed}
              onChoose={settings.setSpeed}
            />
          </Setting>
          <Setting label={strings.wallsLabel}>
            <Choice
              testId="walls"
              options={WALL_OPTIONS}
              value={walls ?? 'always'}
              onChoose={settings.setWalls}
            />
          </Setting>
          {botsRow}
        </>
      ) : mode === 'race' ? (
        <>
          <Setting label={strings.trackLabel}>
            <Choice
              testId="track"
              options={TRACK_OPTIONS}
              value={track as TrackId}
              onChoose={settings.setTrack}
            />
          </Setting>
          <Setting label={strings.handlingLabel}>
            <Choice
              testId="handling"
              options={HANDLING_OPTIONS}
              value={handling as Handling}
              onChoose={settings.setHandling}
            />
          </Setting>
          {botsRow}
        </>
      ) : null}
    </>
  );
}

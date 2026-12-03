import { modeFor } from '../modes';
import { DEFAULT_ROOM_SETTINGS, type RoomSettings } from '../modes/cycles/config';
import { HANDLINGS } from '../modes/race/config';
import type { RaceState } from '../modes/race/state';
import { TRACK_IDS, TRACKS } from '../modes/race/tracks';
import type { Notice, Player, RoomState } from './state';

/**
 * The round is over before it ended: the server restarted and the in-memory clicks are gone, or
 * the host stopped it (`round_stopped`). Only from countdown or running — anywhere else the
 * state comes back untouched.
 */
export function abortRound(state: RoomState, notice: Notice = 'round_aborted'): RoomState {
  if (state.phase !== 'countdown' && state.phase !== 'running') return state;

  return {
    ...state,
    phase: 'lobby',
    round: null,
    notice,
    modeState: modeFor(state.mode).clear(state.modeState, state.settings),
  };
}

/**
 * What storage hands back was written by an older build and may lack what this one reads: the
 * room's settings (a speed alone, or nothing) and the players' bot flag. It runs first thing
 * after the read, because everything after it, `abortRound` included, trusts the shape.
 */
export function upgradeStored(state: RoomState): RoomState {
  const stored = state as Omit<RoomState, 'settings'> & {
    settings?: RoomSettings;
    speed?: RoomSettings['speed'];
  };
  // Spread over the defaults: a settings object stored before `track` (or `walls`) existed
  // gets what it lacked.
  const settings: RoomSettings = {
    ...DEFAULT_ROOM_SETTINGS,
    ...(stored.settings ?? { speed: stored.speed ?? DEFAULT_ROOM_SETTINGS.speed }),
  };
  const players: Record<string, Player> = {};
  for (const [playerId, player] of Object.entries(state.players)) {
    const old: Omit<Player, 'bot'> & { bot?: boolean } = player;
    players[playerId] = { ...player, bot: old.bot === true };
  }
  // A track the game no longer has would throw in the rules at run time; it becomes the default
  // here, once, where storage is read.
  if (!(TRACK_IDS as readonly string[]).includes(settings.track)) {
    settings.track = DEFAULT_ROOM_SETTINGS.track;
  }
  if (!(HANDLINGS as readonly string[]).includes(settings.handling)) {
    settings.handling = DEFAULT_ROOM_SETTINGS.handling;
  }
  let modeState = state.modeState;
  if (state.mode === 'race') {
    const race = modeState as RaceState;
    // The cars keep their places and times: a finished race still has standings to show, and a
    // round that has not started rebuilds its grid on the next start.
    if (TRACKS[race.track] === undefined) {
      modeState = { ...race, track: DEFAULT_ROOM_SETTINGS.track };
    }
    // A race stored before the handling existed was run by the classic physics.
    if (!(HANDLINGS as readonly string[]).includes(race.handling)) {
      modeState = { ...modeState, handling: DEFAULT_ROOM_SETTINGS.handling } as RaceState;
    }
  }
  return { ...state, players, settings, modeState };
}

/**
 * Recounts the connections after the server wakes up or restarts.
 * `live` holds the ids of the connections each playerId has right now.
 */
export function syncConnections(
  state: RoomState,
  live: Record<string, string[]>,
  now: number,
): RoomState {
  const players: Record<string, Player> = {};
  for (const [playerId, player] of Object.entries(state.players)) {
    // A bot has no connection to recount; counting it as disconnected would expire it.
    if (player.bot) {
      players[playerId] = player;
      continue;
    }
    const connectionIds = live[playerId] ?? [];
    players[playerId] = {
      ...player,
      connectionIds,
      disconnectedAt: connectionIds.length > 0 ? null : (player.disconnectedAt ?? now),
    };
  }
  return { ...state, players };
}

import { runInDurableObject } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import type { RoomState } from '@clicker/game';
import { generateId } from '@clicker/protocol';
import { describe, expect, it, vi } from 'vitest';
import {
  type Client,
  connect,
  isError,
  isRaceFull,
  isSnapshot,
  isWelcome,
  LONG_ROUND_MS,
  type Snapshot,
  withRound,
} from './support';

function storedState(roomId: string): Promise<RoomState | undefined> {
  const stub = env.Room.get(env.Room.idFromName(roomId));
  return runInDurableObject(stub, (_instance, state) => state.storage.get<RoomState>('state'));
}

/** A host and a guest in a race that has started: both have seen the countdown's `full`. */
async function raceInProgress(roomId: string): Promise<{ host: Client; guest: Client }> {
  const host = await connect(roomId);
  host.send({ type: 'join', playerId: generateId(), name: 'Аня', hostKey: generateId() });
  await host.waitFor(isWelcome);
  host.send({ type: 'setMode', mode: 'race' });
  await host.waitFor(
    (message): message is Snapshot => isSnapshot(message) && message.mode === 'race',
  );
  const guest = await connect(roomId);
  guest.send({ type: 'join', playerId: generateId(), name: 'Боря' });
  await guest.waitFor(isWelcome);
  host.send({ type: 'start' });
  await host.waitFor(isRaceFull);
  await guest.waitFor(isRaceFull);
  return { host, guest };
}

const inLobby = (client: Client) =>
  client.waitFor(
    (message): message is Snapshot =>
      isSnapshot(message) && message.phase === 'lobby' && message.notice === 'round_stopped',
  );

describe('the host stopping or restarting a round', () => {
  it('stops it for every player, with the notice, and stores that', async () => {
    await withRound(LONG_ROUND_MS, async () => {
      const roomId = generateId();
      const { host, guest } = await raceInProgress(roomId);

      host.send({ type: 'stopRound' });

      await inLobby(host);
      await inLobby(guest);
      await vi.waitFor(async () => {
        const stored = await storedState(roomId);
        expect(stored?.phase).toBe('lobby');
        expect(stored?.notice).toBe('round_stopped');
      });
    });
  });

  it('restarts it into a new countdown and sends every player the round', async () => {
    await withRound(LONG_ROUND_MS, async () => {
      const roomId = generateId();
      const { host, guest } = await raceInProgress(roomId);
      const seenBefore = new Map([host, guest].map((c) => [c, c.received.length]));
      const goAtBefore = (await storedState(roomId))?.round?.goAt ?? 0;

      host.send({ type: 'restartRound' });

      for (const client of [host, guest]) {
        await vi.waitFor(() => {
          const fresh = client.received.slice(seenBefore.get(client));
          expect(fresh.some(isRaceFull)).toBe(true);
          expect(
            fresh.some((m) => isSnapshot(m) && m.phase === 'countdown' && m.notice === null),
          ).toBe(true);
        });
      }
      await vi.waitFor(async () => {
        const stored = await storedState(roomId);
        expect(stored?.phase).toBe('countdown');
        expect(stored?.round?.goAt).toBeGreaterThan(goAtBefore);
      });
    });
  });

  it('answers not_host to a guest and leaves the round alone', async () => {
    await withRound(LONG_ROUND_MS, async () => {
      const roomId = generateId();
      const { guest } = await raceInProgress(roomId);

      guest.send({ type: 'stopRound' });

      expect((await guest.waitFor(isError)).code).toBe('not_host');
      expect((await storedState(roomId))?.phase).not.toBe('lobby');
    });
  });
});

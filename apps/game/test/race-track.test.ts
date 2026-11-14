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
  type Snapshot,
} from './support';

/** A host in a race room, round not started. The host's last snapshot names the track. */
async function raceLobby(roomId: string): Promise<Client> {
  const host = await connect(roomId);
  host.send({ type: 'join', playerId: generateId(), name: 'Аня', hostKey: generateId() });
  await host.waitFor(isWelcome);
  host.send({ type: 'setMode', mode: 'race' });
  await host.waitFor(
    (message): message is Snapshot => isSnapshot(message) && message.mode === 'race',
  );
  return host;
}

/** The snapshot where the race lobby reads `track`. */
const seen = (client: Client, track: string) =>
  client.waitFor(
    (message): message is Snapshot =>
      isSnapshot(message) && message.mode === 'race' && message.data.track === track,
  );

function storedState(roomId: string): Promise<RoomState | undefined> {
  const stub = env.Room.get(env.Room.idFromName(roomId));
  return runInDurableObject(stub, (_instance, state) => state.storage.get<RoomState>('state'));
}

describe('the track of a race room', () => {
  it('is the short Monza until the host says otherwise', async () => {
    const host = await raceLobby(generateId());

    await seen(host, 'monza15');
  });

  it('follows the host, reaches every client and is stored with the room', async () => {
    const roomId = generateId();
    const host = await raceLobby(roomId);
    const guest = await connect(roomId);
    guest.send({ type: 'join', playerId: generateId(), name: 'Боря' });
    await guest.waitFor(isWelcome);

    host.send({ type: 'setTrack', track: 'monza20' });

    await seen(host, 'monza20');
    await seen(guest, 'monza20');
    await vi.waitFor(async () =>
      expect((await storedState(roomId))?.settings).toMatchObject({ track: 'monza20' }),
    );
  });

  it('is the track the round is raced on', async () => {
    const host = await raceLobby(generateId());
    host.send({ type: 'setTrack', track: 'ring' });
    await seen(host, 'ring');

    host.send({ type: 'start' });

    expect((await host.waitFor(isRaceFull)).track).toBe('ring');
  });

  it('answers not_host to a guest and leaves the track alone', async () => {
    const roomId = generateId();
    await raceLobby(roomId);
    const guest = await connect(roomId);
    guest.send({ type: 'join', playerId: generateId(), name: 'Боря' });
    await guest.waitFor(isWelcome);

    guest.send({ type: 'setTrack', track: 'ring' });

    expect((await guest.waitFor(isError)).code).toBe('not_host');
    expect((await storedState(roomId))?.settings).toMatchObject({ track: 'monza15' });
  });
});

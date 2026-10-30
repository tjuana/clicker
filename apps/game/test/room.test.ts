import { runInDurableObject, SELF } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { DEFAULT_CONFIG, type RoomState } from '@clicker/game';
import { generateId, PROTOCOL_VERSION } from '@clicker/protocol';
import { describe, expect, it } from 'vitest';
import {
  connect,
  endRound,
  isError,
  isResults,
  isSnapshot,
  isWelcome,
  LONG_ROUND_MS,
  type Snapshot,
  withRound,
} from './support';

const isRunningSnapshot = (message: Parameters<typeof isSnapshot>[0]): message is Snapshot =>
  isSnapshot(message) && message.phase === 'running';

describe('room over websocket', () => {
  it('refuses a malformed room id before connecting', async () => {
    const response = await SELF.fetch(
      new Request('https://example.com/parties/room/not-a-room', {
        headers: { Upgrade: 'websocket' },
      }),
    );

    expect(response.status).toBe(404);
  });

  it('refuses a malformed room id for a plain request too, without touching storage', async () => {
    const response = await SELF.fetch(new Request('https://example.com/parties/room/not-a-room'));
    expect(response.status).toBe(404);

    // Both checks go through the same isId format: a bad GET must not
    // manage to create the object (and write state into it) before being rejected.
    const stub = env.Room.get(env.Room.idFromName('not-a-room'));
    const stored = await runInDurableObject(stub, (_instance, state) => state.storage.get('state'));
    expect(stored).toBeUndefined();
  });

  it('greets a player and shows them in the snapshot', async () => {
    const client = await connect(generateId());
    const playerId = generateId();

    client.send({ type: 'join', playerId, name: 'Аня' });

    const welcome = await client.waitFor(isWelcome);
    expect(welcome).toEqual({ v: PROTOCOL_VERSION, type: 'welcome', you: '1', isHost: false });

    const snapshot = await client.waitFor(isSnapshot);
    expect(snapshot.phase).toBe('lobby');
    expect(snapshot.players).toEqual([{ id: '1', name: 'Аня', connected: true, bot: false }]);
    // The score lives in the mode's slot now: the room's player list knows nothing about clicks.
    expect(snapshot.data).toEqual({ scores: { '1': 0 }, results: null });
    expect(JSON.stringify(snapshot)).not.toContain(playerId);

    client.close();
  });

  it('refuses to start a round for a player who is not the host', async () => {
    const client = await connect(generateId());
    client.send({ type: 'join', playerId: generateId(), name: 'Боря' });
    await client.waitFor(isWelcome);

    client.send({ type: 'start' });

    const error = await client.waitFor(isError);
    expect(error.code).toBe('not_host');

    client.close();
  });

  it('plays a whole round and agrees on the winner in both clients', async () => {
    const roomId = generateId();
    const hostKey = generateId();
    const host = await withRound(LONG_ROUND_MS, () => connect(roomId));
    const guest = await connect(roomId);

    host.send({ type: 'join', playerId: generateId(), name: 'Аня', hostKey });
    guest.send({ type: 'join', playerId: generateId(), name: 'Боря' });
    const hostWelcome = await host.waitFor(isWelcome);
    expect(hostWelcome.isHost).toBe(true);
    const guestWelcome = await guest.waitFor(isWelcome);

    host.send({ type: 'start' });

    // goAt is measured from when the server handled start, not from when
    // the message was sent: we wait for the running phase in a snapshot instead of a fixed pause,
    // otherwise on a slow runner clicks would still land during countdown and silently vanish.
    await host.waitFor(isRunningSnapshot);
    for (let i = 0; i < 5; i += 1) {
      guest.send({ type: 'input', input: { type: 'click' } });
    }
    host.send({ type: 'input', input: { type: 'click' } });
    // Every click is in before the round ends: the round waits for the test, not the other way.
    await host.waitFor(
      (message): message is Snapshot =>
        isSnapshot(message) &&
        message.mode === 'clicker' &&
        message.data.scores[guestWelcome.you] === 5 &&
        message.data.scores[hostWelcome.you] === 1,
    );

    const results = await endRound(host);
    const guestResults = await guest.waitFor(isResults);

    expect(results.data.results?.[0]).toMatchObject({ name: 'Боря', clicks: 5, rank: 1 });
    expect(guestResults.data.results).toEqual(results.data.results);

    host.close();
    guest.close();
  });

  it('persists a finished round to durable storage, matching what clients see', async () => {
    const roomId = generateId();
    const host = await connect(roomId);

    host.send({ type: 'join', playerId: generateId(), name: 'Аня', hostKey: generateId() });
    await host.waitFor(isWelcome);
    host.send({ type: 'start' });

    await host.waitFor(isRunningSnapshot);
    for (let i = 0; i < 3; i += 1) {
      host.send({ type: 'input', input: { type: 'click' } });
    }

    const hasResults = (message: Parameters<typeof isSnapshot>[0]): message is Snapshot =>
      isSnapshot(message) && message.data.results !== null;
    await host.waitFor(hasResults);

    const stub = env.Room.get(env.Room.idFromName(roomId));
    const stored = await runInDurableObject(stub, (_instance, state) =>
      state.storage.get<RoomState>('state'),
    );

    // The invariant this fix protects: storage must not lag behind snapshots,
    // even when it's an input (not the alarm) that closes the round — advance runs
    // before every command, so an ordinary click can close the round by itself.
    expect(stored?.phase).toBe('results');
    expect(stored?.modeState.results?.length).toBeGreaterThan(0);

    host.close();
  });

  it('falls back to default durations when the env vars are malformed', async () => {
    const roomId = generateId();
    const mutableEnv = env as unknown as { COUNTDOWN_MS: string; ROUND_MS: string };
    const original = { countdown: mutableEnv.COUNTDOWN_MS, round: mutableEnv.ROUND_MS };
    mutableEnv.COUNTDOWN_MS = 'not-a-number';
    mutableEnv.ROUND_MS = 'also-not-a-number';

    try {
      const host = await connect(roomId);
      host.send({ type: 'join', playerId: generateId(), name: 'Аня', hostKey: generateId() });
      await host.waitFor(isWelcome);
      host.send({ type: 'start' });

      const snapshot = await host.waitFor(
        (message): message is Snapshot => isSnapshot(message) && message.round !== null,
      );

      // Without the fallback, goAt/endsAt would be NaN, setAlarm(NaN) would throw on
      // every command, and this snapshot would never arrive.
      expect(Number.isFinite(snapshot.round?.goAt)).toBe(true);
      expect(Number.isFinite(snapshot.round?.endsAt)).toBe(true);

      host.close();
    } finally {
      mutableEnv.COUNTDOWN_MS = original.countdown;
      mutableEnv.ROUND_MS = original.round;
    }
  });

  it('does not rewrite the alarm while the round deadline stays the same', async () => {
    const roomId = generateId();
    const host = await connect(roomId);

    host.send({ type: 'join', playerId: generateId(), name: 'Аня', hostKey: generateId() });
    await host.waitFor(isWelcome);
    host.send({ type: 'start' });
    await host.waitFor(isRunningSnapshot);

    // Five clicks in a row during the round: the deadline (endsAt + lateGraceMs) doesn't
    // change, so the alarm must never be rewritten.
    const stub = env.Room.get(env.Room.idFromName(roomId));
    const setAlarmCalls = await runInDurableObject(stub, async (instance, state) => {
      const original = state.storage.setAlarm.bind(state.storage);
      let calls = 0;
      state.storage.setAlarm = (...args: Parameters<typeof state.storage.setAlarm>) => {
        calls += 1;
        return original(...args);
      };

      const [connection] = [...instance.getConnections<{ playerId: string; publicId: string }>()];
      if (connection === undefined) throw new Error('no connection found on the instance');

      for (let i = 0; i < 5; i += 1) {
        // Straight onto the instance, so this frame bypasses the helper and carries its own version.
        await instance.onMessage(
          connection,
          JSON.stringify({ v: PROTOCOL_VERSION, type: 'input', input: { type: 'click' } }),
        );
      }

      return calls;
    });

    expect(setAlarmCalls).toBe(0);

    host.close();
  });

  it('rejects a malformed frame with invalid_message', async () => {
    const client = await connect(generateId());
    client.sendRaw('{');

    const error = await client.waitFor(isError);
    expect(error.code).toBe('invalid_message');

    client.close();
  });

  it('answers a tab still running version 1 with bad_version', async () => {
    const client = await connect(generateId());
    client.sendRaw(JSON.stringify({ v: 1, type: 'join', playerId: generateId(), name: 'Аня' }));

    const error = await client.waitFor(isError);
    expect(error.code).toBe('bad_version');

    client.close();
  });

  it('rejects a click sent before joining with not_joined', async () => {
    const client = await connect(generateId());
    client.send({ type: 'input', input: { type: 'click' } });

    const error = await client.waitFor(isError);
    expect(error.code).toBe('not_joined');

    client.close();
  });

  it('moves the phase from its own heartbeat when the alarm is late', async () => {
    const roomId = generateId();
    const mutableEnv = env as unknown as { COUNTDOWN_MS: string; ROUND_MS: string };
    const original = { countdown: mutableEnv.COUNTDOWN_MS, round: mutableEnv.ROUND_MS };
    // A countdown long enough to delete the alarm well before it is due, a round long enough
    // not to end under the test: no timing between the two is left to chance.
    mutableEnv.COUNTDOWN_MS = '600';
    mutableEnv.ROUND_MS = '5000';

    try {
      const host = await connect(roomId);
      host.send({ type: 'join', playerId: generateId(), name: 'Аня', hostKey: generateId() });
      await host.waitFor(isWelcome);
      host.send({ type: 'start' });
      await host.waitFor(
        (message): message is Snapshot => isSnapshot(message) && message.round !== null,
      );

      // The alarm is what a loaded machine delivers late; here it never comes at all.
      const stub = env.Room.get(env.Room.idFromName(roomId));
      await runInDurableObject(stub, (_instance, state) => state.storage.deleteAlarm());

      const running = await host.waitFor(isRunningSnapshot);
      expect(running.phase).toBe('running');

      // The beat that moved the phase must also keep it: the put is issued before the broadcast,
      // so storage already says `running`, and the alarm has moved on to the round's end. Without
      // them a restart would read the round the beat finished as aborted.
      const { stored, alarm } = await runInDurableObject(stub, async (_instance, state) => ({
        stored: await state.storage.get<RoomState>('state'),
        alarm: await state.storage.getAlarm(),
      }));
      expect(stored?.phase).toBe('running');
      expect(alarm).toBe((running.round?.endsAt ?? Number.NaN) + DEFAULT_CONFIG.lateGraceMs);

      host.close();
    } finally {
      mutableEnv.COUNTDOWN_MS = original.countdown;
      mutableEnv.ROUND_MS = original.round;
    }
  });

  it('streams snapshots while a clicker round runs', async () => {
    const roomId = generateId();
    const mutableEnv = env as unknown as { COUNTDOWN_MS: string; ROUND_MS: string };
    const original = { countdown: mutableEnv.COUNTDOWN_MS, round: mutableEnv.ROUND_MS };
    // About fifty beats fit in the round and the test needs two: no timing is left to chance.
    mutableEnv.COUNTDOWN_MS = '50';
    mutableEnv.ROUND_MS = '5000';

    try {
      const host = await connect(roomId);
      host.send({ type: 'join', playerId: generateId(), name: 'Аня', hostKey: generateId() });
      await host.waitFor(isWelcome);
      host.send({ type: 'start' });

      const deadline = Date.now() + 2000;
      let times = new Set<number>();
      do {
        times = new Set(host.received.filter(isRunningSnapshot).map((s) => s.serverNow));
        if (times.size >= 2) break;
        await new Promise((resolve) => setTimeout(resolve, 10));
      } while (Date.now() < deadline);

      expect(times.size).toBeGreaterThanOrEqual(2);

      host.close();
    } finally {
      mutableEnv.COUNTDOWN_MS = original.countdown;
      mutableEnv.ROUND_MS = original.round;
    }
  });
});

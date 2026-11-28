import { SELF } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { PROTOCOL_VERSION, parseServerMessage, type ServerMessage } from '@clicker/protocol';
import { afterEach, expect, vi } from 'vitest';

export type Snapshot = Extract<ServerMessage, { type: 'snapshot' }>;
export type Welcome = Extract<ServerMessage, { type: 'welcome' }>;
export type ServerError = Extract<ServerMessage, { type: 'error' }>;
/** The light cycles' frames; the race's have their own names. */
export type Full = Extract<ServerMessage, { type: 'full'; mode: 'cycles' }>;
export type Delta = Extract<ServerMessage, { type: 'delta'; mode: 'cycles' }>;
export type RaceFull = Extract<ServerMessage, { type: 'full'; mode: 'race' }>;
export type RaceDelta = Extract<ServerMessage, { type: 'delta'; mode: 'race' }>;

export const isWelcome = (message: ServerMessage): message is Welcome => message.type === 'welcome';
export const isSnapshot = (message: ServerMessage): message is Snapshot =>
  message.type === 'snapshot';
export const isResults = (message: ServerMessage): message is Snapshot =>
  message.type === 'snapshot' && message.phase === 'results';
export const isError = (message: ServerMessage): message is ServerError => message.type === 'error';
export const isFull = (message: ServerMessage): message is Full =>
  message.type === 'full' && message.mode === 'cycles';
export const isDelta = (message: ServerMessage): message is Delta =>
  message.type === 'delta' && message.mode === 'cycles';
export const isRaceFull = (message: ServerMessage): message is RaceFull =>
  message.type === 'full' && message.mode === 'race';
export const isRaceDelta = (message: ServerMessage): message is RaceDelta =>
  message.type === 'delta' && message.mode === 'race';

/** Accumulates incoming messages and lets you wait for the one you need. */
export class Client {
  readonly received: ServerMessage[] = [];

  constructor(private readonly socket: WebSocket) {
    socket.addEventListener('message', (event) => {
      if (typeof event.data !== 'string') return;
      const message = parseServerMessage(event.data);
      if (message !== null) this.received.push(message);
    });
  }

  /** Stamps the protocol version, so no test has to repeat it. */
  send(message: Record<string, unknown>): void {
    this.socket.send(JSON.stringify({ v: PROTOCOL_VERSION, ...message }));
  }

  /** Sends a raw string, bypassing JSON.stringify — for testing malformed frames. */
  sendRaw(raw: string): void {
    this.socket.send(raw);
  }

  close(): void {
    this.socket.close();
  }

  async waitFor<T extends ServerMessage>(
    predicate: (message: ServerMessage) => message is T,
    timeoutMs = 2000,
  ): Promise<T> {
    // Not `Date.now`: tests hold the room's clock still or move it, and this one must keep running.
    const deadline = performance.now() + timeoutMs;
    for (;;) {
      const found = this.received.find(predicate);
      if (found !== undefined) return found;
      if (performance.now() > deadline) {
        throw new Error(`timed out; received: ${JSON.stringify(this.received)}`);
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  }
}

// Connections opened by the current test: if the test fails partway through, they'll
// still be closed in afterEach and won't keep the Durable Object alive until
// the end of the file.
const openClients = new Set<Client>();

afterEach(() => {
  for (const client of openClients) client.close();
  openClients.clear();
});

export async function connect(roomId: string): Promise<Client> {
  const response = await SELF.fetch(
    new Request(`https://example.com/parties/room/${roomId}`, {
      headers: { Upgrade: 'websocket' },
    }),
  );
  expect(response.status).toBe(101);
  const socket = response.webSocket;
  if (!socket) throw new Error('no websocket in the response');
  socket.accept();
  const client = new Client(socket);
  openClients.add(client);
  return client;
}

/**
 * Longer than anything a test waits for. The suite's round is 200 ms and ends on the clock, about
 * half a second after `start`: on a loaded machine a test that needs the round live — to join it,
 * click in it, see it tick — can come too late, or the round can end before its first tick. A
 * round this long is live for as long as the test runs, and `endRound` ends it when the test says.
 */
export const LONG_ROUND_MS = 60_000;

/**
 * Runs `body` with rounds `ms` long, and countdowns `countdownMs` long when given. The room reads
 * both when it is made, so only rooms `body` makes.
 */
export async function withRound<T>(
  ms: number,
  body: () => Promise<T>,
  countdownMs?: number,
): Promise<T> {
  const mutableEnv = env as unknown as { ROUND_MS: string; COUNTDOWN_MS: string };
  const original = mutableEnv.ROUND_MS;
  const originalCountdown = mutableEnv.COUNTDOWN_MS;
  mutableEnv.ROUND_MS = String(ms);
  if (countdownMs !== undefined) mutableEnv.COUNTDOWN_MS = String(countdownMs);
  try {
    return await body();
  } finally {
    mutableEnv.ROUND_MS = original;
    mutableEnv.COUNTDOWN_MS = originalCountdown;
  }
}

/**
 * Ends a `LONG_ROUND_MS` round by moving the room's clock past it instead of waiting for it: the
 * room shares this isolate's `Date.now`, and its next beat or step finds the round over.
 */
export async function endRound(client: Client): Promise<Snapshot> {
  const realNow = Date.now;
  const clock = vi.spyOn(Date, 'now').mockImplementation(() => realNow() + 2 * LONG_ROUND_MS);
  try {
    return await client.waitFor(isResults);
  } finally {
    clock.mockRestore();
  }
}

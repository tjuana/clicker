import {
  BRAKE,
  GAS,
  HANDLINGS,
  LEFT,
  MODE_IDS,
  RIGHT,
  SPEEDS,
  TRACK_IDS,
  WALL_MODES,
} from '@clicker/game';
import * as v from 'valibot';
import { ID_PATTERN } from './ids';

/** Anything longer never reaches the parser. */
export const MAX_MESSAGE_BYTES = 1024;
export const MAX_NAME_LENGTH = 20;
/**
 * Bumped when the wire format changes in a way an old client cannot read. 2: players[] in the
 * snapshot gained a required `bot`, which a strict version-1 client rejects; it now gets
 * `bad_version` and reloads instead of silently dropping every snapshot. 3: the light-cycle
 * snapshot's `data` gained a required `walls`, which a strict version-2 client rejects. 4: the
 * ring race. `full` and `delta` became variants on a required `mode`, which a version-3 client
 * does not know to read and a version-4 client would not find in its frames. 5: the race's lobby data gained a required
 * `track`, which a strict version-4 client rejects. 6: the race's lobby data gained a required `handling`, which a
 * strict version-5 client rejects; bit 4 of a car's flags (`FLYING`, a car over a
 * flight pad) travels in the same release.
 * 7: a host can stop or restart the round. Version 6 rejects the round_stopped notice.
 * 8: the wire format is the same, but the race's pickups changed meaning: they rotate on a schedule
 * from the round's start, and bits 5–7 of a car's flags carry turbo, oil and recovering. A version-7
 * tab would draw the old fixed pads against the new server, so it is sent to reload instead.
 * 9: pickups gained kinds (ramp, cracker) and a car's flags a bit 8, jumping; the race's delta
 * gained the events burst, shot and arrival, and its full gained each car's flags and the rockets
 * in flight. A strict version-8 client rejects the new full and would not know the new events.
 */
export const PROTOCOL_VERSION = 9;

const encoder = new TextEncoder();

const idSchema = v.pipe(v.string(), v.regex(ID_PATTERN));
const versionSchema = v.literal(PROTOCOL_VERSION);

/** Control characters and bidi overrides (U+202A–U+202E, U+2066–U+2069). */
const FORBIDDEN_NAME_CHARS = /[\p{Cc}\u202A-\u202E\u2066-\u2069]/u;

/** The name is stored trimmed and its length is counted in code points. */
const nameSchema = v.pipe(
  v.string(),
  v.trim(),
  v.check((value) => {
    const length = [...value].length;
    return length >= 1 && length <= MAX_NAME_LENGTH;
  }, 'name must be 1..20 characters'),
  v.check((value) => !FORBIDDEN_NAME_CHARS.test(value), 'name must not contain control characters'),
);

/** The clicker's input. What it means is the mode's business, not the room's. */
export const clickerInputSchema = v.strictObject({ type: v.literal('click') });

/** The light cycles' input: a turn to a side, a boost, or the wall key going down or up. */
export const cyclesInputSchema = v.variant('type', [
  v.strictObject({ type: v.literal('turn'), side: v.picklist(['left', 'right']) }),
  v.strictObject({ type: v.literal('boost') }),
  v.strictObject({ type: v.literal('wall'), on: v.boolean() }),
]);

/** The race's input: which of gas, brake, left and right are held now (bits 0 to 3). */
export const raceInputSchema = v.strictObject({
  type: v.literal('keys'),
  mask: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(GAS | BRAKE | LEFT | RIGHT)),
});

export const joinSchema = v.strictObject({
  v: versionSchema,
  type: v.literal('join'),
  playerId: idSchema,
  name: nameSchema,
  hostKey: v.optional(idSchema),
});

export const startSchema = v.strictObject({ v: versionSchema, type: v.literal('start') });

export const inputSchema = v.strictObject({
  v: versionSchema,
  type: v.literal('input'),
  input: v.union([clickerInputSchema, cyclesInputSchema, raceInputSchema]),
});

export const setModeSchema = v.strictObject({
  v: versionSchema,
  type: v.literal('setMode'),
  mode: v.picklist(MODE_IDS),
});
/** One of the speeds the rules offer; a number outside the list never reaches them. */
export const setSpeedSchema = v.strictObject({
  v: versionSchema,
  type: v.literal('setSpeed'),
  speed: v.picklist(SPEEDS),
});
/** The race's track; an id the rules do not list never reaches them. */
export const setTrackSchema = v.strictObject({
  v: versionSchema,
  type: v.literal('setTrack'),
  track: v.picklist(TRACK_IDS),
});
/** The race's car physics; a value the rules do not list never reaches them. */
export const setHandlingSchema = v.strictObject({
  v: versionSchema,
  type: v.literal('setHandling'),
  handling: v.picklist(HANDLINGS),
});
/** How the light cycles lay their walls; a value outside the list never reaches the rules. */
export const setWallsSchema = v.strictObject({
  v: versionSchema,
  type: v.literal('setWalls'),
  walls: v.picklist(WALL_MODES),
});
export const addBotSchema = v.strictObject({ v: versionSchema, type: v.literal('addBot') });
export const removeBotSchema = v.strictObject({ v: versionSchema, type: v.literal('removeBot') });
/** The host ends the round for everyone, or ends it and starts the next one at once. */
export const stopRoundSchema = v.strictObject({ v: versionSchema, type: v.literal('stopRound') });
export const restartRoundSchema = v.strictObject({
  v: versionSchema,
  type: v.literal('restartRound'),
});
/** The client noticed a gap in tick numbers and asks for the whole state again. */
export const resyncSchema = v.strictObject({ v: versionSchema, type: v.literal('resync') });

export const clientMessageSchema = v.variant('type', [
  joinSchema,
  startSchema,
  inputSchema,
  setModeSchema,
  setSpeedSchema,
  setTrackSchema,
  setHandlingSchema,
  setWallsSchema,
  addBotSchema,
  removeBotSchema,
  stopRoundSchema,
  restartRoundSchema,
  resyncSchema,
]);

export type ClientMessage = v.InferOutput<typeof clientMessageSchema>;
export type JoinMessage = v.InferOutput<typeof joinSchema>;

/**
 * A wrong version is worth telling apart from garbage: the player only needs to reload,
 * and the server can say so instead of silently ignoring them.
 */
export type ParsedClientMessage =
  | { ok: true; message: ClientMessage }
  | { ok: false; reason: 'invalid_message' | 'bad_version' };

export function parseClientMessage(raw: string): ParsedClientMessage {
  // UTF-8 is never shorter than UTF-16 in units, so this rejects the huge frames for free.
  if (raw.length > MAX_MESSAGE_BYTES) return { ok: false, reason: 'invalid_message' };
  if (encoder.encode(raw).length > MAX_MESSAGE_BYTES)
    return { ok: false, reason: 'invalid_message' };

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, reason: 'invalid_message' };
  }

  const result = v.safeParse(clientMessageSchema, data);
  if (result.success) return { ok: true, message: result.output };

  // Shaped like one of ours but from another build: worth a clear answer.
  const version = (data as { v?: unknown } | null)?.v;
  if (typeof version === 'number' && version !== PROTOCOL_VERSION) {
    return { ok: false, reason: 'bad_version' };
  }
  return { ok: false, reason: 'invalid_message' };
}

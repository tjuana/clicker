/**
 * What the network adds to a message on top of its fastest trip. 60 ms came from a p99 of 57 ms;
 * a whole race on production on 2026-12-03 still had a delta over 93 ms late every 8 s or so
 * (worst 163 ms), each one a freeze and a jump, and phones on Wi-Fi get them in bursts. 100 ms
 * hides nearly all of them for 40 ms more delay; a buffer that follows the measured spread is the
 * real cure.
 */
const JITTER_MS = 100;

/**
 * How far in the past the scene draws the world. A bike is drawn riding from its head of tick t to
 * the head of t + 1, so the next tick has to be here before the ride starts: a whole tick of delay
 * for that, and the network's jitter on top so a late message is still in time. A fixed delay is
 * shorter than a tick at the slowest speed, and the bike then froze and jumped on a fifth of the
 * frames.
 */
export const renderDelay = (tickMs: number): number => tickMs + JITTER_MS;

/**
 * How far back the estimate of the server's clock looks. It is also how long a stale estimate can
 * outlive a server that stalled: the old minimum is forgotten once it is this old.
 */
const WINDOW_MS = 4_000;
/** Thirty ticks a second is the fastest a room runs: 120 arrivals fit in the window, and a few to spare. */
const CAPACITY = 128;

export interface ClockEstimate {
  /** The delta of `tick` arrived at local time `now`. */
  observe: (tick: number, now: number) => void;
  /** Whether a delta has been seen: before that there is no clock to read. */
  started: () => boolean;
  /** The local time at which the server stepped tick 0, as far as the arrivals tell. */
  base: () => number;
  /**
   * Forgets every arrival but the last `recent`. For a clock that has proved too early: after a
   * stall the ticker could not fully catch up, every tick arrives later than the old minimum says,
   * and that minimum would be believed until it aged out of the window.
   */
  rebase: (recent: number) => void;
}

/**
 * A tick is stepped on the server at `base + tick × tickMs`, and the network only ever adds to
 * that, so the arrival that was delayed least — the minimum of `arrival − tick × tickMs` over the
 * last few seconds — is the best estimate of `base`.
 *
 * Only deltas should be observed. A full is sent when the countdown starts, three seconds before
 * tick 1 is stepped, so as the minimum it put the clock a whole countdown ahead and nothing
 * moved until it was forgotten.
 *
 * The minimum is a plain scan of at most 128 numbers per arrival, eight to twenty times a second:
 * a monotonic deque would be less code to get wrong, but no less to read.
 */
export function createClockEstimate(tickMs: number): ClockEstimate {
  const offsets = new Float64Array(CAPACITY);
  const arrivals = new Float64Array(CAPACITY);
  let seen = 0;
  /** Arrivals before this index are forgotten. */
  let from = 0;
  let base = 0;
  const refresh = (now: number): void => {
    base = Number.POSITIVE_INFINITY;
    for (let k = Math.max(from, seen - CAPACITY); k < seen; k += 1) {
      if (now - (arrivals[k % CAPACITY] as number) <= WINDOW_MS) {
        base = Math.min(base, offsets[k % CAPACITY] as number);
      }
    }
  };
  return {
    observe: (tick, now) => {
      offsets[seen % CAPACITY] = now - tick * tickMs;
      arrivals[seen % CAPACITY] = now;
      seen += 1;
      refresh(now);
    },
    started: () => seen > 0,
    base: () => base,
    rebase: (recent) => {
      from = Math.max(from, seen - recent);
      if (seen > 0) refresh(arrivals[(seen - 1) % CAPACITY] as number);
    },
  };
}

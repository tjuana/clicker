/** Position units per tile. */
export const TILE = 4096;
/** Heading steps per full turn; a power of two so wrapping is a mask. */
export const TURN = 4096;
/** The scale of sine and cosine: `ONE` is 1.0. */
export const ONE = 16384;

const QUARTER = TURN / 4;

/**
 * Taylor series to x^15 on [0, π/2]. Only + − × ÷, which IEEE 754 rounds exactly, so every
 * engine builds the same table; `Math.sin` is not guaranteed to, and the client will run these
 * rules too. The first omitted term is below 1e-11, far under half a unit of `ONE`.
 */
function taylor(x: number): number {
  const square = x * x;
  let term = x;
  let sum = x;
  for (let n = 3; n <= 15; n += 2) {
    term = (-term * square) / ((n - 1) * n);
    sum += term;
  }
  return sum;
}

const quarter: number[] = [];
for (let i = 0; i <= QUARTER; i += 1) {
  quarter.push(Math.round(taylor((i * (Math.PI / 2)) / QUARTER) * ONE));
}

/** The four quadrants are mirrors of the first, so only a quarter is computed. */
const TABLE = Int32Array.from({ length: TURN }, (_, h) => {
  if (h <= QUARTER) return quarter[h] ?? 0;
  if (h <= 2 * QUARTER) return quarter[2 * QUARTER - h] ?? 0;
  if (h <= 3 * QUARTER) return -(quarter[h - 2 * QUARTER] ?? 0);
  return -(quarter[4 * QUARTER - h] ?? 0);
});

/** Any integer heading: the mask makes negative and multi-turn values wrap. */
export function sin(heading: number): number {
  return TABLE[heading & (TURN - 1)] ?? 0;
}

export function cos(heading: number): number {
  return sin(heading + QUARTER);
}

/** Sub-step resolution of the fine angle: 1/64 of a heading step. */
export const FINE = 64;

/**
 * The direction of the vector (x, y) as a heading in 1/`FINE` steps, 0 up to `TURN × FINE`.
 * A binary search over the sine table: of the first quadrant's headings, the first whose
 * cross product with the vector is not negative, then a linear interpolation inside the step.
 * Products stay below 2^53 for any coordinate the tracks reach (about 1.6e7 × 16384).
 */
export function atan2Fine(x: number, y: number): number {
  if (x === 0 && y === 0) return 0;
  // Fold into the first quadrant, then unfold the answer.
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const cross = (h: number) => ax * sin(h) - ay * cos(h);
  let lo = 0;
  let hi = QUARTER;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cross(mid) >= 0) hi = mid;
    else lo = mid + 1;
  }
  let fine = lo * FINE;
  if (lo > 0) {
    const above = cross(lo);
    const below = cross(lo - 1);
    fine -= Math.round((above * FINE) / (above - below));
  }
  const whole = TURN * FINE;
  let result: number;
  if (x >= 0) result = y >= 0 ? fine : whole - fine;
  else result = y >= 0 ? whole / 2 - fine : whole / 2 + fine;
  return ((result % whole) + whole) % whole;
}

/** The heading, 0..`TURN` - 1, of the vector (x, y): the inverse of (cos, sin). */
export function atan2(x: number, y: number): number {
  return Math.round(atan2Fine(x, y) / FINE) & (TURN - 1);
}

/** Sine and cosine of a fine heading, the table linearly interpolated; unrounded, scaled by `ONE`. */
export function sinFine(fine: number): number {
  const h = Math.floor(fine / FINE);
  const f = fine - h * FINE;
  const a = sin(h);
  return a + ((sin(h + 1) - a) * f) / FINE;
}

export function cosFine(fine: number): number {
  return sinFine(fine + QUARTER * FINE);
}

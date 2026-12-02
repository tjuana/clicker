import { RACE, type RaceConfig } from './config';
import { atan2Fine, cos, cosFine, FINE, ONE, sin, sinFine, TILE, TURN } from './fixed';

export type Piece =
  | { kind: 'straight'; length: number }
  | { kind: 'arc'; radius: number; angle: number; turn: 'left' | 'right' }
  | { kind: 'close' };

export interface TrackData {
  id: string;
  name: string;
  /** A factor on the corridor of one tile: wall at ±width/2 tile. */
  width: number;
  /** Cars abreast on the grid. */
  gridColumns: number;
  /** Where the first piece is entered; heading in `TURN` steps, 0 east, clockwise as drawn. */
  start: { x: number; y: number; heading: number };
  pieces: Piece[];
}

interface Base {
  /** Where the piece is entered and the heading it is entered in. */
  x: number;
  y: number;
  heading: number;
  /** Distance round the centreline from the start line to this piece's entry. */
  start: number;
  length: number;
}

export interface BuiltStraight extends Base {
  kind: 'straight';
}

export interface BuiltArc extends Base {
  kind: 'arc';
  right: boolean;
  /** Heading steps swept. */
  steps: number;
  /** The centre, and the centreline's radius round it. */
  cx: number;
  cy: number;
  rc: number;
  /** Fine heading of the direction from the centre to the entry point. */
  phi0: number;
  /** The exit pose, where the tangent extension past the end starts. */
  ex: number;
  ey: number;
  eh: number;
}

export type Built = BuiltStraight | BuiltArc;

export interface Track {
  id: string;
  pieces: Built[];
  length: number;
  /** The box of tiles the corridor can be in; the bump grid is indexed inside it. */
  bounds: { x: number; y: number; width: number; height: number };
  width: number;
  /** Half the corridor between the walls, and where the kerb ends: both scale with the width. */
  wall: number;
  road: number;
  gridColumns: number;
  /** How far the closing straight ends from the start pose, sideways, in units. */
  closeMiss: number;
}

/**
 * The distance between neighbouring grid columns: the old 2 x gridLateral scaled by the
 * corridor and shared out among the columns. One definition for the grid and for its check.
 */
export function gridPitch(config: RaceConfig, width: number, columns: number): number {
  return (4 * config.gridLateral * width) / columns;
}

export class TrackError extends Error {
  override name = 'TrackError';
}

const MIN_PIECES = 8;
/** The tolerance of the closure: 0.01 tile. */
export const CLOSE_TOLERANCE = TILE / 100;

function fail(index: number, what: string): never {
  throw new TrackError(`piece ${index}: ${what}`);
}

function fail0(what: string): never {
  throw new TrackError(what);
}

/** The place of (x, y) on the straight line through (ox, oy) heading `h`: along it, and to its right. */
function onLine(h: number, ox: number, oy: number, x: number, y: number) {
  const ex = x - ox;
  const ey = y - oy;
  return {
    along: Math.round((ex * cos(h) + ey * sin(h)) / ONE),
    lateral: Math.round((-ex * sin(h) + ey * cos(h)) / ONE),
  };
}

const wrapFine = (a: number) => {
  const whole = TURN * FINE;
  return ((a % whole) + whole) % whole;
};

export function buildTrack(data: TrackData, config: RaceConfig = RACE): Track {
  const { start, pieces: chain, width } = data;
  if (!Number.isInteger(start.x) || !Number.isInteger(start.y)) fail0('the start must be integers');
  if (!Number.isInteger(start.heading) || start.heading < 0 || start.heading >= TURN) {
    fail0('the start heading must be an integer of 0..4095');
  }
  if (!(width > 0)) fail0('the width must be positive');
  if (chain.length < MIN_PIECES) fail0(`a track needs at least ${MIN_PIECES} pieces`);
  if (chain[chain.length - 1]?.kind !== 'close')
    fail(chain.length - 1, 'the last piece is `close`');

  const wall = Math.round((TILE / 2) * width);
  const road = Math.round(config.road * width);

  let turned = 0;
  chain.forEach((piece, index) => {
    if (piece.kind === 'straight') {
      if (!(piece.length > 0)) fail(index, 'a straight has a positive length');
      if (Math.round(piece.length * TILE) < 1) fail(index, 'a straight shorter than one unit');
    } else if (piece.kind === 'arc') {
      if (piece.turn !== 'left' && piece.turn !== 'right')
        fail(index, 'an arc turns left or right');
      if (!(piece.angle > 0 && piece.angle < 360)) fail(index, 'an arc sweeps 0 to 360 degrees');
      // The inner wall must not turn inside out. The prototype asks only for the centre to be
      // on the corridor's side of it; the plan wanted a 0.2 tile margin, see monza tests.
      if (piece.radius * TILE < wall) fail(index, 'an arc is tighter than half the corridor');
      turned += piece.turn === 'right' ? piece.angle : -piece.angle;
    } else if (piece.kind === 'close' && index !== chain.length - 1) {
      fail(index, '`close` is the last piece');
    }
  });
  if (Math.abs(turned) !== 360) fail0(`the turns sum to ${turned} degrees, not one turn`);

  const pieces: Built[] = [];
  let { x, y } = start;
  let distance = 0;
  let cum = 0;
  let closeMiss = 0;
  chain.forEach((piece, index) => {
    // The heading comes from the cumulative angle, rounded once, so no rounding builds up and
    // the turns sum to exactly one turn of steps.
    const heading = (start.heading + Math.round((cum * TURN) / 360)) & (TURN - 1);
    if (piece.kind === 'arc') {
      const right = piece.turn === 'right';
      const next = cum + (right ? piece.angle : -piece.angle);
      const steps = Math.abs(Math.round((next * TURN) / 360) - Math.round((cum * TURN) / 360));
      // Judged on the steps it really gets, which rounding of the running angle decides.
      if (steps < 1) fail(index, 'an arc sweeps less than one heading step');
      const rc = Math.round(piece.radius * TILE);
      const length = Math.round((rc * steps * 2 * Math.PI) / TURN);
      // The centre is to the right of travel for a right turn, 1/4 turn from the heading.
      const toward = heading + (right ? TURN / 4 : -TURN / 4);
      const cx = x + Math.round((cos(toward) * rc) / ONE);
      const cy = y + Math.round((sin(toward) * rc) / ONE);
      const phi0 = (toward + TURN / 2) * FINE;
      const swept = (right ? steps : -steps) * FINE;
      const exit = {
        ex: Math.round(cx + (cosFine(wrapFine(phi0 + swept)) * rc) / ONE),
        ey: Math.round(cy + (sinFine(wrapFine(phi0 + swept)) * rc) / ONE),
        eh: (heading + (right ? steps : -steps)) & (TURN - 1),
      };
      pieces.push({
        kind: 'arc',
        x,
        y,
        heading,
        start: distance,
        length,
        right,
        steps,
        cx,
        cy,
        rc,
        phi0: wrapFine(phi0),
        ...exit,
      });
      x = exit.ex;
      y = exit.ey;
      distance += length;
      cum = next;
    } else if (piece.kind === 'straight') {
      const length = Math.round(piece.length * TILE);
      pieces.push({ kind: 'straight', x, y, heading, start: distance, length });
      x += Math.round((cos(heading) * length) / ONE);
      y += Math.round((sin(heading) * length) / ONE);
      distance += length;
    } else {
      // `close`: whatever lies between here and the start, along the heading; what lies beside
      // it is the miss, which the track must not have.
      const gap = onLine(heading, x, y, start.x, start.y);
      if (heading !== start.heading) fail(index, 'does not leave in the start heading');
      if (Math.abs(gap.lateral) > CLOSE_TOLERANCE) {
        fail(index, `does not close on the start: it misses by ${gap.lateral} units sideways`);
      }
      if (gap.along <= 0) fail(index, `closes behind its own start by ${gap.along} units`);
      pieces.push({ kind: 'straight', x, y, heading, start: distance, length: gap.along });
      distance += gap.along;
      closeMiss = gap.lateral;
    }
  });

  // The grid stands in rows on the straights before the line (the closing one and any before
  // it); a row on an arc would start a car off the road. The last row's cars reach back too.
  let run = 0;
  for (let i = pieces.length - 1; i >= 0 && pieces[i]?.kind === 'straight'; i -= 1) {
    run += pieces[i]?.length ?? 0;
  }
  if (!Number.isInteger(data.gridColumns) || data.gridColumns < 1) {
    fail0('the grid has a whole number of columns, at least one');
  }
  const pitch = gridPitch(config, width, data.gridColumns);
  if (data.gridColumns > 1 && pitch < 2 * config.radius) {
    fail0(`${data.gridColumns} grid columns are closer than a car is wide`);
  }
  if (((data.gridColumns - 1) / 2) * pitch + config.radius > road) {
    fail0(`${data.gridColumns} grid columns do not fit inside the road`);
  }
  const rows = Math.ceil(config.maxCars / data.gridColumns);
  const need = config.gridFront + (rows - 1) * config.gridRow + config.reach + config.radius;
  if (need > run) {
    fail(
      chain.length - 1,
      `the grid for ${config.maxCars} cars in ${data.gridColumns} columns needs ${need} units of straight before the line, there are ${run}`,
    );
  }

  const track: Track = {
    id: data.id,
    pieces,
    length: distance,
    bounds: { x: 0, y: 0, width: 1, height: 1 },
    width,
    wall,
    road,
    gridColumns: data.gridColumns,
    closeMiss,
  };
  track.bounds = boundsOf(track);
  checkClearance(track);
  return track;
}

/** Two stretches nearer than this along the lap are neighbours, not a corridor folded on itself. */
const NEIGHBOUR = 3 * TILE;

/**
 * Refuses a track whose corridor comes within a tenth of a tile of itself. The centreline is
 * sampled every half tile into a grid whose cell is the clearance, so every sample that can
 * be too close lies in its own cell or the eight round it: the work is linear in the length
 * of the track, not quadratic in its samples. The cell array covers the bounding box, so the
 * cost also follows its area, not the length alone; that is one build per track, negligible.
 * It runs once per build, not per tick.
 */
function checkClearance(track: Track): void {
  const clear = 2 * track.wall + TILE / 10;
  const clear2 = clear * clear;
  const { bounds } = track;
  const w = Math.floor((bounds.width * TILE) / clear) + 1;
  const h = Math.floor((bounds.height * TILE) / clear) + 1;
  const head = new Int32Array(w * h).fill(-1);
  const next: number[] = [];
  const xs: number[] = [];
  const ys: number[] = [];
  const along: number[] = [];
  const owner: number[] = [];
  const cellOf = (v: number, origin: number, limit: number) =>
    Math.min(limit - 1, Math.max(0, Math.floor((v - origin * TILE) / clear)));
  track.pieces.forEach((piece, index) => {
    const n = Math.max(1, Math.ceil(piece.length / (TILE / 2)));
    for (let k = 0; k < n; k += 1) {
      const d = Math.round((piece.length * k) / n);
      const p = point(track, index, d, 0);
      const cell = cellOf(p.y, bounds.y, h) * w + cellOf(p.x, bounds.x, w);
      next.push(head[cell] as number);
      head[cell] = xs.length;
      xs.push(p.x);
      ys.push(p.y);
      along.push(piece.start + d);
      owner.push(index);
    }
  });
  for (let i = 0; i < xs.length; i += 1) {
    const cx = cellOf(xs[i] as number, bounds.x, w);
    const cy = cellOf(ys[i] as number, bounds.y, h);
    for (let gy = Math.max(0, cy - 1); gy <= Math.min(h - 1, cy + 1); gy += 1) {
      for (let gx = Math.max(0, cx - 1); gx <= Math.min(w - 1, cx + 1); gx += 1) {
        for (let j = head[gy * w + gx] as number; j >= 0; j = next[j] as number) {
          if (j >= i) continue;
          // Along the lap the shorter way round: the start line is no gap between the two ends.
          const gap = Math.abs((along[i] as number) - (along[j] as number));
          if (Math.min(gap, track.length - gap) <= NEIGHBOUR) continue;
          const dx = (xs[i] as number) - (xs[j] as number);
          const dy = (ys[i] as number) - (ys[j] as number);
          if (dx * dx + dy * dy < clear2) {
            const a = Math.min(owner[i] as number, owner[j] as number);
            const b = Math.max(owner[i] as number, owner[j] as number);
            fail0(`piece ${a} and piece ${b} run too close: the corridors would overlap`);
          }
        }
      }
    }
  }
}

/** The tiles the corridor can reach: the centreline sampled every half tile, plus the wall and a tile. */
function boundsOf(track: Track): Track['bounds'] {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  track.pieces.forEach((piece, index) => {
    const n = Math.max(1, Math.ceil(piece.length / (TILE / 2)));
    for (let k = 0; k <= n; k += 1) {
      const p = point(track, index, Math.round((piece.length * k) / n), 0);
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
  });
  const m = track.wall + TILE;
  const x = Math.floor((minX - m) / TILE);
  const y = Math.floor((minY - m) / TILE);
  return {
    x,
    y,
    width: Math.floor((maxX + m) / TILE) - x + 1,
    height: Math.floor((maxY + m) / TILE) - y + 1,
  };
}

/**
 * A point's place in a piece: distance along the centreline and across it, positive to the
 * right of travel. A straight is linear. An arc measures the angle round its centre with
 * `atan2Fine` and the lateral from the radius. Before the entry and past the exit it carries on
 * as a straight line along the tangent there, lateral included, so that `walk` finds the
 * neighbour by the sign of `along`. The part of the plane behind the centre is split halfway
 * between the exit and the entry.
 */
export function project(
  track: Track,
  piece: number,
  x: number,
  y: number,
): { along: number; lateral: number } {
  const p = track.pieces[piece];
  if (!p) throw new RangeError(`no piece ${piece}`);
  if (p.kind === 'straight') return onLine(p.heading, p.x, p.y, x, y);

  const vx = x - p.cx;
  const vy = y - p.cy;
  const radius = Math.round(Math.sqrt(vx * vx + vy * vy));
  const lateral = p.right ? p.rc - radius : radius - p.rc;
  const theta = atan2Fine(vx, vy);
  const swept = wrapFine(p.right ? theta - p.phi0 : p.phi0 - theta);
  const total = p.steps * FINE;
  if (swept <= total) {
    return { along: Math.round((swept * p.length) / total), lateral };
  }
  if (swept < (TURN * FINE + total) / 2) {
    const past = onLine(p.eh, p.ex, p.ey, x, y);
    return { along: p.length + past.along, lateral: past.lateral };
  }
  return onLine(p.heading, p.x, p.y, x, y);
}

/**
 * The inverse of `project` inside a piece, with the heading of the centreline there. Outside
 * `[0, length]` it extends along the tangent at the nearer end.
 */
export function point(
  track: Track,
  piece: number,
  distance: number,
  lateral: number,
): { x: number; y: number; heading: number } {
  const p = track.pieces[piece];
  if (!p) throw new RangeError(`no piece ${piece}`);
  const line = (ox: number, oy: number, h: number, d: number) => ({
    x: Math.round(ox + (cos(h) * d - sin(h) * lateral) / ONE),
    y: Math.round(oy + (sin(h) * d + cos(h) * lateral) / ONE),
    heading: h,
  });
  if (p.kind === 'straight') return line(p.x, p.y, p.heading, distance);
  if (distance < 0) return line(p.x, p.y, p.heading, distance);
  if (distance > p.length) return line(p.ex, p.ey, p.eh, distance - p.length);
  const turn = (p.steps * distance) / p.length;
  const angle = wrapFine(p.phi0 + Math.round((p.right ? turn : -turn) * FINE));
  const radius = p.right ? p.rc - lateral : p.rc + lateral;
  return {
    x: Math.round(p.cx + (cosFine(angle) * radius) / ONE),
    y: Math.round(p.cy + (sinFine(angle) * radius) / ONE),
    heading: (p.heading + Math.round(p.right ? turn : -turn)) & (TURN - 1),
  };
}
/** Portals stepped at most per call: a car moves far less than a piece in a tick. */
const MAX_STEPS = 4;

/**
 * Whether a car is treated as on the road: flying, or within the road's width. One rule for both
 * physics, kept here because `car.ts` and `grip.ts` both import `track.ts` and neither the other
 * way round. A flying car ignores the verge so a pad's jump is not cut short by grass.
 */
export function onRoad(
  track: Track,
  car: { piece: number; x: number; y: number; flightTicks?: number },
): boolean {
  return (
    (car.flightTicks ?? 0) > 0 ||
    Math.abs(walk(track, car.piece, car.x, car.y).lateral) <= track.road
  );
}

/**
 * Project into `piece`, and while the car is beyond an end step to the neighbour sharing that
 * edge — DooM_42's portal walk. The cost is the steps taken, not the length of the track.
 * `crossed` is +1 when the start line was passed forward, -1 backward.
 */
export function walk(
  track: Track,
  piece: number,
  x: number,
  y: number,
): { piece: number; along: number; lateral: number; crossed: -1 | 0 | 1 } {
  const count = track.pieces.length;
  let crossed = 0;
  let current = piece;
  let place = project(track, current, x, y);
  for (let step = 0; step < MAX_STEPS; step += 1) {
    const length = track.pieces[current]?.length ?? 0;
    if (place.along > length) {
      current = (current + 1) % count;
      if (current === 0) crossed += 1;
    } else if (place.along < 0) {
      if (current === 0) crossed -= 1;
      current = (current + count - 1) % count;
    } else {
      break;
    }
    place = project(track, current, x, y);
  }
  return { piece: current, ...place, crossed: crossed as -1 | 0 | 1 };
}
